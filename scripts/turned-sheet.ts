import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { COLUMNS, drawTurned } from '../src/art/person/turned.ts';
import { drawCell } from '../src/art/person/sheet.ts';
import { WARDROBES, type Wardrobe } from '../src/content/wear.ts';
import { createRng } from '../src/core/rng.ts';
import { lookFor } from '../src/sim/person/crowd.ts';

/**
 * The turned on contact sheets, for looking: `node scripts/turned-sheet.ts [out folder] [scale]`. Forty of a street at
 * once, some of every wardrobe, one figure in every drawing, and the same people before and after.
 */
const [folder = 'out', scaleText = '4'] = process.argv.slice(2);
const scale = Number(scaleText);
const [W, H] = [48, 72];
const GROUND = [122, 126, 122];
type Cell = Uint8ClampedArray;

function sheet(name: string, rows: readonly (readonly Cell[])[]): void {
  const png = new PNG({ width: Math.max(...rows.map((r) => r.length)) * W * scale, height: rows.length * (H + 4) * scale });
  for (let i = 0; i < png.data.length; i += 4) png.data.set([...GROUND, 255], i);
  rows.forEach((list, r) => list.forEach((cell, n) => {
    for (let y = 0; y < H * scale; y++) for (let x = 0; x < W * scale; x++) {
      const at = (Math.floor(y / scale) * W + Math.floor(x / scale)) * 4;
      if (cell[at + 3]) png.data.set(cell.slice(at, at + 4), ((r * (H + 4) * scale + y) * png.width + n * W * scale + x) * 4);
    }
  }));
  mkdirSync(folder, { recursive: true });
  writeFileSync(`${folder}/${name}.png`, PNG.sync.write(png));
}

const luck = createRng(7);
const body = (n: number, wardrobe: Wardrobe, row: number, col: number): Cell => drawTurned(lookFor(1, `one ${n}`, wardrobe, { old: n % 5 === 0 }).look, createRng(1).fork('hurt', n), row, col);
const kinds: Wardrobe[] = ['street', 'street', 'desk', 'home', 'shop', 'street', 'student', 'desk', 'nurse', 'patient', 'street', 'kitchen', 'uniform', 'works'];
sheet('turned', [0, 1, 2, 3].map((r) => Array.from({ length: 10 }, (_, n) => body(r * 10 + n, luck.pick(kinds), luck.pick([0, 0, 3, 3, 2]), luck.pick([0, 0, 1, 2, 3, 4, 5])))));
sheet('turned-kinds', WARDROBES.map((w, k) => Array.from({ length: 10 }, (_, n) => body(100 + k * 10 + n, w, 0, 0))));
sheet('turned-moving', [3, 14].flatMap((n) => [0, 3, 2, 4, 1].map((row) => Array.from({ length: COLUMNS }, (_, col) => body(n, 'street', row, col)))));
sheet('turned-before', [0, 1].flatMap((r) => {
  const ids = Array.from({ length: 10 }, (_, n) => 200 + r * 10 + n);
  return [ids.map((n) => drawCell(lookFor(1, `one ${n}`, 'street', { old: n % 5 === 0 }).look, 0, 0)), ids.map((n) => body(n, 'street', 0, 0))];
}));
