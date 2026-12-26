import { describe, expect, test } from 'vitest';
import { isTrade } from '../../../../../src/content/units.ts';
import type { Frame } from '../../../../../src/sim/building/frame.ts';
import type { FloorPlan, Room } from '../../../../../src/sim/building/plan.ts';
import { groundOf } from '../../../../../src/sim/building/room.ts';
import type { PlacePoint } from '../../../../../src/sim/place/shape.ts';
import { planFlaws, storeFlaws } from '../../../../helpers/floors.ts';
import { square } from '../../../../helpers/places.ts';
import { shopFlaws, shopsOf } from '../../../../helpers/shops.ts';
import { all, beside, built, planOn } from '../../../../helpers/work.ts';

const at = (x: number, z: number, trade: PlacePoint['trade'] = 'clothes'): PlacePoint => ({ x, z, cls: 'shop', kind: 'shop', gives: null, trade, name: null, building: 0 });
const WEDGE = [0, 0, 34, 0, 34, 5, 6, 18, 0, 18];
const DOORS = [at(12, 0.5), at(30, 0.5, 'cafe'), at(70, 0.5, 'beauty'), at(88, 0.5, 'books'), at(12, 99.5, 'gifts'), at(50, 99.5, 'sports'), at(88, 99.5, 'noodles')];
const mall = (ring: number[], floors: number, seed: number, points: PlacePoint[] = []): Frame => built('mall', ring, floors, seed, {}, points, true);
const SHAPES: Record<string, (seed: number) => Frame> = {
  'a wedge of 300 m²': (s) => mall(WEDGE, 3, s),
  '2,000 m²': (s) => mall(square(0, 0, 50, 40), 4, s, [at(10, 0.5), at(40, 39.5, 'cafe')]),
  '10,000 m² with eight doors': (s) => mall(square(0, 0, 100, 100), 3, s, DOORS),
};
const isWay = (r: Room | undefined): boolean => ['corridor', 'food-court', 'core'].includes(r?.use ?? '');
const inside = (r: Room): ((x: number, z: number) => boolean) => (x, z) => groundOf([r.ring, ...r.holes]).has(x, z);

describe.each(Object.entries(SHAPES))('%s', (name, make) => {
  test.each([1, 2])('is a mall, seed %i', (seed) => {
    const f = make(seed);
    const plans: FloorPlan[] = [];
    for (const { floor, area } of f.storeys) {
      const p = planOn(f, floor, seed);
      plans.push(p);
      const where = `${name}, floor ${floor}`;
      expect(planFlaws(p, f), where).toEqual([]);
      expect(p.fellBack, where).toBe(false);
      // Under some of them are cars in place of shops.
      if (floor < 0 && p.rule === 'below') continue;
      expect(p.rule, where).toBe('mall');
      expect(storeFlaws(p, f), where).toEqual([]);
      const shops = shopsOf(p);
      expect(shops.length, where).toBeGreaterThanOrEqual(Math.max(2, Math.floor(area / 420)));
      // Every unit has a front of its own on the concourse, and none is reached through another.
      for (const s of shops) expect(beside(p, s.room.id).some(isWay), `${where}: ${s.trade} in room ${s.room.id}`).toBe(true);
      expect(shopFlaws(p, f).filter((o) => o.includes('another shop')), where).toEqual([]);
      expect(all(p, 'toilet').length, `${where}: toilets`).toBeGreaterThanOrEqual(1);
      // One walk leads to every stair.
      const ways = p.rooms.filter(isWay);
      const reached = new Set([ways[0]?.id as number]);
      for (const id of reached) for (const o of beside(p, id)) if (isWay(o)) reached.add(o.id);
      expect(ways.filter((r) => r.use === 'core').every((r) => reached.has(r.id)), `${where}: the way to the stairs`).toBe(true);
    }
    if (f.storeys.length >= 3 && name !== 'a wedge of 300 m²') expect(plans.filter((p) => all(p, 'food-court').length > 0).length).toBe(1);
    if (name.startsWith('10,000')) {
      const large = plans.flatMap((p) => shopsOf(p).filter((s) => s.area >= 600));
      expect(large.length).toBeGreaterThanOrEqual(1);
      expect(all(plans.find((p) => p.floor === 0) as FloorPlan, 'guard').length).toBeGreaterThanOrEqual(1);
    }
  });
});

test('a food court has stalls around its tables', () => {
  for (const seed of [1, 2, 3]) {
    const f = SHAPES['2,000 m²']?.(seed) as Frame;
    const p = f.storeys.map((s) => planOn(f, s.floor, seed)).find((o) => all(o, 'food-court').length > 0) as FloorPlan;
    const [court] = all(p, 'food-court') as [Room];
    expect(court.area).toBeGreaterThan(90);
    expect(beside(p, court.id).filter((r) => r.use === 'stall').length).toBeGreaterThanOrEqual(3);
    expect(beside(p, court.id).some((r) => r.use === 'corridor')).toBe(true);
  }
});

test('whoever has a door to the street is behind it, and two beside each other sell different things', () => {
  for (const seed of [1, 2]) {
    const f = SHAPES['10,000 m² with eight doors']?.(seed) as Frame;
    const p = planOn(f, 0, seed);
    for (const [i, t] of f.tenants.doors) {
      const door = p.doors.find((d) => d.outer === i);
      const room = p.rooms[door?.a ?? -1];
      if (room && isTrade(room.use)) expect(room.use).toBe(t.trade);
    }
    expect([...f.tenants.doors].filter(([i, t]) => p.rooms[p.doors.find((d) => d.outer === i)?.a ?? -1]?.use === t.trade).length).toBeGreaterThanOrEqual(f.tenants.doors.size - 2);
    // Across a wall.
    const shops = p.rooms.filter((r) => isTrade(r.use));
    let [pairs, same] = [0, 0];
    for (const w of p.walls) {
      const [a, b] = w.rooms.map((id) => shops.find((r) => r.id === id));
      if (!a || !b) continue;
      pairs++;
      if (a.use === b.use) same++;
    }
    expect(pairs).toBeGreaterThan(4);
    expect(same / pairs).toBeLessThan(0.1);
  }
});

test('a concourse is wide where the mall is large', () => {
  const f = SHAPES['10,000 m² with eight doors']?.(1) as Frame;
  const p = planOn(f, 1);
  // Somewhere five metres of floor lie free around one spot.
  const ways = all(p, 'corridor').map(inside);
  let widest = 0;
  for (let x = 3; x < 98; x += 1) for (let z = 3; z < 98; z += 1) for (let r = 1; r <= 4.5; r += 0.5) {
    if (!ways.some((has) => [0, 1, 2, 3, 4, 5, 6, 7].every((k) => has(x + Math.cos((k * Math.PI) / 4) * r, z + Math.sin((k * Math.PI) / 4) * r)))) break;
    widest = Math.max(widest, r * 2);
  }
  expect(widest).toBeGreaterThanOrEqual(5);
});

test('the same mall has the same tenants, whatever was asked for before', () => {
  const make = SHAPES['2,000 m²'] as (s: number) => Frame;
  const [a, b] = [make(3), make(3)];
  const second = planOn(a, 2, 3);
  planOn(b, 0, 3);
  planOn(b, 3, 3);
  expect(planOn(b, 2, 3)).toEqual(second);
});
