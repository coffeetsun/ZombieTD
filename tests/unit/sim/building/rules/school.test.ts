import { describe, expect, test } from 'vitest';
import type { Frame } from '../../../../../src/sim/building/frame.ts';
import { longOf, at } from '../../../../../src/sim/building/cores.ts';
import type { FloorPlan, Room } from '../../../../../src/sim/building/plan.ts';
import { schoolOf } from '../../../../../src/sim/building/schools.ts';
import { windowsOf } from '../../../../../src/sim/building/windows.ts';
import { groundOf } from '../../../../../src/sim/building/room.ts';
import { planFlaws, storeFlaws } from '../../../../helpers/floors.ts';
import { square } from '../../../../helpers/places.ts';
import { all, beside, built, planOn } from '../../../../helpers/work.ts';

const ELL = [0, 0, 62, 0, 62, 20, 22, 20, 22, 56, 0, 56];
const school = (ring: number[], floors: number, seed = 1, more = {}): Frame => built('school', ring, floors, seed, more, [], true);
const floors = (f: Frame, seed: number): FloorPlan[] => f.storeys.map((s) => planOn(f, s.floor, seed));
const sound = (f: Frame, list: readonly FloorPlan[]): void => {
  for (const p of list) {
    const name = `floor ${p.floor}`;
    expect(planFlaws(p, f), name).toEqual([]);
    expect(p.fellBack, name).toBe(false);
    expect(p.rule, name).toBe('school');
    if (p.floor >= 0) expect(storeFlaws(p, f), name).toEqual([]);
  }
};
const isWay = (r: Room | undefined): boolean => ['corridor', 'school-hall', 'core'].includes(r?.use ?? '');
const areas = (list: readonly Room[]): number[] => list.map((r) => r.area);
const onlyLit = (f: Frame, p: FloorPlan, ...uses: string[]): void => {
  const glass = new Set(windowsOf(f, p).map((g) => g.room));
  for (const r of all(p, ...uses)) expect(glass.has(r.id), `${r.use} ${r.id} on ${p.floor}`).toBe(true);
};

test('which school it is goes by its size', () => {
  expect(schoolOf(school(square(0, 0, 18, 14), 1))).toBe('nursery');
  expect(schoolOf(school(square(0, 0, 12, 10), 5))).toBe('tuition');
  expect(schoolOf(school(square(0, 0, 50, 24), 3))).toBe('school');
  expect(schoolOf(school(square(0, 0, 90, 60), 3))).toBe('college');
});

describe.each([1, 2, 3])('seed %i', (seed) => {
  test('a nursery has rooms to play and to sleep in, and small toilets', () => {
    const f = school(square(0, 0, 18, 14), 1, seed);
    const list = floors(f, seed);
    sound(f, list);
    const [p] = list as [FloorPlan];
    expect(all(p, 'playroom').length).toBeGreaterThanOrEqual(2);
    for (const use of ['nap', 'toilet-low', 'pantry', 'school-hall']) expect(all(p, use).length, use).toBeGreaterThanOrEqual(1);
    onlyLit(f, p, 'playroom');
  });

  test('a floor for learning after school has small classrooms and a desk at the door', () => {
    const f = school(square(0, 0, 13, 10), 4, seed);
    const list = floors(f, seed);
    sound(f, list);
    for (const p of list) {
      expect(all(p, 'class-small').length, `floor ${p.floor}`).toBeGreaterThanOrEqual(p.floor === 0 ? 1 : 2);
      expect(all(p, 'toilet').length).toBeGreaterThanOrEqual(1);
      onlyLit(f, p, 'class-small');
    }
    expect(all(list[0] as FloorPlan, 'desk-hall', 'school-hall').length).toBeGreaterThanOrEqual(1);
  });

  test.each([['three floors of 1,200 m²', square(0, 0, 50, 24)], ['an L', ELL]] as const)('a school has all that belongs to one: %s', (_, ring) => {
    const f = school([...ring], 3, seed, { basements: 1 });
    const list = floors(f, seed);
    sound(f, list);
    const ground = list.find((p) => p.floor === 0) as FloorPlan;
    const door = ground.doors.find((d) => d.outer !== null && f.doors[d.outer]?.kind === 'main');
    expect(ground.rooms[door?.a ?? -1]?.use).toBe('school-hall');
    for (const use of ['caretaker', 'head', 'staffroom', 'sick-room', 'toilet', 'canteen', 'galley']) expect(all(ground, use).length, use).toBeGreaterThanOrEqual(1);
    // The largest room of all is the hall or the gym, and it is on the ground.
    const [hall] = all(ground, 'sports-hall', 'assembly') as [Room];
    expect(hall).toBeDefined();
    expect(Math.max(...list.flatMap((p) => areas(p.rooms.filter((r) => r.id !== hall.id || p !== ground).filter((r) => r.use !== 'corridor' && p.floor >= 0))))).toBeLessThan(hall.area);
    // One gets there without going through somebody's lesson, and food goes straight from the kitchen to the counter.
    for (const r of [hall, all(ground, 'canteen')[0] as Room]) expect(beside(ground, r.id).some(isWay), r.use).toBe(true);
    expect(beside(ground, all(ground, 'canteen')[0]?.id as number).map((r) => r.use)).toContain('galley');
    const subjects = new Set<string>();
    for (const p of list.filter((o) => o.floor >= 0)) {
      onlyLit(f, p, 'classroom', 'science', 'art');
      expect(all(p, 'toilet').length, `toilets on ${p.floor}`).toBeGreaterThanOrEqual(2);
      const rooms = all(p, 'classroom');
      // On the ground the halls and the offices leave space for few.
      if (p.floor === 0) continue;
      expect(rooms.length, `classrooms on ${p.floor}`).toBeGreaterThanOrEqual(4);
      expect(areas(rooms).filter((a) => a >= 38 && a <= 80).length / rooms.length).toBeGreaterThanOrEqual(0.75);
      for (const r of all(p, 'science', 'art', 'music', 'library', 'computers')) subjects.add(r.use);
      for (const r of all(p, 'science')) if (r.area > 40) expect(beside(p, r.id).length).toBeGreaterThanOrEqual(1);
    }
    expect(subjects.size).toBeGreaterThanOrEqual(3);
  });

  test('its corridors are 2.4 m wide', () => {
    const f = school(square(0, 0, 50, 24), 3, seed);
    const p = planOn(f, 1, seed);
    // Right before a stair there is the corridor, from wall to wall.
    let wide = 0;
    for (const c of f.cores) {
      const spot = at(c, -1.2, 0);
      const way = p.rooms.find((r) => r.use === 'corridor' && groundOf([r.ring, ...r.holes]).has(...spot));
      if (way && groundOf([way.ring, ...way.holes]).has(...at(c, -2.3, 0)) && longOf(c) > 0) wide++;
    }
    expect(wide).toBeGreaterThanOrEqual(1);
  });
});

test('a college has lecture halls, seminars and rooms for whoever teaches', () => {
  const f = school(square(0, 0, 90, 60), 3);
  const list = [0, 1].map((n) => planOn(f, n));
  sound(f, list);
  for (const p of list) for (const use of ['lecture', 'seminar', 'bureau']) expect(all(p, use).length, `${use} on ${p.floor}`).toBeGreaterThanOrEqual(2);
  for (const r of all(list[1] as FloorPlan, 'lecture')) expect(r.area).toBeGreaterThan(54);
});
