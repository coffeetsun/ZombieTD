import { describe, expect, test } from 'vitest';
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

test('places of the third way have none of it', () => {
  expect(platformsIn(placeOf('jurong-east', 1, 3))).toEqual([]);
});
