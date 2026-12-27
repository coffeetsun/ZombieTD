import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import sharp from 'sharp';
import { layersOf, repaint, type Face, type Sex } from './face.ts';
import type { Sheet } from './master.ts';
import { at, PIXELS, SIZE, type Plane } from './raster.ts';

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

/** `x.hole.webp` says what a part takes away from the head: 0 for nothing. */
export async function writeHole(file: string, hole: Plane, size: number): Promise<number> {
  const grey = Buffer.from(Uint8ClampedArray.from(hole, (v) => 255 * v));
  return (await sharp(grey, { raw: { width: SIZE, height: SIZE, channels: 1 } }).resize(size, size).webp({ quality: 90 }).toFile(`${file}.webp`)).size;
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

const holes = new Map<string, Promise<Buffer | undefined>>();
function loadHole(file: string): Promise<Buffer | undefined> {
  let hole = holes.get(file);
  if (!hole) {
    hole = existsSync(`${file}.hole.webp`) ? sharp(`${file}.hole.webp`).extractChannel(0).raw().toBuffer() : Promise.resolve(undefined);
    holes.set(file, hole);
  }
  return hole;
}

/** A face put together from its cut parts, repainted, on a plain ground. */
export async function stack(folder: string, face: Face, ground: readonly [number, number, number]): Promise<{ data: Buffer; size: number }> {
  const laid = layersOf(face);
  const taken = (await Promise.all(laid.map(({ name }) => loadHole(`${folder}/${name}`)))).filter((hole) => hole !== undefined);
  let out: Float32Array | undefined;
  /** How much of what is seen so far is bare skin: what lies on skin goes nowhere else. */
  let bare: Float32Array | undefined;
  for (const { layer, name, on } of laid) {
    const sheet = await load(`${folder}/${name}`);
    // Only some hair has a part that hangs behind. Everything else must be there.
    if (!sheet && layer !== 'back') throw new Error(`${folder}/${name}.webp is missing: cut the parts first`);
    if (!sheet) continue;
    const { rgba, paint } = sheet;
    const count = rgba.length / 4;
    out ??= Float32Array.from({ length: 3 * count }, (_, i) => at(ground, i % 3));
    bare ??= new Float32Array(count);
    for (let i = 0; i < count; i++) {
      let a = at(rgba, 4 * i + 3) / 255;
      if (on === 'skin') a *= at(bare, i);
      if (layer === 'head') for (const hole of taken) a *= 1 - at(hole, i) / 255;
      if (a === 0) continue;
      const skin = at(paint, 3 * i) / 255;
      const colour = repaint(layer, face.sex, face.tones, [at(rgba, 4 * i), at(rgba, 4 * i + 1), at(rgba, 4 * i + 2)],
        skin, at(paint, 3 * i + 1) / 255, at(paint, 3 * i + 2) / 255, face.dead !== undefined);
      for (let c = 0; c < 3; c++) out[3 * i + c] = at(out, 3 * i + c) * (1 - a) + at(colour, c) * a;
      if (on !== 'skin') bare[i] = at(bare, i) * (1 - a) + a * skin;
    }
  }
  if (!out) throw new Error(`no cut parts in ${folder}`);
  return { data: Buffer.from(Uint8ClampedArray.from(out)), size: Math.sqrt(out.length / 3) };
}

export const SEXES: readonly Sex[] = ['f', 'm'];
