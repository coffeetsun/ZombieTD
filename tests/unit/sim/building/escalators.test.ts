import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, test } from 'vitest';
import { CARRIES, MOVING_IN } from '../../../../src/content/escalators.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { createWalk } from '../../../../src/game/walker.ts';
import { at, type Core, isEscalator, longOf } from '../../../../src/sim/building/cores.ts';
import { isMoving } from '../../../../src/sim/building/escalators.ts';
import { type Frame, frameOf } from '../../../../src/sim/building/frame.ts';
import { furnishing } from '../../../../src/sim/building/furnish.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import { HAIR } from '../../../../src/sim/building/insideMesh.ts';
import { stairsMesh } from '../../../../src/sim/building/stairsMesh.ts';
import { FLOOR, type MeshData } from '../../../../src/sim/city/mesh.ts';
import { packFloor, type StoredFloor, unpackFloor } from '../../../../src/sim/building/stored.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import { stationsOf } from '../../../helpers/boarding.ts';
import { doorsOn, frameIn } from '../../../helpers/city.ts';
import { reaches } from '../../../../src/sim/building/floorWalk.ts';
import type { Landmark } from '../../../helpers/landmarks.ts';
import { placeOf } from '../../../helpers/places.ts';

const moving = (f: Frame | null): Core[] => f?.cores.filter(isMoving) ?? [];

describe('who has them', () => {
  test.each(['toa-payoh', 'shibuya-crossing', 'bowdoin-square'] as const)('%s: malls through their shops, towers from the lobby to the first floor, nobody else', (name) => {
    let malls = 0;
    for (const [i, b] of placeOf(name).buildings.entries()) {
      const has = MOVING_IN[b.kind];
      if (!has && b.kind !== 'station') continue;
      const f = frameIn(name, i);
      const own = moving(f);
      if (!has) {
        // A station's own lead to its platform, below ground or over it.
        if (own.length > 0) expect(f?.metro).not.toBeNull();
        continue;
      }
      for (const c of own) {
        expect([c.from >= has.from, c.to <= has.to, c.to > c.from]).toEqual([true, true, true]);
        if (b.kind !== 'mall') expect([c.from, c.to]).toEqual([0, 1]);
      }
      if (b.kind === 'mall') malls += own.length > 0 ? 1 : 0;
    }
    if (name !== 'bowdoin-square') expect(malls).toBeGreaterThan(1);
  }, 60_000);

  test('every floor they go through is one that can be walked, with both of their ends on a way', () => {
    for (const [name, building] of [['toa-payoh', 6], ['toa-payoh', 30], ['shibuya-crossing', 115], ['shibuya-crossing', 151], ['bowdoin-square', 112], ['bowdoin-square', 278]] as const) {
      const f = frameIn(name, building) as Frame;
      const [c] = moving(f);
      if (!c) throw new Error(`${name} ${building} has none`);
      for (let floor = c.from; floor <= Math.min(c.to, c.from + 2); floor++) {
        const plan = planFloor(f, floor, 1) as FloorPlan;
        expect([name, building, floor, plan.fellBack, plan.rule === 'bare', reaches(plan, f).ok]).toEqual([name, building, floor, false, false, true]);
        expect(plan.stairs.some((s) => s.core === c.id && s.up === floor < c.to && s.down === floor > c.from)).toBe(true);
      }
    }
  }, 60_000);
});

test('the plates at both ends lie clearly over the floor: at the same height the two flicker through each other', () => {
  const f = frameIn('toa-payoh', 6) as Frame;
  const [c] = moving(f) as [Core];
  const storey = f.storeys.find((s) => s.floor === c.from) as Frame['storeys'][number];
  const { positions, normals } = (stairsMesh(f, storey) as { mesh: MeshData }).mesh;
  // Where the floors are that they lie on: see `floorOf` in `insideMesh.ts`.
  const floors = [storey.base, storey.base + storey.height].map((y) => y + FLOOR + HAIR);
  let [near, least] = [0, Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    if ((normals[i + 1] as number) < 0.99) continue;
    const over = Math.min(...floors.map((y) => Math.abs((positions[i + 1] as number) - y)));
    if (over > 0.03) continue;
    near++;
    least = Math.min(least, over);
  }
  expect(near).toBeGreaterThan(0);
  expect(least).toBeGreaterThan(0.005);
});

describe('being carried', () => {
  const station = stationsOf('toa-payoh');
  const building = 6;
  const house = runAll(station.insides.houseSteps(building));
  const [core] = moving(house?.frame ?? null);
  if (!house || !core) throw new Error('no escalator');
  runAll(house.floorSteps(0));
  runAll(house.floorSteps(1));
  const on = (u: number, v: number, floor = 0): Spot => {
    const [x, z] = at(core, u, v);
    return { x, z, level: 0, inside: { building, floor, stair: { core: core.id, turn: 0, landing: false } } };
  };
  const stands = (from: Spot, runs: boolean, seconds: number) => {
    const walk = createWalk(station.insides.outside, from, () => 0, station.insides, undefined, (s) => (runs ? house.carries(s) : null));
    walk.put(from);
    for (let t = 0; t < seconds; t += 0.05) walk.step(0.05, { dx: 0, dz: 0 });
    return walk;
  };
  const middle = core.land + core.run / 2;

  test('whoever stands on it goes up on one lane and down on the other, at half a metre a second along the slope', () => {
    for (const [lane, way] of [[-core.lane / 2, 1], [core.lane / 2, -1]] as const) {
      const from = on(middle, lane);
      const walk = stands(from, true, 2);
      const gone = (walk.at().x - from.x) * Math.cos(core.turn) + (walk.at().z - from.z) * Math.sin(core.turn);
      expect(gone * way).toBeCloseTo(2 * CARRIES * 0.866, 1);
      // They stand, and are not drawn walking.
      expect(walk.speed()).toBe(0);
    }
  });

  test('without power it is a stair: they stay where they are, and walk it as any other', () => {
    const from = on(middle, -core.lane / 2);
    expect(stands(from, false, 3).at()).toEqual(from);
  });

  test('from the street floor it takes them all the way to the next one, and off it', () => {
    const walk = stands(on(core.land + 0.2, -core.lane / 2), true, 30);
    const now = walk.at();
    expect(house.looksAt(now)).toBe(1);
    const u = (now.x - core.x) * Math.cos(core.turn) + (now.z - core.z) * Math.sin(core.turn);
    expect(u).toBeGreaterThan(longOf(core) - core.land - 0.2);
  });

  test('a way up goes over the lane that goes up, and a way down over the other', () => {
    for (const [a, b, sign] of [[0, 1, -1], [1, 0, 1]] as const) {
      const [from, to] = [a, b].map((floor): Spot => {
        const [x, z] = at(core, floor === 0 ? 0.4 : longOf(core) - 0.4, 0);
        return { x, z, level: 0, inside: { building, floor, stair: null } };
      }) as [Spot, Spot];
      const walk = createWalk(station.insides.outside, from, () => 0, station.insides);
      walk.put(from);
      walk.send(to);
      walk.find();
      const over = (walk.path()?.points ?? []).filter((p) => p.inside?.stair?.core === core.id);
      expect(over.length).toBeGreaterThan(0);
      for (const p of over) expect(Math.sign((p.z - core.z) * Math.cos(core.turn) - (p.x - core.x) * Math.sin(core.turn))).toBe(sign);
    }
  });
});

/** Two malls that somebody had been in before there were escalators, as the save has them: their stairs and two floors of each. */
interface Before {
  landmark: Landmark;
  building: number;
  id: string;
  stairs: Core[];
  floors: Record<string, StoredFloor>;
  things: Record<string, string>;
}
const before = JSON.parse(gunzipSync(readFileSync(new URL('../save/fixtures/malls-before-escalators.json.gz', import.meta.url))).toString()) as Before[];

test.each(before)('$landmark, mall $building, visited before there were any: its stairs, its floors and all that stands on them are what they were', ({ landmark, building, id, stairs, floors, things }) => {
  const place = placeOf(landmark, 1, 3);
  expect(place.buildings[building]?.id).toBe(id);
  const frame = frameOf(place, building, 1, doorsOn(place, 1), stairs) as Frame;
  expect(frame.cores.some(isEscalator)).toBe(false);
  expect(frame.cores.map(({ x, z, from, to }) => [x, z, from, to])).toEqual(stairs.map(({ x, z, from, to }) => [x, z, from, to]));
  for (const [floor, stored] of Object.entries(floors)) {
    const plan = unpackFloor(stored, building, Number(floor)) as FloorPlan;
    expect(packFloor(plan)).toEqual(stored);
    const { placed } = runAll(furnishing(plan, frame, 1));
    expect(createHash('sha256').update(JSON.stringify(placed)).digest('hex').slice(0, 16)).toBe(things[floor]);
  }
  // One of its floors that nobody had been on is cut around the same stairs.
  const other = planFloor(frame, 2, 1);
  expect(other?.stairs.length).toBe(frame.cores.filter((c) => c.from <= 2 && c.to >= 2).length);
  // The same mall in which nobody had been has them.
  expect(moving(frameOf(place, building, 1, doorsOn(place, 1))).length).toBeGreaterThan(0);
}, 60_000);

test('a station that somebody had been in before trains came to stations keeps its gates and all else in its hall', () => {
  const kept = JSON.parse(gunzipSync(readFileSync(new URL('../save/fixtures/station-before-trains.json.gz', import.meta.url))).toString()) as Before;
  const place = placeOf(kept.landmark, 1, 3);
  expect(place.buildings[kept.building]?.id).toBe(kept.id);
  const frame = frameOf(place, kept.building, 1, doorsOn(place, 1), kept.stairs) as Frame;
  const { placed } = runAll(furnishing(unpackFloor(kept.floors[0] as StoredFloor, kept.building, 0) as FloorPlan, frame, 1));
  expect(createHash('sha256').update(JSON.stringify(placed)).digest('hex').slice(0, 16)).toBe(kept.things[0]);
});
