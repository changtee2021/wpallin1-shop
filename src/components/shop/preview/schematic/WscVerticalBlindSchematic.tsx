import * as React from "react";
import { shadeHex } from "../wsc-blind-preview";
import {
  ChainWeightGradient,
  PullControl,
  SchematicSvg,
  Valance,
  clamp,
  schematicFrame,
  type WscSchematicProps,
} from "./WscSchematicParts";

/**
 * Vertical blind: top track with hanging vanes.
 * openPct turns the vanes. liftPct stacks them to one end, or parts them at the center.
 */
export function WscVerticalBlindSchematic({
  spec,
  openPct,
  liftPct = 0,
  roomPhotoUrl,
  className,
}: WscSchematicProps) {
  const uid = React.useId().replace(/:/g, "");
  const vaneId = `wsc-vane-${uid}`;

  const frame = schematicFrame(spec);
  const { x, blindW, bodyY, bodyH } = frame;
  const vane = spec.materialColor;
  const tilt = Math.min(1, Math.max(0, openPct / 100));
  const stack = Math.min(1, Math.max(0, liftPct / 100));
  // Vanes must turn open before they can stack, as on the real track.
  const turn = Math.max(tilt, stack);

  const vaneCm = spec.vaneWidthMm / 10;
  const vaneCount = spec.widthCm
    ? clamp(Math.round(spec.widthCm / (vaneCm * 0.92)), 5, 36)
    : 14;
  const slot = blindW / vaneCount;
  const pitch = slot + (3.4 - slot) * stack;
  const vaneW = Math.max(2, slot * 1.06 * (1 - turn) + 2 * turn);
  const trackH = 8;
  const vaneBottom = bodyY + bodyH - 2;
  const fromRight = spec.vaneStack === "right";
  const split = spec.vaneStack === "center";
  const leftCount = Math.ceil(vaneCount / 2);
  const totalCm = spec.heightCm;
  const slanted =
    spec.slantLeftCm != null &&
    spec.slantRightCm != null &&
    totalCm != null &&
    totalCm > 0;
  const endTop = (cm: number) => bodyY + bodyH - (Math.min(cm, totalCm!) / totalCm!) * bodyH;
  const topAt = (cx: number) => {
    if (!slanted) return bodyY;
    const t = blindW <= 0 ? 0 : Math.min(1, Math.max(0, (cx - x) / blindW));
    return endTop(spec.slantLeftCm!) + (endTop(spec.slantRightCm!) - endTop(spec.slantLeftCm!)) * t;
  };
  const trackLeft = topAt(x - 2);
  const trackRight = topAt(x + blindW + 2);

  const centers = Array.from({ length: vaneCount }, (_, index) => {
    const spreadX = x + slot / 2 + index * slot;
    if (!split) {
      return fromRight ? x + blindW - slot / 2 - index * pitch : x + slot / 2 + index * pitch;
    }
    const packed = 3.4;
    const packedX =
      index < leftCount
        ? x + slot / 2 + index * packed
        : x + blindW - slot / 2 - (vaneCount - 1 - index) * packed;
    return spreadX + (packedX - spreadX) * stack;
  });
  const cordGroups = split ? [centers.slice(0, leftCount), centers.slice(leftCount)] : [centers];
  return (
    <SchematicSvg
      frame={frame}
      spec={spec}
      roomPhotoUrl={roomPhotoUrl}
      className={className}
      ariaLabel="ตัวอย่างม่านปรับแสงแนวตั้งตามตัวเลือก"
      defs={
        <>
          <linearGradient id={vaneId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={shadeHex(vane, -18 - turn * 20)} />
            <stop offset="0.5" stopColor={shadeHex(vane, 10)} />
            <stop offset="1" stopColor={shadeHex(vane, -10 - turn * 24)} />
          </linearGradient>
          <ChainWeightGradient />
        </>
      }
    >
      {centers.map((cx, index) => {
        const vaneTop = topAt(cx) + trackH + 2;
        const vaneH = Math.max(4, vaneBottom - vaneTop);
        return (
        <g key={index}>
          <line
            x1={cx}
            x2={cx}
            y1={topAt(cx) + trackH}
            y2={vaneTop}
            stroke="#94a3b8"
            strokeWidth="0.6"
          />
          <rect
            x={cx - vaneW / 2}
            y={vaneTop}
            width={vaneW}
            height={vaneH}
            rx={Math.min(1.2, vaneW / 2)}
            fill={`url(#${vaneId})`}
            stroke={shadeHex(vane, -30)}
            strokeWidth="0.25"
          />
          <rect
            x={cx - Math.min(vaneW, slot) / 2}
            y={vaneBottom - 4}
            width={Math.min(vaneW, slot)}
            height={4}
            rx={1}
            fill={shadeHex(vane, -26)}
          />
        </g>
        );
      })}

      {cordGroups.map((group, groupIndex) =>
        group.length < 2 ? null : (
          <line
            key={groupIndex}
            x1={Math.min(...group)}
            x2={Math.max(...group)}
            y1={vaneBottom - 1.5}
            y2={vaneBottom - 1.5}
            stroke="#a8a29e"
            strokeWidth="0.5"
            strokeDasharray="1 1.2"
          />
        ),
      )}

      {slanted ? (
        <polygon
          points={`${x - 2},${trackLeft} ${x + blindW + 2},${trackRight} ${x + blindW + 2},${trackRight + trackH} ${x - 2},${trackLeft + trackH}`}
          fill={spec.railColor}
          stroke={shadeHex(spec.railColor, -22)}
          strokeWidth="0.6"
        />
      ) : (
        <rect
          x={x - 2}
          y={bodyY}
          width={blindW + 4}
          height={trackH}
          rx={1.5}
          fill={spec.railColor}
          stroke={shadeHex(spec.railColor, -22)}
          strokeWidth="0.6"
        />
      )}

      <Valance spec={spec} frame={frame} fill={shadeHex(spec.valanceColor, 4)} />
      <PullControl spec={spec} frame={frame} />
    </SchematicSvg>
  );
}
