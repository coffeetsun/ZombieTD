import { expect, test } from 'vitest';
import { runAll } from '../../../../src/core/steps.ts';
import { frameOf } from '../../../../src/sim/building/frame.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import { House } from '../../../../src/sim/building/house.ts';
import { floorName, packFloor, StoredFloorSchema, unpackFloor } from '../../../../src/sim/building/stored.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import { placeOf } from '../../../helpers/places.ts';

const place = placeOf('shibuya-crossing');
const { doors } = propsAndMap(place, 1);

test('a plan read back equals the plan that was made, for every kind of floor', () => {
  for (const building of [1, 5, 20, 66, 73, 95, 115, 181, 253, 413]) {
    const frame = frameOf(place, building, 1, doors);
    for (const { floor } of (frame?.storeys ?? []).slice(0, 4)) {
      const plan = frame && planFloor(frame, floor, 1);
      if (!plan) throw new Error('no plan');
      const stored = JSON.parse(JSON.stringify(packFloor(plan)));
      expect(StoredFloorSchema.parse(stored)).toEqual(stored);
      expect(unpackFloor(stored, building, floor)).toEqual(plan);
    }
  }
});

test('a floor that was seen is used in place of the rule, also when the rule has another version by now', () => {
  const frame = frameOf(place, 95, 1, doors);
  const plan = frame && planFloor(frame, 1, 1);
  if (!plan) throw new Error('no plan');
  // As an older rule would have left it: one inner door fewer, and another number.
  const old: FloorPlan = { ...plan, version: 0, doors: plan.doors.slice(0, -1) };
  const kept = { [floorName(frame.id, 1)]: packFloor(old) };
  const house = new House(frame, 1, (id, floor) => {
    const stored = kept[floorName(id, floor)];
    return stored ? unpackFloor(stored, 95, floor) : null;
  });
  expect(house.floor(1)).toEqual(old);
  expect(house.floor(2)).toEqual(planFloor(frame, 2, 1));
});

test('damaged text gives nothing, and the floor is made anew', () => {
  const frame = frameOf(place, 5, 1, doors);
  const plan = frame && planFloor(frame, 0, 1);
  if (!plan) throw new Error('no plan');
  const stored = packFloor(plan);
  for (const data of ['', stored.data.slice(0, -3), `${stored.data}AA`, '*', '99999999']) expect(unpackFloor({ ...stored, data }, 5, 0)).toBeNull();
  const house = new House(frame, 1, () => unpackFloor({ ...stored, data: '' }, 5, 0));
  expect(house.floor(0)).toEqual(plan);
});

test('200 visited floors take less than 300 KB', () => {
  let [floors, bytes] = [0, 0];
  for (let building = 0; building < place.buildings.length && floors < 200; building += 7) {
    const frame = frameOf(place, building, 1, doors);
    if (!frame) continue;
    bytes += JSON.stringify(frame.cores).length;
    for (const { floor } of frame.storeys.slice(0, 200 - floors)) {
      const plan = planFloor(frame, floor, 1);
      if (!plan) continue;
      bytes += JSON.stringify({ [floorName(frame.id, floor)]: packFloor(plan) }).length;
      floors++;
    }
  }
  console.log(`${floors} floors of Shibuya: ${(bytes / 1024).toFixed(0)} KB`);
  expect(floors).toBe(200);
  expect(bytes).toBeLessThan(300 * 1024);
}, 30_000);

test('stairs from the save stand where they stood', () => {
  const frame = frameOf(place, 95, 1, doors);
  if (!frame) throw new Error('no frame');
  const [first] = frame.cores;
  if (!first) throw new Error('no core');
  expect(frameOf(place, 95, 1, doors, [first])?.cores).toEqual([first]);
  expect(frameOf(place, 95, 1, doors, frame.cores)).toEqual(frame);
  expect(runAll(new House(frame, 1).floorSteps(99))).toBeNull();
});
