import { describe, expect, test } from 'vitest';
import { type Piece, pieceOf } from '../../../../src/content/furniture.ts';
import { PATTERNS, type Role } from '../../../../src/content/patterns.ts';
import { TRADE_LOOKS } from '../../../../src/content/tradeLooks.ts';
import { TRADE_FACTS, type Trade, TRADES } from '../../../../src/content/trades.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { type Frame, frameOf } from '../../../../src/sim/building/frame.ts';
import { type Furnished, furnishing } from '../../../../src/sim/building/furnish.ts';
import { litOf } from '../../../../src/sim/building/lamps.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { planFloor, planWith, RULES } from '../../../../src/sim/building/rules/index.ts';
import { type Shop, shopLook, shopsOn } from '../../../../src/sim/building/shop.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import type { Building, PlacePoint } from '../../../../src/sim/place/shape.ts';
import { furnitureFlaws } from '../../../helpers/furniture.ts';
import { placeOf, solid, square, street, town } from '../../../helpers/places.ts';

/** A building of shops of these trades along the street. */
function made(ring: number[], floors: number, trades: readonly Trade[], wide: number, seed = 1, more: Partial<Building> = {}): Frame {
  const place = town({ radius: 160, buildings: [solid('a', [ring], floors * 3.6, { kind: 'shop', floors: Array.from({ length: floors }, () => 3.6), shops: trades.map((_, i) => i), ...more })], streets: [street([-100, -8, 100, -8])] });
  place.points = trades.map((trade, i): PlacePoint => ({ x: ((i + 0.5) * wide) / trades.length, z: 0.5, cls: 'shop', kind: 'shop', gives: null, trade, name: null, building: 0 }));
  const frame = frameOf(place, 0, seed, propsAndMap(place, seed).doors);
  if (!frame) throw new Error('no frame');
  return frame;
}
const filled = (frame: Frame, floor: number, seed = 1): Furnished & { plan: FloorPlan; shops: Shop[] } => {
  const plan = planFloor(frame, floor, seed) as FloorPlan;
  return { plan, shops: shopsOn(plan, frame, seed), ...runAll(furnishing(plan, frame, seed)) };
};
const KNOWN = TRADES.filter((t) => t !== 'hospital' && t !== 'police' && t !== 'fire');

test('there are enough patterns for every trade and every room behind', () => {
  for (const t of ['restaurant', 'noodles', 'cafe', 'bar', 'clothes', 'convenience', 'salon'] as const) expect(PATTERNS[t]?.length, t).toBeGreaterThanOrEqual(6);
  for (const t of KNOWN) {
    expect(PATTERNS[t]?.length, t).toBeGreaterThanOrEqual(3);
    expect(TRADE_LOOKS[t].walls.length, t).toBeGreaterThanOrEqual(3);
    expect(TRADE_LOOKS[t].floors.length, t).toBeGreaterThanOrEqual(3);
  }
  for (const r of ['office', 'consult', 'galley', 'toilet'] as Role[]) expect(PATTERNS[r]?.length, r).toBeGreaterThanOrEqual(4);
  for (const list of Object.values(PATTERNS)) expect(new Set(list.map((p) => p.name)).size).toBe(list.length);
});

describe.each(KNOWN)('%s', (trade) => {
  test.each([[8, 14], [6, 7], [16, 20]])('a shop of %i by %i metres is known by what stands in it', (w, d) => {
    for (const seed of [1, 2, 3]) {
      const frame = made(square(0, 0, w, d), 1, [trade], w, seed);
      const { plan, shops, placed, map } = filled(frame, 0, seed);
      expect(furnitureFlaws(plan, frame, placed, map)).toEqual([]);
      expect(shops.map((s) => s.trade)).toEqual([trade]);
      const own = placed.filter((p) => p.room === shops[0]?.front).map((p) => pieceOf(p.piece));
      const has = (...is: Piece['is'][]): boolean => own.some((p) => is.includes(p.is));
      const { does, goods } = TRADE_FACTS[trade];
      const name = `${trade} ${w}x${d} seed ${seed}`;
      expect(own.length, name).toBeGreaterThan(w * d > 60 ? 8 : 4);
      if (does === 'sells') {
        expect(has('till'), `${name}: where one pays`).toBe(true);
        // Most of what holds anything holds what the shop sells.
        const holds = own.filter((p) => p.is === 'storage' && p.goods !== 'none');
        expect(holds.filter((p) => goods.includes(p.goods)).length / Math.max(1, holds.length), name).toBeGreaterThanOrEqual(0.55);
        expect(holds.some((p) => p.goods === goods[0]), name).toBe(true);
      }
      if (does === 'cooks') expect(has('till', 'counter'), `${name}: a counter`).toBe(true);
    }
  }, 30_000);
});

test('a kitchen has its range, a sink and a fridge', () => {
  for (const trade of ['restaurant', 'noodles', 'cafe', 'bar', 'bakery'] as const) for (const seed of [1, 2, 3, 4]) {
    const { plan, placed } = filled(made(square(0, 0, 9, 16), 1, [trade], 9, seed), 0, seed);
    const galleys = plan.rooms.filter((r) => r.use === 'galley');
    expect(galleys.length).toBeGreaterThan(0);
    for (const r of galleys) for (const is of ['cooker', 'sink', 'fridge']) expect(placed.some((p) => p.room === r.id && pieceOf(p.piece).is === is), `${trade} ${seed}: ${is} in ${r.area}`).toBe(true);
  }
});

test('a room for a toilet has one', () => {
  const place = placeOf('shibuya-crossing');
  const { doors } = propsAndMap(place, 1);
  // Shops of shapes that left only a basin there.
  for (const i of [28, 43, 57, 94, 108, 261, 303]) {
    const frame = frameOf(place, i, 1, doors) as Frame;
    const { plan, placed } = filled(frame, 0);
    const bare = plan.rooms.filter((r) => r.use === 'toilet' && !placed.some((p) => p.room === r.id && pieceOf(p.piece).is === 'toilet'));
    expect(bare.length, `building ${i}`).toBeLessThanOrEqual(i === 28 ? 1 : 0);
  }
});

test('five shops of one street are five places', () => {
  for (const seed of [1, 2, 3]) {
    // Five of the same trade, side by side: the hardest case.
    for (const trades of [Array.from({ length: 5 }, (): Trade => 'restaurant'), Array.from({ length: 5 }, (): Trade => 'clothes'), ['cafe', 'cafe', 'noodles', 'noodles', 'bar']] as Trade[][]) {
      const { plan, shops, patterns } = filled(made(square(0, 0, 40, 15), 1, trades, 40, seed), 0, seed);
      expect(shops.length).toBe(5);
      const looks = shops.map((s) => `${Object.values(shopLook(s.trade, s.trade, s.people)).join()}`);
      for (let i = 1; i < shops.length; i++) {
        expect(looks[i], `${trades[i]} ${seed}`).not.toBe(looks[i - 1]);
        expect(patterns.get(shops[i]?.front ?? -1), `${trades[i]} ${seed}`).not.toBe(patterns.get(shops[i - 1]?.front ?? -1));
      }
      expect(plan.rule).toBe('shops');
    }
  }
});

test('a shop has one colour for its tables, chairs and shelves', () => {
  const { placed, shops } = filled(made(square(0, 0, 12, 18), 1, ['restaurant'], 12, 2), 0, 2);
  const chairs = placed.filter((p) => p.room === shops[0]?.front && ['chair-dine', 'chair-pad', 'chair-metal', 'booth', 'table-dine'].includes(p.piece));
  expect(chairs.length).toBeGreaterThan(8);
  for (const list of Map.groupBy(chairs, (p) => p.piece).values()) expect(new Set(list.map((p) => p.finish)).size).toBe(1);
});

test('rows of shelves are straight, side by side, with a way between them and around their ends', () => {
  for (const ring of [square(0, 0, 40, 30), [0, 0, 42, 6, 36, 40, -4, 30]]) {
    const frame = made(ring, 1, [], 40, 1, { kind: 'supermarket' });
    const { plan, placed, shops, map } = filled(frame, 0);
    expect(furnitureFlaws(plan, frame, placed, map)).toEqual([]);
    const shelves = placed.filter((p) => p.room === shops[0]?.front && p.piece.startsWith('shelf-'));
    expect(shelves.length).toBeGreaterThan(60);
    const turns = new Set(shelves.map((p) => Math.round((((p.turn % Math.PI) + Math.PI) % Math.PI) * 100) % 314));
    expect(turns.size).toBe(1);
    // Whoever stands before a shelf has a metre to stand in.
    for (const p of shelves) {
      const [x, z] = [p.x + Math.cos(p.turn) * 0.75, p.z + Math.sin(p.turn) * 0.75];
      expect(shelves.some((o) => o !== p && Math.abs((o.x - x) * Math.cos(o.turn) + (o.z - z) * Math.sin(o.turn)) < 0.4 && Math.abs((o.z - z) * Math.cos(o.turn) - (o.x - x) * Math.sin(o.turn)) < 0.4)).toBe(false);
    }
    expect(placed.filter((p) => p.piece === 'checkout').length).toBeGreaterThanOrEqual(3);
  }
});

test('shops that an older version left bare are furnished as they are', () => {
  const frame = made(square(0, 0, 30, 14), 3, ['pharmacy', 'noodles', 'clothes', 'books', 'bar', 'salon'], 30);
  const { bare } = RULES;
  const [ground, first] = [0, 1].map((n) => frame.storeys.find((s) => s.floor === n));
  if (!bare || !ground || !first) throw new Error('no floors');
  for (const storey of [ground, first]) {
    const whole = runAll(planWith(bare, frame, storey, 1));
    // As it was kept: units with nothing behind them, and plain rooms.
    const plan: FloorPlan = { ...whole, version: 1, rooms: whole.rooms.map((r) => ({ ...r, use: ['core', 'lift', 'hall', 'corridor'].includes(r.use) ? r.use : storey.floor === 0 && r.use in TRADE_FACTS ? 'unit' : storey.floor === 0 ? 'hall' : 'room' })) };
    const { placed, map } = runAll(furnishing(plan, frame, 1));
    expect(furnitureFlaws(plan, frame, placed, map)).toEqual([]);
    for (const s of shopsOn(plan, frame, 1)) expect(placed.filter((p) => p.room === s.front).length, `${s.trade} on floor ${storey.floor}`).toBeGreaterThan(2);
  }
});

test('behind a shopfront a light burns all night', () => {
  const frame = made(square(0, 0, 30, 14), 2, ['pharmacy', 'noodles', 'clothes'], 30);
  const { plan, shops } = filled(frame, 0);
  const lamps = litOf(plan, frame, 1);
  for (const s of shops) for (const id of s.rooms.keys()) expect(lamps[id]).toBeLessThan(0.05);
});

test('a room behind two shops is one of them’s, and furnished once', () => {
  const place = placeOf('marina-bay-sands');
  const frame = frameOf(place, 192, 1, propsAndMap(place, 1).doors) as Frame;
  const plan = planFloor(frame, 0, 1) as FloorPlan;
  const shops = shopsOn(plan, frame, 1);
  const rooms = shops.flatMap((s) => [...s.rooms.keys()]);
  expect(new Set(rooms).size).toBe(rooms.length);
  const { placed, map } = runAll(furnishing(plan, frame, 1));
  expect(furnitureFlaws(plan, frame, placed, map)).toEqual([]);
}, 60_000);
