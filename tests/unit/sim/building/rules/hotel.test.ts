import { describe, expect, test } from 'vitest';
import { WING_ROOMS } from '../../../../../src/content/wings.ts';
import type { Frame } from '../../../../../src/sim/building/frame.ts';
import { hotelOf } from '../../../../../src/sim/building/hotels.ts';
import type { FloorPlan, Room } from '../../../../../src/sim/building/plan.ts';
import { roomsOf } from '../../../../../src/sim/building/rooms.ts';
import { windowsOf } from '../../../../../src/sim/building/windows.ts';
import { planFlaws, storeFlaws } from '../../../../helpers/floors.ts';
import { square } from '../../../../helpers/places.ts';
import { all, beside, built, planOn } from '../../../../helpers/work.ts';

const hotel = (ring: number[], floors: number, seed = 1, more = {}): Frame => built('hotel', ring, floors, seed, more, [], true);
const SHAPES = {
  'a guesthouse': [square(0, 0, 16, 13), 3], 'a slab 16 m deep': [square(0, 0, 60, 16), 12], 'a slab 9 m deep': [square(0, 0, 44, 9), 6], 'a tower': [square(0, 0, 27, 25), 14], 'an L': [[0, 0, 46, 0, 46, 15, 15, 15, 15, 44, 0, 44], 7],
} as const;
const isRoom = (r: Room): boolean => r.use.startsWith('room-') || r.use === 'suite';
const isWay = (r: Room | undefined): boolean => ['corridor', 'core', 'hotel-lobby'].includes(r?.use ?? '');

test('a small house with few floors is a guesthouse', () => {
  expect(hotelOf(hotel(square(0, 0, 16, 13), 3), 1).kind).toBe('guesthouse');
  expect(hotelOf(hotel(square(0, 0, 60, 16), 12), 1).kind).toBe('hotel');
  // Two hotels differ, and one is always the same.
  const f = hotel(square(0, 0, 60, 16), 12);
  expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => hotelOf(f, s).style)).size).toBeGreaterThanOrEqual(2);
  expect(hotelOf(f, 3)).toEqual(hotelOf(f, 3));
});

describe.each(Object.entries(SHAPES))('%s', (name, [ring, floors]) => {
  test.each([1, 2, 3])('has rooms that somebody would pay for, seed %i', (seed) => {
    const f = hotel([...ring], floors, seed, { basements: 1 });
    const top = f.storeys.at(-1)?.floor ?? 0;
    for (const { floor, area } of f.storeys.filter((s) => s.floor < 4 || s.floor >= floors - 3)) {
      const p = planOn(f, floor, seed);
      const at = `${name}, floor ${floor}`;
      expect(planFlaws(p, f), at).toEqual([]);
      expect(p.fellBack, at).toBe(false);
      expect(p.rule, at).toBe(floor < 0 && p.rule === 'below' ? 'below' : 'hotel');
      if (floor < 0) continue;
      expect(storeFlaws(p, f), at).toEqual([]);
      const glass = new Set(windowsOf(f, p).map((g) => g.room));
      const list = p.rooms.filter(isRoom);
      const numbered = roomsOf(p);
      expect(numbered.length, at).toBe(list.length);
      expect(new Set(numbered.map((r) => r.number)).size, at).toBe(list.length);
      for (const { number, room, bath, door } of numbered) {
        expect(number, at).toMatch(new RegExp(`^${floor + 1}\\d\\d$`));
        expect(glass.has(room), `${at}: a window in ${number}`).toBe(true);
        expect(isWay(p.rooms[door.a === room ? door.b : door.a]), `${at}: the way to ${number}`).toBe(true);
        const wet = p.rooms[bath] as Room;
        expect(wet.use, `${at}: a bathroom in ${number}`).toBe('hotel-bath');
        expect(wet.area).toBeGreaterThanOrEqual(WING_ROOMS['hotel-bath'].size[0] * 0.8);
        expect(beside(p, bath).map((r) => r.id)).toEqual([room]);
      }
      const pool = all(p, 'pool-hall', 'exercise', 'meeting', 'lounge').length > 0;
      if (floor === 0) {
        const door = p.doors.find((d) => d.outer !== null && f.doors[d.outer]?.kind === 'main');
        expect(p.rooms[door?.a ?? -1]?.use, at).toBe('hotel-lobby');
        if (area > 300) expect(all(p, 'restaurant-hall', 'breakfast', 'hotel-bar').length, at).toBeGreaterThanOrEqual(1);
        for (const r of all(p, 'restaurant-hall')) expect(beside(p, r.id).map((o) => o.use), at).toContain('galley');
        continue;
      }
      if (!pool) {
        expect(list.length, at).toBeGreaterThanOrEqual(Math.floor(area / 60));
        expect(all(p, 'linen').length, `${at}: linen`).toBeGreaterThanOrEqual(1);
      }
      // Suites are only at the top of a tall one.
      if (all(p, 'suite').length > 0) expect(floor, at).toBeGreaterThanOrEqual(top - 1);
      const sizes = list.map((r) => r.area);
      if (sizes.length > 0) expect(sizes.filter((a) => a > 9 && a < 84).length / sizes.length, `${at}: ${sizes.map(Math.round).join()}`).toBeGreaterThan(0.9);
    }
    if (floors >= 12) {
      expect(['pool-hall', 'exercise', 'meeting'].some((u) => [1, 2, 3].some((n) => all(planOn(f, n, seed), u).length > 0)), 'one floor to swim, to train or to meet').toBe(true);
      expect(all(planOn(f, top, seed), 'suite').length).toBeGreaterThanOrEqual(1);
    }
  });
});

test('numbers run along the corridor', () => {
  const f = hotel(square(0, 0, 60, 16), 12);
  const p: FloorPlan = planOn(f, 5);
  const list = roomsOf(p);
  expect(list.length).toBeGreaterThan(12);
  const steps = list.slice(1).map((r, i) => Math.hypot(r.door.x - (list[i]?.door.x ?? 0), r.door.z - (list[i]?.door.z ?? 0))).sort((a, b) => a - b);
  // From one door to the next past what lies between, and never back to the other end.
  expect(steps[steps.length >> 1]).toBeLessThan(11);
  expect(steps.at(-1)).toBeLessThan(20);
});
