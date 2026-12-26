import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { browserFetcher, fetchPlace } from '../src/game/fetch/overture.ts';

/**
 * Records the raw map features around a public landmark, for the tests, into `tests/places/full/`. Those one folder up are
 * from before step 10, when less of the map was read: the older ways of making a place are held to them.
 *   npm run record -- <name> <lat> <lon> [radius=300]
 * Only for public landmarks. This repository is public, so never record a home.
 */
const [name = '', lat, lon, radius = '300'] = process.argv.slice(2);
const centre = { lat: Number(lat), lon: Number(lon) };
if (!/^[a-z-]+$/.test(name) || lat === undefined || lon === undefined || ![centre.lat, centre.lon, Number(radius)].every(Number.isFinite)) {
  console.error('usage: npm run record -- <name> <lat> <lon> [radius=300]');
  process.exit(1);
}

let bytes = 0;
const started = Date.now();
const got = await fetchPlace(centre, Number(radius), { fetcher: browserFetcher(), onProgress: (p) => (bytes = p.bytes) });
if (!got.ok) {
  console.error(got.error.problem);
  process.exit(1);
}
const folder = new URL('../tests/places/full/', import.meta.url);
mkdirSync(folder, { recursive: true });
const packed = gzipSync(JSON.stringify({ centre, radius: Number(radius), raw: got.value }), { level: 9 });
writeFileSync(new URL(`${name}.raw.json.gz`, folder), packed);
const { buildings, roads, areas, points, things = [], barriers = [] } = got.value;
console.log(
  `${name}: ${buildings.length} buildings, ${roads.length} roads, ${areas.length} areas, ${points.length} points, ${things.length} things, ${barriers.length} fences; ${roads.filter((r) => r.level === 'unknown').length} roads of unknown level; ` +
    `${(bytes / 1e6).toFixed(1)} MB read in ${((Date.now() - started) / 1000).toFixed(1)} s, ${Math.round(packed.length / 1024)} KB kept`,
);
