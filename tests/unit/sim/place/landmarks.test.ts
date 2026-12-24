import { statSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { makePlace } from '../../../../src/sim/place/make.ts';
import { type PlaceFile, PlaceSchema } from '../../../../src/sim/place/shape.ts';
import { summarise } from '../../../../src/sim/place/summary.ts';
import { type Landmark, landmark, LANDMARKS } from '../../../helpers/landmarks.ts';

const made = (name: Landmark, seed = 1): PlaceFile => {
  const { raw, centre, radius } = landmark(name);
  const r = makePlace(raw, seed, centre, radius);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

describe.each(LANDMARKS)('%s', (name) => {
  const place = made(name);

  test('is a place of the right shape', () => {
    expect(PlaceSchema.parse(place)).toEqual(place);
    expect(place.streets.length).toBeGreaterThan(50);
    expect(place.ground.length).toBeGreaterThan(0);
  });

  test('every building has floors that add up to its height, and an id of its own', () => {
    for (const b of place.buildings) {
      expect(b.floors.length, b.id).toBeGreaterThanOrEqual(1);
      expect(b.floors.reduce((sum, f) => sum + f, 0), b.id).toBeCloseTo(b.height, 6);
      for (const part of b.parts) expect(part.height, b.id).toBeGreaterThan(part.base);
    }
    expect(new Set(place.buildings.map((b) => b.id)).size).toBe(place.buildings.length);
  });

  test('shops and buildings point at each other', () => {
    place.buildings.forEach((b, i) => {
      for (const s of b.shops) expect(place.points[s]?.building).toBe(i);
    });
    expect(place.points.filter((p) => p.building !== null)).toHaveLength(place.buildings.flatMap((b) => b.shops).length);
  });

  test('has food, medicine and tools', () => {
    const { food, medicine, tools } = summarise(place).essentials;
    expect(Math.min(food, medicine, tools)).toBeGreaterThanOrEqual(1);
  });

  test('is made the same way twice', () => {
    expect(JSON.stringify(made(name))).toBe(JSON.stringify(place));
  });

  test('stays small in the repository', () => {
    expect(statSync(`tests/places/${name}.raw.json.gz`).size).toBeLessThan(400 * 1024);
  });
});

test('Marina Bay Sands towers over 150 m', () => {
  const place = made('marina-bay-sands');
  expect(summarise(place).tallest).toBeGreaterThan(150);
  expect(place.ground.some((g) => g.cls === 'water')).toBe(true);
});

test('Levittown is nearly all houses', () => {
  const { byKind, buildings } = summarise(made('levittown'));
  expect(byKind.house / buildings).toBeGreaterThanOrEqual(0.8);
});

test('Sapporo station has a station', () => {
  expect(summarise(made('sapporo-station')).byKind.station).toBeGreaterThanOrEqual(1);
});
