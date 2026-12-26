import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import sharp from 'sharp';
import { ORDER, nameOf, repaint, type Face, type Layer, type Sex } from './face.ts';
import type { Sheet } from './cut.ts';
import { at, PIXELS, SIZE } from './raster.ts';

/** Cut parts as files: `x.webp` has colour and transparency, `x.paint.webp` the shares of skin, hair and iris or hat. */
export async function writeSheet(file: string, sheet: Sheet, size: number): Promise<number> {
  const rgba = Buffer.alloc(4 * PIXELS);
  const paint = Buffer.alloc(3 * PIXELS);
  for (let i = 0; i < PIXELS; i++) {
    const a = Math.round(255 * at(sheet.alpha, i));
    if (a === 0) continue;
    for (let c = 0; c < 3; c++) {
      rgba[4 * i + c] = Math.round(at(sheet.colour, 3 * i + c));
      // Sixteen steps are enough, and pack much smaller.
      paint[3 * i + c] = Math.round(15 * at(sheet.paint, 3 * i + c)) * 17;
    }
    rgba[4 * i + 3] = a;
  }
  await mkdir(dirname(file), { recursive: true });
  const colour = await sharp(rgba, { raw: { width: SIZE, height: SIZE, channels: 4 } }).resize(size, size, { kernel: 'lanczos3' })
    .webp({ quality: 88, alphaQuality: 95, smartSubsample: true, effort: 4 }).toFile(`${file}.webp`);
  const shares = await sharp(paint, { raw: { width: SIZE, height: SIZE, channels: 3 } }).resize(size, size, { kernel: 'nearest' })
    .webp({ lossless: true, effort: 3 }).toFile(`${file}.paint.webp`);
  return colour.size + shares.size;
}

interface Stored { readonly rgba: Buffer; readonly paint: Buffer }
const kept = new Map<string, Promise<Stored | undefined>>();

function load(file: string): Promise<Stored | undefined> {
  let sheet = kept.get(file);
  if (!sheet) {
    sheet = !existsSync(`${file}.webp`) ? Promise.resolve(undefined) : (async () => ({
      rgba: await sharp(`${file}.webp`).ensureAlpha().raw().toBuffer(),
      paint: await sharp(`${file}.paint.webp`).removeAlpha().raw().toBuffer(),
    }))();
    kept.set(file, sheet);
  }
  return sheet;
}

const fileOf = (folder: string, face: Face, layer: Layer): string | undefined => {
  if (layer === 'head') return `${folder}/${face.sex}/head`;
  const n = face.parts[layer === 'back' ? 'hair' : layer];
  return n === 0 ? undefined : `${folder}/${nameOf(face.sex, layer === 'back' ? 'hair' : layer, n)}${layer === 'back' ? '.back' : ''}`;
};

/** A face put together from its cut parts, repainted, on a plain ground. */
export async function stack(folder: string, face: Face, ground: readonly [number, number, number]): Promise<{ data: Buffer; size: number }> {
  let out: Float32Array | undefined;
  for (const layer of ORDER) {
    const file = fileOf(folder, face, layer);
    if (!file) continue;
    const sheet = await load(file);
    // Only some hair has a part that hangs behind. Everything else must be there.
    if (!sheet && layer !== 'back') throw new Error(`${file}.webp is missing: cut the parts first`);
    if (!sheet) continue;
    const { rgba, paint } = sheet;
    const count = rgba.length / 4;
    out ??= Float32Array.from({ length: 3 * count }, (_, i) => at(ground, i % 3));
    for (let i = 0; i < count; i++) {
      const a = at(rgba, 4 * i + 3) / 255;
      if (a === 0) continue;
      const colour = repaint(layer, face.sex, face.tones, [at(rgba, 4 * i), at(rgba, 4 * i + 1), at(rgba, 4 * i + 2)],
        at(paint, 3 * i) / 255, at(paint, 3 * i + 1) / 255, at(paint, 3 * i + 2) / 255);
      for (let c = 0; c < 3; c++) out[3 * i + c] = at(out, 3 * i + c) * (1 - a) + at(colour, c) * a;
    }
  }
  if (!out) throw new Error(`no cut parts in ${folder}`);
  return { data: Buffer.from(Uint8ClampedArray.from(out)), size: Math.sqrt(out.length / 3) };
}

export const SEXES: readonly Sex[] = ['f', 'm'];
