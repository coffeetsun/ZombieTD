import { VectorTile, type VectorTileFeature } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { PMTiles, type Source } from 'pmtiles';
import { type LatLon, tilesCovering, tileToLatLon, toMetres } from '../src/core/geo.ts';
import { THEMES } from '../src/sim/place/source.ts';
import { landmark, type Landmark, RECORDED } from '../tests/helpers/landmarks.ts';

/**
 * What the map's tiles hold around the public landmarks, layer by layer and property by property, whether the game
 * reads it or not:
 *   node scripts/layers.ts [landmarks, or lat,lon[,radius]] [layers] [words]
 * Every line is a property: how many features have it, and its commonest values. With `words` set to a number, that many
 * values are shown (8 when left out).
 */
const BUCKET = 'https://overturemaps-extras-us-west-2.s3.amazonaws.com';
const [which = 'all', layers = 'all', words = '8'] = process.argv.slice(2);

const listing = await (await fetch(`${BUCKET}/?list-type=2&prefix=tiles/&delimiter=/`)).text();
const release = [...listing.matchAll(/<Prefix>tiles\/(\d{4}-\d\d-\d\d\.\d+)\/<\/Prefix>/g)].map((m) => m[1] ?? '').sort().at(-1) ?? '';

const source = (url: string): Source => ({
  getKey: () => url,
  async getBytes(offset, length) {
    const answer = await fetch(url, { headers: { Range: `bytes=${offset}-${offset + length - 1}` } });
    if (answer.status !== 206) throw new Error(`HTTP ${answer.status} for ${url}`);
    return { data: await answer.arrayBuffer() };
  },
});

/** Whether any corner of a feature lies within the circle, or its box around the middle. */
function isNear(f: VectorTileFeature, at: { z: number; x: number; y: number }, centre: LatLon, radius: number): boolean {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const line of f.loadGeometry()) for (const p of line) {
    const { x, z } = toMetres(centre, tileToLatLon(at.z, at.x, at.y, p.x, p.y, f.extent));
    [x0, z0, x1, z1] = [Math.min(x0, x), Math.min(z0, z), Math.max(x1, x), Math.max(z1, z)];
  }
  return x0 < radius && z0 < radius && x1 > -radius && z1 > -radius;
}

const SHAPES = ['?', 'points', 'lines', 'areas'];
/** Of these only whether they are there is told: ids, names and lists of sources say nothing here. */
const PLAIN = new Set(['id', 'sources', 'names', '@name', 'version', 'building_id', 'connectors', 'websites', 'phones', 'socials', 'addresses', 'emails', 'wikidata', 'brand', 'destinations', 'routes']);

async function tell(name: string, centre: LatLon, radius: number): Promise<void> {
  console.log(`\n# ${name} (${centre.lat}, ${centre.lon}), ${radius} m, ${release}`);
  for (const theme of THEMES) {
    const archive = new PMTiles(source(`${BUCKET}/tiles/${release}/${theme}.pmtiles`));
    const { maxZoom } = await archive.getHeader();
    const found = new Map<string, Map<string, { shape: string; properties: Record<string, unknown> }>>();
    let n = 0;
    for (const at of tilesCovering(centre, radius, maxZoom)) {
      const data = (await archive.getZxy(at.z, at.x, at.y))?.data;
      if (!data) continue;
      for (const [layer, held] of Object.entries(new VectorTile(new PbfReader(new Uint8Array(data))).layers)) {
        if (layers !== 'all' && !layers.split(',').includes(layer)) continue;
        const own = found.get(layer) ?? new Map<string, { shape: string; properties: Record<string, unknown> }>();
        found.set(layer, own);
        for (let i = 0; i < held.length; i++) {
          const f = held.feature(i);
          // One that several tiles hold is one.
          if (isNear(f, at, centre, radius)) own.set(String(f.properties.id ?? n++), { shape: SHAPES[f.type] ?? '?', properties: f.properties });
        }
      }
    }
    for (const [layer, features] of found) {
      const all = [...features.values()];
      const shapes = SHAPES.map((shape) => [shape, all.filter((f) => f.shape === shape).length] as const).filter(([, count]) => count > 0);
      console.log(`\n## ${theme}/${layer}: ${all.length} (${shapes.map(([shape, count]) => `${count} ${shape}`).join(', ')})`);
      const names = new Set(all.flatMap((f) => Object.keys(f.properties)));
      for (const property of [...names].sort()) {
        const values = new Map<string, number>();
        for (const { properties } of all) {
          const v = properties[property];
          if (v !== undefined && v !== null && v !== '') values.set(String(v), (values.get(String(v)) ?? 0) + 1);
        }
        const count = [...values.values()].reduce((sum, c) => sum + c, 0);
        const common = [...values].sort((a, b) => b[1] - a[1]).slice(0, Number(words)).map(([v, c]) => `${v.length > 90 ? `${v.slice(0, 90)}…` : v} ×${c}`);
        console.log(`- ${property}: ${count}${PLAIN.has(property) ? '' : `; ${values.size} different: ${common.join(' | ')}`}`);
      }
    }
  }
}

const own = /^(-?[\d.]+),(-?[\d.]+)(?:,(\d+))?$/.exec(which);
if (own) await tell('here', { lat: Number(own[1]), lon: Number(own[2]) }, Number(own[3] ?? 300));
else for (const name of which === 'all' ? RECORDED : which.split(',')) {
  const { centre, radius } = landmark(name as Landmark);
  await tell(name, centre, radius);
}
