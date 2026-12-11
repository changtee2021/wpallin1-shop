import type * as React from "react";
import {
  shadeHex,
  type WscBlindPreviewSpec,
} from "../wsc-blind-preview";

export interface WscSchematicProps {
  spec: WscBlindPreviewSpec;
  openPct: number;
  /** 0 = fully lowered (or spread for vertical), 100 = pulled up (or stacked). */
  liftPct?: number;
  /** Back cloth of a double roller. Ignored unless spec.doubleRoll. */
  liftBackPct?: number;
  roomPhotoUrl?: string | null;
  className?: string;
}

export interface SchematicFrame {
  x: number;
  y: number;
  blindW: number;
  blindH: number;
  bodyY: number;
  bodyH: number;
  valanceH: number;
  pxPerCm: number | null;
  beadPx: number;
  weightPx: number;
  pullX: number;
  vbW: number;
  vbH: number;
}

/** Shared layout: the frame follows the real width/height ratio, kept inside a readable card. */
export function schematicFrame(spec: WscBlindPreviewSpec): SchematicFrame {
  const trueRatio = clamp(
    spec.widthCm && spec.heightCm ? spec.widthCm / spec.heightCm : 1.45,
    0.2,
    5,
  );
  const frameRatio = clamp(trueRatio, 0.55, 2.2);

  const padTop = 28;
  const padBottom = 12;
  const padDim = 40;
  const padPull = spec.motor ? 14 : 48;
  const innerH = 188;
  const innerW = innerH * frameRatio;

  let blindW = innerW;
  let blindH = blindW / trueRatio;
  if (blindH > innerH) {
    blindH = innerH;
    blindW = blindH * trueRatio;
  }

  const side = spec.controlSide;
  const x = (side === "left" ? padPull : padDim) + (innerW - blindW) / 2;
  const y = padTop + (innerH - blindH) / 2;
  const valanceH =
    spec.valance === "front_top" ? 16 : spec.valance === "front" ? 12 : 0;
  const bodyY = y + valanceH;
  const bodyH = Math.max(40, blindH - valanceH);
  const pxPerCm =
    spec.heightCm && spec.heightCm > 0 ? bodyH / spec.heightCm : null;
  const showWeight = !spec.motor && spec.pull === "chain";
  const chainCm = chainDropCm(spec);
  const measuredPx = spec.motor
    ? 0
    : pxPerCm && chainCm
      ? chainCm * pxPerCm
      : Math.max(22, 0.72 * bodyH);
  // The ordered centimetres already end at the weight. The preview only draws
  // that length, so the weight tip meets the cloth hem when the drop equals the height.
  const weightPx = showWeight ? Math.min(pxPerCm ? 10 * pxPerCm : 16, measuredPx * 0.35) : 0;
  const beadPx = spec.motor ? 0 : Math.max(0, measuredPx - weightPx);
  const chainEnd = bodyY + measuredPx;
  const chainExtra = Math.max(0, chainEnd + 6 - (padTop + innerH + padBottom));

  return {
    x,
    y,
    blindW,
    blindH,
    bodyY,
    bodyH,
    valanceH,
    pxPerCm,
    beadPx,
    weightPx,
    pullX: side === "left" ? x - 9 : x + blindW + 9,
    vbW: innerW + padDim + padPull,
    vbH: padTop + innerH + padBottom + chainExtra,
  };
}

export function SchematicSvg({
  frame,
  spec,
  roomPhotoUrl,
  className = "block h-auto w-full",
  ariaLabel,
  defs,
  children,
}: {
  frame: SchematicFrame;
  spec: WscBlindPreviewSpec;
  roomPhotoUrl?: string | null;
  className?: string;
  ariaLabel: string;
  defs?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { x, blindW, bodyY, bodyH, vbW, vbH } = frame;
  const side = spec.controlSide;
  return (
    <svg
      viewBox={`0 0 ${vbW} ${vbH}`}
      preserveAspectRatio="xMidYMid meet"
      className={className}
      role="img"
      aria-label={ariaLabel}
    >
      {defs ? <defs>{defs}</defs> : null}
      {roomPhotoUrl ? (
        <image
          href={roomPhotoUrl}
          x="0"
          y="0"
          width={vbW}
          height={vbH}
          preserveAspectRatio="xMidYMid slice"
        />
      ) : (
        <rect width={vbW} height={vbH} fill="#ffffff" />
      )}
      <DimensionH
        x={x}
        y={16}
        width={blindW}
        label={spec.widthCm ? `กว้าง ${formatCm(spec.widthCm)} ซม.` : "กว้าง"}
      />
      <DimensionV
        x={side === "left" ? x + blindW + 16 : x - 16}
        y={bodyY}
        height={bodyH}
        label={spec.heightCm ? `สูง ${formatCm(spec.heightCm)} ซม.` : "สูง"}
        anchor={side === "left" ? "start" : "end"}
      />
      {!spec.motor && frame.beadPx > 0 && chainDropCm(spec) != null ? (
        <DimensionV
          x={side === "left" ? frame.pullX - 14 : frame.pullX + 14}
          y={bodyY}
          height={frame.beadPx + frame.weightPx}
          label={`${spec.pull === "cord" ? "เชือก" : "โซ่"} ${formatCm(chainDropCm(spec)!)} ซม.`}
          anchor={side === "left" ? "end" : "start"}
        />
      ) : null}
      {children}
    </svg>
  );
}

export function Valance({
  spec,
  frame,
  fill,
}: {
  spec: WscBlindPreviewSpec;
  frame: SchematicFrame;
  fill: string;
}) {
  if (spec.valance !== "front" && spec.valance !== "front_top") return null;
  const { x, y, blindW, valanceH } = frame;
  return (
    <g>
      {spec.valance === "front_top" ? (
        <rect
          x={x - 6}
          y={y - 5}
          width={blindW + 12}
          height={5}
          rx={1}
          fill={shadeHex(spec.valanceColor, -10)}
        />
      ) : null}
      <rect
        x={x - 4}
        y={y}
        width={blindW + 8}
        height={valanceH}
        rx={1.5}
        fill={fill}
      />
    </g>
  );
}

/** Motor badge, chain or cord — whichever the selections ask for. */
export function PullControl({
  spec,
  frame,
  pullX: pullXOverride,
}: {
  spec: WscBlindPreviewSpec;
  frame: SchematicFrame;
  pullX?: number;
}) {
  const { x, blindW, bodyY, beadPx, weightPx, pullX } = frame;
  const chainX = pullXOverride ?? pullX;
  if (spec.motor) {
    return (
      <WifiMark
        x={spec.controlSide === "left" ? x + 16 : x + blindW - 16}
        y={bodyY + 5}
      />
    );
  }
  if (spec.pull === "chain") {
    return (
      <Chain
        x={chainX}
        y={bodyY}
        beadLength={beadPx}
        weightLength={weightPx}
        color={spec.pullColor}
        gradientId="wsc-schematic-weight"
        weightShape={spec.chainWeightShape}
        weightColor={spec.chainWeightColor}
      />
    );
  }
  return <Cord x={pullX} y={bodyY} length={beadPx} color={spec.pullColor} />;
}

/** Shared gradient for the chain weight; include once inside <defs>. */
export function ChainWeightGradient() {
  return (
    <linearGradient id="wsc-schematic-weight" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#a8a29e" />
      <stop offset="0.42" stopColor="#fafaf9" />
      <stop offset="1" stopColor="#57534e" />
    </linearGradient>
  );
}

export function VerticalGradient({
  id,
  light,
  base,
  dark,
}: {
  id: string;
  light: string;
  base: string;
  dark: string;
}) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={light} />
      <stop offset="0.5" stopColor={base} />
      <stop offset="1" stopColor={dark} />
    </linearGradient>
  );
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Ordered chain drop. A blank value uses the blind height, which is the factory default. */
function chainDropCm(spec: WscBlindPreviewSpec): number | null {
  if (spec.chainHeightCm != null && spec.chainHeightCm > 0) return spec.chainHeightCm;
  if (spec.heightCm != null && spec.heightCm > 0) return spec.heightCm;
  return null;
}

function formatCm(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function Chain({
  x,
  y,
  beadLength,
  weightLength,
  color,
  gradientId,
  weightShape = null,
  weightColor = null,
}: {
  x: number;
  y: number;
  beadLength: number;
  weightLength: number;
  color: string;
  gradientId: string;
  weightShape?: "square" | "cylinder" | null;
  weightColor?: string | null;
}) {
  const beadEnd = Math.max(4, beadLength - 2.4);
  const beads = Math.max(4, Math.round(beadEnd / 5.4));
  const weightY = y + beadLength;
  const weightW = Math.min(4.2, Math.max(2.6, weightLength * 0.32));
  const fill = weightColor ?? `url(#${gradientId})`;
  return (
    <g>
      <line
        x1={x}
        y1={y}
        x2={x}
        y2={weightY}
        stroke={shadeHex(color, -35)}
        strokeWidth="0.7"
      />
      {Array.from({ length: beads }, (_, index) => {
        const yy = y + (index / Math.max(1, beads - 1)) * beadEnd;
        return (
          <circle
            key={index}
            cx={x}
            cy={yy}
            r={2.15}
            fill={color}
            stroke={shadeHex(color, -50)}
            strokeWidth="0.45"
          />
        );
      })}
      {weightShape === "square" ? (
        <rect
          x={x - weightW * 0.7}
          y={weightY}
          width={weightW * 1.4}
          height={weightLength}
          rx={0.6}
          fill={fill}
          fillOpacity={0.55}
          stroke="#94a3b8"
          strokeWidth="0.7"
        />
      ) : weightShape === "cylinder" ? (
        <g>
          <rect
            x={x - weightW / 2}
            y={weightY + weightW * 0.35}
            width={weightW}
            height={Math.max(4, weightLength - weightW * 0.7)}
            fill={fill}
            stroke={shadeHex(weightColor ?? "#57534e", -30)}
            strokeWidth="0.45"
          />
          <ellipse
            cx={x}
            cy={weightY + weightW * 0.35}
            rx={weightW / 2}
            ry={weightW * 0.35}
            fill={shadeHex(weightColor ?? "#d6d3d1", 24)}
            stroke={shadeHex(weightColor ?? "#57534e", -30)}
            strokeWidth="0.45"
          />
          <ellipse
            cx={x}
            cy={weightY + weightLength - weightW * 0.35}
            rx={weightW / 2}
            ry={weightW * 0.35}
            fill={shadeHex(weightColor ?? "#d6d3d1", -12)}
            stroke={shadeHex(weightColor ?? "#57534e", -30)}
            strokeWidth="0.45"
          />
        </g>
      ) : (
        <rect
          x={x - weightW / 2}
          y={weightY}
          width={weightW}
          height={weightLength}
          rx={weightW / 2}
          fill={weightColor ?? `url(#${gradientId})`}
          stroke={weightColor ? shadeHex(weightColor, -40) : "#57534e"}
          strokeWidth="0.55"
        />
      )}
    </g>
  );
}

function Cord({
  x,
  y,
  length,
  color,
}: {
  x: number;
  y: number;
  length: number;
  color: string;
}) {
  return (
    <g stroke={color} strokeWidth="1.1" strokeLinecap="round">
      <line x1={x - 1.2} y1={y} x2={x - 1.2} y2={y + length} />
      <line x1={x + 1.2} y1={y} x2={x + 1.2} y2={y + length} />
      <circle cx={x} cy={y + length} r="1.8" fill={color} stroke="none" />
    </g>
  );
}

function WifiMark({ x, y }: { x: number; y: number }) {
  return (
    <g
      transform={`translate(${x - 7} ${y - 7})`}
      fill="none"
      stroke="#2563eb"
      strokeWidth="1.3"
      strokeLinecap="round"
    >
      <path d="M2 6.5c3.2-3 7.8-3 11 0" />
      <path d="M4.2 8.8c2-1.8 4.6-1.8 6.6 0" />
      <path d="M6.4 11c.9-.8 2.3-.8 3.2 0" />
      <circle cx="8" cy="13" r="0.9" fill="#2563eb" stroke="none" />
    </g>
  );
}

function DimensionH({
  x,
  y,
  width,
  label,
}: {
  x: number;
  y: number;
  width: number;
  label: string;
}) {
  return (
    <g stroke="#64748b" fill="#334155" strokeWidth="0.7">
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

function DimensionV({
  x,
  y,
  height,
  label,
  anchor,
}: {
  x: number;
  y: number;
  height: number;
  label: string;
  anchor: "start" | "end";
}) {
  const labelX = anchor === "start" ? x + 11 : x - 11;
  const labelY = y + height / 2;
  return (
    <g stroke="#64748b" fill="#334155" strokeWidth="0.7">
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
