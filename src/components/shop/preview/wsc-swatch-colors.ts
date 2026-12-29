/**
 * Aluminum slat faces sampled from the factory color sticks.
 * The number is the color. -C and -L of the same number share it.
 * 2902 has no sample yet.
 */
const ALUM_SLAT_COLORS: Record<string, string> = {
  "2300": "#F1F4F7",
  "2301": "#E5E0C2",
  "2302": "#B5C0C4",
  "2303": "#E7D4A8",
  "2306": "#7AACE4",
  "2308": "#8BB4C0",
  "2600": "#C0C4C8",
  "2601": "#C4CDD5",
  "2602": "#E3DCC6",
  "2901": "#C4C6C8",
  "2903": "#5BA394",
  "2906": "#C9A44A",
  "2907": "#C6A15A",
  "2911": "#E2D0A8",
  "6001": "#F0F1F0",
  "6003": "#E5E2D0",
  "6007": "#8FB3D2",
  "6010": "#AEB4BA",
  "7003": "#D6DADE",
  "7005": "#E3DDBE",
  "7006": "#E2A445",
  "7007": "#D4A3A3",
  "9003": "#D4D6D2",
  "9005": "#F2642C",
  "9006": "#F2C20A",
  "9007": "#9CC6E6",
  "9010": "#F4CFC4",
  "9011": "#E8E6DC",
  "9012": "#F3F5F3",
  "9015": "#161616",
  "9016": "#E7E2D2",
  "9017": "#3A3F44",
  "9018": "#C2C4C6",
  "9019": "#A6AAAE",
  "9020": "#8C9196",
  "9021": "#6B5642",
  "9022": "#0C4E40",
};

/** 2300-C / 2300-L → the sampled slat color, or null when that code has no sample. */
export function alumSlatColorFromCode(optionCode: string): string | null {
  const match = optionCode.trim().toUpperCase().match(/^(\d{4})(?:-[CL])?$/);
  if (!match) return null;
  return ALUM_SLAT_COLORS[match[1]!] ?? null;
}

/**
 * Bead-chain colors from the aluminum chain photo, left to right.
 * CH01 is the leftmost strand. Remap here when the factory order is confirmed.
 */
const CHAIN_COLORS: Record<string, string> = {
  "01": "#1A1C1E",
  "02": "#3A3D42",
  "03": "#8E9196",
  "04": "#D0CECC",
  "05": "#C4A888",
  "06": "#E6D8C4",
  "07": "#F2F1EE",
  "08": "#E7C8CC",
  "09": "#E36F22",
  "10": "#A8C4D4",
  "11": "#7EC4BE",
  "12": "#1E6866",
  "13": "#143C3A",
};

function chainColorFromCode(optionCode: string): string | null {
  const match = optionCode.trim().toUpperCase().match(/^CH(\d{2})$/);
  if (!match) return null;
  return CHAIN_COLORS[match[1]!] ?? null;
}

/**
 * Known preview colors from evidence, not from hashing the code.
 * CH01–CH13 come from the aluminum chain photo. T01 is white per the operator.
 * Other tape / ladder / cord / rail codes stay blank until a swatch or color name exists.
 */
export function wscSwatchColorFromCode(optionCode: string): string | null {
  if (!optionCode) return null;
  const chain = chainColorFromCode(optionCode);
  if (chain) return chain;
  if (optionCode.trim().toUpperCase() === "T01") return "#f7f7f5";
  return null;
}

export const MOUNT_TYPE_DESCRIPTIONS: Record<
  string,
  { summary: string; detail: string }
> = {
  inside_mount: {
    summary: "ขารุ่นมาตรฐาน",
    detail: "ติดผนัง — เหมาะกับงานทั่วไป ไม่เพิ่มค่าใช้จ่าย",
  },
  outside_mount: {
    summary: "ขากิ๊ฟในรางตัว L",
    detail: "ติดผนัง + ต่อขายื่น — ไม่เพิ่มค่าใช้จ่าย",
  },
  ceiling_mount: {
    summary: "ขาโยกล็อกในรางตัว L",
    detail: "ติดผนัง + ติดฝ้าเพดาน + ต่อขายื่น — ไม่เพิ่มค่าใช้จ่าย",
  },
};

export const MOUNT_TYPE_IMAGES: Record<string, string> = {
  inside_mount: "/assets/wsc/mount/inside_mount.svg",
  outside_mount: "/assets/wsc/mount/outside_mount.svg",
  ceiling_mount: "/assets/wsc/mount/ceiling_mount.svg",
};

export function mountTypeLookupCode(optionCode: string): string {
  return optionCode.trim().toLowerCase();
}

/** Catalog / customer label wins. Hardcoded diagram is last-resort image only. */
export function resolveMountTypeCardCopy(input: {
  optionCode: string;
  label: string;
}): { title: string; fallbackImageSrc: string | null } {
  const code = mountTypeLookupCode(input.optionCode);
  const meta = MOUNT_TYPE_DESCRIPTIONS[code];
  const title = input.label.trim() || meta?.summary || input.optionCode;
  return {
    title,
    fallbackImageSrc: MOUNT_TYPE_IMAGES[code] ?? null,
  };
}
