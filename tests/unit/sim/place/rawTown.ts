import { type LatLon, toLatLon } from '../../../../src/core/geo.ts';
import type { RawFeatures } from '../../../../src/sim/place/raw.ts';

/** A made-up middle of nowhere. */
export const CENTRE: LatLon = { lat: 10, lon: 20 };

export type RawBuilding = RawFeatures['buildings'][number];

export const lonLat = (x: number, z: number): [number, number] => {
  const p = toLatLon(CENTRE, x, z);
  return [p.lon, p.lat];
};

export const ring = (...pts: [number, number][]): [number, number][] => pts.map(([x, z]) => lonLat(x, z));

export const box = (x: number, z: number, w: number, d = w): [number, number][] =>
  ring([x, z], [x + w, z], [x + w, z + d], [x, z + d]);

export function building(id: string, x: number, z: number, w: number, more: Partial<RawBuilding> & { d?: number } = {}): RawBuilding {
  const { d, ...rest } = more;
  return { id, rings: [box(x, z, w, d ?? w)], cutByTile: false, ...rest };
}

/** `n` houses of one floor in rows, well to the south, so that they do not touch what a test looks at. */
export const houses = (n: number, more: Partial<RawBuilding> = {}): RawBuilding[] =>
  Array.from({ length: n }, (_, i) =>
    building(`house${i}`, -300 + (i % 10) * 20, 400 + Math.floor(i / 10) * 20, 10, { subtype: 'residential', cls: 'house', floors: 1, ...more }),
  );

export const raw = (buildings: RawBuilding[], more: Partial<RawFeatures> = {}): RawFeatures => ({
  release: 'test',
  buildings,
  roads: [],
  areas: [],
  points: [],
  ...more,
});

export const shopAt = (x: number, z: number, category: string, name = 'Shop', confidence = 0.9): RawFeatures['points'][number] => {
  const [lon, lat] = lonLat(x, z);
  return { lon, lat, cls: 'place', category, name, confidence };
};
