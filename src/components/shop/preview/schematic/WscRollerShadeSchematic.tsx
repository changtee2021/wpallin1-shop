import * as React from "react";
import {
  shadeHex,
  zebraPull,
  type WscFabricPattern,
} from "../wsc-blind-preview";
import {
  ChainWeightGradient,
  PullControl,
  SchematicSvg,
  Valance,
  VerticalGradient,
  schematicFrame,
  type WscSchematicProps,
} from "./WscSchematicParts";

const toneCache = new Map<string, string>();

/** Average colour of a cloth photo. The weave uses this; the photo is not stretched. */
function useFabricTone(url: string | null, fallback: string): string {
  const [tone, setTone] = React.useState(
    () => (url ? toneCache.get(url) : undefined) ?? fallback,
  );

  React.useEffect(() => {
    if (!url || typeof document === "undefined") {
      setTone(fallback);
      return;
    }
    const cached = toneCache.get(url);
    if (cached) {
      setTone(cached);
      return;
    }
    let cancel = false;
    const img = new Image();
    img.onload = () => {
      const size = 12;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx || cancel) return;
      ctx.drawImage(img, 0, 0, size, size);
      let pixels: Uint8ClampedArray;
      try {
        pixels = ctx.getImageData(0, 0, size, size).data;
      } catch {
        return;
      }
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] < 200) continue;
        r += pixels[i];
        g += pixels[i + 1];
        b += pixels[i + 2];
        n += 1;
      }
      if (!n || cancel) return;
      const hex = `#${[r, g, b]
        .map((part) => Math.round(part / n).toString(16).padStart(2, "0"))
        .join("")}`;
      toneCache.set(url, hex);
      setTone(hex);
    };
    img.src = url;
    return () => {
      cancel = true;
    };
  }, [url, fallback]);

  return tone;
}

/** Fixed-size weave. The tile does not grow when the blind is wider. */
function FabricWeave({
  id,
  color,
  kind,
}: {
  id: string;
  color: string;
  kind: WscFabricPattern;
}) {
  const dark = shadeHex(color, -32);
  const light = shadeHex(color, 24);
  if (kind === "band") {
    return (
      <pattern id={id} width="6" height="8" patternUnits="userSpaceOnUse">
        <rect width="6" height="8" fill={color} />
        <rect width="6" height="2.2" fill={dark} opacity="0.62" />
        <rect y="4.4" width="6" height="1" fill={light} opacity="0.5" />
      </pattern>
    );
  }
  if (kind === "mesh") {
    return (
      <pattern id={id} width="4" height="4" patternUnits="userSpaceOnUse">
        <rect width="4" height="4" fill={color} />
        <circle cx="1" cy="1" r="0.32" fill={dark} opacity="0.45" />
        <circle cx="3" cy="3" r="0.26" fill={light} opacity="0.6" />
      </pattern>
    );
  }
  if (kind === "light") {
    return (
      <pattern id={id} width="5" height="5" patternUnits="userSpaceOnUse">
        <rect width="5" height="5" fill={light} />
        <path d="M0 2.5H5M2.5 0V5" stroke={dark} strokeWidth="0.22" opacity="0.35" />
      </pattern>
    );
  }
  return (
    <pattern id={id} width="4" height="4" patternUnits="userSpaceOnUse">
      <rect width="4" height="4" fill={color} />
      <path d="M0 2H4M2 0V4" stroke={dark} strokeWidth="0.28" opacity="0.5" />
      <path d="M0 0L4 4M4 0L0 4" stroke={light} strokeWidth="0.18" opacity="0.45" />
    </pattern>
  );
}

const ZEBRA_BAND = 16;

/**
 * One zebra cloth looped over the tube. Equal sheer and opaque bands.
 * shiftBands 0 lines the sheers up (light stripes). shiftBands 1 covers
 * every sheer with the other layer's opaque band.
 */
function ZebraCloth({
  clipId,
  x,
  y,
  width,
  height,
  tone,
  shiftBands,
  raise,
  showWindow,
}: {
  clipId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  tone: string;
  shiftBands: number;
  raise: number;
  showWindow: boolean;
}) {
  const band = ZEBRA_BAND;
  const shift = shiftBands * band;
  const scroll = raise * Math.max(height, band * 4);
  const start = y - scroll - band * 4;
  const end = y + height + band * 2;
  const frontOpaque = shadeHex(tone, -8);
  // The back band stays lighter than the front cloth, but only by a short step.
  const backOpaque = shadeHex(tone, 3);
  const seam = shadeHex(tone, -36);
  const bands: React.ReactNode[] = [];
  let i = 0;
  for (let by = start; by < end; by += band * 2) {
    bands.push(
      <rect
        key={`back-${i}`}
        x={x}
        y={by + band + shift}
        width={width}
        height={band}
        fill={backOpaque}
      />,
      <rect
        key={`front-${i}`}
        x={x}
        y={by + band}
        width={width}
        height={band}
        fill={frontOpaque}
      />,
    );
    i += 1;
  }
  const seams: React.ReactNode[] = [];
  if (shiftBands > 0.85) {
    for (let sy = start; sy < end; sy += band) {
      seams.push(
        <line
          key={`seam-${sy}`}
          x1={x}
          y1={sy + band}
          x2={x + width}
          y2={sy + band}
          stroke={seam}
          strokeWidth="0.55"
          opacity="0.55"
        />,
      );
    }
  }
  return (
    <>
      <clipPath id={clipId}>
        <rect x={x} y={y} width={width} height={height} />
      </clipPath>
      <g data-zebra={shiftBands < 0.5 ? "open" : "closed"} clipPath={`url(#${clipId})`}>
        {showWindow ? (
          <rect x={x} y={y} width={width} height={height} fill="#e7f0f8" />
        ) : null}
        {bands}
        {seams}
      </g>
    </>
  );
}

/** Roller shade: tube or cover, fine cloth weave, chain. Double Roll adds a second cloth. */
export function WscRollerShadeSchematic({
  spec,
  liftPct = 0,
  liftBackPct = 0,
  roomPhotoUrl,
  className,
}: WscSchematicProps) {
  const uid = React.useId().replace(/:/g, "");
  const weaveId = `wsc-roller-weave-${uid}`;
  const backWeaveId = `wsc-roller-back-weave-${uid}`;
  const tubeId = `wsc-roller-tube-${uid}`;
  const frontTone = useFabricTone(spec.materialTextureUrl, spec.materialColor);
  const backTone = useFabricTone(
    spec.backMaterialTextureUrl,
    spec.backMaterialColor ?? "#f3efe8",
  );

  const frame = schematicFrame(spec);
  const { x, blindW, bodyY, bodyH } = frame;
  const lift = Math.min(1, Math.max(0, liftPct / 100));
  const backLift = spec.doubleRoll ? Math.min(1, Math.max(0, liftBackPct / 100)) : lift;
  const frontZebra = spec.fabricPattern === "band";
  const backZebra = spec.backFabricPattern === "band";
  const frontMotion = frontZebra ? zebraPull(liftPct) : null;
  const backMotion = backZebra ? zebraPull(spec.doubleRoll ? liftBackPct : liftPct) : null;
  const barH = 5;
  const cover = spec.valance;
  const hideRail = cover === "wall_bracket";
  const coverH = cover === "square" ? 16 : cover === "smooth" || cover === "fabric_insert" ? 12 : 0;

  const panel = (amount: number) => {
    const tubeH = hideRail ? 4 : coverH > 0 ? coverH : 10 + amount * 3;
    const dropH = Math.max(tubeH + barH + 2, bodyH * (1 - amount * 0.94));
    const fabricTop = bodyY + tubeH - 1;
    const fabricH = Math.max(0, bodyY + dropH - barH - fabricTop);
    return { tubeH, dropH, fabricTop, fabricH };
  };

  const front = panel(frontMotion ? frontMotion.raise : lift);
  const back = panel(backMotion ? backMotion.raise : backLift);
  const backChainX = spec.controlSide === "left" ? x + blindW + 9 : x - 9;
  const showTube = !hideRail && coverH === 0;
  const railLine = shadeHex(spec.railColor, -52);

  return (
    <SchematicSvg
      frame={frame}
      spec={spec}
      roomPhotoUrl={roomPhotoUrl}
      className={className}
      ariaLabel="ตัวอย่างม่านม้วนตามตัวเลือก"
      defs={
        <>
          <FabricWeave id={weaveId} color={frontTone} kind={spec.fabricPattern} />
          {spec.doubleRoll ? (
            <FabricWeave id={backWeaveId} color={backTone} kind={spec.backFabricPattern} />
          ) : null}
          <VerticalGradient
            id={tubeId}
            light={shadeHex(spec.railColor, 30)}
            base={spec.railColor}
            dark={shadeHex(spec.railColor, -30)}
          />
          <ChainWeightGradient />
        </>
      }
    >
      {spec.doubleRoll && back.fabricH > 0 ? (
        <>
          {backZebra ? (
            <ZebraCloth
              clipId={`${uid}-zebra-back`}
              x={x - 3}
              y={back.fabricTop}
              width={blindW + 6}
              height={back.fabricH}
              tone={backTone}
              shiftBands={backMotion?.shiftBands ?? 0}
              raise={backMotion?.raise ?? 0}
              showWindow={!roomPhotoUrl}
            />
          ) : (
            <rect
              x={x - 3}
              y={back.fabricTop}
              width={blindW + 6}
              height={back.fabricH}
              fill={`url(#${backWeaveId})`}
            />
          )}
          <rect
            x={x - 3}
            y={bodyY + back.dropH - barH}
            width={blindW + 6}
            height={barH}
            rx={1}
            fill={shadeHex(spec.railColor, -20)}
            stroke={railLine}
            strokeWidth="0.65"
          />
        </>
      ) : null}

      {front.fabricH > 0 ? (
        frontZebra ? (
          <ZebraCloth
            clipId={`${uid}-zebra-front`}
            x={x + 1}
            y={front.fabricTop}
            width={blindW - 2}
            height={front.fabricH}
            tone={frontTone}
            shiftBands={frontMotion?.shiftBands ?? 0}
            raise={frontMotion?.raise ?? 0}
            showWindow={!roomPhotoUrl && !spec.doubleRoll}
          />
        ) : (
          <rect
            x={x + 1}
            y={front.fabricTop}
            width={blindW - 2}
            height={front.fabricH}
            fill={`url(#${weaveId})`}
          />
        )
      ) : null}
      <rect
        x={x}
        y={bodyY + front.dropH - barH}
        width={blindW}
        height={barH}
        rx={2}
        fill={shadeHex(spec.railColor, -12)}
        stroke={railLine}
        strokeWidth="0.65"
      />

      {showTube && spec.doubleRoll ? (
        <rect
          x={x - 1}
          y={bodyY + 7}
          width={blindW + 2}
          height={7}
          rx={3.5}
          fill={shadeHex(spec.railColor, -18)}
          stroke={railLine}
          strokeWidth="0.65"
        />
      ) : null}
      {showTube ? (
        <>
          <rect
            x={x - 2}
            y={bodyY}
            width={blindW + 4}
            height={front.tubeH}
            rx={front.tubeH / 2}
            fill={`url(#${tubeId})`}
            stroke={shadeHex(spec.railColor, -48)}
            strokeWidth="1.15"
          />
          <line
            x1={x - 1}
            y1={bodyY + 1.4}
            x2={x + blindW + 1}
            y2={bodyY + 1.4}
            stroke={shadeHex(spec.railColor, -58)}
            strokeWidth="1.15"
            strokeLinecap="round"
          />
          <line
            x1={x - 1}
            y1={bodyY + front.tubeH - 1.4}
            x2={x + blindW + 1}
            y2={bodyY + front.tubeH - 1.4}
            stroke={shadeHex(spec.railColor, -58)}
            strokeWidth="1.15"
            strokeLinecap="round"
          />
          <rect
            x={x - 4}
            y={bodyY + 1}
            width={3}
            height={front.tubeH - 2}
            rx={1}
            fill={shadeHex(spec.railColor, -40)}
            stroke={railLine}
            strokeWidth="0.55"
          />
          <rect
            x={x + blindW + 1}
            y={bodyY + 1}
            width={3}
            height={front.tubeH - 2}
            rx={1}
            fill={shadeHex(spec.railColor, -40)}
            stroke={railLine}
            strokeWidth="0.55"
          />
        </>
      ) : null}

      {cover === "smooth" ? (
        <path
          d={`M${x - 5} ${bodyY + coverH} V${bodyY + coverH / 2} A${coverH / 2} ${coverH / 2} 0 0 1 ${x - 5 + coverH / 2} ${bodyY} H${x + blindW + 5 - coverH / 2} A${coverH / 2} ${coverH / 2} 0 0 1 ${x + blindW + 5} ${bodyY + coverH / 2} V${bodyY + coverH} Z`}
          fill={spec.railColor}
          stroke={railLine}
          strokeWidth="0.75"
          strokeLinejoin="round"
        />
      ) : null}
      {cover === "square" ? (
        <rect
          x={x - 6}
          y={bodyY - 1}
          width={blindW + 12}
          height={coverH}
          rx={1}
          fill={spec.railColor}
          stroke={railLine}
          strokeWidth="0.75"
        />
      ) : null}
      {cover === "fabric_insert" ? (
        <g>
          <rect
            x={x - 5}
            y={bodyY}
            width={blindW + 10}
            height={coverH}
            rx={1.5}
            fill={spec.valanceColor}
            stroke={shadeHex(spec.valanceColor, -40)}
            strokeWidth="0.75"
          />
          <rect
            x={x}
            y={bodyY + 2.2}
            width={blindW}
            height={coverH - 4.4}
            fill={shadeHex(spec.valanceColor, 22)}
            stroke={shadeHex(spec.valanceColor, -28)}
            strokeWidth="0.45"
          />
        </g>
      ) : null}
      {hideRail ? (
        <g>
          <path
            d={`M${x - 10} ${bodyY - 8} H${x + 6} V${bodyY + 3}`}
            fill="none"
            stroke={railLine}
            strokeWidth="1.15"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <path
            d={`M${x + blindW + 10} ${bodyY - 8} H${x + blindW - 6} V${bodyY + 3}`}
            fill="none"
            stroke={railLine}
            strokeWidth="1.15"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <line
            x1={x + 4}
            y1={bodyY}
            x2={x + 4}
            y2={bodyY + front.dropH}
            stroke={railLine}
            strokeWidth="0.7"
          />
          <line
            x1={x + blindW - 4}
            y1={bodyY}
            x2={x + blindW - 4}
            y2={bodyY + front.dropH}
            stroke={railLine}
            strokeWidth="0.7"
          />
        </g>
      ) : null}
      {spec.sideTrack ? (
        <g>
          <rect
            x={x - 5}
            y={front.fabricTop}
            width="2.4"
            height={front.fabricH + barH}
            rx="0.4"
            fill={shadeHex(spec.railColor, -10)}
            stroke={railLine}
            strokeWidth="0.45"
          />
          <rect
            x={x + blindW + 2.6}
            y={front.fabricTop}
            width="2.4"
            height={front.fabricH + barH}
            rx="0.4"
            fill={shadeHex(spec.railColor, -10)}
            stroke={railLine}
            strokeWidth="0.45"
          />
        </g>
      ) : null}

      <Valance spec={spec} frame={frame} fill={shadeHex(spec.valanceColor, 6)} />
      <PullControl spec={spec} frame={frame} />
      {spec.doubleRoll ? <PullControl spec={spec} frame={frame} pullX={backChainX} /> : null}
    </SchematicSvg>
  );
}
