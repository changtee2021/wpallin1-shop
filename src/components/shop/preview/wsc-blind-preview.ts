import { solidColorFromOptionCode } from "./solid-swatch";
import { alumSlatColorFromCode, wscSwatchColorFromCode } from "./wsc-swatch-colors";

type LocalizedText = { th?: string; en?: string };

export interface ProductAttributeOption {
  id: string;
  option_code: string;
  label_json: LocalizedText;
}

export interface ProductAttributeDef {
  id: string;
  attribute_key: string;
  label_json: LocalizedText;
  input_type: "number" | "select" | "text" | "boolean";
  is_required: boolean;
  sort_order: number;
  options: ProductAttributeOption[];
}

function getLocalized(json: LocalizedText | null | undefined, lang: "th" | "en" = "th", fallback = ""): string {
  if (!json) return fallback;
  return json[lang] ?? json.th ?? fallback;
}

export type WscBlindStructure = "tape" | "ladder";
export type WscBlindPull = "chain" | "cord";
export type WscBlindSide = "left" | "right";
export type WscBlindValance =
  | "none"
  | "front"
  | "front_top"
  | "smooth"
  | "fabric_insert"
  | "square"
  | "wall_bracket";
export type WscFabricPattern = "mesh" | "tight" | "band" | "light";
export type WscBlindKind = "wood" | "aluminum" | "roller" | "vertical" | "roman";
export type WscRomanFold = "flat" | "relaxed" | "hobbled";

export interface WscBlindPreviewSpec {
  kind: WscBlindKind;
  widthCm: number | null;
  heightCm: number | null;
  chainHeightCm: number | null;
  /** Slat, vane or fabric color, depending on the kind. */
  materialColor: string;
  /** Cloth photo. The panel samples its colour; the dropdown still shows the photo. */
  materialTextureUrl: string | null;
  /** Fine weave drawn on the roller cloth. The tile stays a fixed size. */
  fabricPattern: WscFabricPattern;
  backFabricPattern: WscFabricPattern;
  /** Second cloth behind the front one. Off unless Double Roll is selected. */
  doubleRoll: boolean;
  backMaterialColor: string | null;
  backMaterialTextureUrl: string | null;
  /** Roller chain weight. Null keeps the older capsule used by other products. */
  chainWeightShape: "square" | "cylinder" | null;
  chainWeightColor: string | null;
  romanFold: WscRomanFold;
  vaneWidthMm: number;
  /** Slanted vertical track: blind height at the left and right ends. Null keeps a level track. */
  slantLeftCm: number | null;
  slantRightCm: number | null;
  structure: WscBlindStructure;
  structureColor: string;
  /** Ladder photo tiled on the cords. Tape stripes use structureColor instead. */
  structureTextureUrl: string | null;
  pull: WscBlindPull;
  pullColor: string;
  controlSide: WscBlindSide;
  /** Vertical vanes stack to one end, or part in the middle when the track opens center. */
  vaneStack: "left" | "right" | "center";
  railColor: string;
  valance: WscBlindValance;
  valanceColor: string;
  /** Rails on both sides of the cloth. Off leaves the sides open. */
  sideTrack: boolean;
  motor: boolean;
}

const WOOD_TONES = [
  "#f4e4c8",
  "#e6cfae",
  "#d4b896",
  "#c4a574",
  "#b08968",
  "#8d6e63",
  "#6d4c41",
  "#5d4037",
  "#4e342e",
  "#3e2723",
];

const DEFAULT_WOOD = "#c4a574";
const DEFAULT_TAPE = "#f5f0e8";
const DEFAULT_CHAIN = "#d6d3d1";

const ROLLER_WEIGHT: Record<string, { shape: "square" | "cylinder"; color: string }> = {
  clear: { shape: "square", color: "#e8eef2" },
  white: { shape: "cylinder", color: "#f4f4f2" },
  grey: { shape: "cylinder", color: "#6a6d6a" },
  black: { shape: "cylinder", color: "#1c1917" },
  cream: { shape: "cylinder", color: "#efe3a8" },
  brown: { shape: "cylinder", color: "#c56f28" },
  dark_brown: { shape: "cylinder", color: "#6a3d28" },
  gold: { shape: "cylinder", color: "#c4a15b" },
};

const KIND_BY_CATEGORY: Record<string, WscBlindKind> = {
  BLIND_WOOD: "wood",
  BLIND_ALUMINUM: "aluminum",
  CURTAIN_ROLLER: "roller",
  BLIND_VERTICAL: "vertical",
  BLIND_ROMAN: "roman",
};

const MATERIAL_KEYS: Record<WscBlindKind, string[]> = {
  wood: ["wood_color", "color"],
  aluminum: ["alum_color", "color"],
  roller: ["fabric_color", "color"],
  vertical: ["vane_color", "fabric_color", "color"],
  roman: ["fabric_color", "color"],
};

const DEFAULT_MATERIAL: Record<WscBlindKind, string> = {
  wood: DEFAULT_WOOD,
  aluminum: "#d4d7dc",
  roller: "#ebe5db",
  vertical: "#f1ece4",
  roman: "#e6d9c6",
};

const RAIL_KEYS: Record<WscBlindKind, string[]> = {
  wood: ["rail_color"],
  aluminum: ["rail_color"],
  roller: ["rail_color"],
  vertical: ["track_color", "rail_color"],
  roman: ["rod_color", "rail_color"],
};

/** Category code wins; the attribute set is the fallback for screens that only have defs. */
export function wscBlindKind(
  categoryCode: string | null | undefined,
  defs: ProductAttributeDef[],
): WscBlindKind {
  const byCode = categoryCode ? KIND_BY_CATEGORY[categoryCode] : undefined;
  if (byCode) return byCode;
  const keys = new Set(defs.map((def) => def.attribute_key));
  if (keys.has("vane_color") || keys.has("vane_width")) return "vertical";
  if (keys.has("fold_style")) return "roman";
  if (keys.has("alum_color")) return "aluminum";
  if (keys.has("fabric_color") || keys.has("fabric_type")) return "roller";
  return "wood";
}

export interface WscPreviewSliderConfig {
  label: string;
  ariaLabel: string;
  presets: readonly { value: number; label: string }[];
}

export interface WscPreviewControls {
  /** Drives open_pct. */
  tilt: WscPreviewSliderConfig | null;
  /** Drives lift_pct. */
  lift: WscPreviewSliderConfig | null;
}

const TILT_PRESETS = [
  { value: 0, label: "ปิด" },
  { value: 50, label: "ครึ่งหนึ่ง" },
  { value: 100, label: "เปิด" },
] as const;

const LIFT_PRESETS = [
  { value: 0, label: "ลงสุด" },
  { value: 50, label: "ครึ่งหนึ่ง" },
  { value: 100, label: "ขึ้นสุด" },
] as const;

export function wscPreviewControls(kind: WscBlindKind): WscPreviewControls {
  switch (kind) {
    case "roller":
      return {
        tilt: null,
        lift: { label: "ดึง", ariaLabel: "ม้วนม่านขึ้นลง", presets: LIFT_PRESETS },
      };
    case "roman":
      return {
        tilt: null,
        lift: { label: "ดึง", ariaLabel: "พับม่านขึ้นลง", presets: LIFT_PRESETS },
      };
    case "vertical":
      return {
        tilt: {
          label: "พลิกใบ",
          ariaLabel: "พลิกมุมใบม่าน",
          presets: [
            { value: 0, label: "ปิด" },
            { value: 50, label: "ครึ่งหนึ่ง" },
            { value: 100, label: "พลิกใบ" },
          ],
        },
        lift: {
          label: "เปิด",
          ariaLabel: "เปิดม่านโดยเก็บใบไปด้านข้าง",
          presets: [
            { value: 0, label: "กางสุด" },
            { value: 50, label: "ครึ่งหนึ่ง" },
            { value: 100, label: "เก็บสุด" },
          ],
        },
      };
    default:
      return {
        tilt: { label: "เปิด", ariaLabel: "ปรับมุมใบมู่ลี่", presets: TILT_PRESETS },
        lift: { label: "ดึง", ariaLabel: "ดึงมู่ลี่ขึ้นลง", presets: LIFT_PRESETS },
      };
  }
}

/** Chips under the preview: first matching key per group. */
export function wscPreviewSummaryGroups(
  kind: WscBlindKind,
): { label: string; keys: string[] }[] {
  switch (kind) {
    case "aluminum":
      return [
        { label: "สีใบ", keys: ["alum_color", "color"] },
        { label: "ขนาดใบ", keys: ["slat_width"] },
        { label: "สีราง", keys: ["rail_color"] },
      ];
    case "roller":
      return [
        { label: "ผ้า", keys: ["fabric_color", "color"] },
        { label: "ผ้าหลัง", keys: ["fabric_color_back"] },
        { label: "โซ่", keys: ["chain_finish"] },
        { label: "ถ่วงโซ่", keys: ["chain_weight"] },
        { label: "บังราง", keys: ["valance_insert_color", "valance_type"] },
        { label: "รางข้าง", keys: ["side_track"] },
      ];
    case "vertical":
      return [
        { label: "สีใบ", keys: ["vane_color", "fabric_color", "color"] },
        { label: "ขนาดใบ", keys: ["vane_width"] },
        { label: "สีราง", keys: ["track_color"] },
      ];
    case "roman":
      return [
        { label: "ผ้า", keys: ["fabric_type"] },
        { label: "สีผ้า", keys: ["fabric_color", "color"] },
        { label: "รูปแบบพับ", keys: ["fold_style"] },
      ];
    default:
      return [
        { label: "สีไม้", keys: ["wood_color", "color"] },
        { label: "รูปแบบ", keys: ["structure_type"] },
        { label: "สีอุปกรณ์", keys: ["tape_color", "ladder_color"] },
      ];
  }
}

function woodHex(code: string): string | null {
  const trimmed = code.trim();
  if (
    !/^(W\d{2}|WJB-\d{2}|WMP-\d{2})$/i.test(trimmed) &&
    !/ไม้/i.test(trimmed)
  ) {
    return null;
  }
  const n = parseInt(trimmed.replace(/\D/g, "") || "1", 10);
  return WOOD_TONES[Math.abs(n) % WOOD_TONES.length] ?? DEFAULT_WOOD;
}

function colorFrom(code: string, label: string, wood: boolean): string | null {
  const named = solidColorFromOptionCode(label) ?? solidColorFromOptionCode(code);
  if (named) return named;
  return (
    alumSlatColorFromCode(code) ??
    alumSlatColorFromCode(label) ??
    wscSwatchColorFromCode(code) ??
    (wood ? (woodHex(code) ?? woodHex(label)) : null) ??
    woodHex(code) ??
    woodHex(label)
  );
}

/** Color used on the preview and the option chip. Named finishes win over the code number. */
export function wscOptionPreviewColor(code: string, label = ""): string | null {
  return colorFrom(code, label, true);
}

function picked(
  defs: ProductAttributeDef[],
  selections: Record<string, string>,
  key: string,
) {
  const def = defs.find((row) => row.attribute_key === key);
  if (!def) return null;
  const id = selections[key];
  return def.options.find((option) => option.id === id) ?? null;
}

function pickedColor(
  defs: ProductAttributeDef[],
  selections: Record<string, string>,
  keys: string[],
  wood: boolean,
): string | null {
  for (const key of keys) {
    const option = picked(defs, selections, key);
    if (!option) continue;
    const color = colorFrom(
      option.option_code,
      getLocalized(option.label_json),
      wood,
    );
    if (color) return color;
  }
  return null;
}

function pickedSwatchColor(
  defs: ProductAttributeDef[],
  selections: Record<string, string>,
  keys: string[],
  colors: Record<string, string> | undefined,
): string | null {
  if (!colors) return null;
  for (const key of keys) {
    const option = picked(defs, selections, key);
    const hex = option ? colors[option.id] : undefined;
    if (hex && /^#[0-9a-fA-F]{6}$/.test(hex)) return hex;
  }
  return null;
}

function pickedTexture(
  defs: ProductAttributeDef[],
  selections: Record<string, string>,
  keys: string[],
  textureByOptionId: Record<string, string> | undefined,
): string | null {
  if (!textureByOptionId) return null;
  for (const key of keys) {
    const option = picked(defs, selections, key);
    const url = option ? textureByOptionId[option.id] : undefined;
    if (url) return url;
  }
  return null;
}

function pickedCode(
  defs: ProductAttributeDef[],
  selections: Record<string, string>,
  key: string,
): string | null {
  return picked(defs, selections, key)?.option_code ?? null;
}

function positiveCm(raw: string | number | null | undefined): number | null {
  const n = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Zebra pull. The first part of the chain slides the back cloth by one band
 * (open stripes → closed). The rest rolls the loop up.
 */
export function zebraPull(liftPct: number): { shiftBands: number; raise: number } {
  const lift = Math.min(1, Math.max(0, liftPct / 100));
  const closeAt = 0.28;
  if (lift <= closeAt) {
    return { shiftBands: lift / closeAt, raise: 0 };
  }
  return { shiftBands: 1, raise: (lift - closeAt) / (1 - closeAt) };
}

export function fabricPatternFromLabel(label: string): WscFabricPattern {
  const text = label.toLowerCase();
  if (text.includes("zebra")) return "band";
  if (text.includes("sunscreen")) return "mesh";
  if (text.includes("translucent")) return "light";
  return "tight";
}

function valanceOf(code: string | null): WscBlindValance {
  const value = (code ?? "").toLowerCase();
  if (!value || value === "none" || value === "off" || value === "open" || value === "rail") {
    return "none";
  }
  if (value === "smooth") return "smooth";
  if (value === "fabric_insert") return "fabric_insert";
  if (value === "square") return "square";
  if (value === "wall_bracket") return "wall_bracket";
  if (value.includes("top")) return "front_top";
  return "front";
}

function railFallback(kind: WscBlindKind, material: string): string {
  if (kind === "wood") return shadeHex(material, -28);
  if (kind === "aluminum") return shadeHex(material, -18);
  if (kind === "vertical") return "#f5f5f4";
  return "#e7e5e4";
}

function romanFoldOf(code: string | null): WscRomanFold {
  return code === "relaxed" || code === "hobbled" ? code : "flat";
}

function typedCm(raw: string | undefined): number | null {
  if (raw == null || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function vaneWidthOf(code: string | null): number {
  const n = Number.parseInt((code ?? "").replace(/\D/g, ""), 10);
  return Number.isFinite(n) && n >= 40 && n <= 200 ? n : 89;
}

export function buildWscBlindPreviewSpec(input: {
  defs: ProductAttributeDef[];
  selections: Record<string, string>;
  widthCm: string;
  heightCm: string;
  chainHeightCm?: number;
  categoryCode?: string | null;
  /** option id → uploaded swatch photo */
  textureByOptionId?: Record<string, string>;
  /** option id → colour sampled from the tape or wood photo, for the left preview only */
  swatchColorByOptionId?: Record<string, string>;
}): WscBlindPreviewSpec {
  const kind = wscBlindKind(input.categoryCode, input.defs);
  const structureCode = pickedCode(
    input.defs,
    input.selections,
    "structure_type",
  );
  const structure: WscBlindStructure =
    structureCode === "ladder" ? "ladder" : "tape";
  const pullCode = pickedCode(input.defs, input.selections, "pull_type");
  const pull: WscBlindPull = pullCode === "cord" ? "cord" : "chain";
  const sideCode = pickedCode(input.defs, input.selections, "control_side");
  const motorCode = pickedCode(input.defs, input.selections, "motor_addon");
  const sampledMaterial =
    kind === "wood"
      ? pickedSwatchColor(
          input.defs,
          input.selections,
          MATERIAL_KEYS.wood,
          input.swatchColorByOptionId,
        )
      : null;
  const material =
    sampledMaterial ??
    pickedColor(input.defs, input.selections, MATERIAL_KEYS[kind], kind === "wood") ??
    DEFAULT_MATERIAL[kind];
  const structureKeys =
    structure === "ladder"
      ? ["ladder_color", "ladder_type"]
      : ["tape_color", "tape_type"];
  const sampledStructure =
    kind === "wood" && structure === "tape"
      ? pickedSwatchColor(
          input.defs,
          input.selections,
          structureKeys,
          input.swatchColorByOptionId,
        )
      : null;
  const structureColor =
    sampledStructure ??
    pickedColor(input.defs, input.selections, structureKeys, false) ??
    (kind === "aluminum" ? shadeHex(material, -12) : DEFAULT_TAPE);
  const structureTextureUrl =
    kind === "wood" && structure === "ladder"
      ? pickedTexture(
          input.defs,
          input.selections,
          structureKeys,
          input.textureByOptionId,
        )
      : null;
  const hardwareCode =
    kind === "roller"
      ? pickedCode(input.defs, input.selections, "hardware_color")
      : null;
  const hardwareColor =
    hardwareCode === "black"
      ? "#1c1917"
      : hardwareCode === "white"
        ? "#f7f7f5"
        : null;
  const chainFinish =
    kind === "roller"
      ? pickedCode(input.defs, input.selections, "chain_finish")
      : null;
  const weightCode =
    kind === "roller"
      ? pickedCode(input.defs, input.selections, "chain_weight")
      : null;
  const weight = weightCode ? ROLLER_WEIGHT[weightCode] : undefined;
  const fabricLabel =
    kind === "roller"
      ? getLocalized(picked(input.defs, input.selections, "fabric_color")?.label_json)
      : "";
  const backLabel =
    kind === "roller"
      ? getLocalized(picked(input.defs, input.selections, "fabric_color_back")?.label_json)
      : "";
  const doubleRoll =
    kind === "roller" &&
    pickedCode(input.defs, input.selections, "double_roll") === "on";
  const sideTrack =
    kind === "roller" &&
    pickedCode(input.defs, input.selections, "side_track") === "on";
  const pullColor =
    kind === "roller"
      ? chainFinish === "stainless"
        ? "#c5ced6"
        : (hardwareColor ?? DEFAULT_CHAIN)
      : (pickedColor(
          input.defs,
          input.selections,
          pull === "cord" ? ["cord_color"] : ["chain_color"],
          false,
        ) ?? DEFAULT_CHAIN);
  const rail =
    hardwareColor ??
    pickedColor(input.defs, input.selections, RAIL_KEYS[kind], false) ??
    railFallback(kind, material);
  const valance = valanceOf(
    pickedCode(input.defs, input.selections, "valance_type"),
  );
  const insertColor =
    valance === "fabric_insert"
      ? pickedColor(input.defs, input.selections, ["valance_insert_color"], false)
      : null;
  const valanceColor =
    insertColor ??
    pickedColor(input.defs, input.selections, ["valance_color"], true) ??
    (kind === "wood" ? material : rail);

  return {
    kind,
    widthCm: positiveCm(input.widthCm),
    heightCm: positiveCm(input.heightCm),
    chainHeightCm: positiveCm(input.chainHeightCm),
    materialColor: material,
    materialTextureUrl:
      kind === "roller"
        ? pickedTexture(input.defs, input.selections, ["fabric_color"], input.textureByOptionId)
        : null,
    fabricPattern: fabricPatternFromLabel(fabricLabel),
    backFabricPattern: fabricPatternFromLabel(backLabel),
    doubleRoll,
    backMaterialColor: doubleRoll
      ? (pickedColor(input.defs, input.selections, ["fabric_color_back"], false) ?? "#f3efe8")
      : null,
    backMaterialTextureUrl: doubleRoll
      ? pickedTexture(
          input.defs,
          input.selections,
          ["fabric_color_back"],
          input.textureByOptionId,
        )
      : null,
    chainWeightShape: weight?.shape ?? (kind === "roller" ? "square" : null),
    chainWeightColor:
      weight?.color ??
      (kind === "roller"
        ? "#e8eef2"
        : kind === "aluminum"
          ? pickedColor(input.defs, input.selections, ["weight_color"], false)
          : null),
    romanFold: romanFoldOf(pickedCode(input.defs, input.selections, "fold_style")),
    vaneWidthMm: vaneWidthOf(pickedCode(input.defs, input.selections, "vane_width")),
    slantLeftCm:
      pickedCode(input.defs, input.selections, "track_shape") === "slanted"
        ? typedCm(input.selections.slant_left_cm)
        : null,
    slantRightCm:
      pickedCode(input.defs, input.selections, "track_shape") === "slanted"
        ? typedCm(input.selections.slant_right_cm)
        : null,
    structure,
    structureColor,
    structureTextureUrl,
    pull,
    pullColor,
    controlSide: sideCode === "left" ? "left" : "right",
    vaneStack:
      sideCode === "split_center" ? "center" : sideCode === "left" ? "left" : "right",
    railColor: rail,
    valance,
    valanceColor,
    sideTrack,
    motor: ["yes", "motor", "motorized"].includes(
      (motorCode ?? "").toLowerCase(),
    ),
  };
}

export function shadeHex(hex: string, amount: number): string {
  const raw = hex.replace("#", "");
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((char) => char + char)
          .join("")
      : raw;
  const num = Number.parseInt(full, 16);
  if (!Number.isFinite(num)) return hex;
  const clamp = (value: number) => Math.min(255, Math.max(0, value));
  const r = clamp((num >> 16) + amount);
  const g = clamp(((num >> 8) & 0xff) + amount);
  const b = clamp((num & 0xff) + amount);
  return `#${[r, g, b].map((part) => part.toString(16).padStart(2, "0")).join("")}`;
}
