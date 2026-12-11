/**
 * Shop-facing sewing curtain choices.
 * Names, openings, and size limits match the Changtee sewing BOM
 * in wp-enterprise `sewingCurtainBom.ts`. Cut size, panel count, and
 * fabric length stay off this screen — production calculates those.
 */

export const SEWING_SHOP_SKU = "CTM-SF-SEWING";

export const OPEN_ONE = "เปิด 1 ด้าน";
export const OPEN_CENTER = "แยกกลาง";

const LIMITS = {
  widthMinCm: 80,
  widthMaxCm: 1000,
  waveWidthMaxCm: 1200,
  heightMinCm: 50,
  heightMax280: 260,
  heightMax320: 290,
} as const;

export type SewingRule = "roman" | "wave" | "opening" | "hook" | "hospital";
export type SewingOpening = "one" | "center";
export type SewingFabricWidth = 280 | 320;
export type SewingRing = "white" | "black" | "teak" | "oak";
export type SewingDrawKind = "roman" | "wave" | "lock" | "hook" | "eyelet" | "hospital";

export interface SewingCurtainType {
  id: string;
  name: string;
  rule: SewingRule;
  pitch?: string;
}

export const SEWING_CURTAIN_TYPES: readonly SewingCurtainType[] = [
  { id: "roman", name: "ม่านพับ", rule: "roman" },
  { id: "wave105", name: "ม่านลอน 10.5", rule: "wave", pitch: "10.5" },
  { id: "wave125", name: "ม่านลอน 12.5", rule: "wave", pitch: "12.5" },
  { id: "wave145", name: "ม่านลอน 14.5", rule: "wave", pitch: "14.5" },
  { id: "wave16", name: "ม่านลอน 16", rule: "wave", pitch: "16" },
  { id: "lock", name: "ม่านล็อคลอน", rule: "opening" },
  { id: "hook-short", name: "ม่านจีบตะขอสั้น", rule: "hook" },
  { id: "hook-long", name: "ม่านจีบตะขอยาว", rule: "hook" },
  { id: "eyelet-white", name: "ม่านตาไก่ขาว", rule: "opening" },
  { id: "eyelet-black", name: "ม่านตาไก่ดำ", rule: "opening" },
  { id: "eyelet-teak", name: "ม่านตาไก่สักทอง", rule: "opening" },
  { id: "eyelet-oak", name: "ม่านตาไก่โอ้คแดง", rule: "opening" },
  { id: "eyelet-hospital", name: "ม่านตาไก่โรงพยาบาล", rule: "hospital" },
];

export const RING_COLOR: Record<SewingRing, string> = {
  white: "#f4f0e8",
  black: "#2a2a2a",
  teak: "#c6a15b",
  oak: "#a55232",
};

export interface SewingPickerOption {
  id: string;
  label: string;
  swatch?: string;
}

export interface SewingFamily {
  id: string;
  label: string;
  /** Shown only when this family has more than one variant. */
  detailLabel?: string;
  options: readonly SewingPickerOption[];
}

/** First dropdown is the family. Pitch, hook length, and ring color come next. */
export const SEWING_FAMILIES: readonly SewingFamily[] = [
  { id: "roman", label: "ม่านพับ", options: [{ id: "roman", label: "ม่านพับ" }] },
  {
    id: "wave",
    label: "ม่านลอน",
    detailLabel: "ระยะลอน",
    options: [
      { id: "wave105", label: "10.5" },
      { id: "wave125", label: "12.5" },
      { id: "wave145", label: "14.5" },
      { id: "wave16", label: "16" },
    ],
  },
  {
    id: "hook",
    label: "ม่านจีบตะขอ",
    detailLabel: "ความยาวตะขอ",
    options: [
      { id: "hook-short", label: "สั้น" },
      { id: "hook-long", label: "ยาว" },
    ],
  },
  { id: "lock", label: "ม่านล็อคลอน", options: [{ id: "lock", label: "ม่านล็อคลอน" }] },
  {
    id: "eyelet",
    label: "ม่านตาไก่",
    detailLabel: "สีตาไก่",
    options: [
      { id: "eyelet-white", label: "ขาว", swatch: RING_COLOR.white },
      { id: "eyelet-black", label: "ดำ", swatch: RING_COLOR.black },
      { id: "eyelet-teak", label: "สักทอง", swatch: RING_COLOR.teak },
      { id: "eyelet-oak", label: "โอ้คแดง", swatch: RING_COLOR.oak },
    ],
  },
  { id: "hospital", label: "ม่านโรงพยาบาล", options: [{ id: "eyelet-hospital", label: "ม่านโรงพยาบาล" }] },
];

const FAMILY_DEFAULT_ID: Record<string, string> = {
  roman: "roman",
  wave: "wave125",
  hook: "hook-short",
  lock: "lock",
  eyelet: "eyelet-white",
  hospital: "eyelet-hospital",
};

export interface SewingDrawSpec {
  kind: SewingDrawKind;
  pitch: number;
  hookDrop: "short" | "long";
  ring: SewingRing;
  opening: SewingOpening;
  typeName: string;
}

export interface SewingOrderLimits {
  widthMinCm: number;
  widthMaxCm: number;
  heightMinCm: number;
  heightMaxCm: number;
}

export function isSewingShopSku(sku: string | null | undefined): boolean {
  return (sku ?? "").toUpperCase() === SEWING_SHOP_SKU;
}

export function sewingFamilyOf(typeId: string): SewingFamily | null {
  return SEWING_FAMILIES.find((family) => family.options.some((option) => option.id === typeId)) ?? null;
}

export function sewingFamilyDefaultId(familyId: string): string {
  return FAMILY_DEFAULT_ID[familyId] ?? SEWING_FAMILIES[0]?.options[0]?.id ?? "wave125";
}

export function sewingTypeSwatch(typeId: string): string | undefined {
  for (const family of SEWING_FAMILIES) {
    const hit = family.options.find((option) => option.id === typeId);
    if (hit?.swatch) return hit.swatch;
  }
  return undefined;
}

export function sewingCurtainType(typeId: string): SewingCurtainType | null {
  return SEWING_CURTAIN_TYPES.find((row) => row.id === typeId) ?? null;
}

export function sewingTypeFromStored(value: string | undefined): SewingCurtainType | null {
  const text = value?.trim() ?? "";
  if (!text) return null;
  return SEWING_CURTAIN_TYPES.find((row) => row.id === text || row.name === text) ?? null;
}

export function sewingOpeningLocked(type: SewingCurtainType | null): boolean {
  return type?.rule === "roman" || type?.rule === "hospital";
}

export function sewingOpeningOf(style: string | undefined, locked: boolean): SewingOpening {
  if (locked) return "one";
  return style === OPEN_CENTER ? "center" : "one";
}

export function sewingDrawSpec(type: SewingCurtainType, opening: SewingOpening): SewingDrawSpec {
  const used = sewingOpeningLocked(type) ? "one" : opening;
  let kind: SewingDrawKind = "wave";
  if (type.rule === "roman") kind = "roman";
  else if (type.rule === "hospital") kind = "hospital";
  else if (type.rule === "hook") kind = "hook";
  else if (type.id === "lock") kind = "lock";
  else if (type.id.startsWith("eyelet")) kind = "eyelet";
  const ring: SewingRing =
    type.id === "eyelet-black"
      ? "black"
      : type.id === "eyelet-teak"
        ? "teak"
        : type.id === "eyelet-oak"
          ? "oak"
          : "white";
  return {
    kind,
    pitch: Number(type.pitch ?? "12.5"),
    hookDrop: type.id === "hook-long" ? "long" : "short",
    ring,
    opening: used,
    typeName: type.name,
  };
}

export function sewingOrderLimits(
  typeId: string,
  opening: SewingOpening,
  fabricWidth: SewingFabricWidth,
): SewingOrderLimits | null {
  const type = sewingCurtainType(typeId);
  if (!type) return null;
  const center = opening === "center" && type.rule !== "roman" && type.rule !== "hospital";
  const hook = type.rule === "hook";
  return {
    widthMinCm: hook && center ? 120 : LIMITS.widthMinCm,
    widthMaxCm: type.rule === "wave" || hook ? LIMITS.waveWidthMaxCm : LIMITS.widthMaxCm,
    heightMinCm: LIMITS.heightMinCm,
    heightMaxCm: hook ? fabricWidth : fabricWidth === 320 ? LIMITS.heightMax320 : LIMITS.heightMax280,
  };
}

export function sewingFormulaCaption(typeId: string): string {
  const type = sewingCurtainType(typeId);
  if (!type) return "";
  if (type.rule === "roman") return "พับขึ้นลงทั้งผืน กว้างสั่งได้ 80–1,000 ซม.";
  if (type.rule === "wave") return "ลอนตามระยะที่เลือก เปิดด้านเดียวหรือแยกกลาง กว้างได้ถึง 1,200 ซม.";
  if (type.rule === "hospital") return "รางเพดาน เปิดด้านเดียว กว้างสั่งได้ 80–1,000 ซม.";
  if (type.rule === "hook") return "จีบตะขอ แยกกลางเริ่มที่กว้าง 120 ซม. กว้างได้ถึง 1,200 ซม.";
  return "ตาไก่บนราว เปิดด้านเดียวหรือแยกกลาง กว้างสั่งได้ 80–1,000 ซม.";
}
