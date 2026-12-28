import { useEffect, useState, type ReactNode } from "react";

import { ShopBlindPreview, shopHasBlindPreview } from "@/components/shop/preview/shop-blind-preview";
import { isSewingShopSku } from "@/components/shop/preview/sewing-curtain";
import { SewingCustomConfigurator } from "@/components/shop/sewing-configurator";
import { ShopOptionDropdown } from "@/components/shop/shop-option-dropdown";
import { ProductImage } from "@/components/storefront/product-image";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  syncDoubleRollFabric,
  visibleOptionGroups,
  type ProductOptionGroupDto,
  type SelectedProductOptions,
} from "@/domain/product-options";
import type { ProductPublicDto } from "@/types/api/products";

const SIZE_KEYS = new Set(["width", "height", "width_mm", "height_mm", "width_cm", "height_cm"]);
const COLOR_KEYS = new Set([
  "color",
  "wood_color",
  "alum_color",
  "fabric_type",
  "fabric_color",
  "fold_style",
  "vane_color",
  "vane_width",
  "structure_type",
  "tape_type",
  "tape_color",
  "ladder_type",
  "ladder_color",
  "slat_width",
]);
const CONTROL_KEYS = new Set([
  "control_type",
  "pull_type",
  "pull_color",
  "chain_type",
  "chain_color",
  "hardware_color",
  "chain_finish",
  "chain_weight",
  "cord_color",
  "chain_height_cm",
  "control_side",
  "mount_type",
  "rail_color",
  "track_color",
  "rod_color",
]);

type Section = { step: number; title: string; groups: ProductOptionGroupDto[] };

function sectionsFor(groups: ProductOptionGroupDto[]): Section[] {
  const size: ProductOptionGroupDto[] = [];
  const color: ProductOptionGroupDto[] = [];
  const control: ProductOptionGroupDto[] = [];
  const extra: ProductOptionGroupDto[] = [];
  for (const group of groups) {
    if (group.choices.length === 0 && SIZE_KEYS.has(group.groupKey)) size.push(group);
    else if (COLOR_KEYS.has(group.groupKey)) color.push(group);
    else if (CONTROL_KEYS.has(group.groupKey) || group.choices.length === 0) control.push(group);
    else extra.push(group);
  }
  return [
    { step: 1, title: "ขนาด", groups: size },
    { step: 2, title: "สีและผ้า", groups: color },
    { step: 3, title: "ระบบควบคุม", groups: control },
    { step: 4, title: "เพิ่มเติม", groups: extra },
  ].filter((section) => section.groups.length > 0);
}

export function WpCustomConfigurator(props: {
  product: ProductPublicDto;
  selected: SelectedProductOptions;
  onChange: (next: SelectedProductOptions) => void;
  price: ReactNode;
  quantity: ReactNode;
  actions: ReactNode;
}) {
  if (isSewingShopSku(props.product.sku)) return <SewingCustomConfigurator {...props} />;
  return <MeasuredCustomConfigurator {...props} />;
}

function MeasuredCustomConfigurator({
  product,
  selected,
  onChange,
  price,
  quantity,
  actions,
}: {
  product: ProductPublicDto;
  selected: SelectedProductOptions;
  onChange: (next: SelectedProductOptions) => void;
  price: ReactNode;
  quantity: ReactNode;
  actions: ReactNode;
}) {
  const match = product.smartMatch;
  const sections = sectionsFor(visibleOptionGroups(product.optionGroups, selected));
  const [locks, setLocks] = useState<Record<string, boolean>>({});
  const finishKey = match ? selected[match.primaryKey] : undefined;
  const applied = finishKey && match ? match.byFinish[finishKey] : undefined;

  useEffect(() => {
    if (!applied) return;
    let next = selected;
    let changed = false;
    for (const [groupKey, choiceKey] of Object.entries(applied)) {
      if (locks[groupKey] === false) continue;
      if (next[groupKey] === choiceKey) continue;
      next = { ...next, [groupKey]: choiceKey };
      changed = true;
    }
    if (changed) onChange(syncDoubleRollFabric(next));
  }, [applied, locks, onChange, selected]);

  const width = selected.width ?? selected.width_mm ?? selected.width_cm ?? "";
  const height = selected.height ?? selected.height_mm ?? selected.height_cm ?? "";
  const photo = Boolean(product.imageUrl && !product.imageUrl.endsWith(".svg"));

  return (
    <div className="grid items-start gap-5 md:grid-cols-2 lg:gap-7 xl:grid-cols-[1.05fr_0.95fr]">
      <aside className="overflow-hidden rounded-3xl bg-white ring-1 ring-black/5 md:sticky md:top-24 md:self-start">
        {shopHasBlindPreview(product) ? (
          <ShopBlindPreview product={product} selected={selected} />
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 px-4 pt-4">
              <p className="text-sm font-semibold">ตัวอย่างสินค้า</p>
              {width || height ? (
                <p className="text-xs text-muted-foreground tabular-nums">
                  {width || "—"} × {height || "—"}
                </p>
              ) : null}
            </div>
            <div className="relative m-3 aspect-[4/5] overflow-hidden rounded-2xl bg-background">
              {photo ? (
                <img src={product.imageUrl ?? ""} alt="" className="h-full w-full object-cover" />
              ) : (
                <ProductImage src={product.imageUrl} alt="" imgClassName="object-contain p-6 opacity-80" />
              )}
            </div>
          </>
        )}
      </aside>

      <div className="min-w-0 space-y-4 rounded-[2rem] bg-muted/50 p-3 sm:p-4">
        <div className="px-1 pt-1">
          <p className="brand-kicker text-primary">สั่งทำตามขนาด</p>
          <h1 className="mt-2 text-[clamp(1.75rem,4vw,2.5rem)] leading-tight font-medium tracking-tight text-balance">
            {product.name}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{product.sku}</p>
          <div className="mt-4">{price}</div>
        </div>

        {sections.map((section) => (
          <section key={section.title} className="space-y-4 rounded-3xl bg-background p-4 shadow-sm ring-1 ring-black/5 sm:p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary text-xs font-bold text-primary-foreground">
                {section.step}
              </span>
              <h2 className="text-base font-semibold">{section.title}</h2>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {section.groups.map((group) => (
                <OptionField
                  key={group.groupKey}
                  group={group}
                  value={selected[group.groupKey] ?? ""}
                  smartLocked={Boolean(applied?.[group.groupKey]) && locks[group.groupKey] !== false}
                  smartAvailable={Boolean(applied?.[group.groupKey])}
                  onToggleSmart={() =>
                    setLocks((prev) => ({
                      ...prev,
                      [group.groupKey]: prev[group.groupKey] === false,
                    }))
                  }
                  onChange={(choiceKey) => {
                    if (applied?.[group.groupKey]) {
                      setLocks((prev) => ({ ...prev, [group.groupKey]: false }));
                    }
                    onChange(
                      syncDoubleRollFabric({
                        ...selected,
                        [group.groupKey]: choiceKey,
                      }),
                    );
                  }}
                />
              ))}
            </div>
          </section>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-4 px-1">
          {quantity}
        </div>
        <div className="hidden flex-wrap gap-3 md:flex">{actions}</div>
      </div>
    </div>
  );
}

function OptionField({
  group,
  value,
  smartLocked,
  smartAvailable,
  onToggleSmart,
  onChange,
}: {
  group: ProductOptionGroupDto;
  value: string;
  smartLocked: boolean;
  smartAvailable: boolean;
  onToggleSmart: () => void;
  onChange: (key: string) => void;
}) {
  if (group.choices.length === 0) {
    return (
      <div className="min-w-0">
        <Label htmlFor={`opt-${group.groupKey}`} className="mb-2 text-sm">
          {group.groupKey === "width_mm"
            ? "ความกว้าง (ซม.)"
            : group.groupKey === "height_mm"
              ? "ความสูง (ซม.)"
              : group.groupLabel}
          {group.required ? " *" : ""}
        </Label>
        <Input
          id={`opt-${group.groupKey}`}
          inputMode="decimal"
          placeholder={group.groupKey.endsWith("_mm") ? "เช่น 120" : undefined}
          className="min-h-11 text-base md:text-sm"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    );
  }

  return (
    <ShopOptionDropdown
      group={group}
      value={value}
      onChange={onChange}
      smartMatchLocked={smartLocked}
      smartMatchEnabled={smartAvailable}
      onToggleSmartMatchLock={smartAvailable ? onToggleSmart : undefined}
    />
  );
}
