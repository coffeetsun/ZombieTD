import { describe, expect, test } from 'vitest';
import { contains } from '../../../../src/core/poly.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { litOf } from '../../../../src/sim/building/lamps.ts';
import { lightOf, roomIn, roomMapSteps, type RoomMap } from '../../../../src/sim/building/roomLight.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import { windowsOf } from '../../../../src/sim/building/windows.ts';
import { frameIn } from '../../../helpers/city.ts';
import { placeOf } from '../../../helpers/places.ts';

const homes = placeOf('levittown').buildings.findIndex((b) => b.kind === 'house');
const frame = frameIn('levittown', homes) as NonNullable<ReturnType<typeof frameIn>>;
const plan = planFloor(frame, 0, 1) as NonNullable<ReturnType<typeof planFloor>>;

test('every spot of a floor is written down as in the room that it is in', () => {
  const map = runAll(roomMapSteps(plan)) as RoomMap;
  let [right, all] = [0, 0];
  for (const r of plan.rooms) {
    const [xs, zs] = [r.ring.filter((_, i) => i % 2 === 0), r.ring.filter((_, i) => i % 2 === 1)];
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.31) for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.31) {
      if (!contains([r.ring, ...r.holes], x, z)) continue;
      all++;
      if (roomIn(map, x, z) === r.id) right++;
    }
  }
  expect(all).toBeGreaterThan(300);
  // Only along walls a square may be of the next room.
  expect(right / all).toBeGreaterThan(0.9);
  expect(roomIn(map, 1e5, 0)).toBeNull();
});

describe('what light a room has', () => {
  const lamps = litOf(plan, frame, 1);
  const glass = windowsOf(frame, plan);
  const bright = glass[0]?.room as number;
  const at = (over: object) => lightOf(plan, lamps, glass, { power: true, lit: 1, night: 1, ...over });
  test('at night the lamps burn by the rule, by the switch, and never without power', () => {
    expect(at({}).every((r) => r.on)).toBe(true);
    expect(at({ lit: 0 })[bright]?.on).toBe(false);
    expect(at({ lit: 0, switched: { [bright]: 1 } })[bright]?.on).toBe(true);
    expect(at({ switched: { [bright]: 0 } })[bright]?.on).toBe(false);
    expect(at({ power: false, switched: { [bright]: 1 } }).some((r) => r.on)).toBe(false);
  });
  test('by day it comes in through glass, and the middle of a floor needs a lamp', () => {
    const day = at({ lit: 0, night: 0 });
    const dark = plan.rooms.find((r) => !glass.some((g) => g.room === r.id));
    expect(day[bright]).toEqual({ on: false, day: 1 });
    if (dark) expect(day[dark.id]).toMatchObject({ on: true });
    const cellar = lightOf({ ...plan, floor: -1 }, lamps, [], { power: false, lit: 0, night: 0 });
    expect(cellar.every((r) => !r.on && r.day === 0)).toBe(true);
  });
});
