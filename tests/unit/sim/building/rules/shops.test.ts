import { describe, expect, test } from 'vitest';
import type { Trade } from '../../../../../src/content/trades.ts';
import { type Frame, frameOf } from '../../../../../src/sim/building/frame.ts';
import type { FloorPlan } from '../../../../../src/sim/building/plan.ts';
import { planFloor, planSteps } from '../../../../../src/sim/building/rules/index.ts';
import type { Building, PlacePoint } from '../../../../../src/sim/place/shape.ts';
import { planFlaws } from '../../../../helpers/floors.ts';
import { placeOf, solid, square, street, town } from '../../../../helpers/places.ts';
import { shopFlaws, shopsOf, throughShop } from '../../../../helpers/shops.ts';
import { doorsOn } from '../../../../helpers/city.ts';

const TRADES: Trade[] = ['clothes', 'noodles', 'pharmacy', 'cafe', 'salon', 'convenience', 'restaurant', 'books', 'bar', 'hardware', 'office', 'clinic'];
function made(ring: number[], floors: number, shops: [number, number][], seed = 1, more: Partial<Building> = {}): Frame {
  const place = town({ radius: 120, buildings: [solid('a', [ring], floors * 3.6, { kind: 'shop', floors: Array.from({ length: floors }, () => 3.6), shops: shops.map((_, i) => i), ...more })], streets: [street([-100, -8, 100, -8]), street([-100, 60, 100, 60])] });
  place.points = shops.map(([x, z], i): PlacePoint => ({ x, z, cls: 'shop', kind: 'shop', gives: null, trade: TRADES[(i + seed) % TRADES.length] as Trade, name: null, building: 0 }));
  const frame = frameOf(place, 0, seed, doorsOn(place, seed));
  if (!frame) throw new Error('no frame');
  return frame;
}
const plan = (f: Frame, floor: number, seed = 1): FloorPlan => planFloor(f, floor, seed) as FloorPlan;
const front = (n: number, wide: number): [number, number][] => Array.from({ length: n }, (_, i) => [((i + 0.5) * wide) / n, 0.5]);

const SHAPES: Record<string, [number[], number, [number, number][]]> = {
  'a kiosk': [square(0, 0, 4, 3), 1, front(1, 4)],
  'one deep shop': [square(0, 0, 8, 16), 1, front(1, 8)],
  'a row of five': [square(0, 0, 32, 14), 2, front(5, 32)],
  'a pencil block': [square(0, 0, 7, 13), 7, front(9, 7)],
  'a wedge': [[0, 0, 26, 0, 22, 9, 0, 15], 3, front(4, 26)],
  'long and narrow': [square(0, 0, 4, 40), 1, front(1, 4)],
  'very wide': [square(0, 0, 60, 6), 1, front(4, 60)],
  'at an angle': [[0, 0, 19, 6, 14, 21, -5, 15], 3, [[2, 1], [8, 3], [15, 5]]],
  'an L': [[0, 0, 30, 0, 30, 12, 12, 12, 12, 30, 0, 30], 4, front(6, 30)],
  'a corner on two streets': [square(0, 30, 24, 22), 3, [[4, 51], [12, 51], [20, 51], [23, 40]]],
};

describe.each(Object.entries(SHAPES))('%s', (_, [ring, floors, shops]) => {
  test.each([1, 2, 3, 4])('is cut into shops that can be walked, seed %i', (seed) => {
    const f = made(ring, floors, shops, seed);
    for (const { floor } of f.storeys.slice(0, 4)) {
      const p = plan(f, floor, seed);
      expect(planFlaws(p, f), `floor ${floor}`).toEqual([]);
      expect(p.fellBack).toBe(false);
      expect(p.rule).toBe('shops');
      expect(shopFlaws(p, f), `floor ${floor}`).toEqual([]);
    }
  });
});

test('each shop door leads into a shop of its own, and the main door to the stairs', () => {
  const f = made(square(0, 0, 32, 14), 3, front(5, 32));
  const p = plan(f, 0);
  const rooms = p.doors.filter((d) => d.outer !== null && f.doors[d.outer]?.kind === 'shop').map((d) => d.a);
  expect(rooms.length).toBeGreaterThan(3);
  expect(new Set(rooms).size).toBe(rooms.length);
  for (const d of p.doors) if (d.outer !== null && f.doors[d.outer]?.kind === 'shop') expect(p.rooms[d.a]?.use).toBe(f.tenants.doors.get(d.outer)?.trade);
  const main = p.doors.find((d) => d.outer !== null && f.doors[d.outer]?.kind === 'main');
  expect(p.rooms[main?.a ?? -1]?.use).toBe('hall');
  // They fill what the hall and the stairs leave.
  const shops = shopsOf(p).reduce((s, v) => s + v.area, 0);
  expect(shops / (32 * 14)).toBeGreaterThan(0.75);
  for (const s of shopsOf(p)) expect(s.area).toBeGreaterThanOrEqual(12);
});

test('upstairs there is a landing with the tenants of that floor off it', () => {
  const f = made(square(0, 0, 15, 13), 5, front(14, 15), 2);
  for (const [floor, list] of f.tenants.floors) {
    const p = plan(f, floor, 2);
    // What is left of a floor is somebody's office.
    const here = shopsOf(p).map((s) => s.trade);
    for (const { trade } of list) expect(here.splice(here.indexOf(trade), 1)).toEqual([trade]);
    expect(here.every((t) => t === 'office')).toBe(true);
    expect(p.rooms.some((r) => r.use === 'corridor')).toBe(true);
  }
});

test('a supermarket is one hall with its tills by the door and its stock at the bay', () => {
  for (const seed of [1, 2, 3]) {
    const f = made(square(0, 0, 46, 32), 1, [], seed, { kind: 'supermarket' });
    const p = plan(f, 0, seed);
    expect(planFlaws(p, f)).toEqual([]);
    const hall = p.rooms.filter((r) => r.use === 'grocery');
    expect(hall).toHaveLength(1);
    expect(hall[0]?.area).toBeGreaterThan(46 * 32 * 0.55);
    const main = p.doors.find((d) => d.outer !== null && f.doors[d.outer]?.kind === 'main');
    expect(main?.a).toBe(hall[0]?.id);
    const bay = p.doors.find((d) => d.outer !== null && f.doors[d.outer]?.kind === 'bay');
    expect(p.rooms[bay?.a ?? -1]?.use).toBe('stock');
    for (const use of ['stock', 'cold', 'staffroom']) expect(p.rooms.map((r) => r.use)).toContain(use);
  }
});

test('shops under flats and in malls have back rooms where there is space', () => {
  for (const kind of ['flats', 'mall', 'office'] as const) {
    const f = made(square(0, 0, 50, 26), 4, [[8, 1], [18, 1], [38, 1]], 1, { kind });
    const p = plan(f, 0);
    expect(planFlaws(p, f), kind).toEqual([]);
    const shops = shopsOf(p);
    expect(shops.length, kind).toBeGreaterThanOrEqual(3);
    for (const s of shops) if (s.area >= 40) expect(s.rooms.length, `${kind} ${s.trade} ${s.area}`).toBeGreaterThan(1);
  }
});

test('a shop at the side of a building is large enough to be one, or none', () => {
  const place = placeOf('shibuya-crossing');
  const doors = doorsOn(place, 1);
  let [all, tiny] = [0, 0];
  for (const [i, b] of place.buildings.entries()) {
    if (!['shop', 'food'].includes(b.kind) || i % 3 !== 0) continue;
    const frame = frameOf(place, i, 1, doors);
    if (!frame || (frame.storeys.find((s) => s.floor === 0)?.area ?? 0) < 60) continue;
    for (const s of shopsOf(plan(frame, 0))) {
      all++;
      if (s.room.area < 6) tiny++;
    }
  }
  expect(all).toBeGreaterThan(50);
  expect(tiny / all).toBeLessThan(0.02);
}, 60_000);

test('no single step of cutting a large ground floor takes long', () => {
  const place = placeOf('shibuya-crossing');
  const frame = frameOf(place, 73, 1, doorsOn(place, 1)) as Frame;
  let steps = 0;
  const it = planSteps(frame, 0, 1);
  while (!it.next().done) steps++;
  // It was 112: the ways in from the doors were all looked for in one go.
  expect(steps).toBeGreaterThan(150);
}, 60_000);

test('a block with one door has a passage to its stairs along a side wall, wherever the shop keeps 4 m of width', () => {
  let ways = 0;
  for (const [w, d] of [[8, 15], [9, 13], [7.5, 18]] as const) for (const seed of [1, 2, 3, 4]) {
    const f = made(square(0, 0, w, d), 4, [], seed);
    expect(f.doors.filter((o) => o.kind !== 'back')).toHaveLength(1);
    const p = plan(f, 0, seed);
    expect(planFlaws(p, f), `${w} by ${d}, seed ${seed}`).toEqual([]);
    if (throughShop(p, f)) continue;
    ways++;
    const [shop] = shopsOf(p);
    const xs = shop?.room.ring.filter((_, i) => i % 2 === 0) ?? [];
    const zs = shop?.room.ring.filter((_, i) => i % 2 === 1) ?? [];
    expect(Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs))).toBeGreaterThanOrEqual(4);
  }
  expect(ways).toBeGreaterThanOrEqual(11);
  // In a narrow one the way up is through the shop.
  const narrow = made(square(0, 0, 3.8, 14), 4, []);
  expect(throughShop(plan(narrow, 0), narrow)).toBe(true);
});
