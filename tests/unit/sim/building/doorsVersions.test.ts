import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, test } from 'vitest';
import { allDoors, type Door, outsideOf } from '../../../../src/sim/building/doors.ts';
import { groundOf } from '../../../../src/sim/building/room.ts';
import { storeysIn } from '../../../../src/sim/building/storeys.ts';
import { regionsOf } from '../../../../src/sim/city/regions.ts';
import { buildWalkMap, isFree, type WalkMap } from '../../../../src/sim/city/walk.ts';
import { stationOf } from '../../../../src/sim/place/trade.ts';
import type { PlaceFile } from '../../../../src/sim/place/shape.ts';
import { LANDMARKS } from '../../../helpers/landmarks.ts';
import { oldPlaceOf, solid, square, street, town } from '../../../helpers/places.ts';

/** Where doors stood when the first insides were made: saves from then hold floors that fit these and no others. */
const recorded: Record<string, unknown[][]> = JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/doors-1.json.gz', import.meta.url))).toString());
const short = (d: Door): unknown[] => [d.building, ...[d.x, d.z, d.nx, d.nz].map((v) => Math.round(v * 1000) / 1000 + 0), d.width, d.kind, d.shop];
const make = (place: PlaceFile, rule: 1 | 2, seed = 1): { doors: Door[]; map: WalkMap } => {
  const map = buildWalkMap(place);
  return { doors: allDoors(place, seed, map, rule), map };
};
const has = (shape: number[][], d: Door): boolean => groundOf(shape).has(d.x - d.nx * 0.4, d.z - d.nz * 0.4);

describe.each(LANDMARKS)('%s', (name) => {
  const place = oldPlaceOf(name);
  const [one, two] = [make(place, 1), make(place, 2)];

  test('no door of the first version has moved', () => {
    expect(one.doors.map(short)).toEqual(recorded[name]);
  });

  test('the second begins with the same doors, and adds only bays and doors of separate pieces', () => {
    const added: string[] = [];
    place.buildings.forEach((b, i) => {
      const [was, is] = [one.doors.filter((d) => d.building === i), two.doors.filter((d) => d.building === i)];
      expect(is.slice(0, was.length)).toEqual(was);
      const shapes = storeysIn(b, 1).find((s) => s.floor === 0)?.shapes ?? [];
      for (const d of is.slice(was.length)) {
        if (d.kind === 'bay') expect(b.kind === 'parking' || (b.kind === 'police_fire' && stationOf(place, i, 1) === 'fire')).toBe(true);
        else {
          expect(d.kind).toBe('main');
          const shape = shapes.find((s) => has(s, d));
          expect(shape && was.some((o) => has(shape, o)), `building ${i}`).toBe(false);
        }
        const out = outsideOf(d);
        expect(isFree(two.map, out.x, out.z, 0.3) && regionsOf(two.map).inLargest(out.x, out.z)).toBe(true);
        added.push(`${d.kind} of ${b.kind} ${i}`);
      }
      // Whatever still has none looks at nothing but its neighbours.
      const without = shapes.filter((s) => !is.some((d) => has(s, d)) && groundOf(s).size > 6);
      if (shapes.length > 1 && without.length > 0) added.push(`none for ${without.length} of ${b.kind} ${i} (${without.map((s) => Math.round(groundOf(s).size))} m²)`);
    });
    process.stdout.write(`${name}, second version: ${added.join("; ") || "nothing"}\n`);
  });
});

const front = [street([-80, 0, 80, 0])];

test('a fire station gets a bay toward the street and a police station none', () => {
  const at = (name: string): Door[] => make(town({ radius: 90, buildings: [solid('a', [square(-9, 8, 18, 14)], 8, { kind: 'police_fire', name })], streets: front }), 2).doors;
  expect(at('Fire Station').filter((d) => d.kind === 'bay')).toEqual([expect.objectContaining({ width: 3, nz: -1 })]);
  expect(at('Police Station').filter((d) => d.kind === 'bay')).toEqual([]);
});

test('cars get into a car park', () => {
  const doors = make(town({ radius: 90, buildings: [solid('a', [square(-15, 8, 30, 20)], 9, { kind: 'parking' })], streets: front }), 2).doors;
  expect(doors.filter((d) => d.kind === 'bay')).toHaveLength(1);
});

test('three houses in one outline have a door each', () => {
  const houses = [square(-30, 8, 8), square(0, 8, 8), square(30, 8, 8)];
  const place = town({ radius: 90, buildings: [solid('a', [houses[0] as number[]], 6, { kind: 'house', parts: houses.map((r) => ({ rings: [r], base: 0, height: 6 })) })], streets: front });
  const [one, two] = [make(place, 1).doors, make(place, 2).doors];
  expect(two.slice(0, one.length)).toEqual(one);
  for (const h of houses) expect(two.some((d) => has([h], d))).toBe(true);
});
