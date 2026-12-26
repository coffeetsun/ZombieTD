import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import sharp from 'sharp';
import { drawThing, SKETCH } from '../src/art/things/picture.ts';
import { DRAWN } from '../src/art/things/drawn.ts';
import { type Subject, SUBJECTS, type ThingId, THINGS } from '../src/content/things.ts';

/**
 * Every thing on contact sheets, one for each subject, with a hand beside it at the same scale:
 * `node scripts/things-sheet.ts [out folder] [subject] [coded]`. It shows the drawn picture where there is one, and with `coded` always the
 * plain one. What is printed says which is which, in the order of the sheet.
 */
const [folder = 'out', only = '', how = ''] = process.argv.slice(2);
const [CELL, COLS, GAP] = [148, 10, 6];
const PICTURE = 96;
/** Pixels a metre for the small bar beside each: how long a thing of that bulk is, roughly, beside a hand of 19 cm. */
const SCALE = 60;
const GROUND = [58, 60, 66];
mkdirSync(folder, { recursive: true });

for (const subject of Object.keys(SUBJECTS) as Subject[]) {
  if (only !== '' && only !== 'all' && subject !== only) continue;
  const ids = Object.keys(SUBJECTS[subject]) as ThingId[];
  const png = new PNG({ width: COLS * CELL, height: Math.ceil(ids.length / COLS) * CELL });
  for (let i = 0; i < png.data.length; i += 4) png.data.set([...GROUND, 255], i);
  const dot = (x: number, y: number, c: readonly number[]): void => void (x >= 0 && y >= 0 && x < png.width && y < png.height && png.data.set([...c.slice(0, 3), 255], (y * png.width + x) * 4));
  for (const [n, id] of ids.entries()) {
    const [ox, oy] = [(n % COLS) * CELL + GAP, Math.floor(n / COLS) * CELL + GAP];
    const drawn = how === 'coded' ? undefined : DRAWN[id];
    if (drawn) {
      const { data } = await sharp(`src/art/things/drawn/sheet-${drawn[0]}.webp`).extract({ left: drawn[1], top: drawn[2], width: 192, height: 192 }).resize(PICTURE, PICTURE).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      for (let y = 0; y < PICTURE; y++) for (let x = 0; x < PICTURE; x++) {
        const at = (y * PICTURE + x) * 4;
        const a = (data[at + 3] as number) / 255;
        dot(ox + x, oy + y, [0, 1, 2].map((k) => Math.round((data[at + k] as number) * a + (GROUND[k] as number) * (1 - a))));
      }
    } else {
      const picture = drawThing(id);
      const by = PICTURE / SKETCH;
      for (let y = 0; y < PICTURE; y++) for (let x = 0; x < PICTURE; x++) {
        const at = (Math.floor(y / by) * SKETCH + Math.floor(x / by)) * 4;
        if (picture[at + 3]) dot(ox + x, oy + y, [...picture.slice(at, at + 3)]);
      }
    }
    // As large as it is, if it were a cube, and beside it a hand.
    const side = Math.cbrt(THINGS[id].bulk / 1000) * SCALE;
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) dot(ox + PICTURE + 2 + x, Math.round(oy + CELL - GAP * 3 - y), [170, 140, 90]);
    for (let y = 0; y < 0.19 * SCALE; y++) for (let x = 0; x < 0.09 * SCALE; x++) dot(ox + PICTURE + 38 + x, Math.round(oy + CELL - GAP * 3 - y), [230, 170, 134]);
  }
  writeFileSync(`${folder}/things-${subject}.png`, PNG.sync.write(png));
  console.log(`${subject}, ${ids.length}:${ids.map((id, n) => (n % COLS === 0 ? '\n  ' : '') + id + (DRAWN[id] ? '' : '*')).join(' ')}`);
}
console.log('* has a plain picture, drawn by code');
