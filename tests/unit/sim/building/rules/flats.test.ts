import { isTrade } from '../../../../../src/content/units.ts';
import { describe, expect, test } from 'vitest';
import { COMMON } from '../../../../../src/content/homes.ts';
import { homesOf } from '../../../../../src/sim/building/home.ts';
import { type Frame, frameOf } from '../../../../../src/sim/building/frame.ts';
import type { FloorPlan, Room } from '../../../../../src/sim/building/plan.ts';
import { planFloor } from '../../../../../src/sim/building/rules/index.ts';
import { propsAndMap } from '../../../../../src/sim/city/props.ts';
import type { Building } from '../../../../../src/sim/place/shape.ts';
import { planFlaws } from '../../../../helpers/floors.ts';
import { homeFlaws, usesOf } from '../../../../helpers/homes.ts';
import { solid, square, street, town } from '../../../../helpers/places.ts';

const SHAPES: Record<string, number[][]> = {
  slab: [square(0, 0, 40, 12)],
  deep: [square(0, 0, 30, 22)],
  L: [[0, 0, 40, 0, 40, 13, 13, 13, 13, 40, 0, 40]],
  ring: [square(0, 0, 44), square(13, 13, 18)],
  small: [square(0, 0, 10, 7)],
  wedge: [[0, 0, 34, 0, 30, 16, 5, 9]],
  // At an angle to everything.
  slanted: [[0, 0, 28.8, 8.4, 25.2, 20.8, -3.6, 12.4]],
};
const block = (rings: number[][], height = 24, more: Partial<Building> = {}): Building => solid('a', rings, height, { kind: 'flats', ...more });

const known = new Map<string, Frame>();
function made(b: Building, seed = 1, shops: [number, number][] = []): Frame {
  const name = JSON.stringify([b, seed, shops]);
  const had = known.get(name) ?? make(b, seed, shops);
  known.set(name, had);
  return had;
}
function make(b: Building, seed: number, shops: [number, number][]): Frame {
  const place = town({ radius: 150, buildings: [{ ...b, shops: shops.map((_, i) => i) }], streets: [street([-100, -8, 100, -8])] });
  place.points = shops.map(([x, z]) => ({ x, z, cls: 'shop', kind: 'shop', gives: null, trade: null, name: null, building: 0 }));
  const frame = frameOf(place, 0, seed, propsAndMap(place, seed).doors);
  if (!frame) throw new Error('no frame');
  return frame;
}
const planned = (frame: Frame, floor: number, seed = 1): FloorPlan => planFloor(frame, floor, seed) as FloorPlan;

describe.each(Object.entries(SHAPES))('%s', (name, rings) => {
  test.each([1, 2, 3, 4])('every flat is a home, seed %i', (seed) => {
    const frame = made(block(rings), seed);
    for (const floor of [0, 1, 4]) {
      const plan = planned(frame, floor, seed);
      expect(planFlaws(plan, frame), `floor ${floor}`).toEqual([]);
      expect(plan.fellBack).toBe(false);
      expect(plan.rule).toBe('flats');
      expect(homeFlaws(plan, frame), `floor ${floor}`).toEqual([]);
      for (const home of homesOf(plan, frame)) {
        const size = home.rooms.reduce((sum, r) => sum + (plan.rooms[r] as Room).area, 0);
        expect(size, `${name} ${home.number}`).toBeLessThanOrEqual(141);
        if (floor > 0) expect(size, `${name} ${home.number}`).toBeGreaterThanOrEqual(name === 'small' ? 20 : 27.5);
      }
    }
  });
});

test('floors of one outline share their walls, and another seed cuts them another way', () => {
  for (const rings of [SHAPES.slab, SHAPES.deep, SHAPES.L] as number[][][]) {
    const walls = (floor: number, seed: number): string => {
      const { rooms, walls: w, doors } = planned(made(block(rings, 30), 1), floor, seed);
      // What a room is that everybody shares may differ from floor to floor.
      return JSON.stringify([rooms.map((r) => [r.use in COMMON ? 'common' : r.use, r.ring]), w, doors.filter((d) => d.outer === null)]);
    };
    expect(walls(3, 1)).toBe(walls(7, 1));
    expect(walls(3, 1)).not.toBe(walls(3, 2));
  }
});

test('no two flats of a building have the same number', () => {
  const frame = made(block(SHAPES.L as number[][], 24));
  const numbers = frame.storeys.flatMap((s) => homesOf(planned(frame, s.floor), frame).map((h) => h.number));
  expect(numbers.length).toBeGreaterThan(20);
  expect(new Set(numbers).size).toBe(numbers.length);
  for (const n of numbers) expect(n).toMatch(/^\d{4}$/);
});

test('the main door opens into a lobby that leads on to the stairs', () => {
  for (const rings of [SHAPES.slab, SHAPES.deep] as number[][][]) {
    const frame = made(block(rings));
    const plan = planned(frame, 0);
    const main = plan.doors.find((d) => d.outer !== null && frame.doors[d.outer]?.kind === 'main');
    expect(plan.rooms[main?.a ?? -1]?.use).toBe('lobby');
    expect(homesOf(plan, frame).some((h) => h.rooms.includes(main?.a ?? -1))).toBe(false);
  }
});

test('a ground floor with shops keeps their units and has a lobby behind the main door', () => {
  const frame = made(block([square(-20, 0, 40, 18)]), 1, [[-14, 1], [-8, 1], [8, 1], [15, 1]]);
  const plan = planned(frame, 0);
  expect(planFlaws(plan, frame)).toEqual([]);
  expect(plan.rooms.filter((r) => isTrade(r.use))).toHaveLength(4);
  const main = plan.doors.find((d) => d.outer !== null && frame.doors[d.outer]?.kind === 'main');
  expect(plan.rooms[main?.a ?? -1]?.use).toBe('lobby');
});

test('flats are cut in many ways', () => {
  const kinds = new Set<string>();
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    for (const rings of Object.values(SHAPES)) {
      const frame = made(block(rings), seed);
      const plan = planned(frame, 2, seed);
      for (const h of homesOf(plan, frame)) kinds.add(usesOf(plan, h).sort().join());
    }
  }
  expect(kinds.size).toBeGreaterThanOrEqual(8);
}, 60_000);
