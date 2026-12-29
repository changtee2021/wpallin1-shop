const SAMPLE_SIZE = 48;
const CROP_RATIO = 0.6;

type Rgb = [number, number, number];

function toHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
}

function isBackgroundLike([r, g, b]: Rgb): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return min > 225 && max - min < 18;
}

/**
 * Dominant colour of the centre of an RGBA pixel buffer. Near-white studio backdrop
 * is skipped unless it covers most of the crop (a genuinely white tape or cord).
 */
export function dominantColorFromPixels(data: Uint8ClampedArray): string | null {
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  let total = 0;
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3]! < 128) continue;
    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    bucket.n += 1;
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    buckets.set(key, bucket);
    total += 1;
  }
  if (total === 0) return null;

  const ranked = [...buckets.values()]
    .map((bk) => ({ n: bk.n, rgb: [bk.r / bk.n, bk.g / bk.n, bk.b / bk.n] as Rgb }))
    .sort((a, b) => b.n - a.n);

  const backgroundShare =
    ranked.filter((bk) => isBackgroundLike(bk.rgb)).reduce((sum, bk) => sum + bk.n, 0) / total;
  const pool =
    backgroundShare < 0.7 ? ranked.filter((bk) => !isBackgroundLike(bk.rgb)) : ranked;
  const top = pool[0];
  if (!top) return null;

  const [tr, tg, tb] = top.rgb;
  let n = 0;
  const sum: Rgb = [0, 0, 0];
  for (const bk of pool) {
    const [r, g, b] = bk.rgb;
    if (Math.abs(r - tr) + Math.abs(g - tg) + Math.abs(b - tb) > 60) continue;
    n += bk.n;
    sum[0] += r * bk.n;
    sum[1] += g * bk.n;
    sum[2] += b * bk.n;
  }
  return toHex([sum[0] / n, sum[1] / n, sum[2] / n]);
}

export async function extractSwatchColor(url: string): Promise<string | null> {
  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.src = url;
    await img.decode();

    const canvas = document.createElement("canvas");
    canvas.width = SAMPLE_SIZE;
    canvas.height = SAMPLE_SIZE;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    const sw = img.naturalWidth * CROP_RATIO;
    const sh = img.naturalHeight * CROP_RATIO;
    ctx.drawImage(
      img,
      (img.naturalWidth - sw) / 2,
      (img.naturalHeight - sh) / 2,
      sw,
      sh,
      0,
      0,
      SAMPLE_SIZE,
      SAMPLE_SIZE,
    );
    return dominantColorFromPixels(ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data);
  } catch {
    return null;
  }
}
