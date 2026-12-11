import * as React from "react";
import { shadeHex } from "./wsc-blind-preview";
import {
  ChainWeightGradient,
  PullControl,
  SchematicSvg,
  Valance,
  VerticalGradient,
  schematicFrame,
  type WscSchematicProps,
} from "./schematic/WscSchematicParts";

/** Horizontal slat blind: wood (wide slats, tape/ladder) or aluminum (thin slats, cords, wand). */
export function WscWoodBlindSchematic({
  spec,
  openPct,
  liftPct = 0,
  roomPhotoUrl,
  className,
}: WscSchematicProps) {
  const uid = React.useId().replace(/:/g, "");
  const slatId = `wsc-slat-${uid}`;
  const railId = `wsc-rail-${uid}`;
  const valanceId = `wsc-valance-${uid}`;
  const tapePatternId = `wsc-tape-${uid}`;
  const structurePaint =
    spec.kind === "wood" && spec.structureTextureUrl
      ? `url(#${tapePatternId})`
      : spec.structureColor;
  const aluminum = spec.kind === "aluminum";

  const frame = schematicFrame(spec);
  const { x, blindW, bodyY, bodyH, pullX } = frame;
  const tilt = Math.min(1, Math.max(0, openPct / 100));
  const lift = Math.min(1, Math.max(0, liftPct / 100));
  const railH = aluminum ? 12 : 8;
  const dropH = Math.max(railH + 12, bodyH * (1 - lift * 0.9));
  const slatCount = aluminum ? 22 : 12;
  const slot = (dropH - railH - 7) / slatCount;
  const slatH = Math.max(
    aluminum ? 0.9 : 1.6,
    (aluminum ? 0.7 : 2.2) + (1 - tilt) * slot * (aluminum ? 0.8 : 0.72),
  );

  return (
    <SchematicSvg
      frame={frame}
      spec={spec}
      roomPhotoUrl={roomPhotoUrl}
      className={className}
      ariaLabel={
        aluminum ? "ตัวอย่างมู่ลี่อลูมิเนียมตามตัวเลือก" : "ตัวอย่างมู่ลี่ไม้ตามตัวเลือก"
      }
      defs={
        <>
          {aluminum ? (
            <linearGradient id={slatId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={shadeHex(spec.materialColor, 40)} />
              <stop offset="0.45" stopColor={spec.materialColor} />
              <stop offset="1" stopColor={shadeHex(spec.materialColor, -36)} />
            </linearGradient>
          ) : (
            <VerticalGradient
              id={slatId}
              light={shadeHex(spec.materialColor, 10)}
              base={spec.materialColor}
              dark={shadeHex(spec.materialColor, -14)}
            />
          )}
          <linearGradient id={railId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={shadeHex(spec.railColor, 24)} />
            <stop offset="1" stopColor={spec.railColor} />
          </linearGradient>
          <linearGradient id={valanceId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={shadeHex(spec.valanceColor, 22)} />
            <stop offset="1" stopColor={shadeHex(spec.valanceColor, -18)} />
          </linearGradient>
          <ChainWeightGradient />
          {spec.kind === "wood" && spec.structureTextureUrl ? (
            <pattern
              id={tapePatternId}
              patternUnits="userSpaceOnUse"
              width={8}
              height={16}
            >
              <image
                href={spec.structureTextureUrl}
                width={8}
                height={16}
                preserveAspectRatio="xMidYMid slice"
              />
            </pattern>
          ) : null}
        </>
      }
    >
      <Valance spec={spec} frame={frame} fill={`url(#${valanceId})`} />

      {aluminum ? null : (
        <rect x={x} y={bodyY} width={blindW} height={railH} fill={`url(#${railId})`} />
      )}

      {Array.from({ length: slatCount }, (_, index) => {
        const top = bodyY + railH + 2 + index * slot + (slot - slatH) / 2;
        return (
          <g key={index}>
            <rect
              x={x + 1}
              y={top}
              width={blindW - 2}
              height={slatH}
              rx={aluminum ? slatH / 2 : 0.6}
              fill={`url(#${slatId})`}
            />
            <line
              x1={x + 2}
              x2={x + blindW - 2}
              y1={top + slatH * 0.35}
              y2={top + slatH * 0.35}
              stroke={aluminum ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.28)"}
              strokeWidth={aluminum ? 0.3 : 0.4}
            />
          </g>
        );
      })}

      {aluminum ? (
        [0.2, 0.5, 0.8].map((at) => (
          <LadderCord
            key={at}
            x={x + blindW * at}
            y={bodyY + railH}
            h={dropH - railH - 3}
            color={spec.structureColor}
          />
        ))
      ) : spec.structure === "tape" ? (
        [0.18, 0.78].map((at) => (
          <Tape
            key={at}
            x={x + blindW * at}
            y={bodyY + railH}
            h={dropH - railH - 4}
            color={structurePaint}
          />
        ))
      ) : (
        [0.2, 0.78].map((at) => (
          <Ladder
            key={at}
            x={x + blindW * at}
            y={bodyY + railH}
            h={dropH - railH - 4}
            color={structurePaint}
          />
        ))
      )}

      <rect
        x={x}
        y={bodyY + dropH - (aluminum ? 4 : 6)}
        width={blindW}
        height={aluminum ? 4 : 6}
        rx={aluminum ? 1.5 : 0}
        fill={shadeHex(spec.railColor, -8)}
      />

      {aluminum ? (
        <AluminumHeadrail
          x={x}
          y={bodyY}
          width={blindW}
          height={railH}
          color={spec.railColor}
        />
      ) : null}

      {aluminum && !spec.motor ? (
        <TiltWand
          x={spec.controlSide === "left" ? pullX - 7 : pullX + 7}
          y={bodyY + railH / 2}
          length={Math.max(30, bodyH * 0.55)}
        />
      ) : null}
      <PullControl spec={spec} frame={frame} />
    </SchematicSvg>
  );
}

function Tape({
  x,
  y,
  h,
  color,
}: {
  x: number;
  y: number;
  h: number;
  color: string;
}) {
  return (
    <rect
      x={x}
      y={y}
      width={8}
      height={h}
      rx={0.6}
      fill={color}
      opacity={0.95}
    />
  );
}

function Ladder({
  x,
  y,
  h,
  color,
}: {
  x: number;
  y: number;
  h: number;
  color: string;
}) {
  if (color.startsWith("url(")) {
    return (
      <g>
        <rect x={x} y={y} width="2.4" height={h} fill={color} />
        <rect x={x + 4.6} y={y} width="2.4" height={h} fill={color} />
      </g>
    );
  }
  const rungs = 8;
  return (
    <g stroke={color} fill="none" strokeWidth="0.7">
      <line x1={x} y1={y} x2={x} y2={y + h} />
      <line x1={x + 5} y1={y} x2={x + 5} y2={y + h} />
      {Array.from({ length: rungs }, (_, index) => {
        const yy = y + ((index + 1) / (rungs + 1)) * h;
        return <line key={index} x1={x} y1={yy} x2={x + 5} y2={yy} />;
      })}
    </g>
  );
}

/** Aluminum headrail: a channel wider than the slats, so a light slat colour still reads as a rail. */
function AluminumHeadrail({
  x,
  y,
  width,
  height,
  color,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
}) {
  const over = 4;
  return (
    <g>
      <rect
        x={x - over}
        y={y}
        width={width + over * 2}
        height={height}
        rx={1.4}
        fill={shadeHex(color, -8)}
        stroke={shadeHex(color, -46)}
        strokeWidth={0.8}
      />
      <rect
        x={x - over + 1.1}
        y={y + 1.1}
        width={width + (over - 1.1) * 2}
        height={height * 0.38}
        rx={0.5}
        fill={shadeHex(color, 26)}
      />
      <line
        x1={x - over + 1}
        x2={x + width + over - 1}
        y1={y + height - 1.7}
        y2={y + height - 1.7}
        stroke={shadeHex(color, -52)}
        strokeWidth={1.15}
      />
      <rect
        x={x - over - 1.4}
        y={y + 0.8}
        width={2.6}
        height={height - 1.6}
        rx={0.5}
        fill={shadeHex(color, -30)}
      />
      <rect
        x={x + width + over - 1.2}
        y={y + 0.8}
        width={2.6}
        height={height - 1.6}
        rx={0.5}
        fill={shadeHex(color, -30)}
      />
    </g>
  );
}

function LadderCord({
  x,
  y,
  h,
  color,
}: {
  x: number;
  y: number;
  h: number;
  color: string;
}) {
  return (
    <g stroke={color} strokeWidth="0.45" opacity={0.9}>
      <line x1={x - 1.6} y1={y} x2={x - 1.6} y2={y + h} />
      <line x1={x + 1.6} y1={y} x2={x + 1.6} y2={y + h} />
    </g>
  );
}

function TiltWand({ x, y, length }: { x: number; y: number; length: number }) {
  return (
    <g>
      <line
        x1={x}
        y1={y}
        x2={x}
        y2={y + length}
        stroke="#cbd5e1"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <line
        x1={x - 0.5}
        y1={y}
        x2={x - 0.5}
        y2={y + length}
        stroke="#f8fafc"
        strokeWidth="0.6"
      />
    </g>
  );
}
