import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { modelOf } from '../src/art/furniture/models.ts';
import { drawSheet } from '../src/art/person/sheet.ts';
import { drawTile } from '../src/art/surfaces/index.ts';
import { PIECES, pieceOf } from '../src/content/furniture.ts';
import { AFTERMATH_PIECES } from '../src/content/pieces/aftermath.ts';
import { BLOCK_PIECES } from '../src/content/pieces/block.ts';
import { FOOD_PIECES } from '../src/content/pieces/food.ts';
import { HOME_PIECES } from '../src/content/pieces/home.ts';
import { OFFICE_PIECES } from '../src/content/pieces/office.ts';
import { HOTEL_PIECES } from '../src/content/pieces/hotel.ts';
import { MALL_PIECES } from '../src/content/pieces/mall.ts';
import { PUBLIC_PIECES } from '../src/content/pieces/public.ts';
import { SCHOOL_PIECES } from '../src/content/pieces/school.ts';
import { SHELVES } from '../src/content/pieces/shelves.ts';
import { SHOP_PIECES } from '../src/content/pieces/shop.ts';
import { SMALL_PIECES } from '../src/content/pieces/small.ts';
import { STATION_PIECES } from '../src/content/pieces/station.ts';
import { WARD_PIECES } from '../src/content/pieces/ward.ts';
import { WORK_PIECES } from '../src/content/pieces/work.ts';
import { TRACE_PIECES } from '../src/content/pieces/traces.ts';
import { TERMINAL_PIECES } from '../src/content/pieces/terminal.ts';
import { WORKS_PIECES } from '../src/content/pieces/works.ts';
import { inRamp, PALETTE, type RampName } from '../src/content/palette.ts';
import { INSIDES } from '../src/content/surfaces.ts';
import { defaultLook } from '../src/sim/person/look.ts';

/**
 * Every piece of furniture on one picture beside the person, seen as in a room:
 * `node scripts/furniture-sheet.ts [out folder] [pixels a metre] [part of a name, or aftermath, home, block, shelves, shop, food, work, ward, station, office, school, hotel, mall, works, terminal, public, small, traces]`. It draws the models itself, without a browser.
 */
const [folder = 'out', scaleText = '64', only = ''] = process.argv.slice(2);
const SCALE = Number(scaleText);
const [CELL_W, CELL_H, COLS] = [Math.round(3.4 * SCALE), Math.round(3 * SCALE), 9];
const SUBJECTS: Readonly<Record<string, object>> = { aftermath: AFTERMATH_PIECES, home: HOME_PIECES, block: BLOCK_PIECES, shelves: SHELVES, shop: SHOP_PIECES, food: FOOD_PIECES, work: WORK_PIECES, ward: WARD_PIECES, station: STATION_PIECES, office: OFFICE_PIECES, school: SCHOOL_PIECES, hotel: HOTEL_PIECES, mall: MALL_PIECES, works: WORKS_PIECES, terminal: TERMINAL_PIECES, public: PUBLIC_PIECES, small: SMALL_PIECES, traces: TRACE_PIECES };
const ids = PIECES.filter((id) => (SUBJECTS[only] ? id in (SUBJECTS[only] as object) : id.includes(only)) && id !== 'figure');
const wide = CELL_W * COLS;
const high = CELL_H * Math.ceil(ids.length / COLS);
const png = new PNG({ width: wide, height: high });
const depth = new Float32Array(wide * high).fill(-Infinity);
for (let i = 0; i < wide * high; i++) png.data.set([74, 70, 76, 255], i * 4);
const person = drawSheet(defaultLook());
const tiles = new Map<number, ReturnType<typeof drawTile>>();
const tileOf = (layer: number): ReturnType<typeof drawTile> => {
  const t = tiles.get(layer) ?? drawTile(INSIDES[layer] as (typeof INSIDES)[number]);
  tiles.set(layer, t);
  return t;
};
/** Turned a little, and looked down on by 40 degrees. */
const [YAW, PITCH] = [0.6, 0.7];
type P = [x: number, y: number, z: number, u: number, v: number];

ids.forEach((id, n) => {
  const [ox, oy] = [(n % COLS) * CELL_W + CELL_W * 0.42, Math.floor(n / COLS) * CELL_H + CELL_H * 0.78];
  const { finishes, hangs = 0 } = pieceOf(id);
  const finish = n % finishes.length;
  const [ramp, step] = (finishes[finish] as string).split(' ') as [RampName, string];
  const paint = PALETTE[inRamp(ramp, Number(step))] as readonly number[];
  const m = modelOf(id, finish);
  const at = (i: number): P => {
    const [x, y, z] = [m.positions[i * 3] as number, (m.positions[i * 3 + 1] as number) + (hangs > 0.3 ? 0.4 : 0), m.positions[i * 3 + 2] as number];
    // The front looks toward the camera and to the right.
    const [f, r] = [x * Math.cos(YAW) - z * Math.sin(YAW), -(x * Math.sin(YAW) + z * Math.cos(YAW))];
    return [ox - r * -SCALE, oy + f * Math.sin(PITCH) * SCALE - y * Math.cos(PITCH) * SCALE, f * Math.cos(PITCH) + y * Math.sin(PITCH), m.texels[i * 2] as number, m.texels[i * 2 + 1] as number];
  };
  for (let t = 0; t < m.indexes.length; t += 3) {
    const [ia, ib, ic] = [m.indexes[t] as number, m.indexes[t + 1] as number, m.indexes[t + 2] as number];
    const [a, b, c] = [at(ia), at(ib), at(ic)];
    const p = (i: number): number[] => [m.positions[i * 3] as number, m.positions[i * 3 + 1] as number, m.positions[i * 3 + 2] as number];
    const [e, f] = [p(ib).map((v, k) => v - (p(ia)[k] as number)), p(ic).map((v, k) => v - (p(ia)[k] as number))] as [number[], number[]];
    const normal = [(e[1] as number) * (f[2] as number) - (e[2] as number) * (f[1] as number), (e[2] as number) * (f[0] as number) - (e[0] as number) * (f[2] as number), (e[0] as number) * (f[1] as number) - (e[1] as number) * (f[0] as number)];
    const long = Math.hypot(...normal) || 1;
    const side = Math.abs((normal[1] as number) / long) > 0.6 ? 1.06 : 0.74 + 0.14 * ((normal[0] as number) / long) ** 2;
    const tile = tileOf(m.layers[ia] as number);
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-6) continue;
    for (let y = Math.floor(Math.min(a[1], b[1], c[1])); y <= Math.max(a[1], b[1], c[1]); y++) {
      for (let x = Math.floor(Math.min(a[0], b[0], c[0])); x <= Math.max(a[0], b[0], c[0]); x++) {
        const [px, py] = [x + 0.5, y + 0.5];
        const w1 = ((px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1])) / area;
        const w2 = ((b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1])) / area;
        const w0 = 1 - w1 - w2;
        if (w0 < 0 || w1 < 0 || w2 < 0 || x < 0 || y < 0 || x >= wide || y >= high) continue;
        const far = a[2] * w0 + b[2] * w1 + c[2] * w2;
        const i = y * wide + x;
        if (far <= (depth[i] as number)) continue;
        const texel = Math.min(95, Math.floor(a[4] * w0 + b[4] * w1 + c[4] * w2)) * 96 + Math.min(95, Math.floor(a[3] * w0 + b[3] * w1 + c[3] * w2));
        const glow = tile.glow[texel] as number;
        if (m.cards[ia] === 1 && glow < 100) continue;
        const own = m.cards[ia] === 1 ? glow > 170 : glow > 30;
        depth[i] = far;
        for (let k = 0; k < 3; k++) {
          const base = ((tile.rgba[texel * 4 + k] as number) / 255) ** 2.2 * (own ? 1 : ((paint[k] as number) / 255) ** 2.2 * 1.35) * side;
          png.data[i * 4 + k] = Math.min(255, Math.round(base ** (1 / 2.2) * 255));
        }
      }
    }
  }
  // The person beside it, 1.75 m tall.
  const [pw, ph] = [48, 72];
  const tall = 1.75 * SCALE;
  for (let y = 0; y < tall; y++) {
    for (let x = 0; x < (tall * pw) / ph; x++) {
      const i = (Math.floor((y * ph) / tall) * person.width + Math.floor((x * ph) / tall)) * 4;
      if ((person.pixels[i + 3] as number) > 0) png.data.set(person.pixels.slice(i, i + 3), ((Math.floor(oy - tall + y)) * wide + Math.floor(ox + CELL_W * 0.27 + x)) * 4);
    }
  }
});
mkdirSync(folder, { recursive: true });
writeFileSync(`${folder}/furniture.png`, PNG.sync.write(png));
console.log(`${ids.length} pieces: ${ids.map((id, n) => (n % COLS === 0 ? '\n' : '') + id).join(' ')}`);
