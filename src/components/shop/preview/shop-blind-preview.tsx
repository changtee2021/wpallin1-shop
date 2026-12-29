import { useEffect, useMemo, useState } from "react";

import type { ProductPublicDto } from "@/types/api/products";
import type { SelectedProductOptions } from "@/domain/product-options";
import { WscBlindSchematic } from "./schematic/WscBlindSchematic";
import { extractSwatchColor } from "./swatch-solid-color";
import {
  buildWscBlindPreviewSpec,
  wscPreviewControls,
  wscPreviewSummaryGroups,
  type ProductAttributeDef,
} from "./wsc-blind-preview";

const PREVIEW_COLOR_KEYS = new Set([
  "tape_color",
  "wood_color",
  "valance_color",
  "valance_insert_color",
  "ladder_color",
  "rail_color",
  "cord_color",
  "chain_color",
  "track_color",
  "rod_color",
  "alum_color",
  "fabric_color",
  "fabric_color_back",
  "vane_color",
  "weight_color",
  "color",
]);

const WSC_BLUE = "#2563eb";

const WIDTH_KEYS = ["width_cm", "width", "width_mm"];
const HEIGHT_KEYS = ["height_cm", "height", "height_mm"];

function categoryCode(sku: string): string | null {
  const code = sku.toUpperCase();
  if (code.includes("ROLLER")) return "CURTAIN_ROLLER";
  if (code.includes("ROMAN")) return "BLIND_ROMAN";
  if (code.includes("VERT")) return "BLIND_VERTICAL";
  if (code.includes("ALUM")) return "BLIND_ALUMINUM";
  if (code.includes("WOOD")) return "BLIND_WOOD";
  return null;
}

function defsFrom(product: ProductPublicDto): ProductAttributeDef[] {
  return product.optionGroups.map((group, index) => ({
    id: group.groupKey,
    attribute_key: group.groupKey,
    label_json: { th: group.groupLabel },
    input_type: group.choices.length > 0 ? "select" : "number",
    is_required: group.required,
    sort_order: index,
    options: group.choices.map((choice) => ({
      id: choice.key,
      option_code: choice.key,
      label_json: { th: choice.label },
    })),
  }));
}

function dimensionCm(product: ProductPublicDto, selected: SelectedProductOptions, keys: string[]): string {
  for (const key of keys) {
    const raw = selected[key]?.trim();
    if (!raw) continue;
    const amount = Number(raw);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const label = (product.optionGroups.find((group) => group.groupKey === key)?.groupLabel ?? key).toLowerCase();
    const millimeters = label.includes("มม") || label.includes("mm") || key.endsWith("_mm");
    return String(millimeters ? amount / 10 : amount);
  }
  return "";
}

function PreviewSlider({
  id,
  label,
  ariaLabel,
  value,
  presets,
  onChange,
}: {
  id: string;
  label: string;
  ariaLabel: string;
  value: number;
  presets: readonly { value: number; label: string }[];
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5 lg:flex-row lg:items-center lg:gap-3">
      <div className="flex min-w-0 items-center gap-2">
        <label htmlFor={id} className="w-8 shrink-0 text-xs font-semibold sm:text-sm">
          {label}
        </label>
        <input
          id={id}
          type="range"
          min={0}
          max={100}
          step={1}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className="h-8 min-w-0 flex-1 cursor-pointer touch-manipulation lg:h-3"
          style={{ accentColor: WSC_BLUE }}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={value}
          aria-label={ariaLabel}
        />
        <span className="w-10 shrink-0 text-right text-xs font-bold tabular-nums sm:text-sm">{value}%</span>
      </div>
      <div className="grid grid-cols-3 gap-1 lg:flex lg:shrink-0">
        {presets.map((preset) => {
          const active = value === preset.value;
          return (
            <button
              key={preset.value}
              type="button"
              aria-pressed={active}
              aria-label={preset.label}
              title={preset.label}
              onClick={() => onChange(preset.value)}
              className={`min-h-11 min-w-11 rounded-lg border px-1.5 text-[11px] font-semibold active:scale-[0.98] ${
                active ? "border-transparent text-white" : "border-border bg-background hover:bg-muted/50"
              }`}
              style={active ? { backgroundColor: WSC_BLUE } : undefined}
            >
              {preset.value}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function shopHasBlindPreview(product: ProductPublicDto): boolean {
  if (categoryCode(product.sku)) return true;
  const keys = new Set(product.optionGroups.map((group) => group.groupKey));
  return (
    keys.has("vane_color") ||
    keys.has("fold_style") ||
    keys.has("alum_color") ||
    keys.has("wood_color") ||
    keys.has("fabric_color")
  );
}

export function ShopBlindPreview({
  product,
  selected,
}: {
  product: ProductPublicDto;
  selected: SelectedProductOptions;
}) {
  const [openPct, setOpenPct] = useState(0);
  const [liftPct, setLiftPct] = useState(0);
  const [liftBackPct, setLiftBackPct] = useState(0);
  const defs = useMemo(() => defsFrom(product), [product]);
  const textures = useMemo(() => {
    const map: Record<string, string> = {};
    for (const group of product.optionGroups) {
      for (const choice of group.choices) {
        if (choice.imageUrl) map[choice.key] = choice.imageUrl;
      }
    }
    return map;
  }, [product]);
  const [sampledColors, setSampledColors] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    const jobs: Array<Promise<readonly [string, string | null]>> = [];
    for (const group of product.optionGroups) {
      if (!PREVIEW_COLOR_KEYS.has(group.groupKey)) continue;
      for (const choice of group.choices) {
        if (!choice.imageUrl) continue;
        jobs.push(
          extractSwatchColor(choice.imageUrl).then((hex) => [choice.key, hex] as const),
        );
      }
    }
    void Promise.all(jobs).then((entries) => {
      if (!live) return;
      const map: Record<string, string> = {};
      for (const [key, hex] of entries) {
        if (hex) map[key] = hex;
      }
      setSampledColors(map);
    });
    return () => {
      live = false;
    };
  }, [product]);
  const spec = buildWscBlindPreviewSpec({
    defs,
    selections: selected,
    widthCm: dimensionCm(product, selected, WIDTH_KEYS),
    heightCm: dimensionCm(product, selected, HEIGHT_KEYS),
    chainHeightCm: Number(selected.chain_height_cm) || undefined,
    categoryCode: categoryCode(product.sku),
    textureByOptionId: textures,
    swatchColorByOptionId: sampledColors,
  });
  const controls = wscPreviewControls(spec.kind);
  const chips = wscPreviewSummaryGroups(spec.kind)
    .map((group) => {
      if (
        group.keys.includes("fabric_color_back") &&
        selected.double_roll !== "on"
      )
        return null;
      for (const key of group.keys) {
        const choice = product.optionGroups
          .find((item) => item.groupKey === key)
          ?.choices.find((item) => item.key === selected[key]);
        if (choice) return `${group.label}: ${choice.label}`;
      }
      return null;
    })
    .filter((item): item is string => Boolean(item));

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-3">
      <p className="text-sm font-bold">ตัวอย่างสินค้า</p>
      <div className="relative aspect-[5/4] w-full overflow-hidden">
        <WscBlindSchematic
          spec={spec}
          openPct={openPct}
          liftPct={liftPct}
          liftBackPct={liftBackPct}
          className="absolute inset-0 h-full w-full"
        />
      </div>
      <div className="space-y-2">
        {controls.tilt ? (
          <PreviewSlider
            id="shop-tilt"
            label={controls.tilt.label}
            ariaLabel={controls.tilt.ariaLabel}
            value={openPct}
            presets={controls.tilt.presets}
            onChange={setOpenPct}
          />
        ) : null}
        {controls.lift ? (
          <PreviewSlider
            id="shop-lift"
            label={spec.doubleRoll ? "ดึงหน้า" : controls.lift.label}
            ariaLabel={controls.lift.ariaLabel}
            value={liftPct}
            presets={spec.fabricPattern === "band"
              ? [
                  { value: 0, label: "เปิด" },
                  { value: 28, label: "ปิด" },
                  { value: 100, label: "ขึ้นสุด" },
                ]
              : controls.lift.presets}
            onChange={setLiftPct}
          />
        ) : null}
        {spec.doubleRoll && controls.lift ? (
          <PreviewSlider
            id="shop-lift-back"
            label="ดึงหลัง"
            ariaLabel="ม้วนผ้าด้านหลัง"
            value={liftBackPct}
            presets={controls.lift.presets}
            onChange={setLiftBackPct}
          />
        ) : null}
        {chips.length > 0 ? (
          <div className="flex flex-wrap gap-1.5" aria-label="สรุปตัวเลือกพรีวิว">
            {chips.map((item) => (
              <span key={item} className="rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-semibold">
                {item}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
