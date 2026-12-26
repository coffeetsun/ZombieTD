import { createHash } from 'node:crypto';
import type { DoorsRule } from '../../src/sim/building/doors.ts';
import { buildBuildings } from '../../src/sim/city/buildings.ts';
import { buildGround } from '../../src/sim/city/ground.ts';
import type { MeshData } from '../../src/sim/city/mesh.ts';
import { propsAndMap } from '../../src/sim/city/props.ts';
import type { PlaceFile } from '../../src/sim/place/shape.ts';

/** A few letters that change when anything of it does. Numbers count to the millimetre. */
export function print(of: unknown): string {
  const hash = createHash('sha1');
  const put = (v: unknown): void => {
    if (typeof v === 'number') hash.update(`${Math.round(v * 1000) + 0};`);
    else if (v === null || typeof v !== 'object') hash.update(`${String(v)};`);
    else if (Array.isArray(v) || ArrayBuffer.isView(v)) {
      const list = v as ArrayLike<unknown>;
      hash.update(`[${list.length}`);
      if (Array.isArray(v)) v.forEach(put);
      else if (v instanceof Float32Array) hash.update(new Int32Array(v.map((x) => Math.round(x * 1000))));
      else hash.update(v as Uint8Array);
    } else for (const [key, value] of Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) {
      hash.update(`${key}:`);
      put(value);
    }
  };
  put(of);
  return hash.digest('hex').slice(0, 12);
}

const meshes = (list: readonly MeshData[]): string => print(list);

/** A city as the player of a save finds it: its doors, what stands about, where one can walk, and what is drawn. */
export function cityPrints(place: PlaceFile, seed: number, rule: DoorsRule): Record<string, string | number> {
  const { props, map, doors } = propsAndMap(place, seed, rule);
  const { ground, streets, water, waterMask, bridges, land } = buildGround(place);
  const { chunks } = buildBuildings(place, 200, seed, doors);
  return {
    doors: print(doors),
    props: print(props),
    walk: print([map.blocked, map.clear, map.cost, map.decks?.high ?? null, map.decks?.clear ?? null]),
    ground: meshes([ground, streets, water, waterMask, bridges]),
    land: print(land.green),
    buildings: meshes(chunks.flatMap((c) => [c.mesh, c.trim])),
    signs: print(chunks.flatMap((c) => [c.signs, c.ranges])),
    howMany: doors.length + props.length,
  };
}

/** A place as its schema was before step 10. What was added since must say nothing in it. */
export function asThen(place: PlaceFile): object {
  const { formatVersion, centre, radius, source, buildings, streets, ground, points, structures, spots, fences } = place;
  const said = [...structures, ...spots, ...fences, ...buildings.filter((b) => b.roof !== null), ...streets.filter((s) => s.use !== null || s.oneWay !== 0 || s.tier !== 0), ...ground.filter((g) => g.use !== null)];
  if (said.length > 0) throw new Error(`an old place says something new: ${JSON.stringify(said[0]).slice(0, 200)}`);
  return {
    formatVersion, centre, radius, source,
    buildings: buildings.map(({ roof: _, ...b }) => b),
    streets: streets.map(({ use: _, oneWay: __, tier: ___, ...s }) => s),
    ground: ground.map(({ use: _, ...g }) => g),
    points,
  };
}
