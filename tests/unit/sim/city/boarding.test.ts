import { describe, expect, test } from 'vitest';
import { runAll } from '../../../../src/core/steps.ts';
import { onMetro } from '../../../../src/sim/building/metro.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import { heightIn } from '../../../../src/sim/building/house.ts';
import { platformsIn } from '../../../../src/sim/city/platforms.ts';
import { inStreet, onPlatform, stationsOf, walkThere } from '../../../helpers/boarding.ts';
import { placeOf } from '../../../helpers/places.ts';

/** Landmarks whose tracks are in the open, with how many platforms one can come to. */
const OPEN = [['jurong-east', 3], ['sapporo-station', 7], ['shibuya-crossing', 4], ['digbeth', 4]] as const;

describe.each(OPEN)('%s', (name, count) => {
  test('has its platforms, each with a way onto it', () => {
    const { boarding } = stationsOf(name);
    expect(boarding.platforms.length).toBe(count);
    expect(boarding.ways.every((n) => n > 0)).toBe(true);
  });

  test('somebody in the street walks onto every platform, and back down', () => {
    const station = stationsOf(name);
    for (const p of station.boarding.platforms) {
      const to = onPlatform(station, p, 0.4);
      const from = to && inStreet(station, to);
      expect([p.id, to !== null, from !== null]).toEqual([p.id, true, true]);
      if (!to || !from) continue;
      const there = walkThere(station, from, to);
      const at = there.walk.at();
      expect([p.id, there.reached, at.level, at.inside ?? null, Math.hypot(at.x - to.x, at.z - to.z) < 0.6]).toEqual([p.id, true, 1, null, true]);
      // A tram stops at a kerb.
      expect(heightIn(station.insides, at)).toBeGreaterThan(p.up < 1 ? 0.25 : 0.9);
      const back = walkThere(station, at, from);
      expect([p.id, back.reached, back.walk.at().level]).toEqual([p.id, true, 0]);
    }
  });
});

/** Those with a way down, by their place in the list, to a platform below ground. */
const BELOW = [['bowdoin-square', 150], ['marina-bay-sands', 20], ['harvard-yard', 101], ['toa-payoh', 2], ['shibuya-crossing', 235]] as const;

test.each(BELOW)('%s, building %i: from the street down to the platform and back', (name, building) => {
  const station = stationsOf(name);
  const metro = runAll(station.insides.houseSteps(building))?.frame.metro;
  if (!metro) throw new Error('no platform below it');
  const from = inStreet(station, metro);
  if (!from) throw new Error('no street');
  for (const [u, v] of [[metro.long / 2 - 9, 3], [-metro.long / 2 + 9, -3]] as const) {
    const [x, z] = onMetro(metro, u, v);
    const to: Spot = { x, z, level: 0, inside: { building, floor: metro.floor, stair: null } };
    const there = walkThere(station, from, to);
    const at = there.walk.at();
    expect([there.reached, at.inside?.floor, Math.hypot(at.x - x, at.z - z) < 1.5]).toEqual([true, metro.floor, true]);
    expect(heightIn(station.insides, at)).toBeCloseTo(-9 + 0.05, 1);
    const back = walkThere(station, at, from);
    expect([back.reached, back.walk.at().inside ?? null]).toEqual([true, null]);
  }
});

test('places of the third way have none of it', () => {
  expect(platformsIn(placeOf('jurong-east', 1, 3))).toEqual([]);
});
