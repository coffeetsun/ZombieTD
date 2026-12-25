import { describe, expect, test } from 'vitest';
import { distanceToRing } from '../../../../src/core/poly.ts';
import type { Tenants } from '../../../../src/sim/building/tenants.ts';
import { frameIn } from '../../../helpers/city.ts';
import { stairsInside } from '../../../helpers/frames.ts';
import { LANDMARKS } from '../../../helpers/landmarks.ts';
import { placeOf } from '../../../helpers/places.ts';

/** What asks about the frame of every building of every landmark is together here, so that each is made once. */
const pointsOf = (t: Tenants): number[] => [...t.doors.values(), ...[...t.floors.values()].flat()].flatMap((v) => (v.point === null ? [] : [v.point]));

describe.each(LANDMARKS)('%s', (name) => {
  test('every building has a frame whose stairs stand inside it', () => {
    const place = placeOf(name);
    const kinds = new Map<string, { buildings: number; storeys: number; cores: number; steep: number; lost: number }>();
    let off = 0;
    place.buildings.forEach((b, i) => {
      const frame = frameIn(name, i);
      // One building of Shibuya is too small to be drawn.
      if (!frame) return;
      expect(frame.storeys.length, `${i}`).toBeGreaterThan(0);
      expect(frame.storeys.every((s) => s.area > 0), `${i}`).toBe(true);
      expect(stairsInside(frame), `${i}`).toBe(true);
      const sum = kinds.get(b.kind) ?? { buildings: 0, storeys: 0, cores: 0, steep: 0, lost: 0 };
      sum.buildings++;
      sum.storeys += frame.storeys.length;
      sum.cores += frame.cores.length;
      sum.steep += frame.cores.filter((c) => c.lane < 1.2).length;
      sum.lost += frame.shut.length > 0 ? 1 : 0;
      kinds.set(b.kind, sum);
      const ground = frame.storeys.find((s) => s.floor === 0);
      // Where many parts were joined into one outline a door is a little off it. The plan of the floor moves it to the wall.
      for (const d of frame.doors) if (Math.min(...(ground?.shapes.flat() ?? []).map((r) => distanceToRing(r, d.x, d.z))) > 0.4) off++;
    });
    console.log(name, Object.fromEntries(kinds));
    expect([...kinds.values()].reduce((n, k) => n + k.lost, 0)).toBeLessThanOrEqual(4);
    expect(off).toBe(0);
  }, 60_000);

  test('nobody rents twice, and nearly everybody finds a place in the shop buildings', () => {
    const place = placeOf(name);
    let [all, left, other] = [0, 0, 0];
    place.buildings.forEach((b, i) => {
      if (b.shops.length === 0) return;
      const f = frameIn(name, i);
      if (!f) return;
      const found = pointsOf(f.tenants);
      expect(new Set(found).size, `building ${i}`).toBe(found.length);
      expect([...found, ...f.tenants.left].sort((p, q) => p - q), `building ${i}`).toEqual([...b.shops].sort((p, q) => p - q));
      if (f.rule === 'shops') [all, left] = [all + b.shops.length, left + f.tenants.left.length];
      else other += f.tenants.left.length;
    });
    process.stdout.write(`${name}: ${left} of ${all} points in shop buildings found no floor (${((100 * left) / Math.max(1, all)).toFixed(0)}%), and ${other} in buildings of other kinds\n`);
    expect(left / Math.max(1, all)).toBeLessThan(0.2);
  }, 60_000);
});
