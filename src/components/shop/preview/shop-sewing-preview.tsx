import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

import { SewingCurtainSchematic } from "./schematic/SewingCurtainSchematic";
import type { SewingDrawSpec } from "./sewing-curtain";

const ACCENT = "#2563eb";

const OPEN_PRESETS = [
  { value: 0, label: "ปิด" },
  { value: 50, label: "ครึ่งหนึ่ง" },
  { value: 100, label: "เปิดสุด" },
] as const;

const LIFT_PRESETS = [
  { value: 0, label: "ลงสุด" },
  { value: 50, label: "ครึ่งหนึ่ง" },
  { value: 100, label: "ขึ้นสุด" },
] as const;

export function ShopSewingPreview({
  draw,
  widthCm,
  heightCm,
  fabricWidth,
}: {
  draw: SewingDrawSpec;
  widthCm: number | null;
  heightCm: number | null;
  fabricWidth: 280 | 320;
}) {
  const [openPct, setOpenPct] = useState(20);
  const [liftPct, setLiftPct] = useState(0);
  const [grabbing, setGrabbing] = useState(false);
  const dragging = useRef(false);
  const roman = draw.kind === "roman";
  const value = roman ? liftPct : openPct;
  const setValue = roman ? setLiftPct : setOpenPct;
  const presets = roman ? LIFT_PRESETS : OPEN_PRESETS;
  const sliderLabel = roman ? "ดึง" : "เปิด";
  const sliderAria = roman ? "ดึงม่านพับขึ้นลง" : "เลื่อนม่านเปิดปิด";

  function percentFromPointer(event: ReactPointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    if (roman) {
      const y = (event.clientY - rect.top) / rect.height;
      setLiftPct(Math.round(clamp01((0.78 - y) / 0.62) * 100));
      return;
    }
    const x = (event.clientX - rect.left) / rect.width;
    setOpenPct(Math.round(clamp01((x - 0.16) / 0.68) * 100));
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-3">
      <p className="text-sm font-bold">ตัวอย่างสินค้า</p>
      <div
        className={`relative aspect-[5/4] w-full overflow-hidden bg-white ${
          grabbing ? "cursor-grabbing" : "cursor-grab"
        }`}
        onPointerDown={(event) => {
          dragging.current = true;
          setGrabbing(true);
          event.currentTarget.setPointerCapture(event.pointerId);
          percentFromPointer(event);
        }}
        onPointerMove={(event) => {
          if (!dragging.current) return;
          percentFromPointer(event);
        }}
        onPointerUp={() => {
          dragging.current = false;
          setGrabbing(false);
        }}
        onPointerCancel={() => {
          dragging.current = false;
          setGrabbing(false);
        }}
      >
        <SewingCurtainSchematic
          kind={draw.kind}
          pitch={draw.pitch}
          hookDrop={draw.hookDrop}
          ring={draw.ring}
          opening={draw.opening}
          openPct={openPct}
          liftPct={liftPct}
          widthCm={widthCm}
          heightCm={heightCm}
          className="absolute inset-0 h-full w-full touch-none"
        />
      </div>
      <p className="hidden text-[11px] text-muted-foreground sm:block">ลากบนภาพ หรือเลื่อนแถบด้านล่าง</p>
      <PreviewSlider
        id={roman ? "sewing-lift" : "sewing-open"}
        label={sliderLabel}
        ariaLabel={sliderAria}
        value={value}
        presets={presets}
        onChange={setValue}
      />
      <div className="hidden flex-wrap gap-1.5 sm:flex" aria-label="สรุปตัวเลือกพรีวิว">
        <Chip>{draw.typeName}</Chip>
        <Chip>{draw.opening === "center" ? "แยกกลาง" : "เปิด 1 ด้าน"}</Chip>
        <Chip>หน้าผ้า {fabricWidth}</Chip>
      </div>
    </div>
  );
}

function Chip({ children }: { children: string }) {
  return (
    <span className="rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-semibold">
      {children}
    </span>
  );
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
          style={{ accentColor: ACCENT }}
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
              style={active ? { backgroundColor: ACCENT } : undefined}
            >
              {preset.value}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
