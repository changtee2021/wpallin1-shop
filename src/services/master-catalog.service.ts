import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { normalizeProductListQuery } from "@/domain/catalog";
import { customSceneSrc } from "@/lib/custom-scenes";
import {
  collapseVariantFamilies,
  familyDisplayName,
  familyKey,
  sortVariants,
  toVariant,
  variantAxes,
} from "@/lib/product-family";
import type { ProductOptionGroupDto } from "@/domain/product-options";
import type { CategoryDto } from "@/types/api/categories";
import type { ApiListResponse } from "@/types/api/common";
import type {
  ProductListQuery,
  ProductPublicDto,
  ShopFilterFacets,
} from "@/types/api/products";

const PRICE_TIERS = ["END_USER", "DEALER"] as const;

/** One made-to-order product per shop name. The priced WSC SKU wins over a second OEM row. */
const CUSTOM_SELL_SKUS = new Set([
  "WSC-SF-ROLLER",
  "WSC-SF-BLIND-ROMAN",
  "WSC-SF-BLIND-VERT",
  "WSC-SF-BLIND-WOOD",
  "WSC-SF-BLIND-ALUM",
  "CTM-SF-SEWING",
]);
const PAGE = 200;
const CACHE_MS = 5 * 60 * 1000;

type MasterProduct = {
  id: string;
  sku: string;
  product_name_json: { th?: string; en?: string } | null;
  product_type: string;
  category_id: string | null;
  base_uom_id: string | null;
  can_be_sold: boolean;
  has_configurator: boolean;
  is_active: boolean;
  description_th: string | null;
  material_composition: string | null;
  product_width: number | string | null;
  product_length: number | string | null;
  product_height: number | string | null;
  net_weight: number | string | null;
  carton_width: number | string | null;
  carton_length: number | string | null;
  carton_height: number | string | null;
  pcs_per_carton: number | string | null;
  fire_rating: string | null;
};

type MasterCategory = {
  id: string;
  cat_code: string;
  name_json: { th?: string; en?: string } | null;
};

type MediaRef = {
  bucket: string;
  path: string;
  rank: number;
  sort: number;
};

/** Family drawings used when a made-to-order SKU has no uploaded photo. */
const FAMILY_IMAGE: Record<string, string> = {
  "WSC-SF-ROLLER": "/assets/wsc/graphics/roller-blinds.svg",
  "WSC-SF-BLIND-ALUM": "/assets/wsc/graphics/aluminum-blinds.svg",
  "WSC-SF-BLIND-VERT": "/assets/wsc/graphics/vertical-blinds.svg",
  "WSC-SF-BLIND-WOOD": "/assets/wsc/graphics/wood-blinds.svg",
  "1099000000186": "/assets/wsc/graphics/wood-blinds.svg",
};

type CachedCatalog = {
  loadedAt: number;
  products: ProductPublicDto[];
  categories: CategoryDto[];
};

let cache: CachedCatalog | null = null;
let loading: Promise<CachedCatalog | null> | null = null;

export function masterCatalogConfigured(): boolean {
  return Boolean(
    process.env.ERP_SUPABASE_URL && process.env.ERP_SUPABASE_SERVICE_ROLE_KEY,
  );
}

function erp(): SupabaseClient {
  const url = process.env.ERP_SUPABASE_URL;
  const key = process.env.ERP_SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("ยังไม่ได้เชื่อมสินค้ามาสเตอร์");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    db: { schema: "master" },
  });
}

function thaiName(json: { th?: string; en?: string } | null, fallback: string) {
  const th = json?.th?.trim();
  if (th) return th;
  const en = json?.en?.trim();
  return en || fallback;
}

/** Shop label only. The master name stays OEM for production and documents. */
function customShopName(name: string) {
  return name.replace(/\s*OEM\s*$/i, " CUSTOM");
}

function measure(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return amount;
}

function cmText(value: number | string | null | undefined): string | null {
  const amount = measure(value);
  if (amount == null) return null;
  if (amount < 1) {
    const mm = Math.round(amount * 100) / 10;
    return `${Number.isInteger(mm) ? mm : mm} มม.`;
  }
  const cm = Math.round(amount * 100) / 100;
  return `${Number.isInteger(cm) ? cm : cm} ซม.`;
}

/** Shop-facing specs only. Internal flags stay off the product page. */
function publicAttributes(row: MasterProduct): Record<string, string> | null {
  const attrs: Record<string, string> = {};
  const material = row.material_composition?.trim();
  if (material) attrs.material = material;
  const width = cmText(row.product_width);
  const length = cmText(row.product_length);
  const height = cmText(row.product_height);
  if (width || length || height) {
    const parts = [
      width ? `กว้าง ${width}` : null,
      length ? `ยาว ${length}` : null,
      height ? `สูง ${height}` : null,
    ].filter(Boolean);
    attrs.product_size = parts.join(" × ");
  }
  const weight = measure(row.net_weight);
  if (weight) {
    const kilos = Math.round(weight * 100) / 100;
    attrs.weight = `${Number.isInteger(kilos) ? kilos : kilos} กก.`;
  }
  const carton = [
    cmText(row.carton_width),
    cmText(row.carton_length),
    cmText(row.carton_height),
  ].filter(Boolean);
  const pieces = measure(row.pcs_per_carton);
  if (carton.length || pieces) {
    attrs.pack = [
      carton.length ? `กล่อง ${carton.join(" × ")}` : null,
      pieces ? `${pieces} ชิ้น/กล่อง` : null,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  if (row.fire_rating?.trim()) attrs.fire_rating = row.fire_rating.trim();
  attrs.source = "master";
  return attrs;
}

function choiceLabel(json: { th?: string; en?: string } | null, code: string) {
  const name = thaiName(json, code);
  if (name.includes(code)) return name;
  if (/\d/.test(code) && code.length >= 6) return `${name} · ${code}`;
  return name;
}

function preferMedia(current: MediaRef | undefined, next: MediaRef): MediaRef {
  if (!current) return next;
  if (next.rank !== current.rank)
    return next.rank > current.rank ? next : current;
  return next.sort < current.sort ? next : current;
}

function mediaKey(ref: Pick<MediaRef, "bucket" | "path">) {
  return `${ref.bucket}:${ref.path}`;
}

/** A length with no file of its own uses the photo of the same color. Never a different color. */
function shareColorPhotos(products: ProductPublicDto[]) {
  const families = new Map<string, ProductPublicDto[]>();
  for (const product of products) {
    if (product.productType === "custom") continue;
    const key = familyKey(product);
    const list = families.get(key) ?? [];
    list.push(product);
    families.set(key, list);
  }
  for (const members of families.values()) {
    const photoByColor = new Map<string, string>();
    for (const member of members) {
      const color = variantAxes(member.name).color;
      if (!color || !member.imageUrl || photoByColor.has(color)) continue;
      photoByColor.set(color, member.imageUrl);
    }
    for (const member of members) {
      if (member.imageUrl) continue;
      const color = variantAxes(member.name).color;
      const photo = color ? photoByColor.get(color) : undefined;
      if (photo) member.imageUrl = photo;
    }
  }
}

/** legacy-url rows point at files shipped with the shop under /assets. */
function publicAssetUrl(path: string): string | null {
  const clean = path.trim();
  if (!clean) return null;
  if (/^https?:\/\//i.test(clean)) return clean;
  const relative = clean.replace(/^\//, "");
  if (relative.startsWith("assets/")) return `/${relative}`;
  return null;
}

function storageClient() {
  const url = process.env.ERP_SUPABASE_URL;
  const key = process.env.ERP_SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("ยังไม่ได้เชื่อมสินค้ามาสเตอร์");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** One hour, longer than the catalog cache, so a signed photo stays valid on the page. */
const SIGN_SECONDS = 60 * 60;

async function signMedia(
  refs: Array<Pick<MediaRef, "bucket" | "path">>,
): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  const byBucket = new Map<string, string[]>();
  for (const ref of refs) {
    if (!ref.path) continue;
    if (ref.bucket === "legacy-url") {
      const pub = publicAssetUrl(ref.path);
      if (pub) urls.set(mediaKey(ref), pub);
      continue;
    }
    const list = byBucket.get(ref.bucket) ?? [];
    list.push(ref.path);
    byBucket.set(ref.bucket, list);
  }
  if (!byBucket.size) return urls;
  const storage = storageClient();
  for (const [bucket, paths] of byBucket) {
    const unique = [...new Set(paths)];
    for (let index = 0; index < unique.length; index += 80) {
      const chunk = unique.slice(index, index + 80);
      const { data, error } = await storage.storage
        .from(bucket)
        .createSignedUrls(chunk, SIGN_SECONDS);
      if (error || !data) continue;
      for (const row of data) {
        if (row.path && row.signedUrl)
          urls.set(`${bucket}:${row.path}`, row.signedUrl);
      }
    }
  }
  return urls;
}

async function loadProductImages(): Promise<Map<string, MediaRef>> {
  const db = erp();
  const chosen = new Map<string, MediaRef>();
  const images = await eachPage<{
    product_id: string;
    storage_bucket: string;
    storage_path: string;
    is_cover: boolean;
    sort_order: number;
  }>((from) =>
    db
      .from("product_media_assets")
      .select("product_id, storage_bucket, storage_path, is_cover, sort_order")
      .eq("is_active", true)
      .eq("media_kind", "image")
      .order("product_id")
      .range(from, from + PAGE - 1),
  );
  for (const row of images) {
    const next: MediaRef = {
      bucket: row.storage_bucket,
      path: row.storage_path,
      rank: row.is_cover ? 3 : 2,
      sort: row.sort_order ?? 0,
    };
    chosen.set(row.product_id, preferMedia(chosen.get(row.product_id), next));
  }
  const scenes = await eachPage<{
    product_id: string;
    storage_bucket: string;
    storage_path: string;
    sort_order: number;
  }>((from) =>
    db
      .from("product_visual_layers")
      .select("product_id, storage_bucket, storage_path, sort_order")
      .eq("is_active", true)
      .is("attribute_option_id", null)
      .order("product_id")
      .range(from, from + PAGE - 1),
  );
  for (const row of scenes) {
    const next: MediaRef = {
      bucket: row.storage_bucket,
      path: row.storage_path,
      rank: 1,
      sort: row.sort_order ?? 0,
    };
    chosen.set(row.product_id, preferMedia(chosen.get(row.product_id), next));
  }
  try {
    const materials = await eachPage<{
      id: string;
      material_product_id: string;
    }>((from) =>
      db
        .from("product_attribute_options")
        .select("id, material_product_id")
        .not("material_product_id", "is", null)
        .eq("is_active", true)
        .range(from, from + PAGE - 1),
    );
    const swatches = await eachPage<{
      attribute_option_id: string;
      storage_bucket: string;
      storage_path: string;
      sort_order: number;
    }>((from) =>
      db
        .from("product_visual_layers")
        .select("attribute_option_id, storage_bucket, storage_path, sort_order")
        .eq("is_active", true)
        .eq("layer_kind", "swatch_texture")
        .not("attribute_option_id", "is", null)
        .range(from, from + PAGE - 1),
    );
    const swatchByOption = new Map<string, MediaRef>();
    for (const layer of swatches) {
      if (!layer.attribute_option_id) continue;
      const next: MediaRef = {
        bucket: layer.storage_bucket,
        path: layer.storage_path,
        rank: 1,
        sort: layer.sort_order ?? 0,
      };
      swatchByOption.set(
        layer.attribute_option_id,
        preferMedia(swatchByOption.get(layer.attribute_option_id), next),
      );
    }
    for (const option of materials) {
      const swatch = swatchByOption.get(option.id);
      if (!swatch) continue;
      chosen.set(
        option.material_product_id,
        preferMedia(chosen.get(option.material_product_id), swatch),
      );
    }
  } catch (error) {
    console.error("material swatches skipped", error);
  }
  return chosen;
}

function skuSlug(sku: string) {
  const slug = sku
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "sku";
}

async function eachPage<T>(
  fetchPage: (
    from: number,
  ) => Promise<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await fetchPage(from);
    if (error) throw new Error(error.message);
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE) break;
  }
  return rows;
}

async function loadCatalog(): Promise<CachedCatalog | null> {
  if (!masterCatalogConfigured()) return null;
  if (cache && Date.now() - cache.loadedAt < CACHE_MS) return cache;
  if (loading) return loading;
  loading = buildCatalog()
    .then((next) => {
      cache = next;
      return next;
    })
    .finally(() => {
      loading = null;
    });
  return loading;
}

function dedupeCustomProducts(products: ProductPublicDto[]) {
  const kept = new Map<string, ProductPublicDto>();
  const standard: ProductPublicDto[] = [];
  for (const product of products) {
    if (product.productType !== "custom") {
      standard.push(product);
      continue;
    }
    const current = kept.get(product.name);
    if (!current) {
      kept.set(product.name, product);
      continue;
    }
    const nextWins =
      (product.retailPrice > 0 && current.retailPrice <= 0) ||
      (product.retailPrice > 0 === current.retailPrice > 0 &&
        CUSTOM_SELL_SKUS.has(product.sku) &&
        !CUSTOM_SELL_SKUS.has(current.sku));
    if (nextWins) kept.set(product.name, product);
  }
  return [...standard, ...kept.values()];
}

async function buildCatalog(): Promise<CachedCatalog> {
  const db = erp();
  const today = new Date().toISOString().slice(0, 10);
  const company = await db
    .from("companies")
    .select("id")
    .eq("company_code", "WPALL")
    .maybeSingle();
  if (company.error) throw new Error(company.error.message);
  const companyId = company.data?.id as string | undefined;
  if (!companyId) throw new Error("ไม่พบบริษัท WPALL");

  const [products, categories, uoms, prices, imageByProduct] =
    await Promise.all([
      eachPage<MasterProduct>((from) =>
        db
          .from("products")
          .select(
            "id, sku, product_name_json, product_type, category_id, base_uom_id, can_be_sold, has_configurator, is_active, description_th, material_composition, product_width, product_length, product_height, net_weight, carton_width, carton_length, carton_height, pcs_per_carton, fire_rating",
          )
          .eq("is_active", true)
          .order("sku")
          .range(from, from + PAGE - 1),
      ),
      eachPage<MasterCategory>((from) =>
        db
          .from("product_categories")
          .select("id, cat_code, name_json")
          .eq("is_active", true)
          .order("cat_code")
          .range(from, from + PAGE - 1),
      ),
      eachPage<{ id: string; uom_name: string }>((from) =>
        db
          .from("uoms")
          .select("id, uom_name")
          .range(from, from + PAGE - 1),
      ),
      eachPage<{
        product_id: string;
        unit_price: number;
        price_tier: string;
        effective_from: string;
        effective_to: string | null;
        min_qty: number;
      }>((from) =>
        db
          .from("product_prices")
          .select(
            "product_id, unit_price, price_tier, effective_from, effective_to, min_qty",
          )
          .eq("owner_company_id", companyId)
          .in("price_tier", [...PRICE_TIERS])
          .eq("is_active", true)
          .order("effective_from", { ascending: false })
          .range(from, from + PAGE - 1),
      ),
      loadProductImages().catch((error: unknown) => {
        console.error("master product images skipped", error);
        return new Map<string, MediaRef>();
      }),
    ]);

  const categoryById = new Map(categories.map((row) => [row.id, row]));
  const uomById = new Map(uoms.map((row) => [row.id, row.uom_name]));
  const priceByProduct = new Map<string, { retail: number; dealer?: number }>();
  for (const row of prices) {
    if (Number(row.min_qty) > 0) continue;
    if (row.effective_from > today) continue;
    if (row.effective_to && row.effective_to < today) continue;
    const current = priceByProduct.get(row.product_id) ?? { retail: 0 };
    const amount = Number(row.unit_price);
    if (row.price_tier === "END_USER" && current.retail <= 0)
      current.retail = amount;
    if (row.price_tier === "DEALER" && current.dealer == null)
      current.dealer = amount;
    priceByProduct.set(row.product_id, current);
  }

  const usedSlugs = new Set<string>();
  const mapped: ProductPublicDto[] = products.map((row) => {
    let slug = skuSlug(row.sku);
    if (usedSlugs.has(slug)) slug = `${slug}-${row.id.slice(0, 8)}`;
    usedSlugs.add(slug);
    const category = row.category_id ? categoryById.get(row.category_id) : null;
    const custom = row.has_configurator;
    return {
      id: row.id,
      slug,
      name: custom
        ? customShopName(thaiName(row.product_name_json, row.sku))
        : thaiName(row.product_name_json, row.sku),
      description: custom
        ? "สินค้าสั่งทำ ระบุขนาดและตัวเลือกได้เหมือนหน้าร้าน WSC"
        : row.description_th?.trim() || null,
      categorySlug: category ? skuSlug(category.cat_code) : "other",
      categoryName: category
        ? thaiName(category.name_json, category.cat_code)
        : "อื่นๆ",
      sku: row.sku,
      productType: custom ? "custom" : "standard",
      retailPrice: priceByProduct.get(row.id)?.retail ?? 0,
      dealerPrice: priceByProduct.get(row.id)?.dealer,
      compareAtPrice: null,
      imageUrl: null,
      isFeatured: custom,
      isActive: true,
      stock: 0,
      moq: 1,
      leadTimeDays: custom ? 14 : null,
      unit: (row.base_uom_id && uomById.get(row.base_uom_id)) || "ชิ้น",
      weightKg: null,
      attributes: publicAttributes(row),
      optionGroups: [],
      createdAt: null,
      isMock: false,
    };
  });

  const imageUrls = await signMedia([...imageByProduct.values()]).catch(
    (error: unknown) => {
      console.error("master product image urls skipped", error);
      return new Map<string, string>();
    },
  );
  for (const product of mapped) {
    const ref = imageByProduct.get(product.id);
    product.imageUrl =
      (ref ? imageUrls.get(mediaKey(ref)) : null) ??
      customSceneSrc(product.sku) ??
      FAMILY_IMAGE[product.sku] ??
      null;
  }
  shareColorPhotos(mapped);
  const listed = dedupeCustomProducts(mapped);

  const counts = new Map<string, number>();
  for (const product of listed) {
    const key = product.categorySlug ?? "other";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const categoryDtos: CategoryDto[] = [...counts.entries()]
    .map(([slug, count]) => {
      const sample = listed.find((product) => product.categorySlug === slug);
      return {
        id: slug,
        slug,
        name: sample?.categoryName ?? slug,
        description: null,
        imageUrl: null,
        sortOrder: count,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "th"));

  return { loadedAt: Date.now(), products: listed, categories: categoryDtos };
}

export async function masterCatalog(): Promise<CachedCatalog | null> {
  try {
    return await loadCatalog();
  } catch (err) {
    console.error("[master-catalog]", err instanceof Error ? err.message : err);
    return null;
  }
}

export async function listMasterProducts(
  query: ProductListQuery = {},
): Promise<ApiListResponse<ProductPublicDto> | null> {
  const catalog = await masterCatalog();
  if (!catalog) return null;
  const normalized = normalizeProductListQuery(query);
  let rows = catalog.products;
  if (normalized.category) {
    rows = rows.filter((row) => row.categorySlug === normalized.category);
  }
  if (normalized.search) {
    const q = normalized.search.trim().toLowerCase();
    rows = rows.filter(
      (row) =>
        row.name.toLowerCase().includes(q) || row.sku.toLowerCase().includes(q),
    );
  }
  if (normalized.featured) rows = rows.filter((row) => row.isFeatured);
  if (normalized.productType) {
    rows = rows.filter((row) => row.productType === normalized.productType);
  }
  if (normalized.withImage) {
    rows = rows.filter((row) => Boolean(row.imageUrl));
  }
  if (normalized.minPrice != null) {
    rows = rows.filter((row) => row.retailPrice >= normalized.minPrice!);
  }
  if (normalized.maxPrice != null) {
    rows = rows.filter((row) => row.retailPrice <= normalized.maxPrice!);
  }
  if (normalized.groupVariants) {
    rows = collapseVariantFamilies(rows, normalized.search);
  }
  const sortBy = normalized.sortBy ?? "name";
  const dir = normalized.sortDir === "desc" ? -1 : 1;
  rows = [...rows].sort((a, b) => {
    if (a.productType !== b.productType)
      return a.productType === "custom" ? -1 : 1;
    if (sortBy === "retail_price") return (a.retailPrice - b.retailPrice) * dir;
    return a.name.localeCompare(b.name, "th") * dir;
  });
  const total = rows.length;
  const pageRows = rows.slice(normalized.from, normalized.to + 1);
  return {
    data: pageRows,
    meta: {
      page: normalized.page,
      pageSize: normalized.pageSize,
      total,
      totalPages: total ? Math.ceil(total / normalized.pageSize) : 0,
    },
  };
}

const SHELF_ORDER = ["รางม่าน", "ฉากกั้นห้อง", "อะไหล่/วัสดุ"];

export type HomeShelf = {
  slug: string;
  title: string;
  products: ProductPublicDto[];
};

function shelfTitle(categoryName: string) {
  return categoryName.replace(/\(\d+\)\s*$/u, "").trim() || categoryName;
}

function colorSlides(members: ProductPublicDto[], lead: ProductPublicDto) {
  const size = variantAxes(lead.name).size;
  const pool = members.filter(
    (member) => variantAxes(member.name).size === size,
  );
  const source = pool.length > 0 ? pool : [lead];
  const colored = source.filter((member) => variantAxes(member.name).color);
  if (colored.length === 0) return [toVariant(lead)];

  const byColor = new Map<string, ProductPublicDto>();
  for (const member of colored) {
    const color = variantAxes(member.name).color ?? member.id;
    const current = byColor.get(color);
    if (!current || (!current.imageUrl && member.imageUrl))
      byColor.set(color, member);
  }
  return [...byColor.values()]
    .sort(
      (a, b) =>
        Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl)) ||
        a.name.localeCompare(b.name, "th"),
    )
    .slice(0, 16)
    .map(toVariant);
}

function pickShelfSkus(products: ProductPublicDto[]) {
  const groups = new Map<string, ProductPublicDto[]>();
  for (const product of products) {
    const list = groups.get(familyKey(product)) ?? [];
    list.push(product);
    groups.set(familyKey(product), list);
  }

  const cards = [...groups.values()].map((members) => {
    const lead =
      members.find((member) => member.imageUrl && member.retailPrice > 0) ??
      members.find((member) => member.imageUrl) ??
      members[0];
    const slides = colorSlides(members, lead);
    const shown = members.find((member) => member.id === slides[0]?.id) ?? lead;
    return {
      ...shown,
      variants: slides,
      variantCount: slides.length,
      priceVaries: false,
      familyName: null,
    };
  });

  return cards
    .sort((a, b) => {
      const priced = Number(b.retailPrice > 0) - Number(a.retailPrice > 0);
      if (priced !== 0) return priced;
      const image = Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl));
      if (image !== 0) return image;
      const colors = (b.variantCount ?? 1) - (a.variantCount ?? 1);
      if (colors !== 0) return colors;
      return a.name.localeCompare(b.name, "th");
    })
    .slice(0, 4);
}

/** One homepage row per product category. Custom products stay on their own shelf. */
export async function listHomeShelves(): Promise<HomeShelf[]> {
  const catalog = await masterCatalog();
  if (!catalog) return [];

  const buckets = new Map<
    string,
    { products: ProductPublicDto[]; slugCounts: Map<string, number> }
  >();
  for (const product of catalog.products) {
    if (product.productType === "custom") continue;
    const title = shelfTitle(product.categoryName ?? "อื่นๆ");
    const bucket = buckets.get(title) ?? {
      products: [],
      slugCounts: new Map<string, number>(),
    };
    bucket.products.push(product);
    const slug = product.categorySlug ?? "other";
    bucket.slugCounts.set(slug, (bucket.slugCounts.get(slug) ?? 0) + 1);
    buckets.set(title, bucket);
  }

  const shelves: HomeShelf[] = [];
  for (const [title, bucket] of buckets) {
    if (!SHELF_ORDER.includes(title)) continue;
    const products = pickShelfSkus(bucket.products);
    if (products.length === 0) continue;
    const slug =
      [...bucket.slugCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ??
      "other";
    shelves.push({ slug, title, products });
  }

  return shelves.sort((a, b) => {
    const ai = SHELF_ORDER.indexOf(a.title);
    const bi = SHELF_ORDER.indexOf(b.title);
    const ar = ai === -1 ? SHELF_ORDER.length : ai;
    const br = bi === -1 ? SHELF_ORDER.length : bi;
    if (ar !== br) return ar - br;
    return a.title.localeCompare(b.title, "th");
  });
}

export async function masterFacets(): Promise<ShopFilterFacets | null> {
  const catalog = await masterCatalog();
  if (!catalog) return null;
  let min = Infinity;
  let max = 0;
  for (const product of catalog.products) {
    if (product.retailPrice <= 0) continue;
    min = Math.min(min, product.retailPrice);
    max = Math.max(max, product.retailPrice);
  }
  const grouped = collapseVariantFamilies(catalog.products);
  const familyCounts = new Map<string, number>();
  for (const product of grouped) {
    if (!product.categorySlug) continue;
    familyCounts.set(
      product.categorySlug,
      (familyCounts.get(product.categorySlug) ?? 0) + 1,
    );
  }
  return {
    priceRange: {
      min: Number.isFinite(min) ? Math.floor(min) : 0,
      max: max > 0 ? Math.ceil(max) : 10000,
    },
    categories: catalog.categories
      .map((category) => ({
        slug: category.slug,
        name: category.name,
        count: familyCounts.get(category.slug) ?? 0,
      }))
      .filter((category) => category.count > 0),
    styles: [],
    colors: [],
    materials: [],
  };
}

/** Signed photo for a cart line. Falls back to another color or size in the same family. */
export async function masterCartImages(
  ids: string[],
): Promise<Map<string, string>> {
  const images = new Map<string, string>();
  if (!ids.length) return images;
  const catalog = await masterCatalog();
  if (!catalog) return images;
  const wanted = new Set(ids);
  for (const product of catalog.products) {
    if (!wanted.has(product.id)) continue;
    if (product.imageUrl) {
      images.set(product.id, product.imageUrl);
      continue;
    }
    if (product.productType === "custom") continue;
    const key = familyKey(product);
    const color = variantAxes(product.name).color;
    const sibling = catalog.products.find(
      (member) =>
        familyKey(member) === key &&
        member.imageUrl &&
        (!color || variantAxes(member.name).color === color),
    );
    if (sibling?.imageUrl) images.set(product.id, sibling.imageUrl);
  }
  return images;
}

export async function masterCategories(): Promise<CategoryDto[] | null> {
  const catalog = await masterCatalog();
  return catalog?.categories ?? null;
}

const MASTER_PRODUCT_COLUMNS =
  "id, sku, product_name_json, product_type, category_id, base_uom_id, can_be_sold, has_configurator, is_active, description_th, material_composition, product_width, product_length, product_height, net_weight, carton_width, carton_length, carton_height, pcs_per_carton, fire_rating";

/** One SKU for the cart. Avoids rebuilding the whole catalog on a cold server. */
export async function loadMasterProductById(
  id: string,
): Promise<ProductPublicDto | null> {
  if (!masterCatalogConfigured()) return null;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = erp();
  const product = await db
    .from("products")
    .select(MASTER_PRODUCT_COLUMNS)
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();
  if (product.error) throw new Error(product.error.message);
  if (!product.data) return null;
  const row = product.data as MasterProduct;
  const today = new Date().toISOString().slice(0, 10);
  const company = await db
    .from("companies")
    .select("id")
    .eq("company_code", "WPALL")
    .maybeSingle();
  if (company.error) throw new Error(company.error.message);
  const companyId = company.data?.id as string | undefined;
  let retail = 0;
  let dealer: number | undefined;
  if (companyId) {
    const prices = await db
      .from("product_prices")
      .select("unit_price, price_tier, effective_from, effective_to, min_qty")
      .eq("owner_company_id", companyId)
      .eq("product_id", id)
      .eq("is_active", true)
      .in("price_tier", [...PRICE_TIERS]);
    if (prices.error) throw new Error(prices.error.message);
    for (const price of prices.data ?? []) {
      if (Number(price.min_qty) > 0) continue;
      if (price.effective_from > today) continue;
      if (price.effective_to && price.effective_to < today) continue;
      const amount = Number(price.unit_price);
      if (price.price_tier === "END_USER" && retail <= 0) retail = amount;
      if (price.price_tier === "DEALER" && dealer == null) dealer = amount;
    }
  }
  let categorySlug = "other";
  let categoryName = "อื่นๆ";
  if (row.category_id) {
    const category = await db
      .from("product_categories")
      .select("cat_code, name_json")
      .eq("id", row.category_id)
      .maybeSingle();
    if (category.error) throw new Error(category.error.message);
    if (category.data) {
      categorySlug = skuSlug(category.data.cat_code);
      categoryName = thaiName(category.data.name_json, category.data.cat_code);
    }
  }
  const uom = row.base_uom_id
    ? await db
        .from("uoms")
        .select("uom_name")
        .eq("id", row.base_uom_id)
        .maybeSingle()
    : null;
  if (uom?.error) throw new Error(uom.error.message);
  const custom = row.has_configurator;
  return {
    id: row.id,
    slug: skuSlug(row.sku),
    name: custom
      ? customShopName(thaiName(row.product_name_json, row.sku))
      : thaiName(row.product_name_json, row.sku),
    description: custom
      ? "สินค้าสั่งทำ ระบุขนาดและตัวเลือกได้เหมือนหน้าร้าน WSC"
      : row.description_th?.trim() || null,
    categorySlug,
    categoryName,
    sku: row.sku,
    productType: custom ? "custom" : "standard",
    retailPrice: retail,
    dealerPrice: dealer,
    compareAtPrice: null,
    imageUrl: customSceneSrc(row.sku) ?? FAMILY_IMAGE[row.sku] ?? null,
    isFeatured: custom,
    isActive: true,
    stock: 0,
    moq: 1,
    leadTimeDays: custom ? 14 : null,
    unit: uom?.data?.uom_name || "ชิ้น",
    weightKg: null,
    attributes: publicAttributes(row),
    optionGroups: [],
    createdAt: null,
    isMock: false,
  };
}

export async function findMasterProduct(
  idOrSlugOrSku: string,
): Promise<ProductPublicDto | null> {
  const catalog = await masterCatalog();
  if (!catalog) return null;
  const key = idOrSlugOrSku.trim().toLowerCase();
  const hit =
    catalog.products.find(
      (product) =>
        product.id === idOrSlugOrSku ||
        product.slug === key ||
        product.sku.toLowerCase() === key,
    ) ?? null;
  if (!hit || hit.productType === "custom") return hit;
  const group = familyKey(hit);
  const members = catalog.products.filter(
    (product) => familyKey(product) === group,
  );
  if (members.length < 2) return { ...hit, variantCount: 1 };
  return {
    ...hit,
    familyName: familyDisplayName(hit.name),
    variantCount: members.length,
    variants: sortVariants(
      members.map((member) => ({
        ...toVariant(member),
        description: member.description,
        stock: member.stock,
        moq: member.moq,
        leadTimeDays: member.leadTimeDays,
        unit: member.unit,
        attributes: member.attributes,
      })),
    ),
  };
}

export async function withMasterOptions(
  product: ProductPublicDto,
): Promise<ProductPublicDto> {
  if (product.productType !== "custom" || product.optionGroups.length > 0)
    return product;
  const db = erp();
  const { data: attrs, error } = await db
    .from("product_attributes")
    .select(
      "id, attribute_key, label_json, input_type, is_required, sort_order",
    )
    .eq("product_id", product.id)
    .eq("is_active", true)
    .order("sort_order");
  if (error) throw new Error(error.message);
  const attributeIds = (attrs ?? []).map((row) => row.id as string);
  const options = attributeIds.length
    ? await eachPage<{
        id: string;
        attribute_id: string;
        option_code: string;
        label_json: { th?: string } | null;
        sort_order: number;
      }>((from) =>
        db
          .from("product_attribute_options")
          .select("id, attribute_id, option_code, label_json, sort_order")
          .in("attribute_id", attributeIds)
          .eq("is_active", true)
          .order("sort_order")
          .range(from, from + PAGE - 1),
      )
    : [];
  const optionIds = options.map((option) => option.id);
  const swatchByOption = new Map<string, MediaRef>();
  if (optionIds.length) {
    try {
      const layers = await eachPage<{
        attribute_option_id: string;
        storage_bucket: string;
        storage_path: string;
        sort_order: number;
      }>((from) =>
        db
          .from("product_visual_layers")
          .select(
            "attribute_option_id, storage_bucket, storage_path, sort_order",
          )
          .in("attribute_option_id", optionIds)
          .eq("is_active", true)
          .eq("layer_kind", "swatch_texture")
          .range(from, from + PAGE - 1),
      );
      for (const layer of layers) {
        const next: MediaRef = {
          bucket: layer.storage_bucket,
          path: layer.storage_path,
          rank: 1,
          sort: layer.sort_order ?? 0,
        };
        swatchByOption.set(
          layer.attribute_option_id,
          preferMedia(swatchByOption.get(layer.attribute_option_id), next),
        );
      }
    } catch (error) {
      console.error("option swatches skipped", error);
    }
  }
  const swatchUrls = await signMedia([...swatchByOption.values()]).catch(
    () => new Map<string, string>(),
  );
  const byAttr = new Map<string, typeof options>();
  for (const option of options) {
    const list = byAttr.get(option.attribute_id) ?? [];
    list.push(option);
    byAttr.set(option.attribute_id, list);
  }
  const groups: ProductOptionGroupDto[] = [];
  for (const attr of attrs ?? []) {
    const input = String(attr.input_type);
    if (input === "number") {
      groups.push({
        groupKey: String(attr.attribute_key),
        groupLabel: thaiName(attr.label_json, String(attr.attribute_key)),
        required: Boolean(attr.is_required),
        choices: [],
      });
      continue;
    }
    if (input !== "select") continue;
    const choices = (byAttr.get(attr.id as string) ?? [])
      .slice(0, 80)
      .map((option) => {
        const swatch = swatchByOption.get(option.id);
        return {
          id: option.id,
          key: option.option_code,
          label: choiceLabel(option.label_json, option.option_code),
          priceDelta: 0,
          imageUrl: swatch ? swatchUrls.get(mediaKey(swatch)) : undefined,
        };
      });
    if (!choices.length) continue;
    groups.push({
      groupKey: String(attr.attribute_key),
      groupLabel: thaiName(attr.label_json, String(attr.attribute_key)),
      required: Boolean(attr.is_required),
      choices,
    });
  }
  const swatch = groups
    .flatMap((group) => group.choices)
    .find((choice) => choice.imageUrl)?.imageUrl;
  return {
    ...product,
    imageUrl: product.imageUrl ?? swatch ?? null,
    optionGroups: groups,
    smartMatch: await loadSmartMatch(product.id, groups),
  };
}

const SMART_MATCH_FIELDS: Array<[string, string[]]> = [
  ["tape_option_id", ["tape_type", "tape_color"]],
  ["ladder_option_id", ["ladder_type", "ladder_color"]],
  ["chain_option_id", ["chain_type", "chain_color"]],
  ["cord_option_id", ["cord_color"]],
  ["rail_option_id", ["rail_type", "rail_color"]],
  ["valance_type_option_id", ["valance_type"]],
  ["valance_color_option_id", ["valance_color"]],
  ["motor_option_id", ["motor_addon"]],
  ["remote_option_id", ["remote_channel"]],
  ["control_side_option_id", ["control_side"]],
];

const FINISH_KEYS = ["wood_color", "alum_color"] as const;

async function loadSmartMatch(
  productId: string,
  groups: ProductOptionGroupDto[],
): Promise<ProductPublicDto["smartMatch"]> {
  const primaryKey = FINISH_KEYS.find((key) =>
    groups.some((group) => group.groupKey === key),
  );
  if (!primaryKey) return null;
  const byId = new Map<string, { groupKey: string; key: string }>();
  for (const group of groups) {
    for (const choice of group.choices) {
      if (choice.id)
        byId.set(choice.id, { groupKey: group.groupKey, key: choice.key });
    }
  }
  const byFinish: Record<string, Record<string, string>> = {};
  try {
    const rows = await eachPage<Record<string, string | null>>((from) =>
      erp()
        .from("product_option_smart_matches")
        .select(
          "wood_option_id, tape_option_id, ladder_option_id, chain_option_id, cord_option_id, rail_option_id, valance_type_option_id, valance_color_option_id, motor_option_id, remote_option_id, control_side_option_id",
        )
        .eq("product_id", productId)
        .eq("is_active", true)
        .range(from, from + PAGE - 1),
    );
    for (const row of rows) {
      const finish = row.wood_option_id
        ? byId.get(row.wood_option_id)
        : undefined;
      if (!finish || finish.groupKey !== primaryKey) continue;
      const applied: Record<string, string> = {};
      for (const [field, keys] of SMART_MATCH_FIELDS) {
        const optionId = row[field];
        if (!optionId) continue;
        const target = byId.get(optionId);
        if (!target || !keys.includes(target.groupKey)) continue;
        applied[target.groupKey] = target.key;
      }
      if (Object.keys(applied).length) byFinish[finish.key] = applied;
    }
  } catch (error) {
    console.error("smart match skipped", error);
  }
  if (!Object.keys(byFinish).length) return null;
  return { primaryKey, byFinish };
}

/** Local cart rows point at wpall_retail.products. Keep one shadow row per master SKU. */
export async function ensureShopProduct(
  shop: SupabaseClient,
  product: ProductPublicDto,
): Promise<void> {
  const payload = {
    id: product.id,
    slug: `erp-${product.slug}`.slice(0, 120),
    sku: product.sku,
    name: product.name.slice(0, 200),
    description: product.description,
    product_type: product.productType,
    retail_price: product.retailPrice,
    dealer_price:
      product.dealerPrice != null && product.dealerPrice > 0
        ? product.dealerPrice
        : product.retailPrice,
    cost_price: 0,
    unit: product.unit ?? "ชิ้น",
    stock_qty: 0,
    min_order_qty: 1,
    attributes: product.attributes ?? {},
    tags: product.productType === "custom" ? ["custom", "master"] : ["master"],
    gallery: [],
    is_active: true,
    is_featured: product.isFeatured,
    sort_order: 0,
    metadata: { source: "master", master_product_id: product.id },
    order_step: 1,
    pack_size: 1,
    erp_product_id: product.id,
  };
  const { error } = await shop
    .from("products")
    .upsert(payload, { onConflict: "id" });
  if (error) throw new Error(error.message);
}
