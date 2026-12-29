import { describe, expect, test } from 'vitest';
import { LOCKED_HOLDS } from '../../../../src/content/locks.ts';
import { holdOf } from '../../../../src/content/holds.ts';
import { isForcedByHand, isInside, lockUp, opensByHand } from '../../../../src/sim/building/locks.ts';
import { leavesIn } from '../../../../src/sim/building/leaves.ts';
import { DoorStates, doorsOf, type HungDoor } from '../../../../src/sim/building/shutting.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { meanwhileOf } from '../../../../src/game/outbreak.ts';
import { beginSteps } from '../../../../src/sim/outbreak/spread.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { frameIn } from '../../../helpers/city.ts';
import type { Landmark } from '../../../helpers/landmarks.ts';
import { lockedDoors } from '../../../helpers/locks.ts';
import { placeOf } from '../../../helpers/places.ts';
import type { Story } from '../../../../src/content/outbreak.ts';
import type { Building } from '../../../../src/sim/place/shape.ts';

const door = (more: Partial<HungDoor> = {}): HungDoor => ({ name: 'a:0:1', door: 1, outer: null, kind: 'front', x: 0, z: 0, nx: 0, nz: 1, width: 0.9, found: false, lock: 'home', locked: true, inside: 1, ...more });

test('a door is locked as it was found until somebody does something about it', () => {
  const states = new DoorStates();
  const d = door();
  expect([states.isOpen(d), states.isLocked(d)]).toEqual([false, true]);
  // Nobody pushes a locked one open.
  expect(states.set(d, true)).toBe(false);
  expect(states.unlock(d)).toBe(true);
  expect([states.isOpen(d), states.isLocked(d)]).toEqual([false, false]);
  expect(states.lock(d)).toBe(true);
  expect(states.isLocked(d)).toBe(true);
  expect(states.unlock(d) && states.set(d, true)).toBe(true);
  // One that stands open is not locked, and one without a lock never is.
  expect(states.lock(d)).toBe(false);
  expect(states.lock(door({ name: 'b', lock: undefined, locked: false }))).toBe(false);
  expect(new DoorStates(states.kept()).kept()).toEqual(states.kept());
});

test('one that was found open was not locked', () => {
  expect(new DoorStates().isLocked(door({ found: true }))).toBe(false);
});

test('to those who beat on it a locked door is a shut one that holds longer, and it is locked until it gives', () => {
  const states = new DoorStates();
  const d = door();
  const most = holdOf('front').blows * LOCKED_HOLDS;
  expect(states.hit(d, most - 1)).toBe(false);
  expect(states.isLocked(d)).toBe(true);
  expect(states.wear(d)).toBeGreaterThan(0.99);
  expect(states.hit(d, 1)).toBe(true);
  expect([states.isBroken(d), states.isOpen(d), states.isLocked(d)]).toEqual([true, true, false]);
});

test('forced it is broken for good, or its lock is and it still shuts', () => {
  const states = new DoorStates();
  const [one, other] = [door({ name: 'one' }), door({ name: 'other' })];
  states.force(one, true);
  states.force(other, false);
  expect([states.isBroken(one), states.isBroken(other)]).toEqual([true, false]);
  expect(states.set(other, false)).toBe(true);
  expect(states.lock(other)).toBe(false);
  expect(new DoorStates(states.kept()).isRuined(other)).toBe(true);
});

test('a bolt is turned by hand from inside only, and the lock of a cell from nowhere', () => {
  const d = door();
  expect([isInside(d, { x: 0, z: 1 }), isInside(d, { x: 0, z: -1 })]).toEqual([true, false]);
  expect([opensByHand(d, { x: 0, z: 1 }), opensByHand(d, { x: 0, z: -1 })]).toEqual([true, false]);
  expect(opensByHand(door({ lock: 'cell', kind: 'bars' }), { x: 0, z: 1 })).toBe(false);
});

const floorsOf = (name: Landmark, kind: Building['kind'], floor: number, most = 8): { plan: FloorPlan; frame: NonNullable<ReturnType<typeof frameIn>> }[] =>
  placeOf(name).buildings.flatMap((b, i) => (b.kind === kind ? [i] : [])).slice(0, most * 2).flatMap((i) => {
    const frame = frameIn(name, i);
    const plan = frame && frame.storeys.some((s) => s.floor === floor) ? planFloor(frame, floor, 1) : null;
    return frame && plan ? [{ plan, frame }] : [];
  }).slice(0, most);
const shareOf = (doors: readonly HungDoor[]): number => doors.filter((d) => d.locked && !d.found).length / Math.max(1, doors.length);
const doorsAt = (floors: ReturnType<typeof floorsOf>, story: Story, minute: number): HungDoor[] => floors.flatMap(({ plan, frame }) => lockedDoors(plan, frame, story, minute));

describe('by what happened there', () => {
  test('homes whose people are out or hide are locked, and those that were left in a hurry are not', () => {
    const flats = floorsOf('toa-payoh', 'flats', 2, 4);
    const fronts = (story: Story): number => shareOf(doorsAt(flats, story, 600).filter((d) => d.kind === 'front'));
    expect(fronts('early')).toBeGreaterThan(0.85);
    expect(fronts('shut')).toBe(1);
    expect(fronts('hurry')).toBeLessThan(0.2);
    expect(fronts('turned')).toBeGreaterThan(0.3);
    expect(fronts('turned')).toBeLessThan(0.8);
  });

  test('a house has the story of its family on its doors to the street', () => {
    const houses = floorsOf('levittown', 'house', 0, 30);
    const street = (story: Story): number => shareOf(doorsAt(houses, story, 600).filter((d) => d.outer !== null));
    expect(street('early')).toBeGreaterThan(0.8);
    expect(street('hurry')).toBeLessThan(0.25);
  });

  test('shops are locked until they open, and not any more after that', () => {
    const shops = [...floorsOf('shibuya-crossing', 'shop', 0, 30), ...floorsOf('digbeth', 'shop', 0, 10)];
    const street = (minute: number): number => shareOf(doorsAt(shops, 'none', minute).filter((d) => d.outer !== null && d.kind === 'shop'));
    const [eight, noon, night] = [street(480), street(12 * 60), street(23 * 60)];
    expect(eight).toBeGreaterThan(0.6);
    // A bar opens at five.
    expect(noon).toBeLessThan(0.25);
    expect(night).toBeLessThan(0.1);
  });

  test('the same door is found the same way each time', () => {
    const [one] = floorsOf('sapporo-station', 'office', 1, 1);
    if (!one) throw new Error('no office');
    expect(lockedDoors(one.plan, one.frame, 'early', 540)).toEqual(lockedDoors(one.plan, one.frame, 'early', 540));
  });

  test('no steel door that somebody needs to get on is locked', () => {
    // Only what is strong is asked, so that this says something: some are locked, and the sweep over every floor says that none is in the way.
    const all = [...floorsOf('shibuya-crossing', 'office', 0, 12), ...floorsOf('bowdoin-square', 'hospital', 0, 4)].flatMap(({ plan, frame }) => lockedDoors(plan, frame, 'none', 485));
    expect(all.filter((d) => !isForcedByHand(d) && d.locked).length).toBeGreaterThan(3);
  });
});

test('in a building that somebody was in before there were locks none is locked, and every one can be', () => {
  const spread = runAll(beginSteps(placeOf('toa-payoh'), 1));
  const [flat] = floorsOf('toa-payoh', 'flats', 2, 1);
  if (!flat) throw new Error('no flat');
  const locksOf = (visited: boolean): HungDoor[] => {
    const now = meanwhileOf(() => spread, { minute: () => 600, unlocked: () => new Set(visited ? [flat.frame.id] : []) });
    const locks = now.locks?.(flat.frame);
    const stories = now.stories(flat.plan, flat.frame);
    const doors = doorsOf(flat.plan, flat.frame, 1, leavesIn(flat.plan, flat.frame, 1, []), stories, true);
    const found = doors.map((d) => d.found);
    if (locks) lockUp(doors, flat.plan, flat.frame, 1, stories, locks.minute, locks.none);
    if (visited) expect(doors.map((d) => d.found)).toEqual(found);
    return doors;
  };
  const [before, since] = [locksOf(true), locksOf(false)];
  expect(before.some((d) => d.locked)).toBe(false);
  expect(since.some((d) => d.locked)).toBe(true);
  expect(before.map((d) => d.lock)).toEqual(since.map((d) => d.lock));
});
