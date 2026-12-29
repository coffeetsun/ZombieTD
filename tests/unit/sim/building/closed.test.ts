import { expect, test } from 'vitest';
import { closedAround } from '../../../../src/sim/building/closed.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';

const room = (id: number, core: number | null = null) => ({ id, use: 'room', ring: [], holes: [], area: 10, core });
const door = (a: number, b: number, outer: number | null = null) => ({ a, b, x: 0, z: 0, nx: 1, nz: 0, width: 0.9, outer });
/** Bedroom 0, living room 1, corridor 2, stair 3; the living room has a door to the street. */
const plan: FloorPlan = { building: 0, floor: 0, rule: 'flats', version: 1, rooms: [room(0), room(1), room(2), room(3, 0)], walls: [], doors: [door(0, 1), door(1, 2), door(2, 3), door(1, -1, 0)], stairs: [], fellBack: false };
const shared = (r: number): boolean => r === 2;

test('a room is closed behind its own door, a home behind its front doors, and a corridor never', () => {
  expect(closedAround(plan, 0, (d) => d === 0, shared)).toEqual({ closed: true, open: [] });
  expect(closedAround(plan, 0, (d) => d === 1 || d === 3, shared)).toEqual({ closed: true, open: [] });
  expect(closedAround(plan, 0, (d) => d === 1, shared)).toEqual({ closed: false, open: [3] });
  expect(closedAround(plan, 0, () => false, shared)).toEqual({ closed: false, open: [1, 3] });
  expect(closedAround(plan, 2, () => true, shared).closed).toBe(false);
});

test('a pane that somebody could come in by leaves it open, wherever among those rooms it is', () => {
  const shut = (d: number): boolean => d === 1 || d === 3;
  expect(closedAround(plan, 0, shut, shared, (r) => r === 1).closed).toBe(false);
  expect(closedAround(plan, 0, (d) => d === 0, shared, (r) => r === 1).closed).toBe(true);
});
