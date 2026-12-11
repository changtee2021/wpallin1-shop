import type { ProductPublicDto, ProductVariantDto } from "@/types/api/products";

const COLOR = /สี[\u0E00-\u0E7Fa-zA-Z0-9./+-]+/g;
const SIZE = /\d+(?:[.,]\d+)?\s*(?:มม\.?|ซม\.?|mm|cm|นิ้ว|หลา|เมตร)/gi;
/** English finish word that follows a Thai สี… name, e.g. "White" or "Light grey". */
const EN_COLOR =
  /\b(?:light\s+gr[ae]y|thai\s+tea|dark\s+brown|white|cream|teak|oak|gr[ae]y|black|brown|silver|gold|beige|walnut|natural|ivory|red|blue|green|yellow|pink|purple|orange|bronze|chrome)\b/gi;

export function variantAxes(name: string): {
  color: string | null;
  size: string | null;
} {
  const colors = name.match(COLOR) ?? [];
  const sizes = name.match(SIZE) ?? [];
  return {
    color: colors[0] ?? null,
    size: sizes.length ? sizes.join(" · ") : null,
  };
}

/** Name with color and measurement tokens removed. Used as the family title. */
export function familyDisplayName(name: string): string {
  const hadColor = name.includes("สี");
  let text = name.replace(COLOR, " ").replace(SIZE, " ");
  if (hadColor) text = text.replace(EN_COLOR, " ");
  text = text
    .replace(/[()（）]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,])/g, "$1")
    .trim();
  return text || name;
}

export function familyKey(
  product: Pick<
    ProductPublicDto,
    "name" | "categorySlug" | "productType" | "id"
  >,
): string {
  if (product.productType === "custom") return `custom:${product.id}`;
  return `${product.categorySlug ?? ""}|${familyDisplayName(product.name).toLowerCase()}`;
}

function sizeRank(size: string | null): number {
  const match = size?.match(/\d+(?:[.,]\d+)?/);
  if (!match) return Number.POSITIVE_INFINITY;
  return Number(match[0].replace(",", "."));
}

export function sortVariants(
  variants: ProductVariantDto[],
): ProductVariantDto[] {
  return [...variants].sort((a, b) => {
    const size = sizeRank(a.size) - sizeRank(b.size);
    if (size !== 0) return size;
    return (a.color ?? "").localeCompare(b.color ?? "", "th");
  });
}

export function toVariant(product: ProductPublicDto): ProductVariantDto {
  const axes = variantAxes(product.name);
  return {
    id: product.id,
    slug: product.slug,
    sku: product.sku,
    name: product.name,
    retailPrice: product.retailPrice,
    dealerPrice: product.dealerPrice,
    imageUrl: product.imageUrl,
    color: axes.color,
    size: axes.size,
  };
}

function pickRepresentative(
  members: ProductPublicDto[],
  search?: string,
): ProductPublicDto {
  if (search) {
    const query = search.trim().toLowerCase();
    const exact = members.find((member) => member.sku.toLowerCase() === query);
    if (exact) return exact;
    const named = members.find((member) =>
      member.name.toLowerCase().includes(query),
    );
    if (named) return named;
  }
  const priced = members
    .filter((member) => member.retailPrice > 0)
    .sort((a, b) => a.retailPrice - b.retailPrice);
  return (
    priced.find((member) => member.imageUrl) ??
    priced[0] ??
    members.find((member) => member.imageUrl) ??
    members[0]
  );
}

/** One card per color/size family. Custom products stay on their own. */
export function collapseVariantFamilies(
  products: ProductPublicDto[],
  search?: string,
): ProductPublicDto[] {
  const groups = new Map<string, ProductPublicDto[]>();
  for (const product of products) {
    const key = familyKey(product);
    const list = groups.get(key);
    if (list) list.push(product);
    else groups.set(key, [product]);
  }

  return [...groups.values()].map((members) => {
    if (members.length === 1) return { ...members[0], variantCount: 1 };
    const lead = pickRepresentative(members, search);
    const prices = members
      .map((member) => member.retailPrice)
      .filter((price) => price > 0);
    const min = prices.length ? Math.min(...prices) : 0;
    const max = prices.length ? Math.max(...prices) : 0;
    const title = familyDisplayName(lead.name);
    return {
      ...lead,
      name: title,
      familyName: title,
      imageUrl:
        lead.imageUrl ??
        members.find((member) => member.imageUrl)?.imageUrl ??
        null,
      priceVaries:
        lead.retailPrice > 0 && lead.retailPrice === min && min !== max,
      variantCount: members.length,
    };
  });
}
