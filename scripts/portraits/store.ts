import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import sharp from 'sharp';
import { type Canvas, groundOf, laySteps, type Sheet as Cut, takesFrom } from '../../src/art/person/portrait.ts';
import type { Sex } from '../../src/content/faces.ts';
import { runAll } from '../../src/core/steps.ts';
import { type Face, layersOf } from '../../src/sim/person/face.ts';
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

/** `x.hole.webp` says what a wound takes away from the head, or a hat from the hair: 0 for nothing. */
export async function writeHole(file: string, hole: Plane, size: number): Promise<number> {
  const grey = Buffer.from(Uint8ClampedArray.from(hole, (v) => 255 * v));
  return (await sharp(grey, { raw: { width: SIZE, height: SIZE, channels: 1 } }).resize(size, size).webp({ quality: 90 }).toFile(`${file}.webp`)).size;
}

const kept = new Map<string, Promise<Cut | undefined>>();

function load(file: string): Promise<Cut | undefined> {
  let sheet = kept.get(file);
  if (!sheet) {
    sheet = !existsSync(`${file}.webp`) ? Promise.resolve(undefined) : (async () => {
      const { data: rgba, info } = await sharp(`${file}.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      return { x: 0, y: 0, w: info.width, h: info.height, rgba, paint: await sharp(`${file}.paint.webp`).ensureAlpha().raw().toBuffer() };
    })();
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
  const taken = await Promise.all(laid.map(({ name }) => loadHole(`${folder}/${name}`)));
  let picture: Canvas | undefined;
  for (const one of laid) {
    const sheet = await load(`${folder}/${one.name}`);
    // Only some hair has a part that hangs behind. Everything else must be there.
    if (!sheet && one.layer !== 'back') throw new Error(`${folder}/${one.name}.webp is missing: cut the parts first`);
    if (!sheet) continue;
    picture ??= groundOf(sheet.w, sheet.h, ground);
    runAll(laySteps(picture, one, sheet, face, laid.flatMap((by, k) => (takesFrom(by.layer, one.layer) ? (taken[k] ?? []) : []))));
  }
  if (!picture) throw new Error(`no cut parts in ${folder}`);
  return { data: Buffer.from(Uint8ClampedArray.from(picture.out)), size: picture.w };
}

export const SEXES: readonly Sex[] = ['f', 'm'];
