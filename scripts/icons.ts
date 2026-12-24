import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

/** The picture is drawn on a grid this many squares wide, then scaled up in hard squares. */
const GRID = 32;
type Colour = readonly [number, number, number];

const NIGHT: Colour = [0x14, 0x16, 0x1a];
const DUSK: Colour = [0x3a, 0x42, 0x52];
const FAR: Colour = [0x27, 0x2c, 0x37];
const TOWER: Colour = [0x0e, 0x10, 0x13];
const PANE: Colour = [0x1d, 0x21, 0x28];
const LIT: Colour = [0xf2, 0xb8, 0x4b];

/** The colour of one square. The tower stays in the middle, where a round mask cannot cut it. */
function square(x: number, y: number): Colour {
  const inTower = x >= 11 && x <= 20 && y >= 6;
  const onRoof = x >= 13 && x <= 15 && y >= 4 && y < 6;
  if (onRoof) return TOWER;
  if (inTower) {
    const column = (x - 12) % 3;
    const row = (y - 8) % 4;
    const pane = y >= 8 && x >= 12 && column < 2 && row < 2 && x <= 19;
    if (!pane) return TOWER;
    return Math.floor((x - 12) / 3) === 1 && Math.floor((y - 8) / 4) === 2 ? LIT : PANE;
  }
  const skyline = x < 5 ? 19 : x < 9 ? 15 : x < 23 ? 22 : x < 27 ? 13 : 18;
  if (y >= skyline) return FAR;
  const t = y / GRID;
  return [0, 1, 2].map((i) => Math.round((NIGHT[i] ?? 0) * (1 - t) + (DUSK[i] ?? 0) * t)) as unknown as Colour;
}

function icon(size: number): Buffer {
  const png = new PNG({ width: size, height: size, colorType: 2 });
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, g, b] = square(Math.floor((x * GRID) / size), Math.floor((y * GRID) / size));
      png.data.set([r, g, b, 255], (y * size + x) * 4);
    }
  }
  return PNG.sync.write(png, { colorType: 2 });
}

mkdirSync('public/icons', { recursive: true });
for (const [name, size] of [
  ['icon-192', 192],
  ['icon-512', 512],
  ['maskable-512', 512],
  ['apple-touch-icon', 180],
] as const) {
  writeFileSync(`public/icons/${name}.png`, icon(size));
}
