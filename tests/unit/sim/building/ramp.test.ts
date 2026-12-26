import { describe, expect, test } from 'vitest';
import { runAll } from '../../../../src/core/steps.ts';
import { createInsides, type Insides } from '../../../../src/game/insides.ts';
import type { Door } from '../../../../src/sim/building/doors.ts';
import { heightIn, House, moveAbout } from '../../../../src/sim/building/house.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { alongRamp, RAMP, RAMP_DOOR, RAMP_FLOOR, rampAt, riseAt } from '../../../../src/sim/building/ramp.ts';
import { groundOf } from '../../../../src/sim/building/room.ts';
import { findRoute } from '../../../../src/sim/building/route.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import { packFloor, StoredFloorSchema, unpackFloor } from '../../../../src/sim/building/stored.ts';
import { aroundOf } from '../../../../src/sim/city/around.ts';
import { isRoad } from '../../../../src/sim/city/junctions.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import { isFree, type WalkMap } from '../../../../src/sim/city/walk.ts';
import { cityOf, frameIn } from '../../../helpers/city.ts';
import { type Landmark, LANDMARKS, VIADUCTS } from '../../../helpers/landmarks.ts';
import { placeOf } from '../../../helpers/places.ts';

/** Decks below ground have a way down from the street, by the lane before them and the slope behind their gate. */

const rampsOf = (name: Landmark): Door[] => cityOf(name).doors.filter((d) => d.kind === 'ramp');
/** Metres into the building from a gate, and to its side. */
const spot = (d: Door, u: number, v = 0): [number, number] => [d.x - d.nx * u - d.nz * v, d.z - d.nz * u + d.nx * v];

test('it falls all the way, and lies level at both ends', () => {
  expect([riseAt(0), riseAt(RAMP.head), riseAt(RAMP.run - RAMP.foot), riseAt(RAMP.run)]).toEqual([1, 1, 0, 0]);
  for (let u = RAMP.head; u < RAMP.run - RAMP.foot; u += 0.5) expect(riseAt(u + 0.1)).toBeLessThan(riseAt(u));
  // A car still gets up: no steeper than one in three for the deepest storey.
  expect(4.5 / (RAMP.run - RAMP.head - RAMP.foot)).toBeLessThan(0.33);
});

test('the landmarks have some', () => {
  const count = [...LANDMARKS, ...VIADUCTS].reduce((n, name) => n + rampsOf(name).length, 0);
  expect(count).toBeGreaterThan(18);
});

describe.each(['marina-bay-sands', 'shibuya-crossing', 'sapporo-station', 'bowdoin-square', 'harvard-yard', 'jurong-east'] as const)('in %s', (name) => {
  const place = placeOf(name);
  const { cars, map, props } = cityOf(name);
  const ramps = rampsOf(name);

  test('each deck below ground is reached by one, and each one leads to a deck', () => {
    for (const d of ramps) {
      const frame = frameIn(name, d.building);
      const plan = frame && (planFloor(frame, RAMP_FLOOR, 1) as FloorPlan);
      expect(plan?.fellBack, `${d.building}`).toBe(false);
      const uses = plan?.rooms.map((r) => r.use) ?? [];
      expect(uses.filter((u) => u === 'ramp'), `${d.building}`).toHaveLength(1);
      expect(uses, `${d.building}`).toContain('deck');
      // One door to the street and one to the deck.
      const lane = plan?.rooms.findIndex((r) => r.use === 'ramp');
      const doors = plan?.doors.filter((o) => o.a === lane || o.b === lane) ?? [];
      expect(doors.map((o) => o.outer).sort(), `${d.building}`).toEqual([RAMP_DOOR, null]);
      expect(uses[doors.find((o) => o.outer === null)?.b ?? -1], `${d.building}`).toBe('deck');
    }
  });

  test('nobody on the deck beside it stands in the air', () => {
    for (const d of ramps.slice(0, 3)) {
      const frame = frameIn(name, d.building);
      if (!frame) throw new Error('no frame');
      const house = new House(frame, 1);
      const plan = house.floor(RAMP_FLOOR) as FloorPlan;
      const map = house.mapOf({ building: d.building, floor: RAMP_FLOOR, stair: null }) as WalkMap;
      const deck = plan.rooms.filter((r) => r.use !== 'ramp').map((r) => groundOf([r.ring, ...r.holes]));
      const heights = new Set<number>();
      for (let i = 0; i < map.blocked.length; i++) {
        const [x, z] = [map.originX + ((i % map.width) + 0.5) * map.cell, map.originZ + (Math.floor(i / map.width) + 0.5) * map.cell];
        if (!isFree(map, x, z, 0.2)) continue;
        // The door between the two belongs to both.
        const [u] = alongRamp(rampAt(d), x, z);
        if (u > RAMP.run - 1 && u < RAMP.run + 1) continue;
        if (deck.some((g) => g.has(x, z))) heights.add(house.height({ x, z, level: 0, inside: { building: d.building, floor: RAMP_FLOOR, stair: null } }));
      }
      expect([...heights], `${d.building}`).toHaveLength(1);
      expect([...heights][0], `${d.building}`).toBeLessThan(-2);
    }
  });

  test('a lane goes from the road to its gate, and nothing stands on it', () => {
    const around = aroundOf(place);
    for (const d of ramps) {
      const lane = cars.drives.find((o) => o.kind === 'ramp' && Math.hypot((o.pts[2] as number) - d.x, (o.pts[3] as number) - d.z) < 0.01);
      if (!lane) throw new Error(`no lane to ${d.building}`);
      const [x, z] = lane.pts as [number, number];
      expect(around.streetNear(x, z, 0.6, isRoad), `${d.building}`).not.toBeNull();
      const long = Math.hypot(x - d.x, z - d.z);
      for (let u = 0.5; u < long; u += 0.5) for (const v of [-1.2, 0, 1.2]) expect(isFree(map, ...spot(d, -u, v), 0.25), `${d.building} at ${u}, ${v}`).toBe(true);
      const near = [...cars.bays.filter((b) => b.kind !== 'lot'), ...cars.dropOffs];
      expect(near.filter((b) => Math.hypot(b.x - x, b.z - z) < 4.5), `${d.building}`).toEqual([]);
    }
    // There is somebody to pay: before most of them stands a barrier.
    if (ramps.length > 3) expect(props.filter((p) => p.kind === 'barrier').length).toBeGreaterThan(ramps.length * 0.5);
  });
});

test('a deck with its ramp comes back from a save as it was', () => {
  const door = rampsOf('jurong-east')[0] as Door;
  const frame = frameIn('jurong-east', door.building);
  const plan = frame && planFloor(frame, RAMP_FLOOR, 1);
  if (!plan) throw new Error('no plan');
  const stored = StoredFloorSchema.parse(JSON.parse(JSON.stringify(packFloor(plan))));
  expect(unpackFloor(stored, door.building, RAMP_FLOOR)).toEqual(plan);
});

describe('somebody on foot', () => {
  const name = 'sapporo-station';
  const door = rampsOf(name).find((d) => d.building === 83) ?? (rampsOf(name)[0] as Door);
  const { map, doors } = cityOf(name);
  const ready = (from: Spot): Insides => {
    const insides = createInsides(placeOf(name), map, doors, 1);
    insides.settle(from);
    return insides;
  };
  const [x, z] = spot(door, -2.5);
  const street: Spot = { x, z, level: 0 };

  test('walks in by the gate, down to the deck, and up again', () => {
    const insides = ready(street);
    let here = street;
    const heights: number[] = [];
    const go = (way: 1 | -1): void => {
      for (let i = 0; i < 130; i++) {
        here = moveAbout(insides, here, -door.nx * 0.2 * way, -door.nz * 0.2 * way, 0.3);
        insides.settle(here);
        heights.push(heightIn(insides, here));
      }
    };
    go(1);
    expect(here.inside).toMatchObject({ building: door.building, floor: RAMP_FLOOR });
    expect(Math.min(...heights)).toBeLessThan(-2.4);
    // No step on the way that is higher than a stair's.
    for (let i = 1; i < heights.length; i++) expect(Math.abs((heights[i] as number) - (heights[i - 1] as number))).toBeLessThan(0.2);
    go(-1);
    expect(here.inside ?? null).toBeNull();
    expect(Math.hypot(here.x - street.x, here.z - street.z)).toBeLessThan(30);
  });

  test('is sent from the street to the deck and back by the shortest way', () => {
    const insides = ready(street);
    const [dx, dz] = spot(door, RAMP.run + 2.5);
    const deck: Spot = { x: dx, z: dz, level: 0, inside: { building: door.building, floor: RAMP_FLOOR, stair: null } };
    for (const [from, to] of [[street, deck], [deck, street]] as const) {
      const route = runAll(findRoute(insides, from, to));
      expect(route.reached).toBe(true);
      expect(route.length).toBeLessThan(RAMP.run + 7);
      expect(route.points.some((p) => p.inside?.stair)).toBe(false);
    }
  });
});
