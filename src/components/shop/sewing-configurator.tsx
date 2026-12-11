import { ChevronDown } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SelectedProductOptions } from "@/domain/product-options";
import type { ProductPublicDto } from "@/types/api/products";

import { ShopSewingPreview } from "./preview/shop-sewing-preview";
import {
  OPEN_CENTER,
  OPEN_ONE,
  SEWING_FAMILIES,
  sewingCurtainType,
  sewingDrawSpec,
  sewingFamilyDefaultId,
  sewingFamilyOf,
  sewingFormulaCaption,
  sewingOpeningLocked,
  sewingOpeningOf,
  sewingOrderLimits,
  sewingTypeFromStored,
  sewingTypeSwatch,
  type SewingFabricWidth,
  type SewingOpening,
} from "./preview/sewing-curtain";

export function SewingCustomConfigurator({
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
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current) return;
    seeded.current = true;
    const type = sewingTypeFromStored(selected.sewing_type) ?? sewingCurtainType("wave125");
    if (!type) return;
    const locked = sewingOpeningLocked(type);
    const style = locked ? OPEN_ONE : selected.style === OPEN_CENTER ? OPEN_CENTER : OPEN_ONE;
    const fabricWidth = selected.fabric_width === "320" ? "320" : "280";
    if (selected.sewing_type === type.name && selected.style === style && selected.fabric_width === fabricWidth) {
      return;
    }
    onChange({
      ...selected,
      sewing_type: type.name,
      style,
      fabric_width: fabricWidth,
    });
  }, [onChange, selected]);

  const type = sewingTypeFromStored(selected.sewing_type) ?? sewingCurtainType("wave125");
  const locked = sewingOpeningLocked(type);
  const opening = sewingOpeningOf(selected.style, locked);
  const fabricWidth: SewingFabricWidth = selected.fabric_width === "320" ? 320 : 280;
  const widthCm = parseCm(selected.order_width_cm);
  const heightCm = parseCm(selected.order_height_cm);
  const limits = type ? sewingOrderLimits(type.id, opening, fabricWidth) : null;
  const widthOut =
    limits != null &&
    (selected.order_width_cm ?? "").trim() !== "" &&
    (widthCm < limits.widthMinCm || widthCm > limits.widthMaxCm);
  const heightOut =
    limits != null &&
    (selected.order_height_cm ?? "").trim() !== "" &&
    (heightCm < limits.heightMinCm || heightCm > limits.heightMaxCm);
  const draw = type ? sewingDrawSpec(type, opening) : null;

  function patch(next: Partial<SelectedProductOptions>) {
    onChange({ ...selected, ...next });
  }

  function chooseType(typeId: string) {
    const picked = sewingCurtainType(typeId);
    if (!picked) return;
    const nextLocked = sewingOpeningLocked(picked);
    patch({
      sewing_type: picked.name,
      style: nextLocked ? OPEN_ONE : opening === "center" ? OPEN_CENTER : OPEN_ONE,
    });
  }

  function chooseOpening(next: SewingOpening) {
    if (locked) return;
    patch({ style: next === "center" ? OPEN_CENTER : OPEN_ONE });
  }

  function chooseFamily(familyId: string) {
    const family = SEWING_FAMILIES.find((row) => row.id === familyId);
    if (!family) return;
    if (family.options.some((option) => option.id === type?.id)) return;
    chooseType(sewingFamilyDefaultId(family.id));
  }

  const family = type ? sewingFamilyOf(type.id) : null;
  const detail = family && family.options.length > 1 ? family : null;

  return (
    <div className="grid items-start gap-5 md:grid-cols-2 lg:gap-7 xl:grid-cols-[1.05fr_0.95fr]">
      <aside className="overflow-hidden rounded-3xl bg-white ring-1 ring-black/5 md:sticky md:top-24 md:self-start">
        {draw ? (
          <ShopSewingPreview
            draw={draw}
            widthCm={widthCm > 0 ? widthCm : null}
            heightCm={heightCm > 0 ? heightCm : null}
            fabricWidth={fabricWidth}
          />
        ) : null}
      </aside>

      <div className="min-w-0 space-y-4 rounded-[2rem] bg-muted/50 p-3 sm:p-4">
        <div className="px-1 pt-1">
          <p className="brand-kicker text-primary">สั่งทำตามขนาด</p>
          <h1 className="mt-2 text-2xl leading-tight font-medium tracking-tight text-balance sm:text-[clamp(1.75rem,4vw,2.5rem)]">
            {product.name}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{product.sku}</p>
        </div>

        <section className="space-y-4 rounded-3xl bg-background p-4 shadow-sm ring-1 ring-black/5 sm:p-5">
          <h2 className="text-base font-semibold">รายละเอียดม่าน</h2>
          <SewingSelect
            id="sewing-type"
            label="ประเภทม่าน"
            required
            value={family?.id ?? "wave"}
            onChange={chooseFamily}
          >
            {SEWING_FAMILIES.map((row) => (
              <option key={row.id} value={row.id}>
                {row.label}
              </option>
            ))}
          </SewingSelect>
          {detail ? (
            <SewingSelect
              id="sewing-detail"
              label={detail.detailLabel ?? "ตัวเลือก"}
              required
              value={type?.id ?? detail.options[0]?.id ?? ""}
              swatch={type ? sewingTypeSwatch(type.id) : undefined}
              onChange={chooseType}
            >
              {detail.options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </SewingSelect>
          ) : null}
          {type ? <p className="-mt-2 text-xs text-muted-foreground">{sewingFormulaCaption(type.id)}</p> : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SewingSelect
              id="sewing-opening"
              label="รูปแบบเปิด"
              required
              value={opening}
              disabled={locked}
              onChange={(next) => chooseOpening(next === "center" ? "center" : "one")}
            >
              <option value="one">{OPEN_ONE}</option>
              <option value="center" disabled={locked}>
                {OPEN_CENTER}
              </option>
            </SewingSelect>
            <SewingSelect
              id="sewing-fabric-width"
              label="หน้าผ้า"
              required
              value={String(fabricWidth)}
              onChange={(next) => patch({ fabric_width: next === "320" ? "320" : "280" })}
            >
              <option value="280">280 ซม.</option>
              <option value="320">320 ซม.</option>
            </SewingSelect>
          </div>
          {locked ? (
            <p className="-mt-2 text-xs text-muted-foreground">
              {type?.rule === "roman" ? "ม่านพับเป็นผืนเดียว ไม่แยกกลาง" : "ม่านโรงพยาบาลเปิดด้านเดียว"}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0">
              <Label htmlFor="sewing-width" className="mb-2 text-sm">
                กว้างสั่ง (ซม.) *
              </Label>
              <Input
                id="sewing-width"
                inputMode="decimal"
                placeholder={limits ? `${limits.widthMinCm}–${limits.widthMaxCm}` : "เช่น 200"}
                className={`min-h-11 text-base md:text-sm ${widthOut ? "border-red-600 text-red-700" : ""}`}
                value={selected.order_width_cm ?? ""}
                aria-invalid={widthOut || undefined}
                onChange={(event) => patch({ order_width_cm: event.target.value })}
              />
              {widthOut && limits ? (
                <p className="mt-1 text-sm font-semibold text-red-700">
                  กว้างสั่งได้ตั้งแต่ {limits.widthMinCm} ถึง {limits.widthMaxCm} ซม.
                </p>
              ) : null}
            </div>
            <div className="min-w-0">
              <Label htmlFor="sewing-height" className="mb-2 text-sm">
                สูงสั่ง (ซม.) *
              </Label>
              <Input
                id="sewing-height"
                inputMode="decimal"
                placeholder={limits ? `${limits.heightMinCm}–${limits.heightMaxCm}` : "เช่น 240"}
                className={`min-h-11 text-base md:text-sm ${heightOut ? "border-red-600 text-red-700" : ""}`}
                value={selected.order_height_cm ?? ""}
                aria-invalid={heightOut || undefined}
                onChange={(event) => patch({ order_height_cm: event.target.value })}
              />
              {heightOut && limits ? (
                <p className="mt-1 text-sm font-semibold text-red-700">
                  สูงสั่งได้ตั้งแต่ {limits.heightMinCm} ถึง {limits.heightMaxCm} ซม.
                </p>
              ) : null}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-medium">จำนวนชุด</p>
            {quantity}
          </div>

          <div>
            <Label htmlFor="sewing-fabric" className="mb-2 text-sm">
              รหัสผ้า *
            </Label>
            <Input
              id="sewing-fabric"
              placeholder="รหัสจากสมุดผ้า"
              className="min-h-11 text-base md:text-sm"
              value={selected.fabric ?? ""}
              onChange={(event) => patch({ fabric: event.target.value })}
            />
            <p className="mt-1.5 text-xs text-muted-foreground">จำนวนผืนและความยาวผ้า ระบบผลิตคำนวณให้หลังรับออเดอร์</p>
          </div>
        </section>

        <div className="px-1">{price}</div>
        <div className="hidden flex-wrap gap-3 md:flex">{actions}</div>
      </div>
    </div>
  );
}

function SewingSelect({
  id,
  label,
  required,
  value,
  disabled,
  swatch,
  onChange,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  value: string;
  disabled?: boolean;
  swatch?: string;
  onChange: (next: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id} className="mb-2 flex items-center gap-2 text-sm">
        {swatch ? (
          <span className="size-3.5 shrink-0 rounded-full border border-black/15" style={{ backgroundColor: swatch }} aria-hidden />
        ) : null}
        {label}
        {required ? " *" : ""}
      </Label>
      <div className="relative">
        <select
          id={id}
          disabled={disabled}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="min-h-11 w-full appearance-none rounded-md border border-input bg-transparent py-2 pr-10 pl-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] disabled:cursor-not-allowed disabled:bg-muted/40 disabled:opacity-70 md:text-sm"
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      </div>
    </div>
  );
}

function parseCm(value: string | undefined): number {
  const number = Number((value ?? "").replace(/,/g, "").trim());
  return Number.isFinite(number) ? number : 0;
}
