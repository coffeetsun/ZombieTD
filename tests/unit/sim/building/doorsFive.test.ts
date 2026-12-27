import { expect, test } from 'vitest';
import { runAll } from '../../../../src/core/steps.ts';
import type { Door } from '../../../../src/sim/building/doors.ts';
import { frameSteps } from '../../../../src/sim/building/frame.ts';
import { groundOf } from '../../../../src/sim/building/room.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import { doorsOn, frameIn } from '../../../helpers/city.ts';
import type { Landmark } from '../../../helpers/landmarks.ts';
import { placeOf } from '../../../helpers/places.ts';

/** The fifth rule for doors and the fifth way of making a place, as far as stairs and doors go. Older saves keep what they have. */

test.each(['marina-bay-sands', 'shibuya-crossing', 'jurong-east', 'bowdoin-square'] as const)('%s: the fifth rule moves no door of the fourth, and adds one only for a piece that had none', (name) => {
  const place = placeOf(name);
  const [four, five] = [doorsOn(place, 1, 4), doorsOn(place, 1, 5)];
  const by = (list: readonly Door[]) => Map.groupBy(list, (d) => d.building);
  const [was, is] = [by(four), by(five)];
  const added: number[] = [];
  for (const [building, doors] of is) {
    const old = was.get(building) ?? [];
    expect(doors.slice(0, old.length)).toEqual(old);
    if (doors.length > old.length) added.push(building);
    expect(doors.slice(old.length).every((d) => d.kind === 'main' && d.width === 0.9)).toBe(true);
  }
  expect(added).toEqual(name === 'marina-bay-sands' ? [35] : []);
}, 60_000);

test('every piece of the mall at the edge of the bay is come to now, on both floors', () => {
  const frame = frameIn('marina-bay-sands', 35);
  expect(frame?.shut).toEqual([]);
  const ground = frame?.storeys.find((s) => s.floor === 0)?.shapes ?? [];
  expect(ground.length).toBe(2);
  expect(ground.every((s) => frame?.doors.some((d) => groundOf(s).has(d.x - d.nx * 0.4, d.z - d.nz * 0.4)))).toBe(true);
});

test('slim blocks of seven floors have a lift where one fits, in new games only', () => {
  const lifts = (name: Landmark, building: number): number => frameIn(name, building)?.cores.filter((c) => c.lift !== 0).length ?? 0;
  expect([69, 417, 428].map((i) => lifts('shibuya-crossing', i))).toEqual([1, 1, 1]);
  // 3.4 m wide with their walls: a stair fills them.
  expect([32, 228, 328].map((i) => lifts('shibuya-crossing', i))).toEqual([0, 0, 0]);
  const place = placeOf('shibuya-crossing', 1, 4);
  const { doors } = propsAndMap(place, 1, 4);
  expect([69, 417, 428].map((i) => runAll(frameSteps(place, i, 1, doors))?.cores.filter((c) => c.lift !== 0).length)).toEqual([0, 0, 0]);
}, 60_000);
