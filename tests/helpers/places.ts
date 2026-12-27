import { makePlace } from '../../src/sim/place/make.ts';
import type { Building, Ground, PlaceFile, Street } from '../../src/sim/place/shape.ts';
import { BEFORE, type Landmark, landmark, landmarkBefore } from './landmarks.ts';

const known = new Map<string, PlaceFile>();

/** A recorded landmark, made into a place: once for each worker, so nobody may change it. */
export function placeOf(name: Landmark, seed = 1, making: 1 | 2 | 3 | 4 | 5 = 5): PlaceFile {
  const had = known.get(`${name} ${seed} ${making}`);
  if (had) return had;
  // The older ways are held to the recordings that they were made for.
  const older = making < 3 ? BEFORE.find((l) => l === name) : undefined;
  const { raw, centre, radius } = older ? landmarkBefore(older) : landmark(name);
  const made = makePlace(raw, seed, centre, radius, making);
  if (!made.ok) throw new Error(made.error);
  known.set(`${name} ${seed} ${making}`, made.value);
  return made.value;
}

/** The same as it was made for games from before step 9. */
export const oldPlaceOf = (name: Landmark, seed = 1): PlaceFile => placeOf(name, seed, 1);

export const square = (x: number, z: number, w: number, d = w): number[] => [x, z, x + w, z, x + w, z + d, x, z + d];

/** A building with nothing special about it. Heights are split into even floors of about 3 m. */
export function solid(id: string, rings: number[][], height = 9, more: Partial<Building> = {}): Building {
  const count = Math.max(1, Math.round(height / 3));
  return {
    id,
    rings,
    parts: [],
    height,
    heightFrom: 'real',
    floors: Array.from({ length: count }, () => height / count),
    basements: 0,
    kind: 'office',
    kindFrom: 'data',
    sort: null,
    name: null,
    shops: [],
    roof: null,
    ...more,
  };
}

export const street = (pts: number[], more: Partial<Street> = {}): Street => ({ pts, cls: 'street', width: 8, level: 'ground', use: null, oneWay: 0, tier: 0, ...more });

/** A hand-made place with only these things in it. */
export function town(has: { buildings?: Building[]; streets?: Street[]; ground?: (Omit<Ground, 'use'> & Partial<Pick<Ground, 'use'>>)[]; radius?: number }): PlaceFile {
  return {
    formatVersion: 1,
    // Where no region has ways of its own.
    centre: { lat: -80, lon: 0 },
    radius: has.radius ?? 800,
    source: { name: 'overture', release: 'test' },
    buildings: has.buildings ?? [],
    streets: has.streets ?? [],
    ground: (has.ground ?? []).map((g) => ({ use: null, ...g })),
    points: [],
    structures: [],
    spots: [],
    fences: [],
  };
}

/** About as large as a real place gets, made the newest way: Shibuya laid out again and again until there are `count` buildings within 800 m. */
export function fullSize(count = 6000): PlaceFile {
  const one = placeOf('shibuya-crossing');
  const step = 420;
  const spots: [number, number][] = [];
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) spots.push([i * step * 0.5, j * step * 0.5]);
  spots.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  const move = (pts: readonly number[], dx: number, dz: number): number[] => pts.map((v, i) => v + (i % 2 === 0 ? dx : dz));
  const all: PlaceFile = { ...town({ radius: 800 }), formatVersion: one.formatVersion };
  const isIn = (x: number, z: number): boolean => Math.hypot(x, z) <= 800;
  spots.forEach(([dx, dz], n) => {
    for (const b of one.buildings) {
      if (all.buildings.length >= count) return;
      const rings = b.rings.map((r) => move(r, dx, dz));
      if (Math.hypot(rings[0]?.[0] ?? 0, rings[0]?.[1] ?? 0) > 800) continue;
      all.buildings.push({ ...b, id: `${n}:${b.id}`, rings, parts: b.parts.map((p) => ({ ...p, rings: p.rings.map((r) => move(r, dx, dz)) })), shops: [] });
    }
    // Streets once for every place their neighbours do not already cover.
    if (Math.abs(dx % step) < 1 && Math.abs(dz % step) < 1) {
      all.streets.push(...one.streets.map((s) => ({ ...s, pts: move(s.pts, dx, dz) })));
      all.ground.push(...one.ground.map((g) => ({ ...g, rings: g.rings.map((r) => move(r, dx, dz)) })));
      all.structures.push(...one.structures.map((s) => ({ ...s, rings: s.rings.map((r) => move(r, dx, dz)) })).filter(({ rings: [r = []] }) => isIn(r[0] ?? 0, r[1] ?? 0)));
      all.spots.push(...one.spots.map((s) => ({ ...s, x: s.x + dx, z: s.z + dz })).filter((s) => isIn(s.x, s.z)));
      all.fences.push(...one.fences.map((f) => ({ ...f, pts: move(f.pts, dx, dz) })).filter(({ pts }) => isIn(pts[0] ?? 0, pts[1] ?? 0)));
    }
  });
  return all;
}
