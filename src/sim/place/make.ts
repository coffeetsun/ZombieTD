import { type Kind, KIND_TABLE } from '../../content/kinds.ts';
import { buildingHint, buildingSort, groundClass, landClass, placeFacts, placeSort, streetClass, type StreetClass } from '../../content/overtureKinds.ts';
import { type Sort, sortFits } from '../../content/sorts.ts';
import { type LatLon, toLatLon, toMetres } from '../../core/geo.ts';
import { area, centroid, clipToCircle, contains, lineInCircle, simplify } from '../../core/poly.ts';
import { err, ok, type Result } from '../../core/result.ts';
import { createRng, type Rng } from '../../core/rng.ts';
import type { Draft } from './draft.ts';
import { giveEssentials } from './essentials.ts';
import { type Guess, guessCivic, guessFrom, guessShops, settleParks } from './guess.ts';
import { type Standing, standAll } from './heights.ts';
import { settleKinds } from './kindOf.ts';
import { createNear } from './near.ts';
import type { RawFeatures } from './raw.ts';
import type { Building, Ground, Need, PlaceFile, PlacePoint, Street } from './shape.ts';

/** The first way of making a place wanted so many. */
const FEWEST_BUILDINGS = 30;
/** With fewer than this the player is told that there is little here. */
export const FEW_BUILDINGS = 30;
/** The ways there are to make a place. A place in a save keeps the one it was made by, and is never made again. */
export type Making = 1 | 2;
const MAKING: Making = 2;
/** Shops the map is less sure of than this are dropped. */
const SURE = 0.75;
/** Two pieces that share more than this of the smaller are two copies of one. */
const SAME = 0.9;
/** A roof pool, not a lake. */
const POOL = 2000;
/** Bends smaller than this do not show, and take room in the save. */
const FINE = 0.2;
const HIGHEST = 900;
/** Parts that cover this much of the ground are the whole building. */
const MAPPED = 0.8;

const WIDTH: Record<StreetClass, number> = { main: 14, street: 8, lane: 5, footpath: 2, steps: 2, rail: 4 };

/** To the centimetre. Adding 0 turns -0 into 0, which a file cannot tell apart. */
const round = (metres: number): number => Math.round(metres * 100) / 100 + 0;

type RawBuilding = RawFeatures['buildings'][number];
type LonLat = readonly [number, number];

/** Flat metres, rounded, with repeated points left out. */
function flatten(centre: LatLon, pts: readonly LonLat[], closed: boolean): number[] {
  const out: number[] = [];
  for (const [lon, lat] of pts) {
    const p = toMetres(centre, { lat, lon });
    const x = round(p.x);
    const z = round(p.z);
    if (x !== out.at(-2) || z !== out.at(-1)) out.push(x, z);
  }
  while (closed && out.length > 2 && out[0] === out.at(-2) && out[1] === out.at(-1)) out.length -= 2;
  return out;
}

/** True when two edges of the ring cross. Edges that only touch are fine. */
function crossesItself(ring: readonly number[]): boolean {
  const n = ring.length / 2;
  const v = (i: number): number => ring[i % ring.length] as number;
  const side = (a: number, b: number, c: number): number =>
    Math.sign((v(b * 2) - v(a * 2)) * (v(c * 2 + 1) - v(a * 2 + 1)) - (v(b * 2 + 1) - v(a * 2 + 1)) * (v(c * 2) - v(a * 2)));
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (side(i, i + 1, j) * side(i, i + 1, j + 1) < 0 && side(j, j + 1, i) * side(j, j + 1, i + 1) < 0) return true;
    }
  }
  return false;
}

const sound = (ring: readonly number[]): boolean => ring.length >= 6 && Math.abs(area(ring)) > 0.01 && !crossesItself(ring);

/** The same ring, turning the way asked for. */
const turned = (ring: number[], way: 1 | -1): number[] => {
  if (Math.sign(area(ring)) === way) return ring;
  const out: number[] = [];
  for (let i = ring.length - 2; i >= 0; i -= 2) out.push(ring[i] as number, ring[i + 1] as number);
  return out;
};

/**
 * An outline and its holes, or null when the outline is broken. Broken holes are filled in.
 * Outlines have positive area and holes negative, so that shapes laid over each other never cut one another.
 */
function outline(centre: LatLon, rings: readonly (readonly LonLat[])[]): number[][] | null {
  const [outer, ...holes] = rings.map((ring) => flatten(centre, ring, true));
  return outer !== undefined && sound(outer) ? [turned(outer, 1), ...holes.filter(sound).map((hole) => turned(hole, -1))] : null;
}

const footprint = (rings: readonly number[][]): number =>
  rings.reduce((sum, ring, i) => sum + (i === 0 ? 1 : -1) * Math.abs(area(ring)), 0);

interface Box {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

function boxOf(ring: readonly number[]): Box {
  const box = { x0: Number.POSITIVE_INFINITY, z0: Number.POSITIVE_INFINITY, x1: Number.NEGATIVE_INFINITY, z1: Number.NEGATIVE_INFINITY };
  for (let i = 0; i + 1 < ring.length; i += 2) {
    const [x, z] = [ring[i] as number, ring[i + 1] as number];
    box.x0 = Math.min(box.x0, x);
    box.x1 = Math.max(box.x1, x);
    box.z0 = Math.min(box.z0, z);
    box.z1 = Math.max(box.z1, z);
  }
  return box;
}

/** The share of the smaller shape that the larger covers, tried at points spread over it. */
function covered(small: number[][], large: number[][]): number {
  const { x0, z0, x1, z1 } = boxOf(small[0] ?? []);
  const steps = 12;
  let inside = 0;
  let both = 0;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < steps; j++) {
      const x = x0 + ((i + 0.5) / steps) * (x1 - x0);
      const z = z0 + ((j + 0.5) / steps) * (z1 - z0);
      if (!contains(small, x, z)) continue;
      inside++;
      if (contains(large, x, z)) both++;
    }
  }
  return inside === 0 ? 0 : both / inside;
}

/** The different pieces of one building, largest first. */
function joined(shapes: number[][][]): number[][][] {
  const kept: number[][][] = [];
  for (const shape of shapes.toSorted((a, b) => footprint(b) - footprint(a))) {
    if (!kept.some((other) => covered(shape, other) > SAME)) kept.push(shape);
  }
  return kept;
}

const highest = (values: readonly (number | undefined)[]): number | undefined =>
  values.reduce<number | undefined>((top, v) => (v !== undefined && v >= 1 && (top === undefined || v > top) ? Math.min(v, HIGHEST) : top), undefined);
const wholeFloors = (value: number | undefined): number | undefined =>
  value !== undefined && value >= 1 ? Math.min(250, Math.round(value)) : undefined;

/** Pieces and parts put together, in the order the map gave them. */
function draftAll(raw: RawFeatures, centre: LatLon, radius: number): Draft[] {
  const wholes = new Map<string, { first: RawBuilding; all: RawBuilding[]; shapes: number[][][] }>();
  const partsOf = new Map<string, { raw: RawBuilding; rings: number[][] }[]>();
  for (const b of raw.buildings) {
    const rings = outline(centre, b.rings);
    if (rings === null) continue;
    if (b.partOf !== undefined) {
      const list = partsOf.get(b.partOf) ?? [];
      const twin = list.some((p) => p.raw.id === b.id && covered(rings, p.rings) > SAME);
      if (!twin) partsOf.set(b.partOf, [...list, { raw: b, rings }]);
      continue;
    }
    const whole = wholes.get(b.id);
    if (whole) {
      whole.all.push(b);
      whole.shapes.push(rings);
    } else wholes.set(b.id, { first: b, all: [b], shapes: [rings] });
  }

  const drafts: Draft[] = [];
  for (const [id, { first, all, shapes }] of wholes) {
    const pieces = joined(shapes);
    let size = 0;
    let x = 0;
    let z = 0;
    for (const piece of pieces) {
      const middle = centroid(piece[0] ?? []);
      const a = footprint(piece);
      size += a;
      x += middle.x * a;
      z += middle.z * a;
    }
    if (size <= 0 || Math.hypot(x / size, z / size) > radius) continue;
    const parts = partsOf.get(id) ?? [];
    drafts.push({
      id,
      name: first.name ?? null,
      subtype: first.subtype,
      cls: first.cls,
      pieces,
      parts: parts.map((p) => ({
        rings: p.rings,
        base: Math.max(0, p.raw.minHeight ?? 0),
        height: highest([p.raw.height]),
        floors: wholeFloors(p.raw.floors),
      })),
      area: size,
      x: x / size,
      z: z / size,
      ownHeight: highest(all.map((b) => b.height)),
      realHeight: highest([...all.map((b) => b.height), ...parts.map((p) => p.raw.height)]),
      realFloors: wholeFloors(first.floors),
      shops: [],
      kind: null,
      kindFrom: 'guessed',
    });
  }
  return drafts;
}

/** The solids a building is made of. None when it is just its outline. */
function solids(d: Draft, height: number, storey: number): Building['parts'] {
  if (d.parts.length === 0) {
    return d.pieces.length === 1 ? [] : d.pieces.map((rings) => ({ rings, base: 0, height }));
  }
  const parts = d.parts.map(({ rings, base, height: own, floors }) => {
    const top = Math.min(height, own ?? (floors === undefined ? height : floors * storey));
    const bottom = Math.min(base, top - 0.5);
    return { rings, base: round(Math.max(0, bottom)), height: round(top) };
  });
  // Parts that leave much of the ground bare are only details: a tower from its upper floors, or a hut on a wing.
  // The outline stands under them, up to the lowest raised part, else to the building's own height.
  const onGround = parts.filter((p) => p.base < 3).reduce((sum, p) => sum + footprint(p.rings), 0);
  if (onGround < d.area * MAPPED) {
    const raised = parts.filter((p) => p.base >= 3).map((p) => p.base);
    const body = raised.length > 0 ? Math.min(...raised) : Math.min(height, d.ownHeight ?? Math.min(...parts.map((p) => p.height)));
    parts.unshift(...d.pieces.map((rings) => ({ rings, base: 0, height: round(body) })));
  }
  return parts;
}

/** Metres along the side of the squares that say which buildings are where. */
const CELL = 60;
/** The buildings whose box reaches into each square, by their places in the list. */
function cellsOf(drafts: readonly Draft[]): (x: number, z: number) => readonly number[] {
  const cell = CELL;
  const cells = new Map<string, number[]>();
  drafts.forEach((d, index) => {
    for (const piece of d.pieces) {
      const box = boxOf(piece[0] ?? []);
      for (let cx = Math.floor(box.x0 / cell); cx <= Math.floor(box.x1 / cell); cx++) {
        for (let cz = Math.floor(box.z0 / cell); cz <= Math.floor(box.z1 / cell); cz++) {
          const key = `${cx},${cz}`;
          cells.set(key, [...(cells.get(key) ?? []), index]);
        }
      }
    }
  });
  return (x, z) => cells.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`) ?? [];
}

/** A building lies in another when so much of it does. */
const WITHIN = 0.92;
/** What stands in one that nobody knows anything about, and fills this much of it, is what is really there. */
const FILLS = 0.2;
/** Metres that a tower rises over what it stands on. */
const RISES = 3;

/**
 * The buildings without those that the map puts into another one: a tower becomes a part of what it stands on, and a low
 * one is a room of it. Of a roof without a name over real buildings those stay.
 */
function unstacked(drafts: Draft[]): Draft[] {
  const at = cellsOf(drafts);
  const inside = new Map<number, number[]>();
  drafts.forEach((d, i) => {
    const own = d.pieces[0] ?? [];
    let best: number | null = null;
    for (const k of at(d.x, d.z)) {
      const other = drafts[k] as Draft;
      if (k === i || other.area < d.area || (other.area === d.area && k > i) || !other.pieces.some((piece) => covered(own, piece) >= WITHIN)) continue;
      if (best === null || other.area > (drafts[best] as Draft).area) best = k;
    }
    if (best !== null) inside.set(best, [...(inside.get(best) ?? []), i]);
  });
  const gone = new Set<number>();
  for (const [k, list] of inside) {
    const outer = drafts[k] as Draft;
    const inner = list.map((i) => drafts[i] as Draft);
    const says = (d: Draft): boolean => d.name !== null || buildingHint(d.subtype, d.cls) !== null;
    // A roof that nobody named only shelters what stands under it, however small that is.
    const shelter = outer.cls === 'roof' && outer.name === null;
    if ((!says(outer) || outer.cls === 'roof') && inner.some(says) && (shelter || inner.reduce((sum, d) => sum + d.area, 0) > outer.area * FILLS)) {
      gone.add(k);
      continue;
    }
    for (const i of list) {
      const d = drafts[i] as Draft;
      gone.add(i);
      const low = outer.ownHeight ?? outer.realHeight;
      if (d.realHeight === undefined || low === undefined || d.realHeight < low + RISES) continue;
      outer.parts.push(...d.pieces.map((rings) => ({ rings, base: 0, height: d.realHeight, floors: undefined })));
      outer.realHeight = Math.max(outer.realHeight ?? 0, d.realHeight);
      outer.realFloors = undefined;
    }
  }
  return drafts.filter((_, i) => !gone.has(i));
}

/** Trees, and the shops the game knows, each put in the building it stands in. */
function pointsOf(raw: RawFeatures, centre: LatLon, radius: number, drafts: readonly Draft[], seed: number): PlacePoint[] {
  const buildingsAt = cellsOf(drafts);
  const points: PlacePoint[] = [];
  for (const p of raw.points) {
    const at = toMetres(centre, p);
    const [x, z] = [round(at.x), round(at.z)];
    const outside = !(Math.hypot(x, z) <= radius);
    if (p.cls === 'tree') {
      if (!outside) points.push({ x, z, cls: 'tree', kind: null, gives: null, trade: null, name: null, building: null });
      continue;
    }
    const facts = placeFacts(p.category);
    if (facts === null || !((p.confidence ?? 0) >= SURE)) continue;
    const building = buildingsAt(x, z).find((index) => drafts[index]?.pieces.some((piece) => contains(piece, x, z))) ?? null;
    if (outside && building === null) continue;
    if (building !== null) drafts[building]?.shops.push({ index: points.length, facts, sort: placeSort(p.category) });
    points.push({ x, z, cls: facts.cls, kind: facts.kind, gives: facts.gives, trade: createRng(seed).fork('trade', Math.round(x * 100), Math.round(z * 100), p.name ?? '').pick(facts.trades), name: p.name ?? null, building });
  }
  return points;
}

/** What the map says that a building really is: its own word, else that of whoever is in it. */
function sortFrom(d: Draft, kind: Kind): Sort | null {
  if (d.sort && sortFits(d.sort, kind)) return d.sort;
  const words = [buildingSort(d.subtype, d.cls), ...d.shops.map((s) => s.sort)].filter((s) => s !== null && sortFits(s, kind));
  return words.find((s) => s !== 'worship') ?? words[0] ?? null;
}

function streetsOf(raw: RawFeatures, centre: LatLon, radius: number): Street[] {
  return raw.roads.flatMap((road) => {
    const cls = streetClass(road.cls, road.subtype);
    const line = simplify(flatten(centre, road.pts, false), FINE);
    return lineInCircle(line, radius).map((pts) => ({
      pts: pts.map(round),
      cls,
      width: round(road.width !== undefined && road.width > 0 ? Math.min(60, road.width) : WIDTH[cls]),
      level: road.level === 'unknown' ? ('ground' as const) : road.level,
    }));
  });
}

/** Land and water. `onRoof` tells which pools to leave out. */
function groundOf(raw: RawFeatures, centre: LatLon, radius: number, onRoof: (ring: readonly number[]) => boolean, making: Making): Ground[] {
  return raw.areas.flatMap((a) => {
    const cls = making === 1 ? groundClass(a.cls) : landClass(a.cls);
    const rings = cls === null ? null : outline(centre, a.rings);
    if (cls === null || rings === null || (cls === 'water' && onRoof(rings[0] ?? []))) return [];
    const cut = rings.map((ring) => (clipToCircle(simplify(ring, FINE), radius)[0] ?? []).map(round));
    const [outer, ...holes] = cut;
    if (outer === undefined || outer.length < 6) return [];
    return [{ cls, rings: [outer, ...holes.filter((h) => h.length >= 6)] }];
  });
}

/** Streets, land and water alone, to choose a spot on before the rest is read. */
export function sketchPlace(raw: RawFeatures, centre: LatLon, radius: number): Pick<PlaceFile, 'streets' | 'ground'> {
  return { streets: streetsOf(raw, centre, radius), ground: groundOf(raw, centre, radius, () => false, MAKING) };
}

/** How often a kind has a floor below ground, from so many square metres and floors on: only where there is a stair already. Those that are not here go by the rule in `src/sim/building/storeys.ts`, which every old place has. */
const CELLARS: Readonly<Partial<Record<Kind, readonly [share: number, size: number, floors: number]>>> = {
  house: [0.16, 60, 2], shop: [0.22, 70, 2], food: [0.22, 70, 2], supermarket: [0.3, 400, 2], hotel: [0.6, 300, 3], school: [0.3, 700, 2], hospital: [0.7, 500, 2], police_fire: [0.35, 200, 2], public: [0.5, 300, 2], parking: [0.4, 900, 2], station: [0.4, 600, 2], industrial: [0.2, 400, 2],
};
function cellarOf(kind: Kind, size: number, floors: number, luck: number): number {
  const facts = CELLARS[kind];
  return facts && size >= facts[1] && floors >= facts[2] && luck < facts[0] ? 1 : 0;
}

/** In farming country the map has a few fields and leaves out the rest: so much of the land it names is fields then, and no more than so much is built on. */
const [FARMED, BUILT] = [0.3, 0.03];
function isFarmland(ground: readonly Ground[], drafts: readonly Draft[], radius: number): boolean {
  const size = (cls: Ground['cls']): number => ground.reduce((sum, g) => sum + (g.cls === cls ? Math.abs(area(g.rings[0] ?? [])) : 0), 0);
  const fields = size('field');
  return fields > 0 && fields > (fields + size('green') + size('wood')) * FARMED && drafts.reduce((sum, d) => sum + d.area, 0) < Math.PI * radius * radius * BUILT;
}
/** All of a place, as a ring whose corners lie on its edge. */
const circle = (radius: number): number[] => Array.from({ length: 64 }, (_, i) => [round(Math.cos((i / 64) * Math.PI * 2) * radius), round(Math.sin((i / 64) * Math.PI * 2) * radius)]).flat();

/** Shops that nobody knows of but that are surely there, as points of the map without a name. */
function putGuessed(points: PlacePoint[], drafts: readonly Draft[], streets: readonly Street[], guess: Guess, rng: Rng): void {
  for (const { draft, trade, facts } of guessShops(drafts, streets, guess, (d) => d.realFloors ?? (d.realHeight === undefined ? guess.floors(d) : Math.max(1, Math.round(d.realHeight / 3.3))), rng)) {
    draft.shops.push({ index: points.length, facts, sort: null });
    points.push({ x: round(draft.x), z: round(draft.z), cls: facts.cls, kind: facts.kind, gives: facts.gives, trade, name: null, building: drafts.indexOf(draft) });
  }
}

/**
 * Turns loose map features into the game's own description of the place. The same input and seed always give the same
 * place. There are two ways: the first is that of all saves from before step 9 and gives the same for ever; the second
 * makes more of a map that knows little (`guess.ts`), takes apart what is stacked, and tells fields and woods from lawns.
 */
export function makePlace(raw: RawFeatures, seed: number, centre: LatLon, radius: number, making: Making = MAKING): Result<PlaceFile, 'too-few-buildings'> {
  const all = draftAll(raw, centre, radius);
  const drafts = making === 1 ? all : unstacked(all);
  if (drafts.length < (making === 1 ? FEWEST_BUILDINGS : 1)) return err('too-few-buildings');

  const roofs = createNear<Draft>(200);
  for (const d of drafts) roofs.add(d, d.x, d.z);
  const onRoof = (ring: readonly number[]): boolean => {
    if (Math.abs(area(ring)) > POOL) return false;
    const { x, z } = centroid(ring);
    return roofs.within(x, z, 400).some((d) => d.pieces.some((piece) => contains(piece, x, z)));
  };
  const streets = streetsOf(raw, centre, radius);
  const ground = groundOf(raw, centre, radius, onRoof, making);
  if (making !== 1 && isFarmland(ground, drafts, radius)) ground.unshift({ cls: 'field', rings: [circle(radius)] });

  const rng = createRng(seed);
  const points = pointsOf(raw, centre, radius, drafts, seed);
  const guess = making === 1 ? undefined : guessFrom(drafts, rng);
  settleKinds(drafts, guess);
  if (guess) {
    settleParks(drafts, ground, rng);
    guessCivic(drafts, rng);
    putGuessed(points, drafts, streets, guess, rng);
  }
  giveEssentials(drafts, new Set(points.flatMap((p): Need[] => (p.building === null && p.gives !== null ? [p.gives] : []))), rng);
  const standing = standAll(drafts, rng, guess);

  const buildings = drafts.map((d, i): Building => {
    const { height, heightFrom, floors } = standing[i] as Standing;
    const kind = d.kind ?? 'misc';
    return {
      id: d.id,
      rings: d.pieces[0] ?? [],
      parts: solids(d, height, KIND_TABLE[kind].storey),
      height,
      heightFrom,
      floors,
      basements: cellarOf(kind, d.pieces.reduce((s, p) => s + Math.abs(area(p[0] ?? [])), 0), floors.length, rng.fork('cellar', d.id).next()),
      kind,
      kindFrom: d.kindFrom,
      sort: sortFrom(d, kind),
      name: d.name,
      shops: d.shops.map((s) => s.index),
    };
  });

  return ok({
    formatVersion: making,
    centre: { lat: centre.lat, lon: centre.lon },
    radius,
    source: { name: 'overture', release: raw.release },
    buildings,
    streets,
    ground,
    points,
  });
}

/** Metres between two pins that are tried, and how much better one has to be. */
const [PIN_STEP, PIN_BETTER] = [100, 2.5];

/**
 * The nearest pin around which there is more, as far as what was read of the map reaches: tiles go further than the
 * circle. Null when there is none that is worth it.
 */
export function betterPin(raw: RawFeatures, centre: LatLon, radius: number): { centre: LatLon; buildings: number; metres: number } | null {
  const near = createNear<string>(200);
  const seen = new Set<string>();
  let [here, far] = [0, 0];
  for (const b of raw.buildings) {
    const first = b.rings[0]?.[0];
    if (!first || b.partOf !== undefined || seen.has(b.id)) continue;
    seen.add(b.id);
    const { x, z } = toMetres(centre, { lat: first[1], lon: first[0] });
    near.add(b.id, x, z);
    far = Math.max(far, Math.hypot(x, z));
    if (Math.hypot(x, z) <= radius) here++;
  }
  const enough = Math.max(FEW_BUILDINGS, here * PIN_BETTER);
  // From the inside out: the first that will do is the nearest, but for the best of its ring.
  for (let ring = PIN_STEP; ring <= far; ring += PIN_STEP) {
    let best: { x: number; z: number; n: number } | null = null;
    const steps = Math.max(8, Math.round((Math.PI * 2 * ring) / (PIN_STEP * 1.5)));
    for (let k = 0; k < steps; k++) {
      const [x, z] = [Math.cos((k / steps) * Math.PI * 2) * ring, Math.sin((k / steps) * Math.PI * 2) * ring];
      const n = near.within(x, z, radius).length;
      if (n >= enough && (best === null || n > best.n)) best = { x, z, n };
    }
    if (best) return { centre: toLatLon(centre, best.x, best.z), buildings: best.n, metres: ring };
  }
  return null;
}
