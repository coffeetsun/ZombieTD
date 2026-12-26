import { describe, expect, test } from 'vitest';
import { type Piece, pieceOf } from '../../../../src/content/furniture.ts';
import { PATTERNS } from '../../../../src/content/patterns.ts';
import { MALL_PIECES } from '../../../../src/content/pieces/mall.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { floorWalk } from '../../../../src/sim/building/floorWalk.ts';
import type { Frame } from '../../../../src/sim/building/frame.ts';
import { furnishing } from '../../../../src/sim/building/furnish.ts';
import { looksOf } from '../../../../src/sim/building/household.ts';
import { litOf } from '../../../../src/sim/building/lamps.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { planWith, RULES } from '../../../../src/sim/building/rules/index.ts';
import { groundOf } from '../../../../src/sim/building/room.ts';
import { shopsOn } from '../../../../src/sim/building/shop.ts';
import { frameIn } from '../../../helpers/city.ts';
import { furnitureFlaws, lackingShops } from '../../../helpers/furniture.ts';
import { longest } from '../../../helpers/longest.ts';
import { square } from '../../../helpers/places.ts';
import { all, built, type Full, fullOn, goodsIn, planOn, thingsIn } from '../../../helpers/work.ts';

const mall = (ring: number[], floors: number, seed: number): Frame => built('mall', ring, floors, seed, {}, [], true);
const HOUSES = { 'a small one': [square(0, 0, 24, 14), 3, [1, 2]], 'a block': [square(0, 0, 50, 40), 4, [1, 2]], 'a large one': [square(0, 0, 76, 64), 2, [1]] } as const;
/** As much as is walked on past whatever stands in a concourse, in metres. */
const FREE = 3;

describe.each(Object.entries(HOUSES))('%s', (_, [ring, floors, seeds]) => {
  test.each([...seeds])('is furnished, seed %i', (seed) => {
    const f = mall([...ring], floors, seed);
    let [rooms, lack] = [0, [] as string[]];
    for (const { floor } of f.storeys) {
      const a = fullOn(f, floor, seed);
      expect(furnitureFlaws(a.plan, f, a.placed, a.map), `floor ${floor}`).toEqual([]);
      const l = lackingShops(a.plan, f, a.placed);
      [rooms, lack] = [rooms + l.rooms, [...lack, ...l.lack]];
      if (floor >= 0) expect(a.placed.filter((p) => p.piece === 'first-aid').length, `first aid on ${floor}`).toBe(1);
      expect(shut(a, f), `floor ${floor}: a concourse that is no longer wide`).toBeLessThan(0.02);
      for (const court of all(a.plan, 'food-court')) {
        expect(thingsIn(a, court).filter((p) => pieceOf(p.piece).is === 'seat').length).toBeGreaterThanOrEqual(court.area / 9);
        const stalls = all(a.plan, 'stall').map((r) => thingsIn(a, r).map((p) => pieceOf(p.piece).is));
        expect(stalls.filter((s) => (s.includes('counter') || s.includes('till')) && (s.includes('cooker') || s.includes('fridge'))).length).toBeGreaterThanOrEqual(stalls.length * 0.9);
      }
    }
    expect(lack.length, lack.join('\n')).toBeLessThanOrEqual(Math.max(2, rooms * 0.04));
  }, 90_000);
});

test('a food court is furnished on a floor with a practice as well', () => {
  const f = frameIn('shibuya-crossing', '6e6ecba1-6019-4310-beea-21226ded85a0') as Frame;
  const both = f.storeys.map(({ floor }) => planOn(f, floor, 1)).filter((p) => all(p, 'food-court').length > 0 && all(p, 'hospital').length > 0);
  expect(both.length).toBeGreaterThan(0);
  for (const plan of both) {
    const { placed } = runAll(furnishing(plan, f, 1));
    for (const r of [...all(plan, 'food-court'), ...all(plan, 'stall')]) expect(placed.filter((p) => p.room === r.id).length, `${r.use} ${r.id}`).toBeGreaterThan(3);
  }
}, 60_000);

/** Half of that, less what the squares of the map take. */
const HALF = FREE / 2 - 0.2;
/** Metres from each square to what is in the way, over the squares, so a little too many. */
function metresOff(m: Full['map'], within: Uint8Array): Float32Array {
  const out = new Float32Array(m.width * m.height).map((_, i) => (within[i] === 0 || m.blocked[i] !== 0 || (m.clear[i] as number) <= 0 ? 0 : 99));
  const [a, b, w] = [m.cell, m.cell * Math.SQRT2, m.width];
  const pass = (i: number, ways: readonly (readonly [number, number])[]): void => {
    for (const [k, d] of ways) out[i] = Math.min(out[i] as number, (out[i + k] ?? 0) + d);
  };
  for (let i = 0; i < out.length; i++) pass(i, [[-1, a], [-w, a], [-w - 1, b], [-w + 1, b]]);
  for (let i = out.length - 1; i >= 0; i--) pass(i, [[1, a], [w, a], [w + 1, b], [w - 1, b]]);
  return out;
}

/** The share of a wide concourse that somebody three metres across cannot come near any more. */
function shut({ plan, map }: Full, f: Frame): number {
  const bare = floorWalk(plan, f);
  const of = plan.rooms.filter((r) => r.use === 'corridor');
  if (of.length === 0) return 0;
  const n = map.width * map.height;
  const within = new Uint8Array(n).map((_, i) => Number(inAny(of, map.originX + ((i % map.width) + 0.5) * map.cell, map.originZ + (Math.floor(i / map.width) + 0.5) * map.cell)));
  const [open, off] = [metresOff(bare, within), metresOff(map, within)];
  // The largest piece of floor where such a person walks in one go, with and without what stands there.
  const largest = (free: Float32Array): (i: number) => boolean => {
    const group = new Int32Array(n);
    let [best, most, next] = [0, 0, 1];
    for (let from = 0; from < n; from++) {
      if (group[from] !== 0 || !((open[from] as number) > HALF && (free[from] as number) > HALF)) continue;
      const list = [from];
      group[from] = next;
      for (const i of list) for (const k of [i - 1, i + 1, i - map.width, i + map.width]) if (group[k] === 0 && (free[k] as number) > HALF) { group[k] = next; list.push(k); }
      if (list.length > most) [best, most] = [next, list.length];
      next++;
    }
    return (i) => group[i] === best;
  };
  const [before, after] = [largest(open), largest(off)];
  let [seen, lost] = [0, 0];
  const reach = Math.round(2.6 / map.cell);
  for (let i = 0; i < n; i += 3) {
    if (!((open[i] as number) > 2.3) || !before(i)) continue;
    seen++;
    let near = false;
    for (let r = -reach; r <= reach && !near; r += 2) for (let c = -reach; c <= reach && !near; c += 2) near = after(i + r * map.width + c);
    if (!near) lost++;
  }
  if (plan.rooms.reduce((n, r) => n + r.area, 0) > 1500) expect(seen, 'squares of a wide concourse').toBeGreaterThan(200);
  return seen === 0 ? 0 : lost / seen;
}
function inAny(rooms: FloorPlan['rooms'], x: number, z: number): boolean {
  return rooms.some((r) => groundOf([r.ring, ...r.holes]).has(x, z));
}

test('concourses are not all alike, and there are things to find', () => {
  expect(PATTERNS.concourse?.length).toBeGreaterThanOrEqual(4);
  for (const [id, p] of Object.entries<Piece>(MALL_PIECES)) if (p.holds) expect(p.goods, id).not.toBe('none');
  const seen = new Set<string>();
  for (const seed of [1, 2, 3]) {
    const f = mall(square(0, 0, 76, 64), 3, seed);
    const a = fullOn(f, 1, seed);
    const things = all(a.plan, 'corridor').flatMap((r) => thingsIn(a, r));
    expect(things.filter((p) => ['bench-mall', 'bench-planter'].includes(p.piece)).length, `seed ${seed}: somewhere to sit`).toBeGreaterThan(0);
    for (const [room, name] of a.patterns) if (a.plan.rooms[room]?.use === 'corridor') seen.add(name);
    if (seed === 1) expect([...new Set(goodsIn(a.placed))]).toEqual(expect.arrayContaining(['clothes', 'food', 'home', 'medicine']));
  }
  expect(seen.size).toBeGreaterThanOrEqual(3);
}, 90_000);

test('a mall is dark when it is shut, but for its concourses', () => {
  const f = mall(square(0, 0, 50, 40), 4, 1);
  const p = planOn(f, 1);
  const lit = litOf(p, f, 1);
  for (const r of all(p, 'corridor')) expect(lit[r.id]).toBeLessThan(0.01);
  for (const s of shopsOn(p, f, 1)) expect(lit[s.front] as number, s.trade).toBeGreaterThan(0.01);
});

test('floors that an older version left bare become shops round a concourse', () => {
  const f = mall(square(0, 0, 50, 40), 4, 1);
  for (const floor of [0, 1]) {
    const storey = f.storeys.find((s) => s.floor === floor);
    const plan = runAll(planWith(RULES.bare as never, f, storey as never, 1));
    expect(plan.rule).toBe('bare');
    const out = runAll(furnishing(plan, f, 1));
    expect(furnitureFlaws(plan, f, out.placed, out.map)).toEqual([]);
    expect(out.placed.some((p) => ['bench-mall', 'bin-twin', 'bench-planter', 'planter-round', 'kiosk-sweets', 'photo-booth', 'capsules', 'ride-car', 'screen-post'].includes(p.piece))).toBe(true);
    if (floor > 0) expect(shopsOn(plan, f, 1).length).toBeGreaterThan(5);
  }
}, 60_000);

test('the shops under a mall are no cellar', () => {
  // Under some malls are cars: this is one with shops.
  const seed = [1, 2, 3, 4, 5, 6].find((n) => planOn(built('mall', square(0, 0, 50, 40), 4, n, { basements: 1 }, [], true), -1, n).rule === 'mall') as number;
  const f = built('mall', square(0, 0, 50, 40), 4, seed, { basements: 1 }, [], true);
  const p = planOn(f, -1, seed);
  const looks = looksOf(p, f, seed, 'mall');
  const worn = new Set(shopsOn(p, f, seed).map((s) => looks[s.front]?.wall));
  expect(worn.size).toBeGreaterThan(3);
}, 30_000);

test('a food court full of tables is set out in short steps', () => {
  const f = mall(square(0, 0, 110, 92), 4, 1);
  const p = planOn(f, 2);
  expect(all(p, 'food-court')[0]?.area).toBeGreaterThan(400);
  const { ms, steps } = longest(() => furnishing(p, f, 1), 3);
  console.log(`a mall floor of 10,000 m²: ${steps} steps, the longest ${ms.toFixed(1)} ms`);
  expect(ms).toBeLessThan(16);
}, 60_000);
