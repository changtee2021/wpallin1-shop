import * as React from "react";

import { shadeHex } from "../wsc-blind-preview";
import {
  RING_COLOR,
  type SewingDrawKind,
  type SewingOpening,
  type SewingRing,
} from "../sewing-curtain";

/** Same cloth and rail tones as the roller schematic, so the card reads as one family. */
const FABRIC = "#ebe5db";
const RAIL = "#e7e5e4";
const GLASS = "#e7f0f8";
const INK = "#334155";
const RULE = "#64748b";

export function SewingCurtainSchematic({
  kind,
  pitch,
  hookDrop,
  ring,
  opening,
  openPct,
  liftPct,
  widthCm,
  heightCm,
  className,
}: {
  kind: SewingDrawKind;
  pitch: number;
  hookDrop: "short" | "long";
  ring: SewingRing;
  opening: SewingOpening;
  openPct: number;
  liftPct: number;
  widthCm: number | null;
  heightCm: number | null;
  className?: string;
}) {
  const uid = React.useId().replace(/:/g, "");
  const frame = curtainFrame(widthCm, heightCm);
  const openLabel =
    kind === "roman" ? `ดึงขึ้น ${Math.round(liftPct)} เปอร์เซ็นต์` : `เปิด ${Math.round(openPct)} เปอร์เซ็นต์`;
  const dark = shadeHex(FABRIC, -32);
  const light = shadeHex(FABRIC, 24);
  const railLine = shadeHex(RAIL, -52);

  return (
    <svg
      viewBox={`0 0 ${frame.vbW} ${frame.vbH}`}
      preserveAspectRatio="xMidYMid meet"
      className={className}
      role="img"
      aria-label={`ตัวอย่าง${kindLabel(kind)} ${opening === "center" ? "แยกกลาง" : "เปิด 1 ด้าน"} ${openLabel}`}
    >
      <defs>
        <pattern id={`${uid}-weave`} width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="4" fill={FABRIC} />
          <path d="M0 2H4M2 0V4" stroke={dark} strokeWidth="0.28" opacity="0.5" />
          <path d="M0 0L4 4M4 0L0 4" stroke={light} strokeWidth="0.18" opacity="0.45" />
        </pattern>
        <linearGradient id={`${uid}-fold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={shadeHex(FABRIC, 18)} />
          <stop offset="0.5" stopColor={FABRIC} />
          <stop offset="1" stopColor={shadeHex(FABRIC, -34)} />
        </linearGradient>
        <linearGradient id={`${uid}-rail`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={shadeHex(RAIL, 18)} />
          <stop offset="0.45" stopColor={shadeHex(RAIL, -6)} />
          <stop offset="1" stopColor={shadeHex(RAIL, -36)} />
        </linearGradient>
      </defs>
      <rect width={frame.vbW} height={frame.vbH} fill="#ffffff" />
      <DimensionH
        x={frame.x}
        y={16}
        width={frame.w}
        label={widthCm ? `กว้าง ${formatCm(widthCm)} ซม.` : "กว้าง"}
      />
      <DimensionV
        x={frame.x + frame.w + 16}
        y={frame.clothY}
        height={frame.clothH}
        label={heightCm ? `สูง ${formatCm(heightCm)} ซม.` : "สูง"}
      />
      {kind === "roman" ? (
        <RomanShade uid={uid} frame={frame} liftPct={liftPct} railLine={railLine} />
      ) : (
        <Drapes
          uid={uid}
          frame={frame}
          kind={kind}
          pitch={pitch}
          hookDrop={hookDrop}
          ring={ring}
          opening={opening}
          openPct={openPct}
          railLine={railLine}
        />
      )}
    </svg>
  );
}

function kindLabel(kind: SewingDrawKind): string {
  if (kind === "roman") return "ม่านพับ";
  if (kind === "wave") return "ม่านลอน";
  if (kind === "lock") return "ม่านล็อคลอน";
  if (kind === "hook") return "ม่านจีบ";
  if (kind === "hospital") return "ม่านตาไก่โรงพยาบาล";
  return "ม่านตาไก่";
}

interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
  clothY: number;
  clothH: number;
  vbW: number;
  vbH: number;
}

function curtainFrame(widthCm: number | null, heightCm: number | null): Frame {
  const trueRatio = clamp(widthCm && heightCm ? widthCm / heightCm : 1.45, 0.35, 4);
  const frameRatio = clamp(trueRatio, 0.55, 2.2);
  const padTop = 28;
  const padBottom = 14;
  const padLeft = 28;
  const padRight = 52;
  const innerH = 188;
  const innerW = innerH * frameRatio;
  let w = innerW;
  let h = w / trueRatio;
  if (h > innerH) {
    h = innerH;
    w = h * trueRatio;
  }
  const y = padTop + (innerH - h) / 2;
  const railH = 8;
  return {
    x: padLeft + (innerW - w) / 2,
    y,
    w,
    h,
    clothY: y + railH,
    clothH: Math.max(40, h - railH),
    vbW: padLeft + innerW + padRight,
    vbH: padTop + innerH + padBottom,
  };
}

function RomanShade({
  uid,
  frame,
  liftPct,
  railLine,
}: {
  uid: string;
  frame: Frame;
  liftPct: number;
  railLine: string;
}) {
  const lift = clamp(liftPct, 0, 100) / 100;
  const rodH = 8;
  const drop = Math.max(rodH + 18, frame.h * (1 - lift * 0.8));
  const top = frame.y + rodH;
  const bottom = frame.y + drop;
  const foldCount = lift < 0.04 ? 0 : 1 + Math.round(lift * 5);
  const foldH = clamp(frame.h * 0.055, 6, 11);
  const stack = Math.min(foldCount * foldH, Math.max(0, bottom - top - 10));
  const flatBottom = bottom - stack;
  const flatH = Math.max(0, flatBottom - top);
  const segment = (flatBottom - top) / 6;
  return (
    <g>
      {flatH > 8 ? (
        <g>
          <rect x={frame.x + 1} y={top} width={frame.w - 2} height={flatH} fill={`url(#${uid}-weave)`} />
          {Array.from({ length: 5 }, (_, index) => {
            const yy = top + (index + 1) * segment;
            if (yy >= flatBottom - 3) return null;
            return (
              <line
                key={index}
                x1={frame.x + 2}
                x2={frame.x + frame.w - 2}
                y1={yy}
                y2={yy}
                stroke={shadeHex(FABRIC, -22)}
                strokeWidth="0.5"
                opacity="0.6"
              />
            );
          })}
        </g>
      ) : null}
      {Array.from({ length: foldCount }, (_, index) => {
        const h = stack / Math.max(1, foldCount);
        const y = flatBottom + index * h - 1;
        return (
          <path
            key={index}
            d={hemPath(frame.x, y, frame.w, y + h + 1.5, 0, 2)}
            fill={`url(#${uid}-fold)`}
            stroke={shadeHex(FABRIC, -40)}
            strokeWidth="0.35"
          />
        );
      })}
      <rect x={frame.x - 2} y={frame.y} width={frame.w + 4} height={rodH} rx="1" fill={`url(#${uid}-rail)`} />
      <line
        x1={frame.x - 1}
        y1={frame.y + 1.2}
        x2={frame.x + frame.w + 1}
        y2={frame.y + 1.2}
        stroke={railLine}
        strokeWidth="0.7"
        strokeLinecap="round"
        opacity="0.45"
      />
    </g>
  );
}

function Drapes({
  uid,
  frame,
  kind,
  pitch,
  hookDrop,
  ring,
  opening,
  openPct,
  railLine,
}: {
  uid: string;
  frame: Frame;
  kind: SewingDrawKind;
  pitch: number;
  hookDrop: "short" | "long";
  ring: SewingRing;
  opening: SewingOpening;
  openPct: number;
  railLine: string;
}) {
  const panels = drapePanels(frame, opening, openPct);
  const longHook = kind === "hook" && hookDrop === "long";
  const clothY = longHook ? frame.y + 16 : frame.clothY;
  const clothH = frame.y + frame.h - clothY;
  return (
    <g>
      <Opening frame={frame} panels={panels} />
      {panels.map((panel, index) => (
        <Panel
          key={`${panel.x}-${index}`}
          uid={`${uid}-${index}`}
          sheet={uid}
          panel={panel}
          y={clothY}
          h={clothH}
          kind={kind}
          pitch={pitch}
        />
      ))}
      {longHook
        ? panels.map((panel, index) => (
            <HookStems key={`stem-${index}`} x={panel.x} y={frame.y + 8} w={panel.w} h={clothY - (frame.y + 8)} />
          ))
        : null}
      <HeadRail uid={uid} frame={frame} kind={kind} railLine={railLine} />
      {kind === "eyelet" || kind === "hospital"
        ? panels.map((panel, index) => (
            <Rings
              key={`ring-${index}`}
              x={panel.x}
              y={kind === "hospital" ? frame.y + 3 : frame.y + 5}
              w={panel.w}
              count={Math.max(3, Math.round(panel.w / (kind === "hospital" ? 14 : 18)))}
              ring={ring}
            />
          ))
        : null}
    </g>
  );
}

function Opening({ frame, panels }: { frame: Frame; panels: PanelBox[] }) {
  if (panels.length === 2) {
    const gapX = panels[0].x + panels[0].w;
    const gapW = panels[1].x - gapX;
    if (gapW <= 1) return null;
    return <rect x={gapX} y={frame.clothY} width={gapW} height={frame.h - (frame.clothY - frame.y)} fill={GLASS} />;
  }
  const panel = panels[0];
  if (!panel) return null;
  const gapX = panel.x + panel.w;
  const gapW = frame.x + frame.w - gapX;
  if (gapW <= 1) return null;
  return <rect x={gapX} y={frame.clothY} width={gapW} height={frame.h - (frame.clothY - frame.y)} fill={GLASS} />;
}

function HeadRail({
  uid,
  frame,
  kind,
  railLine,
}: {
  uid: string;
  frame: Frame;
  kind: SewingDrawKind;
  railLine: string;
}) {
  if (kind === "eyelet") {
    const h = 10;
    return (
      <g>
        <rect
          x={frame.x - 2}
          y={frame.y}
          width={frame.w + 4}
          height={h}
          rx={h / 2}
          fill={`url(#${uid}-rail)`}
          stroke={shadeHex(RAIL, -48)}
          strokeWidth="1.15"
        />
        <line
          x1={frame.x - 1}
          y1={frame.y + 1.4}
          x2={frame.x + frame.w + 1}
          y2={frame.y + 1.4}
          stroke={shadeHex(RAIL, -58)}
          strokeWidth="1.15"
          strokeLinecap="round"
        />
        <line
          x1={frame.x - 1}
          y1={frame.y + h - 1.4}
          x2={frame.x + frame.w + 1}
          y2={frame.y + h - 1.4}
          stroke={shadeHex(RAIL, -58)}
          strokeWidth="1.15"
          strokeLinecap="round"
        />
        <rect x={frame.x - 5} y={frame.y + 1.5} width="3" height={h - 3} rx="1" fill={shadeHex(RAIL, -40)} stroke={railLine} strokeWidth="0.55" />
        <rect x={frame.x + frame.w + 2} y={frame.y + 1.5} width="3" height={h - 3} rx="1" fill={shadeHex(RAIL, -40)} stroke={railLine} strokeWidth="0.55" />
      </g>
    );
  }
  if (kind === "hospital") {
    return (
      <rect
        x={frame.x - 6}
        y={frame.y}
        width={frame.w + 12}
        height="6"
        rx="1"
        fill="#f5f5f4"
        stroke={railLine}
        strokeWidth="0.75"
      />
    );
  }
  return (
    <g>
      <rect x={frame.x - 1} y={frame.y} width={frame.w + 2} height="8" rx="1" fill={`url(#${uid}-rail)`} stroke={railLine} strokeWidth="0.65" />
      <line
        x1={frame.x}
        y1={frame.y + 1.3}
        x2={frame.x + frame.w}
        y2={frame.y + 1.3}
        stroke="#ffffff"
        strokeWidth="0.7"
        opacity="0.7"
      />
    </g>
  );
}

interface PanelBox {
  x: number;
  w: number;
}

function drapePanels(frame: Frame, opening: SewingOpening, openPct: number): PanelBox[] {
  const open = clamp(openPct, 0, 100) / 100;
  const minRatio = 0.16;
  const full = frame.w;
  if (opening === "center") {
    const panelW = (full / 2) * (1 - open * (1 - minRatio));
    return [
      { x: frame.x, w: panelW },
      { x: frame.x + full - panelW, w: panelW },
    ];
  }
  return [{ x: frame.x, w: full * (1 - open * (1 - minRatio)) }];
}

function Panel({
  uid,
  sheet,
  panel,
  y,
  h,
  kind,
  pitch,
}: {
  uid: string;
  sheet: string;
  panel: PanelBox;
  y: number;
  h: number;
  kind: SewingDrawKind;
  pitch: number;
}) {
  if (panel.w < 4 || h < 8) return null;
  const step =
    kind === "wave" ? clamp(pitch * 1.15, 8, 18) : kind === "lock" ? 0 : kind === "hook" ? 15 : 18;
  return (
    <g>
      <clipPath id={`${uid}-clip`}>
        <rect x={panel.x} y={y} width={panel.w} height={h} />
      </clipPath>
      <g clipPath={`url(#${uid}-clip)`}>
        <rect x={panel.x} y={y} width={panel.w} height={h} fill={`url(#${sheet}-weave)`} />
        {step > 0 ? <Folds x={panel.x} y={y} w={panel.w} h={h} step={step} pinch={kind === "hook"} /> : null}
        {kind === "lock" ? (
          <rect x={panel.x} y={y} width={panel.w} height="9" fill={shadeHex(FABRIC, -14)} opacity="0.9" />
        ) : null}
        <rect x={panel.x} y={y + h - 4} width={panel.w} height="4" fill={shadeHex(FABRIC, -16)} />
        <line
          x1={panel.x}
          y1={y + h - 4}
          x2={panel.x + panel.w}
          y2={y + h - 4}
          stroke={shadeHex(FABRIC, -36)}
          strokeWidth="0.45"
        />
      </g>
    </g>
  );
}

function Folds({
  x,
  y,
  w,
  h,
  step,
  pinch,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  step: number;
  pinch: boolean;
}) {
  const count = Math.max(2, Math.round(w / step));
  const gap = w / count;
  return (
    <g>
      {Array.from({ length: count }, (_, index) => {
        const px = x + gap * (index + 0.5);
        const valley = shadeHex(FABRIC, pinch ? -42 : -34);
        return (
          <g key={index}>
            <line
              x1={px}
              y1={y}
              x2={px}
              y2={y + (pinch ? 18 : h)}
              stroke={valley}
              strokeWidth={pinch ? 2 : 1.15}
              opacity={pinch ? 0.85 : 0.7}
            />
            <line
              x1={px + 1.6}
              y1={y + (pinch ? 16 : 0)}
              x2={px + 1.6}
              y2={y + h}
              stroke="#ffffff"
              strokeWidth="0.45"
              opacity="0.35"
            />
          </g>
        );
      })}
    </g>
  );
}

function HookStems({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const count = Math.max(3, Math.round(w / 16));
  const step = w / count;
  return (
    <g stroke="#a8a29e" strokeWidth="0.7" strokeLinecap="round">
      {Array.from({ length: count }, (_, index) => {
        const px = x + step * (index + 0.5);
        return <line key={index} x1={px} y1={y} x2={px} y2={y + h} />;
      })}
    </g>
  );
}

function Rings({
  x,
  y,
  w,
  count,
  ring,
}: {
  x: number;
  y: number;
  w: number;
  count: number;
  ring: SewingRing;
}) {
  const fill = RING_COLOR[ring];
  const step = count <= 1 ? w : w / (count - 1);
  return (
    <g>
      {Array.from({ length: count }, (_, index) => {
        const cx = count <= 1 ? x + w / 2 : x + index * step;
        return (
          <g key={index}>
            <circle cx={cx} cy={y} r="2.6" fill="none" stroke={shadeHex(fill, -45)} strokeWidth="1.15" />
            <circle cx={cx} cy={y} r="1.15" fill={fill} />
          </g>
        );
      })}
    </g>
  );
}

function DimensionH({ x, y, width, label }: { x: number; y: number; width: number; label: string }) {
  return (
    <g stroke={RULE} fill={INK} strokeWidth="0.7">
      <line x1={x} y1={y} x2={x + width} y2={y} />
      <line x1={x} y1={y - 3} x2={x} y2={y + 3} />
      <line x1={x + width} y1={y - 3} x2={x + width} y2={y + 3} />
      <text
        x={x + width / 2}
        y={y - 4}
        textAnchor="middle"
        fontSize="9"
        stroke="none"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {label}
      </text>
    </g>
  );
}

function DimensionV({ x, y, height, label }: { x: number; y: number; height: number; label: string }) {
  const labelX = x + 11;
  const labelY = y + height / 2;
  return (
    <g stroke={RULE} fill={INK} strokeWidth="0.7">
      <line x1={x} y1={y} x2={x} y2={y + height} />
      <line x1={x - 3} y1={y} x2={x + 3} y2={y} />
      <line x1={x - 3} y1={y + height} x2={x + 3} y2={y + height} />
      <text
        x={labelX}
        y={labelY}
        textAnchor="middle"
        fontSize="9"
        stroke="none"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        dominantBaseline="middle"
        transform={`rotate(-90 ${labelX} ${labelY})`}
      >
        {label}
      </text>
    </g>
  );
}

function hemPath(x: number, top: number, width: number, bottom: number, sag: number, corner = 0): string {
  const r = Math.min(corner, Math.max(0, (bottom - top) / 2));
  return [
    `M${x} ${top}`,
    `H${x + width}`,
    `V${bottom - r}`,
    r > 0 ? `Q${x + width} ${bottom} ${x + width - r} ${bottom}` : "",
    `Q${x + width / 2} ${bottom + sag * 2} ${x + r} ${bottom}`,
    r > 0 ? `Q${x} ${bottom} ${x} ${bottom - r}` : "",
    "Z",
  ].join(" ");
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function formatCm(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 10) / 10);
}
