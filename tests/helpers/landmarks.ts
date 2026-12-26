import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import type { LatLon } from '../../src/core/geo.ts';
import type { RawFeatures } from '../../src/sim/place/raw.ts';

/** Public places only, recorded with `npm run record`. These are towns that the map knows well. */
export const LANDMARKS = ['marina-bay-sands', 'shibuya-crossing', 'sapporo-station', 'levittown', 'bowdoin-square', 'harvard-yard', 'digbeth'] as const;
/** Where the map knows little: a town of outlines around its rock-hewn churches, and a crossing of country roads by the monument in the middle of the United States. */
export const THIN = ['lalibela', 'kansas-crossroads'] as const;
/** The centre of a town of public housing in Singapore. */
export const ESTATES = ['toa-payoh'] as const;
export const RECORDED = [...LANDMARKS, ...THIN, ...ESTATES] as const;
export type Landmark = (typeof RECORDED)[number];

export function landmark(name: Landmark): { centre: LatLon; radius: number; raw: RawFeatures } {
  return JSON.parse(gunzipSync(readFileSync(new URL(`../places/${name}.raw.json.gz`, import.meta.url))).toString());
}
