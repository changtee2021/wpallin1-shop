import * as React from "react";
import { shadeHex } from "../wsc-blind-preview";
import {
  ChainWeightGradient,
  PullControl,
  SchematicSvg,
  Valance,
  VerticalGradient,
  clamp,
  schematicFrame,
  type WscSchematicProps,
} from "./WscSchematicParts";

/** Roman shade: one fabric panel that gathers into stacked folds as it is lifted. */
export function WscRomanShadeSchematic({
  spec,
  liftPct = 0,
  roomPhotoUrl,
  className,
}: WscSchematicProps) {
  const uid = React.useId().replace(/:/g, "");
  const panelId = `wsc-roman-panel-${uid}`;
  const foldId = `wsc-roman-fold-${uid}`;
  const rodId = `wsc-roman-rod-${uid}`;

  const frame = schematicFrame(spec);
  const { x, blindW, bodyY, bodyH } = frame;
  const fabric = spec.materialColor;
  const lift = Math.min(1, Math.max(0, liftPct / 100));
  const rodH = 8;
  const dropH = Math.max(rodH + 18, bodyH * (1 - lift * 0.8));
  const fabricTop = bodyY + rodH;
  const fabricBottom = bodyY + dropH;
  const fabricH = fabricBottom - fabricTop;
  const segment = bodyH / 6;

  const foldCount = lift < 0.03 ? 0 : 1 + Math.round(lift * 5);
  const foldH = clamp(bodyH * 0.055, 6, 11);
  const stackH = Math.min(foldCount * foldH, fabricH * 0.85);
  const flatBottom = fabricBottom - stackH;
  const sag = spec.romanFold === "relaxed" ? clamp(blindW * 0.04, 3, 8) : 0;

  const loops =
    spec.romanFold === "hobbled"
      ? Math.max(1, Math.round((flatBottom - fabricTop) / segment))
      : 0;
  const loopH = loops > 0 ? (flatBottom - fabricTop) / loops : 0;

  return (
    <SchematicSvg
      frame={frame}
      spec={spec}
      roomPhotoUrl={roomPhotoUrl}
      className={className}
      ariaLabel="ตัวอย่างม่านพับตามตัวเลือก"
      defs={
        <>
          <linearGradient id={panelId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={shadeHex(fabric, -12)} />
            <stop offset="0.15" stopColor={fabric} />
            <stop offset="0.85" stopColor={fabric} />
            <stop offset="1" stopColor={shadeHex(fabric, -12)} />
          </linearGradient>
          <VerticalGradient
            id={foldId}
            light={shadeHex(fabric, 18)}
            base={fabric}
            dark={shadeHex(fabric, -34)}
          />
          <VerticalGradient
            id={rodId}
            light={shadeHex(spec.railColor, 26)}
            base={spec.railColor}
            dark={shadeHex(spec.railColor, -26)}
          />
          <ChainWeightGradient />
        </>
      }
    >
      {loops > 0 ? (
        Array.from({ length: loops }, (_, index) => {
          const top = fabricTop + index * loopH;
          return (
            <rect
              key={index}
              x={x + 1}
              y={top}
              width={blindW - 2}
              height={loopH + 1}
              rx={Math.min(5, loopH / 3)}
              fill={`url(#${foldId})`}
            />
          );
        })
      ) : (
        <>
          <path
            d={hemPath(x + 1, fabricTop, blindW - 2, flatBottom, foldCount === 0 ? sag : 0)}
            fill={`url(#${panelId})`}
          />
          {Array.from({ length: 5 }, (_, index) => {
            const yy = fabricTop + (index + 1) * segment;
            if (yy >= flatBottom - 3) return null;
            return (
              <line
                key={index}
                x1={x + 2}
                x2={x + blindW - 2}
                y1={yy}
                y2={yy}
                stroke={shadeHex(fabric, -22)}
                strokeWidth="0.5"
                opacity={0.6}
              />
            );
          })}
        </>
      )}

      {Array.from({ length: foldCount }, (_, index) => {
        const h = stackH / Math.max(1, foldCount);
        const top = flatBottom + index * h - 1;
        const last = index === foldCount - 1;
        return (
          <path
            key={index}
            d={hemPath(x, top, blindW, top + h + 1.5, last ? sag : 0, 3)}
            fill={`url(#${foldId})`}
            stroke={shadeHex(fabric, -40)}
            strokeWidth="0.35"
          />
        );
      })}

      <rect
        x={x - 2}
        y={bodyY}
        width={blindW + 4}
        height={rodH}
        rx={2}
        fill={`url(#${rodId})`}
      />

      <Valance spec={spec} frame={frame} fill={shadeHex(spec.valanceColor, 6)} />
      <PullControl spec={spec} frame={frame} />
    </SchematicSvg>
  );
}

/** Rectangle with an optional sagging bottom edge (relaxed hem) and rounded lower corners. */
function hemPath(
  x: number,
  top: number,
  width: number,
  bottom: number,
  sag: number,
  corner = 0,
): string {
  const r = Math.min(corner, (bottom - top) / 2);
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
