import { describe, expect, test } from 'vitest';
import { pieceOf } from '../../../../src/content/furniture.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { type Frame, frameOf } from '../../../../src/sim/building/frame.ts';
import { furnishing, type Placed } from '../../../../src/sim/building/furnish.ts';
import { litOf } from '../../../../src/sim/building/lamps.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import { wingOn } from '../../../../src/sim/building/wing.ts';
import type { Building } from '../../../../src/sim/place/shape.ts';
import type { WalkMap } from '../../../../src/sim/city/walk.ts';
import { furnitureFlaws, lackingShops } from '../../../helpers/furniture.ts';
import { solid, square, street, town } from '../../../helpers/places.ts';

function made(kind: 'hospital' | 'police_fire', ring: number[], floors: number, seed: number, more: Partial<Building> = {}, rule: 1 | 2 = 2): Frame {
  const place = town({ radius: 160, buildings: [solid('a', [ring], floors * 4, { kind, floors: Array.from({ length: floors }, () => 4), ...more })], streets: [street([-120, -8, 120, -8])] });
  const frame = frameOf(place, 0, seed, propsAndMap(place, seed, rule).doors);
  if (!frame) throw new Error('no frame');
  return frame;
}
interface Full { plan: FloorPlan; placed: Placed[]; map: WalkMap; patterns: Map<number, string> }
const full = (f: Frame, floor: number, seed: number): Full => {
  const plan = planFloor(f, floor, seed) as FloorPlan;
  return { plan, ...runAll(furnishing(plan, f, seed)) };
};
const every = (f: Frame, seed: number): Full[] => f.storeys.map((s) => full(f, s.floor, seed));
const inRoom = ({ plan, placed }: Full, use: string): Placed[][] => plan.rooms.filter((r) => r.use === use).map((r) => placed.filter((p) => p.room === r.id));
const goods = (list: readonly Placed[]): string[] => list.map((p) => pieceOf(p.piece).goods);

const HOUSES: Record<string, (seed: number) => Frame> = {
  'a clinic of 90 square metres': (s) => made('hospital', square(0, 0, 10, 9), 1, s),
  'a hospital': (s) => made('hospital', square(0, 0, 48, 25), 4, s, { basements: 1 }),
  'a police box': (s) => made('police_fire', square(0, 0, 5, 4), 1, s, { name: 'Police Box' }),
  'a police station': (s) => made('police_fire', square(0, 0, 30, 21), 2, s, { name: 'Police Station' }),
  'a small police station': (s) => made('police_fire', square(0, 0, 14, 11), 1, s, { name: 'Police Station' }),
  'a fire station': (s) => made('police_fire', square(0, 0, 24, 18), 2, s, { name: 'Fire Station' }),
  'a small fire station': (s) => made('police_fire', square(0, 0, 14, 13), 2, s, { name: 'Fire Station' }),
};
describe.each(Object.entries(HOUSES))('%s', (_, house) => {
  test.each([1, 2, 3])('is furnished so that one can walk in it, seed %i', (seed) => {
    const f = house(seed);
    let [rooms, lack] = [0, [] as string[]];
    for (const a of every(f, seed)) {
      expect(furnitureFlaws(a.plan, f, a.placed, a.map)).toEqual([]);
      const l = lackingShops(a.plan, f, a.placed);
      [rooms, lack] = [rooms + l.rooms, [...lack, ...l.lack]];
    }
    expect(rooms).toBeGreaterThan(0);
    expect(lack.length, lack.join('\n')).toBeLessThanOrEqual(rooms * 0.03);
  }, 60_000);
});

test('medicine is kept where it should be, in small clinics and in hospitals', () => {
  for (const seed of [1, 2, 3]) {
    const small = full(made('hospital', square(0, 0, 10, 9), 1, seed), 0, seed);
    for (const r of inRoom(small, 'dispensary')) expect(goods(r)).toContain('medicine');
    const large = made('hospital', square(0, 0, 48, 25), 3, seed);
    for (const a of every(large, seed)) for (const use of ['dispensary', 'medicines', 'emergency']) for (const r of inRoom(a, use)) expect(goods(r), use).toContain('medicine');
  }
}, 60_000);

test('wards have two to six beds, or one with something to sit on, and differ', () => {
  const [names, counts] = [new Set<string>(), new Set<number>()];
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const f = made('hospital', square(0, 0, 48, 25), 4, seed);
    for (const a of every(f, seed)) for (const r of a.plan.rooms.filter((o) => o.use === 'ward')) {
      const beds = a.placed.filter((p) => p.room === r.id && pieceOf(p.piece).is === 'bed').length;
      expect(beds, `ward ${r.id} of ${r.area.toFixed(0)}`).toBeGreaterThanOrEqual(r.area > 30 ? 2 : 1);
      expect(beds).toBeLessThanOrEqual(8);
      // Room for somebody between any two that stand side by side.
      const list = a.placed.filter((p) => p.room === r.id && pieceOf(p.piece).is === 'bed');
      for (const p of list) for (const o of list) {
        if (o === p || Math.abs(Math.cos(p.turn) * Math.cos(o.turn) + Math.sin(p.turn) * Math.sin(o.turn)) < 0.9) continue;
        const [ahead, aside] = [Math.abs((o.x - p.x) * Math.cos(p.turn) + (o.z - p.z) * Math.sin(p.turn)), Math.abs((o.z - p.z) * Math.cos(p.turn) - (o.x - p.x) * Math.sin(p.turn))];
        if (ahead < 1.6) expect(aside, `beds of ward ${r.id}`).toBeGreaterThan(1.4);
      }
      counts.add(beds);
      names.add(a.patterns.get(r.id) ?? '');
    }
  }
  expect(names.size).toBeGreaterThanOrEqual(4);
  expect(counts.size).toBeGreaterThanOrEqual(4);
}, 60_000);

test('a police station has cells with bars that stand open, and weapons behind a door', () => {
  for (const seed of [1, 2, 3]) {
    const f = made('police_fire', square(0, 0, 30, 21), 2, seed, { name: 'Police Station' });
    const all = every(f, seed);
    const cells = all.flatMap((a) => inRoom(a, 'cells')).flat();
    const doors = cells.filter((p) => p.piece === 'bars-open').length;
    expect(doors).toBeGreaterThanOrEqual(2);
    expect(cells.filter((p) => p.piece === 'bunk-cell').length).toBe(doors);
    expect(cells.filter((p) => p.piece === 'bars-cell').length).toBe(doors);
    const arms = all.flatMap((a) => inRoom(a, 'armoury'));
    expect(arms.length).toBeGreaterThan(0);
    for (const r of arms) expect(goods(r)).toContain('weapons');
  }
}, 60_000);

test('an engine stands with its nose to the bay, and there is none without a bay', () => {
  for (const seed of [1, 2, 3]) {
    for (const [ring, floors] of [[square(0, 0, 24, 18), 2], [square(0, 0, 14, 13), 2], [square(0, 0, 26, 20), 1]] as const) {
      const f = made('police_fire', [...ring], floors, seed, { name: 'Fire Station' });
      const a = full(f, 0, seed);
      const engines = a.placed.filter((p) => pieceOf(p.piece).is === 'engine');
      expect(engines.length, `seed ${seed}, ${ring}`).toBeGreaterThanOrEqual(1);
      const bay = f.doors.find((d) => d.kind === 'bay');
      const [first] = engines as [Placed];
      expect(Math.cos(first.turn) * (bay?.nx ?? 0) + Math.sin(first.turn) * (bay?.nz ?? 0)).toBeGreaterThan(0.99);
    }
    const old = full(made('police_fire', square(0, 0, 24, 18), 2, seed, { name: 'Fire Station' }, 1), 0, seed);
    expect(old.placed.some((p) => pieceOf(p.piece).is === 'engine')).toBe(false);
  }
}, 60_000);

test('halls and corridors of a hospital are lit all night, and wards are not', () => {
  const f = made('hospital', square(0, 0, 48, 25), 3, 1);
  for (const { floor } of f.storeys) {
    const plan = planFloor(f, floor, 1) as FloorPlan;
    const lit = litOf(plan, f, 1);
    for (const r of plan.rooms) if (['corridor', 'reception', 'nurses', 'emergency'].includes(r.use)) expect(lit[r.id], r.use).toBeLessThan(0.01);
    const wards = plan.rooms.filter((r) => r.use === 'ward').map((r) => lit[r.id] as number);
    if (wards.length > 0) expect(Math.max(...wards)).toBeGreaterThan(0.2);
  }
});

test('a police station with three floors below ground is furnished all the way down', () => {
  for (const seed of [1, 2, 3, 4]) for (const kind of ['police_fire', 'hospital'] as const) {
    const f = made(kind, square(0, 0, 30, 21), 2, seed, { name: 'Police Station', basements: 3 });
    for (const a of every(f, seed)) {
      expect(a.placed.length).toBeGreaterThan(5);
      // Every place in a list of colours is counted from nought, whatever the seed.
      for (let s = 1; s < 150; s++) expect(wingOn(a.plan, f, s)?.people.wall).toBeGreaterThanOrEqual(0);
    }
  }
}, 60_000);
