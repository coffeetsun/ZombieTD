import { describe, expect, test } from 'vitest';
import { type Frame, frameOf } from '../../../../../src/sim/building/frame.ts';
import type { FloorPlan, Room } from '../../../../../src/sim/building/plan.ts';
import { planFloor } from '../../../../../src/sim/building/rules/index.ts';
import { propsAndMap } from '../../../../../src/sim/city/props.ts';
import { planFlaws } from '../../../../helpers/floors.ts';
import { solid, square, street, town } from '../../../../helpers/places.ts';

function made(ring: number[], floors: number, name: string, seed = 1, rule: 1 | 2 = 2): Frame {
  const place = town({ radius: 160, buildings: [solid('a', [ring], floors * 4, { kind: 'police_fire', name, floors: Array.from({ length: floors }, () => 4) })], streets: [street([-120, -8, 120, -8])] });
  const frame = frameOf(place, 0, seed, propsAndMap(place, seed, rule).doors);
  if (!frame) throw new Error('no frame');
  return frame;
}
const plan = (f: Frame, floor: number, seed = 1): FloorPlan => planFloor(f, floor, seed) as FloorPlan;
const all = (p: FloorPlan, use: string): Room[] => p.rooms.filter((r) => r.use === use);
const uses = (f: Frame, seed: number): string[] => f.storeys.flatMap((s) => plan(f, s.floor, seed).rooms.map((r) => r.use));
const sound = (f: Frame, seed: number): void => {
  for (const { floor } of f.storeys) {
    const p = plan(f, floor, seed);
    expect(planFlaws(p, f), `floor ${floor}`).toEqual([]);
    expect([p.fellBack, p.rule], `floor ${floor}`).toEqual([false, 'station']);
  }
};

describe.each([1, 2, 3])('seed %i', (seed) => {
  test('a police box of 20 square metres is a room with a desk, a back room and a toilet', () => {
    const f = made(square(0, 0, 5, 4), 1, 'Police Box', seed);
    sound(f, seed);
    expect(uses(f, seed).sort()).toEqual(['back-office', 'police', 'toilet']);
  });

  test('a police station has all that it needs', () => {
    const f = made(square(0, 0, 30, 21), 3, 'Police Station', seed);
    sound(f, seed);
    const here = uses(f, seed);
    for (const use of ['front-desk', 'bureau', 'interview', 'cells', 'armoury', 'changing', 'records', 'mess', 'toilet']) expect(here, use).toContain(use);
    const p = plan(f, 0, seed);
    const main = p.doors.find((d) => d.outer !== null && f.doors[d.outer]?.kind === 'main');
    expect(p.rooms[main?.a ?? -1]?.use).toBe('front-desk');
    // It is small and in no window.
    for (const s of f.storeys) for (const r of all(plan(f, s.floor, seed), 'armoury')) expect(r.area).toBeLessThan(22);
  });

  test('a small police station of one floor is one as well', () => {
    const f = made(square(0, 0, 14, 11), 1, 'Police Station', seed);
    sound(f, seed);
    for (const use of ['cells', 'toilet']) expect(uses(f, seed), use).toContain(use);
  });

  test.each([['with an upper floor', square(0, 0, 24, 18), 2], ['of one floor', square(0, 0, 26, 20), 1], ['that is small', square(0, 0, 14, 13), 2]] as const)('a fire station %s has its engine hall behind the bay', (_, ring, floors) => {
    const f = made([...ring], floors, 'Fire Station', seed);
    sound(f, seed);
    const here = uses(f, seed);
    for (const use of ['engines', 'gear', 'bunks', 'mess', 'showers']) expect(here, use).toContain(use);
    if (ring[2] as number > 20) expect(here).toContain('workshop');
    const p = plan(f, 0, seed);
    const bay = p.doors.find((d) => d.outer !== null && f.doors[d.outer]?.kind === 'bay');
    expect(bay).toBeDefined();
    expect(p.rooms[bay?.a ?? -1]?.use).toBe('engines');
  });

  test('without a bay the hall is for gear', () => {
    const f = made(square(0, 0, 24, 18), 2, 'Fire Station', seed, 1);
    sound(f, seed);
    expect(uses(f, seed)).toContain('gear-hall');
    expect(uses(f, seed)).not.toContain('engines');
  });
});
