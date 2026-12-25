import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { sizeOf } from '../src/core/planar.ts';
import { type Core, longOf, offBox } from '../src/sim/building/cores.ts';
import { frameOf } from '../src/sim/building/frame.ts';
import { homesOf } from '../src/sim/building/home.ts';
import type { FloorPlan } from '../src/sim/building/plan.ts';
import { groundOf } from '../src/sim/building/room.ts';
import { planFloor } from '../src/sim/building/rules/index.ts';
import { windowsOf } from '../src/sim/building/windows.ts';
import { propsAndMap } from '../src/sim/city/props.ts';
import type { Landmark } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';

/**
 * Floors seen from above, each room in the colour of its use, twelve on a sheet:
 * `node scripts/plan-sheet.ts <landmark> <kind> [floor] [out file] [buildings, by commas]`.
 */
const [name = 'shibuya-crossing', kind = 'flats', floorText = '1', file = 'out/plans.png', only = ''] = process.argv.slice(2);
export const COLOURS: Record<string, [number, number, number]> = {
  corridor: [120, 120, 126], lobby: [150, 140, 170], core: [70, 72, 80], lift: [50, 52, 60], store: [96, 92, 84], unit: [180, 170, 90], hall: [110, 110, 110],
  entry: [214, 206, 188], landing: [214, 206, 188], living: [240, 178, 96], open: [246, 150, 84], kitchen: [232, 92, 84], studio: [238, 196, 130], bedsit: [220, 190, 120], dining: [226, 128, 120],
  bedroom: [126, 176, 226], study: [120, 200, 190], bath: [96, 214, 214], wc: [150, 226, 220], utility: [170, 200, 140], closet: [150, 130, 110], balcony: [150, 220, 130], cellar: [100, 96, 92], room: [200, 200, 200],
};
const [WIDE, SIZE, COLS] = [12, 420, 4];
const png = new PNG({ width: SIZE * COLS, height: SIZE * 3 });
for (let i = 0; i < png.data.length; i += 4) png.data.set([24, 24, 28, 255], i);
const place = placeOf(name as Landmark);
const { doors } = propsAndMap(place, 1);
const wanted = only === '' ? place.buildings.flatMap((b, i) => (b.kind === kind ? [i] : [])) : only.split(',').map(Number);
let n = 0;
for (const i of wanted) {
  if (n >= 12) break;
  const frame = frameOf(place, i, 1, doors);
  const floor = frame?.storeys.some((s) => s.floor === Number(floorText)) ? Number(floorText) : 0;
  const storey = frame?.storeys.find((s) => s.floor === floor);
  if (!frame || !storey || (only === '' && kind === 'flats' && (storey.area < 60 || storey.area > 14000))) continue;
  const plan = planFloor(frame, floor, 1) as FloorPlan;
  draw(n++, plan);
  const homes = homesOf(plan, frame);
  console.log(`${n}: building ${i}, floor ${floor}, ${Math.round(storey.area)} m²${plan.fellBack ? ' FELL BACK' : ''}: ${homes.map((h) => `${h.number ?? ''} ${Math.round(h.rooms.reduce((s, r) => s + sizeOf([plan.rooms[r]?.ring ?? []]), 0))} m² ${h.rooms.map((r) => plan.rooms[r]?.use).join('+')}`).join(' | ')}`);

  function draw(at: number, p: FloorPlan): void {
    const g = groundOf((storey as NonNullable<typeof storey>).shapes[0] as number[][]);
    const [u0, v0, u1, v1] = g.box;
    const scale = Math.min(WIDE * 2.5, (SIZE - 20) / Math.max(u1 - u0, v1 - v0));
    const [ox, oy] = [(at % COLS) * SIZE + 10, Math.floor(at / COLS) * SIZE + 10];
    const put = (x: number, y: number, c: readonly number[]): void => {
      if (x >= 0 && y >= 0 && x < SIZE - 12 && y < SIZE - 12) png.data.set([...c, 255], ((oy + y) * png.width + ox + x) * 4);
    };
    const rooms = p.rooms.map((r) => ({ ...r, ground: groundOf([r.ring, ...r.holes]) }));
    for (let y = 0; y < SIZE - 12; y++) {
      for (let x = 0; x < SIZE - 12; x++) {
        const spot = g.fromOwn(u0 + (x + 0.5) / scale, v0 + (y + 0.5) / scale);
        const room = rooms.find((r) => r.ground.has(...spot));
        if (!room) continue;
        const stair = (frame as NonNullable<typeof frame>).cores.some((c: Core) => p.stairs.some((s) => s.core === c.id) && offBox(c, [c.land, -c.lane, longOf(c), c.lane], ...spot) === 0);
        put(x, y, stair ? [40, 40, 46] : (COLOURS[room.use] ?? [255, 0, 255]));
      }
    }
    const line = (ax: number, az: number, bx: number, bz: number, c: readonly number[], thick: number): void => {
      const long = Math.hypot(bx - ax, bz - az);
      for (let t = 0; t <= long; t += 0.4 / scale) {
        const [u, v] = g.toOwn(ax + ((bx - ax) * t) / long, az + ((bz - az) * t) / long);
        for (let k = 0; k < thick; k++) for (let j = 0; j < thick; j++) put(Math.round((u - u0) * scale) + k - (thick >> 1), Math.round((v - v0) * scale) + j - (thick >> 1), c);
      }
    };
    for (const w of p.walls) line(w.ax, w.az, w.bx, w.bz, [16, 16, 20], w.outer ? 4 : 2);
    for (const w of windowsOf(frame as NonNullable<typeof frame>, p)) line(w.ax, w.az, w.bx, w.bz, [140, 220, 255], 4);
    for (const d of p.doors) line(d.x - (d.nz * d.width) / 2, d.z + (d.nx * d.width) / 2, d.x + (d.nz * d.width) / 2, d.z - (d.nx * d.width) / 2, d.outer === null ? [250, 250, 250] : [255, 80, 200], 4);
  }
}
mkdirSync('out', { recursive: true });
writeFileSync(file, PNG.sync.write(png));
