import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp, { type OverlayOptions } from 'sharp';
import { isThing, THING_IDS, type ThingId } from '../../src/content/things.ts';
import { DRAWN_ACROSS, MARK, MARKS_ACROSS, PICTURE, SHEET } from '../../src/art/things/atlas.ts';
import { cutOut } from './cut.ts';

/** Clear pixels around a thing in its cell. */
const CLEAR = 8;
/** Pictures that are cut at the same time. */
const AT_ONCE = 6;

export interface Packed {
  drawn: Partial<Record<ThingId, readonly [sheet: number, x: number, y: number]>>;
  missing: ThingId[];
  wrong: string[];
  /** Bytes of each file that was written. */
  bytes: Record<string, number>;
}

/** Cuts every picture in a folder from its magenta, puts them on sheets, and writes the list of where each is. */
export async function packThings(from: string, to: string, list: string): Promise<Packed> {
  const names = existsSync(from) ? readdirSync(from).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)) : [];
  // What was packed before must not go because somebody named the wrong folder.
  if (names.length === 0) throw new Error(`no pictures in ${from}`);
  const wrong = names.filter((n) => !isThing(n)).map((n) => `${n}: no thing has this id`);
  const wanted = THING_IDS.filter((id) => names.includes(id));
  const cut = new Map<ThingId, Buffer>();
  const line = [...wanted];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let id = line.shift(); id; id = line.shift()) {
      const picture = await cellOf(join(from, `${id}.png`));
      if (typeof picture === 'string') wrong.push(`${id}: ${picture}`);
      else cut.set(id, picture);
    }
  }));
  // In the order of the list of things, whichever was cut first.
  const there = THING_IDS.filter((id) => cut.has(id));
  const drawn: Packed['drawn'] = {};
  const bytes: Packed['bytes'] = {};
  rmSync(to, { recursive: true, force: true });
  const write = async (name: string, wide: number, high: number, parts: OverlayOptions[], quality: number): Promise<void> => {
    const { size } = await sharp({ create: { width: wide, height: high, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(parts).webp({ quality, alphaQuality: 90, effort: 6 }).toFile(join(to, name));
    bytes[name] = size;
  };
  if (there.length > 0) {
    mkdirSync(to, { recursive: true });
    const each = DRAWN_ACROSS * DRAWN_ACROSS;
    for (let sheet = 0; sheet * each < there.length; sheet++) {
      const parts = there.slice(sheet * each, (sheet + 1) * each).map((id, n) => {
        const [left, top] = [(n % DRAWN_ACROSS) * PICTURE, Math.floor(n / DRAWN_ACROSS) * PICTURE];
        drawn[id] = [sheet, left, top];
        return { input: cut.get(id) as Buffer, left, top };
      });
      await write(`sheet-${sheet}.webp`, SHEET, SHEET, parts, 82);
    }
    const marks = await Promise.all(there.map(async (id, n) => ({ input: await sharp(cut.get(id)).resize(MARK, MARK).png().toBuffer(), left: (n % MARKS_ACROSS) * MARK, top: Math.floor(n / MARKS_ACROSS) * MARK })));
    await write('marks.webp', MARKS_ACROSS * MARK, Math.ceil(there.length / MARKS_ACROSS) * MARK, marks, 88);
  }
  const lines = there.map((id) => `  '${id}': [${(drawn[id] as readonly number[]).join(', ')}],\n`).join('');
  writeFileSync(list, `import type { ThingId } from '../../content/things.ts';

/** Where each drawn picture is: which sheet, and where on it, in pixels. Written by \`scripts/things-pack.ts\`: do not edit. */
export const DRAWN: Readonly<Partial<Record<ThingId, readonly [sheet: number, x: number, y: number]>>> = {${lines ? `\n${lines}` : ''}};
`);
  return { drawn, missing: THING_IDS.filter((id) => !names.includes(id)), wrong: wrong.sort(), bytes };
}

/** One thing as large as goes into its cell, in the middle of it; or what is wrong with its picture. */
async function cellOf(file: string): Promise<Buffer | string> {
  const { data, info } = await sharp(file).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  if (info.width !== info.height) return `${info.width} by ${info.height}`;
  const cut = cutOut(data, info.width);
  if ('wrong' in cut) return cut.wrong;
  const [left, top, right, bottom] = cut.box;
  const room = PICTURE - CLEAR * 2;
  const thing = await sharp(Buffer.from(cut.rgba.buffer), { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract({ left, top, width: right - left + 1, height: bottom - top + 1 }).resize(room, room, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  return sharp(thing).extend({ top: CLEAR, bottom: CLEAR, left: CLEAR, right: CLEAR, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
}
