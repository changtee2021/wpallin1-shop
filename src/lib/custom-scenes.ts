import type { ProductPublicDto } from "@/types/api/products";

export type CustomScene = {
  src: string;
  place: string;
};

/** Interior photographs keyed by made-to-order SKU. */
const BY_SKU: Record<string, CustomScene> = {
  "WSC-SF-ROLLER": {
    src: "/assets/wsc/showcase/living-dual-roller.jpg",
    place: "ห้องนั่งเล่น หน้าต่างบานใหญ่",
  },
  "WSC-SF-BLIND-ROMAN": {
    src: "/assets/wsc/showcase/roman-dining.jpg",
    place: "มุมรับประทานอาหาร",
  },
  "WSC-SF-BLIND-VERT": {
    src: "/assets/wsc/showcase/vertical-living.jpg",
    place: "ประตูกระจกบานเลื่อน",
  },
  "WSC-SF-BLIND-WOOD": {
    src: "/assets/wsc/wsc-promo-wood.jpg",
    place: "แสงบ่ายผ่านมู่ลี่ไม้",
  },
  "1099000000186": {
    src: "/assets/wsc/interiors/wood-blind-bedroom.jpg",
    place: "ห้องนอนโทนอบอุ่น",
  },
  "WSC-SF-BLIND-ALUM": {
    src: "/assets/wsc/interiors/aluminum-blind-study.jpg",
    place: "ห้องทำงานเส้นสายเรียบ",
  },
  "CTM-SF-SEWING": {
    src: "/assets/wsc/interiors/sewn-curtain-living.jpg",
    place: "ผ้าม่านเย็บจับจีบ",
  },
};

const BY_NAME: Array<{ match: string; scene: CustomScene }> = [
  { match: "เย็บ", scene: BY_SKU["CTM-SF-SEWING"] },
  { match: "โรมัน", scene: BY_SKU["WSC-SF-BLIND-ROMAN"] },
  { match: "ปรับแสง", scene: BY_SKU["WSC-SF-BLIND-VERT"] },
  { match: "ม้วน", scene: BY_SKU["WSC-SF-ROLLER"] },
  { match: "อลูมิเนียม", scene: BY_SKU["WSC-SF-BLIND-ALUM"] },
  { match: "ไม้", scene: BY_SKU["WSC-SF-BLIND-WOOD"] },
];

export const CUSTOM_SCENE_ORDER = [
  "WSC-SF-ROLLER",
  "WSC-SF-BLIND-ROMAN",
  "WSC-SF-BLIND-VERT",
  "WSC-SF-BLIND-WOOD",
  "WSC-SF-BLIND-ALUM",
  "CTM-SF-SEWING",
];

export function customSceneFor(product: Pick<ProductPublicDto, "sku" | "name">): CustomScene | null {
  const known = BY_SKU[product.sku];
  if (known) return known;
  const named = BY_NAME.find((item) => product.name.includes(item.match));
  return named?.scene ?? null;
}

export function customSceneSrc(sku: string): string | null {
  return BY_SKU[sku]?.src ?? null;
}
