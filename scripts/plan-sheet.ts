import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { type Is, pieceOf } from '../src/content/furniture.ts';
import { runAll } from '../src/core/steps.ts';
import { quadOf } from '../src/sim/building/fit.ts';
import { furnishing } from '../src/sim/building/furnish.ts';
import { sizeOf } from '../src/core/planar.ts';
import { type Core, longOf, offBox } from '../src/sim/building/cores.ts';
import { frameOf } from '../src/sim/building/frame.ts';
import { homesOf } from '../src/sim/building/home.ts';
import type { FloorPlan } from '../src/sim/building/plan.ts';
import { groundOf } from '../src/sim/building/room.ts';
import { planFloor } from '../src/sim/building/rules/index.ts';
import { windowsOf } from '../src/sim/building/windows.ts';
import { doorsOn } from '../tests/helpers/city.ts';
import type { Landmark } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';

/**
 * Floors seen from above, each room in the colour of its use, twelve on a sheet:
 * `node scripts/plan-sheet.ts <landmark> <kind> [floor] [out file] [buildings, by commas] [home]`. With `home` each
 * picture is one home of the first of them, with its furniture.
 */
const [name = 'shibuya-crossing', kind = 'flats', floorText = '1', file = 'out/plans.png', only = '', what = ''] = process.argv.slice(2);
export const COLOURS: Record<string, [number, number, number]> = {
  corridor: [120, 120, 126], lobby: [150, 140, 170], core: [70, 72, 80], lift: [50, 52, 60], store: [96, 92, 84], unit: [180, 170, 90], hall: [110, 110, 110],
  entry: [214, 206, 188], landing: [214, 206, 188], living: [240, 178, 96], open: [246, 150, 84], kitchen: [232, 92, 84], studio: [238, 196, 130], bedsit: [220, 190, 120], dining: [226, 128, 120],
  bedroom: [126, 176, 226], study: [120, 200, 190], bath: [96, 214, 214], wc: [150, 226, 220], utility: [170, 200, 140], closet: [150, 130, 110], balcony: [150, 220, 130], cellar: [100, 96, 92], room: [200, 200, 200], washing: [120, 190, 220], cycles: [150, 170, 110], lockers: [170, 150, 120], plant: [130, 140, 160], residents: [230, 190, 150], refuse: [130, 120, 90],
  clothes: [230, 130, 180], noodles: [240, 120, 60], pharmacy: [90, 210, 130], cafe: [190, 130, 80], salon: [220, 150, 220], convenience: [90, 180, 230], restaurant: [230, 90, 70], books: [110, 130, 220], bar: [150, 80, 170], hardware: [230, 180, 60], office: [140, 160, 190], clinic: [240, 240, 250],
  grocery: [120, 200, 90], electronics: [80, 100, 160], beauty: [250, 170, 200], sports: [70, 200, 190], gifts: [250, 200, 120], homeware: [200, 170, 130], hobby: [170, 220, 90], second_hand: [170, 140, 90], pet: [200, 210, 120], laundry: [150, 220, 240], bank: [90, 120, 110], gym: [220, 220, 90], post: [220, 80, 80], fast_food: [250, 190, 40], bakery: [240, 210, 150], hospital: [230, 240, 250], police: [70, 90, 190], fire: [220, 60, 50],
  stock: [120, 110, 95], galley: [160, 60, 50], cold: [170, 220, 250], toilet: [96, 214, 214], 'back-office': [120, 130, 150], staffroom: [180, 150, 120], changing: [150, 180, 170], meeting: [150, 150, 180], consult: [180, 220, 230], treat: [140, 200, 210],
  reception: [250, 225, 150], waiting: [240, 200, 120], emergency: [240, 110, 110], dispensary: [90, 210, 130], medicines: [40, 160, 80], xray: [110, 90, 170], ward: [130, 180, 240], 'ward-bath': [96, 214, 214], nurses: [250, 150, 200], linen: [220, 210, 190], wash: [70, 180, 190], theatre: [60, 200, 160], scrub: [150, 240, 210], recovery: [100, 140, 220], laboratory: [200, 160, 240], mortuary: [90, 100, 130], washhouse: [120, 190, 220],
  'front-desk': [250, 225, 150], bureau: [150, 170, 200], interview: [200, 150, 110], cells: [100, 100, 60], armoury: [200, 60, 60], records: [190, 180, 140], mess: [240, 150, 90], bunks: [130, 180, 240], gear: [220, 170, 60], workshop: [170, 130, 70], showers: [70, 180, 190], engines: [200, 90, 80], 'gear-hall': [200, 120, 80],
  'floor-open': [140, 170, 215], 'floor-studio': [235, 190, 120], 'floor-tech': [130, 205, 190], 'floor-calls': [215, 160, 205], 'hall-cells': [170, 176, 190], 'hall-legal': [196, 160, 130], 'hall-board': [210, 180, 110], 'to-let': [70, 72, 76], cell: [170, 200, 235], partner: [190, 130, 90], manager: [120, 140, 220], boardroom: [225, 150, 70],
  classroom: [235, 215, 130], 'class-small': [225, 205, 120], playroom: [250, 190, 120], nap: [150, 170, 230], 'toilet-low': [96, 214, 214], science: [110, 190, 210], prep: [80, 140, 160], art: [235, 140, 170], music: [180, 140, 220], library: [190, 150, 100], computers: [120, 150, 210], lecture: [215, 170, 90], seminar: [205, 210, 140], head: [150, 170, 230], caretaker: [90, 110, 160], 'sick-room': [240, 150, 150], 'desk-hall': [250, 225, 150],
  'school-hall': [250, 225, 150], 'sports-hall': [230, 150, 70], assembly: [220, 120, 90], canteen: [240, 130, 110],
  function: [200, 130, 170],   'room-single': [170, 200, 235], 'room-double': [130, 176, 226], 'room-twin': [150, 160, 226], 'room-family': [110, 140, 210], suite: [225, 180, 90], 'hotel-bath': [96, 214, 214], lounge: [160, 210, 140], nook: [170, 230, 250], luggage: [190, 150, 100], breakfast: [240, 178, 96], 'hotel-bar': [150, 80, 60],
  department: [245, 175, 215], 'food-court': [245, 190, 110], stall: [225, 80, 60], service: [95, 95, 84],
  'hotel-lobby': [250, 225, 150], 'restaurant-hall': [230, 120, 80], 'pool-hall': [90, 170, 220],
  pantry: [240, 130, 110], print: [150, 210, 130], archive: [170, 155, 115], servers: [70, 90, 130], 'office-lobby': [250, 225, 150], 'post-room': [200, 170, 120], guard: [90, 110, 160],
};
const THINGS: Record<Is, [number, number, number]> = {
  bed: [70, 110, 200], storage: [150, 100, 60], seat: [70, 160, 90], table: [200, 150, 80], cooker: [220, 60, 50], fridge: [210, 225, 235], sink: [80, 190, 220],
  toilet: [235, 235, 245], bath: [150, 215, 240], screen: [40, 40, 50], light: [255, 220, 90], decor: [200, 110, 170], till: [250, 90, 160], counter: [180, 120, 200], machine: [90, 130, 140], engine: [230, 40, 40], wall: [60, 60, 70],
};
const [WIDE, SIZE, COLS] = [12, 420, 4];
const png = new PNG({ width: SIZE * COLS, height: SIZE * 3 });
for (let i = 0; i < png.data.length; i += 4) png.data.set([24, 24, 28, 255], i);
const place = placeOf(name as Landmark);
const doors = doorsOn(place, 1);
const wanted = only === '' ? place.buildings.flatMap((b, i) => (b.kind === kind ? [i] : [])) : only.split(',').map(Number);
let n = 0;
for (const i of wanted) {
  if (n >= 12) break;
  const frame = frameOf(place, i, 1, doors);
  const floor = frame?.storeys.some((s) => s.floor === Number(floorText)) ? Number(floorText) : 0;
  const storey = frame?.storeys.find((s) => s.floor === floor);
  if (!frame || !storey || (only === '' && kind === 'flats' && (storey.area < 60 || storey.area > 14000))) continue;
  const plan = planFloor(frame, floor, 1) as FloorPlan;
  const began = performance.now();
  const { placed, patterns } = runAll(furnishing(plan, frame, 1));
  const took = performance.now() - began;
  const homes = homesOf(plan, frame);
  if (what === 'home') {
    for (const h of homes.slice(0, 12)) {
      draw(n++, plan, h.rooms);
      console.log(h.number, h.rooms.map((r) => `${plan.rooms[r]?.use}: ${patterns.get(r)}`).join(' | '));
    }
    console.log(placed.length, 'things', took.toFixed(0), 'ms');
    break;
  }
  draw(n++, plan);
  console.log(`${n}: building ${i}, floor ${floor}, ${Math.round(storey.area)} m²${plan.fellBack ? ' FELL BACK' : ''}: ${homes.map((h) => `${h.number ?? ''} ${Math.round(h.rooms.reduce((s, r) => s + sizeOf([plan.rooms[r]?.ring ?? []]), 0))} m² ${h.rooms.map((r) => plan.rooms[r]?.use).join('+')}`).join(' | ')}`);

  function draw(at: number, p: FloorPlan, home: readonly number[] | null = null): void {
    const g = groundOf((storey as NonNullable<typeof storey>).shapes[0] as number[][]);
    const own = home?.flatMap((r) => Array.from({ length: (p.rooms[r]?.ring.length ?? 0) / 2 }, (_, k) => g.toOwn(p.rooms[r]?.ring[k * 2] as number, p.rooms[r]?.ring[k * 2 + 1] as number)));
    const [u0, v0, u1, v1] = own ? [Math.min(...own.map((o) => o[0])) - 0.5, Math.min(...own.map((o) => o[1])) - 0.5, Math.max(...own.map((o) => o[0])) + 0.5, Math.max(...own.map((o) => o[1])) + 0.5] : g.box;
    const scale = Math.min(WIDE * 4, (SIZE - 20) / Math.max(u1 - u0, v1 - v0));
    const [ox, oy] = [(at % COLS) * SIZE + 10, Math.floor(at / COLS) * SIZE + 10];
    const put = (x: number, y: number, c: readonly number[]): void => {
      if (x >= 0 && y >= 0 && x < SIZE - 12 && y < SIZE - 12) png.data.set([...c, 255], ((oy + y) * png.width + ox + x) * 4);
    };
    const rooms = p.rooms.map((r) => ({ ...r, ground: groundOf([r.ring, ...r.holes]) }));
    for (let y = 0; y < SIZE - 12; y++) {
      for (let x = 0; x < SIZE - 12; x++) {
        const spot = g.fromOwn(u0 + (x + 0.5) / scale, v0 + (y + 0.5) / scale);
        const room = rooms.find((r) => r.ground.has(...spot));
        if (!room || (home && !home.includes(room.id))) continue;
        const stair = (frame as NonNullable<typeof frame>).cores.some((c: Core) => p.stairs.some((s) => s.core === c.id) && offBox(c, [c.land, -c.lane, longOf(c), c.lane], ...spot) === 0);
        put(x, y, stair ? [40, 40, 46] : (COLOURS[room.use] ?? [255, 0, 255]).map((c) => c * 0.45 + 130));
      }
    }
    const line = (ax: number, az: number, bx: number, bz: number, c: readonly number[], thick: number): void => {
      const long = Math.hypot(bx - ax, bz - az);
      for (let t = 0; t <= long; t += 0.4 / scale) {
        const [u, v] = g.toOwn(ax + ((bx - ax) * t) / long, az + ((bz - az) * t) / long);
        for (let k = 0; k < thick; k++) for (let j = 0; j < thick; j++) put(Math.round((u - u0) * scale) + k - (thick >> 1), Math.round((v - v0) * scale) + j - (thick >> 1), c);
      }
    };
    for (const t of [...placed].sort((a, b) => a.y + (pieceOf(a.piece).flat ? -1 : 0) - b.y - (pieceOf(b.piece).flat ? -1 : 0))) {
      if (home && !home.includes(t.room)) continue;
      const q = quadOf(t, pieceOf(t.piece));
      const at = (a: number, b: number): [number, number] => [q.x + q.c * b * q.hd - q.s * a * q.hw, q.z + q.s * b * q.hd + q.c * a * q.hw];
      const colour = THINGS[pieceOf(t.piece).is] as [number, number, number];
      const tone = pieceOf(t.piece).flat ? colour.map((c) => c * 0.3 + 160) : colour;
      for (let a = -1; a <= 1; a += 0.5 / scale / q.hw) line(...at(a, -1), ...at(a, 1), tone, 1);
      const edge = tone.map((c) => c * 0.45);
      line(...at(-1, -1), ...at(-1, 1), edge, 1);
      line(...at(1, -1), ...at(1, 1), edge, 1);
      line(...at(-1, -1), ...at(1, -1), edge, 1);
      line(...at(-1, 1), ...at(1, 1), t.y > 0.4 || pieceOf(t.piece).flat ? edge : [255, 255, 255], 1);
    }
    for (const w of p.walls) line(w.ax, w.az, w.bx, w.bz, [16, 16, 20], w.outer ? 4 : 2);
    for (const w of windowsOf(frame as NonNullable<typeof frame>, p)) line(w.ax, w.az, w.bx, w.bz, [140, 220, 255], 4);
    for (const d of p.doors) line(d.x - (d.nz * d.width) / 2, d.z + (d.nx * d.width) / 2, d.x + (d.nz * d.width) / 2, d.z - (d.nx * d.width) / 2, d.outer === null ? [250, 250, 250] : [255, 80, 200], 4);
  }
}
mkdirSync('out', { recursive: true });
writeFileSync(file, PNG.sync.write(png));
