import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import type { LatLon } from '../../src/core/geo.ts';
import type { RawFeatures } from '../../src/sim/place/raw.ts';

/** Public places only, recorded with `npm run record`. */
export const LANDMARKS = ['marina-bay-sands', 'shibuya-crossing', 'sapporo-station', 'levittown', 'bowdoin-square', 'harvard-yard', 'digbeth'] as const;
export type Landmark = (typeof LANDMARKS)[number];

export function landmark(name: Landmark): { centre: LatLon; radius: number; raw: RawFeatures } {
  return JSON.parse(gunzipSync(readFileSync(new URL(`../places/${name}.raw.json.gz`, import.meta.url))).toString());
}
