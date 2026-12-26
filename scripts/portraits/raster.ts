import sharp from 'sharp';

/**
 * Plain picture arithmetic for the portrait cutter. A picture is 1024 by 1024 with three numbers a pixel (0 to 255), a
 * plane has one number a pixel, a mask is a plane of 0 and 1. Nothing here knows what a face is.
 */
export const SIZE = 1024;
export const PIXELS = SIZE * SIZE;

export type Picture = Float32Array;
export type Plane = Float32Array;
/** Left, top, right, bottom. */
export type Box = readonly [number, number, number, number];

export const clamp = (value: number, low = 0, high = 1): number => (value < low ? low : value > high ? high : value);
export const ramp = (value: number, from: number, to: number): number => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
export const at = (list: ArrayLike<number>, i: number): number => list[i] ?? 0;
export const plane = (): Plane => new Float32Array(PIXELS);
export const luma = (p: Picture, i: number): number => 0.3 * at(p, 3 * i) + 0.59 * at(p, 3 * i + 1) + 0.11 * at(p, 3 * i + 2);

export function planeOf(make: (i: number, x: number, y: number) => number): Plane {
  const out = plane();
  for (let i = 0; i < PIXELS; i++) out[i] = make(i, i % SIZE, Math.floor(i / SIZE));
  return out;
}

export async function readPicture(file: string): Promise<Picture> {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.width !== SIZE || info.height !== SIZE || info.channels !== 3) throw new Error(`${file} is not ${SIZE} by ${SIZE}`);
  return Float32Array.from(data);
}

/** The mean over a square of 2 r + 1, along one axis and then the other. */
export function blur(from: Plane, r: number, times = 1): Plane {
  let source = from;
  for (let n = 0; n < times; n++) source = blurAlong(blurAlong(source, r, 1, SIZE), r, SIZE, 1);
  return source;
}

function blurAlong(from: Plane, r: number, step: number, line: number): Plane {
  const out = plane();
  for (let l = 0; l < SIZE; l++) {
    const start = l * line;
    let sum = 0;
    for (let k = 0; k < r; k++) sum += from[start + k * step] as number;
    for (let k = 0; k < SIZE; k++) {
      if (k + r < SIZE) sum += from[start + (k + r) * step] as number;
      if (k > r) sum -= from[start + (k - r - 1) * step] as number;
      out[start + k * step] = sum / (Math.min(k + r, SIZE - 1) - Math.max(k - r, 0) + 1);
    }
  }
  return out;
}

/** A mask made larger by r pixels all round (r below 0 makes it smaller). */
export function grow(mask: Plane, r: number): Plane {
  const out = plane();
  for (let i = 0; i < PIXELS; i++) if ((mask[i] as number) > 0.5) out[i] = 1;
  const to = r > 0 ? 1 : 0;
  // Only what lies next to the last step's change can change in the next. Outside the picture nothing counts.
  let edge: number[] = [];
  const other = 1 - to;
  for (let i = 0; i < PIXELS; i++) {
    if (out[i] === to && (out[i - 1] === other || out[i + 1] === other || out[i - SIZE] === other || out[i + SIZE] === other)) edge.push(i);
  }
  for (let n = 0; n < Math.abs(r); n++) {
    // By turns with four and with eight neighbours, which comes near to a round shape.
    const around = n % 2 === 1 ? AROUND : BESIDE;
    const next: number[] = [];
    for (const i of edge) for (const d of around) {
      if (out[i + d] !== other) continue;
      out[i + d] = to;
      next.push(i + d);
    }
    edge = next;
  }
  return out;
}
const BESIDE = [-1, 1, -SIZE, SIZE];
const AROUND = [...BESIDE, -SIZE - 1, -SIZE + 1, SIZE - 1, SIZE + 1];

export interface Patch { readonly pixels: readonly number[]; readonly box: Box }

/** The pieces of a mask that hang together, by their four neighbours. */
export function patches(mask: Plane): Patch[] {
  const seen = new Uint8Array(PIXELS);
  const out: Patch[] = [];
  for (let first = 0; first < PIXELS; first++) {
    if (at(mask, first) < 0.5 || seen[first]) continue;
    const pixels = [first];
    seen[first] = 1;
    let [left, top, right, bottom] = [SIZE, SIZE, 0, 0];
    for (let n = 0; n < pixels.length; n++) {
      const i = at(pixels, n);
      const x = i % SIZE;
      const y = (i - x) / SIZE;
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
      const go = (j: number): void => { if (at(mask, j) >= 0.5 && !seen[j]) { seen[j] = 1; pixels.push(j); } };
      if (x > 0) go(i - 1);
      if (x < SIZE - 1) go(i + 1);
      if (y > 0) go(i - SIZE);
      if (y < SIZE - 1) go(i + SIZE);
    }
    out.push({ pixels, box: [left, top, right, bottom] });
  }
  return out;
}

export function keepPatches(mask: Plane, keep: (patch: Patch) => boolean): Plane {
  const out = plane();
  for (const patch of patches(mask)) if (keep(patch)) for (const i of patch.pixels) out[i] = 1;
  return out;
}

/** Fills the holes of a mask that `fill` says yes to. */
export function fillHoles(mask: Plane, fill: (patch: Patch) => boolean): Plane {
  const holes = keepPatches(planeOf((i) => (at(mask, i) < 0.5 ? 1 : 0)), fill);
  return planeOf((i) => Math.max(at(mask, i), at(holes, i)));
}

/** Paints over what a mask covers with a smooth surface that runs on from its edges, and gives it the grain of skin. */
export function paintOver(from: Picture, mask: Plane, grain = 0): Picture {
  const out = Float32Array.from(from);
  for (const { pixels, box } of patches(mask)) {
    const [left, top, right, bottom] = box;
    for (let c = 0; c < 3; c++) {
      // Start with a mix of what lies left and right and above and below, then smooth until it settles.
      for (const i of pixels) {
        const x = i % SIZE;
        const y = (i - x) / SIZE;
        let sum = 0;
        let weight = 0;
        for (const [d, limit] of [[-1, x - left + 1], [1, right - x + 1], [-SIZE, y - top + 1], [SIZE, bottom - y + 1]] as const) {
          for (let n = 1; n <= limit; n++) {
            const j = i + d * n;
            if (at(mask, j) > 0.5) continue;
            sum += at(from, 3 * j + c) / n;
            weight += 1 / n;
            break;
          }
        }
        if (weight > 0) out[3 * i + c] = sum / weight;
      }
      for (let n = 0; n < 400; n++) {
        for (const i of pixels) {
          const mean = (at(out, 3 * (i - 1) + c) + at(out, 3 * (i + 1) + c) + at(out, 3 * (i - SIZE) + c) + at(out, 3 * (i + SIZE) + c)) / 4;
          out[3 * i + c] = at(out, 3 * i + c) + 1.8 * (mean - at(out, 3 * i + c));
        }
      }
    }
    if (grain > 0) {
      for (const i of pixels) {
        const n = (Math.imul(i ^ (i >>> 7), 0x9e3779b1) >>> 24) / 255 - 0.5;
        for (let c = 0; c < 3; c++) out[3 * i + c] = at(out, 3 * i + c) + n * grain;
      }
    }
  }
  return out;
}

/** Moves a picture by part of a pixel, so that what stood at x + dx stands at x. */
export function moved(from: Picture, dx: number, dy: number): Picture {
  if (Math.hypot(dx, dy) < 0.12) return from;
  const out = new Float32Array(from.length);
  const [x0, y0] = [Math.floor(dx), Math.floor(dy)];
  const [across, down] = [cubic(dx - x0), cubic(dy - y0)];
  const inside = (v: number): number => clamp(v, 0, SIZE - 1);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) for (let c = 0; c < 3; c++) {
    let sum = 0;
    for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) {
      sum += at(across, u) * at(down, v) * at(from, 3 * (inside(y + y0 + v - 1) * SIZE + inside(x + x0 + u - 1)) + c);
    }
    out[3 * (y * SIZE + x) + c] = clamp(sum, 0, 255);
  }
  return out;
}

/** The four weights of a curve through four points, at t between the middle two. */
function cubic(t: number): number[] {
  return [(-t + 2 * t * t - t ** 3) / 2, (2 - 5 * t * t + 3 * t ** 3) / 2, (t + 4 * t * t - 3 * t ** 3) / 2, (t ** 3 - t * t) / 2];
}

/** How far a picture stands from another inside a box, in parts of a pixel: least squares on the slopes. */
export function shiftBetween(from: Picture, to: Picture, [left, top, right, bottom]: Box): readonly [number, number] {
  let [xx, xy, yy, xd, yd] = [0, 0, 0, 0, 0];
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
    const i = y * SIZE + x;
    const gx = (luma(from, i + 1) - luma(from, i - 1)) / 2;
    const gy = (luma(from, i + SIZE) - luma(from, i - SIZE)) / 2;
    const d = luma(to, i) - luma(from, i);
    const w = 1 / (1 + (d / 20) ** 2);
    xx += w * gx * gx; xy += w * gx * gy; yy += w * gy * gy; xd += w * gx * d; yd += w * gy * d;
  }
  const det = xx * yy - xy * xy;
  return det < 1 ? [0, 0] : [-(yy * xd - xy * yd) / det, -(xx * yd - xy * xd) / det];
}
