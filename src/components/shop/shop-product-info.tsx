import { variantAxes } from "@/lib/product-family";
import { productAvailabilityLabel } from "@/components/shop/shop-product-card";
import type { ProductPublicDto } from "@/types/api/products";

const LABELS: Record<string, string> = {
  material: "วัสดุ",
  product_size: "ขนาดสินค้า",
  weight: "น้ำหนัก",
  pack: "บรรจุ",
  fire_rating: "กันลามไฟ",
  color: "สี",
  size: "ขนาด",
  finish: "พื้นผิว",
  fabric: "เนื้อผ้า",
  origin: "แหล่งผลิต",
  brand: "แบรนด์",
  warranty: "การรับประกัน",
};

const FIRE: Record<string, string> = {
  A1: "A1 ไม่ลามไฟ",
  A2: "A2 แทบไม่ลามไฟ",
  B: "B ลามไฟได้ยาก",
  C: "C ลามไฟปานกลาง",
  D: "D ลามไฟได้",
  E: "E ลามไฟง่าย",
  F: "F ยังไม่จัดชั้น",
};

const HIDDEN = new Set(["source", "configurator"]);

function labelFor(key: string): string {
  return LABELS[key] ?? key.replace(/_/g, " ");
}

function valueFor(key: string, value: unknown): string {
  if (key === "fire_rating" && typeof value === "string" && FIRE[value]) return FIRE[value];
  if (typeof value === "boolean") return value ? "ใช่" : "ไม่";
  if (Array.isArray(value)) return value.map(String).join(", ");
  if (value && typeof value === "object") return "";
  return String(value);
}

function attrText(product: ProductPublicDto, key: string): string | null {
  const value = product.attributes?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function describe(product: ProductPublicDto): string {
  const written = product.description?.trim();
  if (written) return written;
  const axes = variantAxes(product.name);
  const intro = product.categoryName
    ? `${product.name} เป็นสินค้าในหมวด${product.categoryName}`
    : product.name;
  const details = [
    attrText(product, "material") ? `วัสดุ ${attrText(product, "material")}` : null,
    attrText(product, "product_size") ? `ขนาด ${attrText(product, "product_size")}` : axes.size ? `ขนาด ${axes.size}` : null,
    axes.color ? axes.color : null,
    attrText(product, "pack") ? `บรรจุ ${attrText(product, "pack")}` : null,
    `ขายเป็น${product.unit ?? "ชิ้น"}`,
    product.moq > 1 ? `สั่งขั้นต่ำ ${product.moq} ${product.unit ?? "ชิ้น"}` : null,
  ].filter(Boolean);
  return `${intro} ${details.join(" ")}`;
}

export function ShopProductInfo({ product }: { product: ProductPublicDto }) {
  const axes = variantAxes(product.name);
  const unit = product.unit ?? "ชิ้น";
  const items: Array<{ label: string; value: string }> = [
    { label: "รหัสสินค้า", value: product.sku },
    ...(product.categoryName ? [{ label: "หมวด", value: product.categoryName }] : []),
    ...(axes.color ? [{ label: "สี", value: axes.color }] : []),
    ...(axes.size ? [{ label: "ขนาดที่ระบุ", value: axes.size }] : []),
    { label: "หน่วย", value: unit },
    { label: "สั่งขั้นต่ำ", value: `${product.moq} ${unit}` },
    {
      label: "สถานะ",
      value:
        product.productType === "standard" && product.stock > 0
          ? `พร้อมส่ง · ${product.stock.toLocaleString()} ${unit}`
          : productAvailabilityLabel(product),
    },
    ...(product.leadTimeDays != null
      ? [{ label: "ระยะผลิต", value: `${product.leadTimeDays} วัน` }]
      : []),
  ];

  if (product.attributes) {
    for (const [key, raw] of Object.entries(product.attributes)) {
      if (HIDDEN.has(key) || raw == null || raw === "") continue;
      const value = valueFor(key, raw);
      if (!value) continue;
      items.push({ label: labelFor(key), value });
    }
  }

  return (
    <section aria-labelledby="product-info-title" className="mt-12 grid items-start gap-4 lg:grid-cols-12">
      <article className="rounded-[28px] bg-white p-6 shadow-[0_16px_40px_rgba(15,23,42,0.06)] ring-1 ring-black/5 lg:col-span-5">
        <h2 id="product-info-title" className="text-sm font-medium text-primary">
          คำอธิบาย
        </h2>
        <p className="mt-3 text-base leading-8 whitespace-pre-line text-pretty text-foreground/90">
          {describe(product)}
        </p>
      </article>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-7">
        {items.map((item) => (
          <div
            key={item.label}
            className="min-h-20 rounded-2xl bg-white px-4 py-3 shadow-[0_16px_40px_rgba(15,23,42,0.06)] ring-1 ring-black/5"
          >
            <dt className="text-xs text-muted-foreground">{item.label}</dt>
            <dd className="mt-1 text-sm leading-6 font-medium break-words text-foreground">{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
