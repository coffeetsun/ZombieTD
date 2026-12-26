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
/** Around a station on viaducts, with malls, hospitals and footbridges: recorded with step 10. */
export const VIADUCTS = ['jurong-east'] as const;
/** Those that were recorded before step 10 as well, with less of the map. */
export const BEFORE = [...LANDMARKS, ...THIN, ...ESTATES] as const;
export const RECORDED = [...BEFORE, ...VIADUCTS] as const;
export type Landmark = (typeof RECORDED)[number];

export interface Recording {
  centre: LatLon;
  radius: number;
  raw: RawFeatures;
}
const read = (file: string): Recording => JSON.parse(gunzipSync(readFileSync(new URL(`../places/${file}.raw.json.gz`, import.meta.url))).toString());

export const landmark = (name: Landmark): Recording => read(`full/${name}`);
/** The same as it was recorded for games from before step 10. */
export const landmarkBefore = (name: (typeof BEFORE)[number]): Recording => read(name);
