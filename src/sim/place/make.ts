import { type Kind, KIND_TABLE } from '../../content/kinds.ts';
import { areaUse, buildingHint, buildingSort, coverClass, fenceKind, groundClass, landClass, landKind, NO_BUILDING, placeFacts, placeSort, roofKind, spotKind, streetClass, type StreetClass, streetUse, streetWidth } from '../../content/overtureKinds.ts';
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
import { layParks } from './parks.ts';
import { withStations } from './stations.ts';
import { TRAM_WIDTH } from '../city/runs.ts';
import { type Land, placedBy } from './placed.ts';
import type { RawFeatures } from './raw.ts';
import type { Building, Fence, Ground, MapSpot, Need, PlaceFile, PlacePoint, Street } from './shape.ts';
import { knownByParts, layOf, sortOut, TOO_LOW, verdictOf, withoutBlades } from './standing.ts';

/** The first way of making a place wanted so many. */
const FEWEST_BUILDINGS = 30;
/** With fewer than this the player is told that there is little here. */
export const FEW_BUILDINGS = 30;
/** The ways there are to make a place. A place in a save keeps the one it was made by, and is never made again. */
export type Making = 1 | 2 | 3 | 4 | 5;
const MAKING: Making = 5;
/** Shops the map is less sure of than this are dropped. */
const SURE = 0.75;
/** Two pieces that share more than this of the smaller are two copies of one. */
const SAME = 0.9;
/** A roof pool, not a lake. */
const POOL = 2000;
/** Bends smaller than this do not show, and take room in the save. */
const FINE = 0.2;
const HIGHEST = 900;
/** No building has more floors below ground than this: the game has nothing to put there. */
const DEEPEST = 2;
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
      ...(first.byMachine && { byMachine: true }),
      ...(first.height !== undefined && first.height < TOO_LOW && parts.length === 0 && { thin: Math.max(0.2, first.height) }),
      below: first.below,
      roof: roofKind(first.roof),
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
    const least = Math.min(...parts.map((p) => p.height));
    const body = raised.length > 0 ? Math.min(...raised) : Math.min(height, d.ownHeight ?? (d.bodyFloors === undefined ? least : Math.min(least, d.bodyFloors * storey)));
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

const says = (d: Draft): boolean => d.name !== null || buildingHint(d.subtype, d.cls) !== null;

/** For each outline that has others in it, which, by their places in the list. */
function stacks(drafts: readonly Draft[]): Map<number, number[]> {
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
  return inside;
}

/** Puts a building into the one that it stands in: a tower becomes a part of it, and a low one is a room. */
function putInto(outer: Draft, d: Draft): void {
  const low = outer.ownHeight ?? outer.realHeight;
  if (d.realHeight === undefined || low === undefined || d.realHeight < low + RISES) return;
  outer.parts.push(...d.pieces.map((rings) => ({ rings, base: 0, height: d.realHeight, floors: undefined })));
  outer.realHeight = Math.max(outer.realHeight ?? 0, d.realHeight);
  outer.realFloors = undefined;
}

/** The buildings without those that the map puts into another one. Of a roof without a name over real buildings those stay. */
function unstacked(drafts: Draft[]): Draft[] {
  const gone = new Set<number>();
  for (const [k, list] of stacks(drafts)) {
    const outer = drafts[k] as Draft;
    const inner = list.map((i) => drafts[i] as Draft);
    // A roof that nobody named only shelters what stands under it, however small that is.
    const shelter = outer.cls === 'roof' && outer.name === null;
    if ((!says(outer) || outer.cls === 'roof') && inner.some(says) && (shelter || inner.reduce((sum, d) => sum + d.area, 0) > outer.area * FILLS)) {
      gone.add(k);
      continue;
    }
    for (const i of list) {
      gone.add(i);
      putInto(outer, drafts[i] as Draft);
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

function streetsOf(raw: RawFeatures, centre: LatLon, radius: number, making: Making): Street[] {
  return raw.roads.flatMap((road) => {
    const cls = streetClass(road.cls, road.subtype);
    const line = simplify(flatten(centre, road.pts, false), FINE);
    const use = making < 3 ? null : road.bare ? ('bare' as const) : streetUse(road.use);
    const usual = making < 3 ? null : streetWidth(road.cls, use, road.oneWay !== undefined);
    return lineInCircle(line, radius).map((pts) => ({
      pts: pts.map(round),
      cls,
      width: round(making > 3 && road.cls === 'tram' ? TRAM_WIDTH : road.width !== undefined && road.width > 0 ? Math.min(60, road.width) : (usual ?? WIDTH[cls])),
      level: road.level === 'unknown' ? ('ground' as const) : road.level,
      use,
      oneWay: making < 3 ? 0 : (road.oneWay ?? 0),
      tier: making < 3 || road.level !== 'bridge' ? 0 : Math.max(0, road.tier ?? 0),
    }));
  });
}

/** Small things that the map knows the spot of, and what bars a way. */
function spotsOf(raw: RawFeatures, centre: LatLon, radius: number): MapSpot[] {
  return (raw.things ?? []).flatMap((t) => {
    const cls = spotKind(t.cls, t.kind);
    const at = toMetres(centre, t);
    return cls === null || Math.hypot(at.x, at.z) > radius ? [] : [{ x: round(at.x), z: round(at.z), cls }];
  });
}
const fencesOf = (raw: RawFeatures, centre: LatLon, radius: number): Fence[] =>
  (raw.barriers ?? []).flatMap((b) => lineInCircle(simplify(flatten(centre, b.pts, false), FINE), radius).map((pts) => ({ pts: pts.map(round), cls: fenceKind(b.cls) })));

/** The ways of the map to say that something is a bridge. */
const isBridge = (cls: string): boolean => /^(bridge|viaduct|trestle|aqueduct|movable|covered|cantilever)$/.test(cls);
/** Areas of the map as rings in metres. */
const areasOf = (raw: RawFeatures, centre: LatLon, wanted: (a: RawFeatures['areas'][number]) => boolean): { cls: string; rings: number[][] }[] =>
  raw.areas.flatMap((a) => {
    const rings = wanted(a) ? outline(centre, a.rings) : null;
    return rings ? [{ cls: a.cls, rings }] : [];
  });
function landsOf(raw: RawFeatures, centre: LatLon): Land[] {
  return areasOf(raw, centre, (a) => landKind(a.cls) !== null).map(({ cls, rings }) => ({ hint: landKind(cls) as Land['hint'], rings }));
}

/** Land and water. `onRoof` tells which pools to leave out. */
function groundOf(raw: RawFeatures, centre: LatLon, radius: number, onRoof: (ring: readonly number[]) => boolean, making: Making): Ground[] {
  // What is only seen from space lies under all that somebody has drawn.
  const areas = making < 3 ? raw.areas : raw.areas.toSorted((a, b) => Number(b.cls.startsWith('cover-')) - Number(a.cls.startsWith('cover-')));
  return areas.flatMap((a) => {
    const use = making < 3 ? null : areaUse(a.cls, a.kind);
    // A car park in a building or below ground is no ground.
    if (making > 2 && a.cls === 'parking' && use === null) return [];
    const cls = making === 1 ? groundClass(a.cls) : making === 2 ? landClass(a.cls) : (coverClass(a.cls) ?? landClass(a.cls) ?? (use === 'site' || use === 'sand' ? 'paved' : null));
    const rings = cls === null ? null : outline(centre, a.rings);
    if (cls === null || rings === null || (cls === 'water' && onRoof(rings[0] ?? []))) return [];
    const cut = rings.map((ring) => (clipToCircle(simplify(ring, FINE), radius)[0] ?? []).map(round));
    const [outer, ...holes] = cut;
    if (outer === undefined || outer.length < 6) return [];
    return [{ cls, rings: [outer, ...holes.filter((h) => h.length >= 6)], use }];
  });
}

/** Streets, land and water alone, to choose a spot on before the rest is read. */
export function sketchPlace(raw: RawFeatures, centre: LatLon, radius: number): Pick<PlaceFile, 'streets' | 'ground'> {
  return { streets: streetsOf(raw, centre, radius, MAKING), ground: groundOf(raw, centre, radius, () => false, MAKING) };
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

/** A map without what nobody drew: the land's cover as it is seen from space. */
const mappedBy = (raw: RawFeatures): RawFeatures => ({ ...raw, areas: raw.areas.filter((a) => !a.cls.startsWith('cover-')) });

/** Metres that a roof is over what stands under it, at least; how high a floor is there, about; and from which height of its own a roof has room for a house of one floor. */
const [CLEAR, UNDER_ROOF, ROOMY] = [0.5, 4, 5.5];
/** How high a roof on posts is over the buildings under it. Undefined when the map does not say enough for both to stand: then the buildings do. */
function roofOver(roof: Draft, under: readonly Draft[]): number | undefined {
  const tops = under.map((d) => d.realHeight ?? (d.realFloors === undefined ? undefined : d.realFloors * UNDER_ROOF));
  const most = Math.max(...tops.map((t) => t ?? ROOMY - CLEAR));
  if (roof.realHeight !== undefined) return roof.realHeight >= most + CLEAR ? roof.realHeight : undefined;
  return tops.includes(undefined) ? undefined : most + CLEAR * 3;
}

/**
 * Takes out what is no building, and out of what is left what is stacked. Whoever has a shop in it stays, so the points are
 * asked first, and once more for those that are left. What stands in an outline that is no building is not lost with it.
 */
function standing(raw: RawFeatures, centre: LatLon, radius: number, drafts: readonly Draft[], streets: readonly Street[], seed: number): ReturnType<typeof sortOut> {
  const all = drafts.map((d) => knownByParts(withoutBlades(d)));
  // Of two outlines around a shop it is in the smaller: a roof over a station sells nothing.
  pointsOf(raw, centre, radius, all.toSorted((a, b) => a.area - b.area), seed);
  const lay = layOf(streets, groundOf(mappedBy(raw), centre, radius, () => false, 3), areasOf(raw, centre, (a) => isBridge(a.cls)).map((a) => a.rings), all);
  const verdicts = new Map(all.map((d) => [d, verdictOf(d, lay)]));
  const gone = new Set<number>();
  for (const [k, list] of stacks(all)) {
    const outer = all[k] as Draft;
    const inner = list.map((i) => all[i] as Draft);
    const own = verdicts.get(outer);
    if (own && own !== 'drawn' && NO_BUILDING.has(outer.cls ?? '')) {
      // Under a roof everything stands that is a building by itself.
      const real = inner.filter((d) => verdicts.get(d) === null);
      list.forEach((i) => verdicts.get(all[i] as Draft) !== null && gone.add(i));
      if (real.length === 0) continue;
      const top = roofOver(outer, real);
      if (top === undefined) gone.add(k);
      else verdicts.set(outer, { ...own, base: own.base + top - own.height, height: top });
      if (top !== undefined) for (const d of real) if (d.realHeight === undefined && d.realFloors === undefined) d.low = true;
      continue;
    }
    if (!says(outer) && inner.some(says) && inner.reduce((sum, d) => sum + d.area, 0) > outer.area * FILLS) {
      gone.add(k);
      continue;
    }
    // A tree of steel is several outlines, one in the other: what it is shows when they are put together.
    for (const d of inner) putInto(outer, d);
    verdicts.set(outer, verdictOf(outer, lay));
    const now = verdicts.get(outer) ?? null;
    const slim = now !== null && now !== 'drawn' && (now.cls === 'mast' || now.cls === 'tower');
    list.forEach((i) => {
      const d = all[i] as Draft;
      const stays = verdicts.get(d) === null ? !slim || says(d) || d.shops.length > 0 : now !== 'drawn' && now?.cls === 'plinth';
      if (now === null || !stays) gone.add(i);
    });
  }
  const { buildings, structures, gone: none } = sortOut(all.filter((_, i) => !gone.has(i)), verdicts, lay);
  for (const d of all) d.shops = [];
  const cut = structures.map((s) => ({ ...s, base: round(s.base), height: round(s.height) }));
  return { buildings, structures: cut, gone: none };
}

/** What of a map's outlines is no building, and what it is instead: for whoever wants to look at all of them. */
export function takenOut(raw: RawFeatures, seed: number, centre: LatLon, radius: number): ReturnType<typeof sortOut>['gone'] {
  return standing(raw, centre, radius, draftAll(raw, centre, radius), streetsOf(raw, centre, radius, MAKING), seed).gone;
}

/**
 * Turns loose map features into the game's own description of the place. The same input and seed always give the same
 * place. There are four ways: the first is that of all saves from before step 9, and it and the second give the same
 * for ever; the second makes more of a map that knows little (`guess.ts`), takes apart what is stacked, and tells fields
 * and woods from lawns; the third, of step 10, knows more of the map: what is no building (`standing.ts`), what the land
 * says of a building (`placed.ts`), and what streets, ground and small things are; the fourth has stations that can be
 * boarded (`stations.ts`).
 */
export function makePlace(raw: RawFeatures, seed: number, centre: LatLon, radius: number, making: Making = MAKING): Result<PlaceFile, 'too-few-buildings'> {
  const all = draftAll(raw, centre, radius);
  const streets = streetsOf(raw, centre, radius, making);
  const { buildings: drafts, structures }: Pick<ReturnType<typeof sortOut>, 'buildings' | 'structures'> = making < 3 ? { buildings: making === 1 ? all : unstacked(all), structures: [] } : standing(raw, centre, radius, all, streets, seed);
  if (drafts.length < (making === 1 ? FEWEST_BUILDINGS : 1)) return err('too-few-buildings');

  const roofs = createNear<Draft>(200);
  for (const d of drafts) roofs.add(d, d.x, d.z);
  const onRoof = (ring: readonly number[]): boolean => {
    if (Math.abs(area(ring)) > POOL) return false;
    const { x, z } = centroid(ring);
    return roofs.within(x, z, 400).some((d) => d.pieces.some((piece) => contains(piece, x, z)));
  };
  const ground = groundOf(raw, centre, radius, onRoof, making);
  if (making !== 1 && isFarmland(ground, drafts, radius)) ground.unshift({ cls: 'field', rings: [circle(radius)], use: null });

  const rng = createRng(seed);
  const points = pointsOf(raw, centre, radius, drafts, seed);
  const guess = making === 1 ? undefined : guessFrom(drafts, rng);
  settleKinds(drafts, guess, making < 3 ? undefined : placedBy(drafts, landsOf(raw, centre), areasOf(raw, centre, (a) => a.cls === 'parking' && a.kind === 'multi-storey').map((a) => a.rings), rng));
  if (guess) {
    // What is only seen from space to be green is no park.
    settleParks(drafts, making < 3 ? ground : groundOf(mappedBy(raw), centre, radius, onRoof, making), rng);
    guessCivic(drafts, rng);
    putGuessed(points, drafts, streets, guess, rng);
  }
  giveEssentials(drafts, new Set(points.flatMap((p): Need[] => (p.building === null && p.gives !== null ? [p.gives] : []))), rng);
  const stands = standAll(drafts, rng, guess);

  /** Floors below ground that the map knows of. */
  const below = (d: Draft): number => (making < 3 ? 0 : Math.min(DEEPEST, Math.max(0, Math.round(d.below ?? 0))));
  const buildings = drafts.map((d, i): Building => {
    const { height, heightFrom, floors } = stands[i] as Standing;
    const kind = d.kind ?? 'misc';
    return {
      id: d.id,
      rings: d.pieces[0] ?? [],
      parts: solids(d, height, KIND_TABLE[kind].storey),
      height,
      heightFrom,
      floors,
      basements: below(d) || cellarOf(kind, d.pieces.reduce((s, p) => s + Math.abs(area(p[0] ?? [])), 0), floors.length, rng.fork('cellar', d.id).next()),
      kind,
      kindFrom: d.kindFrom,
      sort: sortFrom(d, kind),
      name: d.name,
      shops: d.shops.map((s) => s.index),
      roof: making < 3 ? null : (d.roof ?? null),
    };
  });

  const spots = making < 3 ? [] : spotsOf(raw, centre, radius);
  if (making > 2) {
    const laid = layParks({ streets, ground, structures, buildings, radius, stands: [...points.filter((p) => p.cls === 'tree'), ...spots] }, rng.fork('parks'));
    streets.push(...laid.streets);
    ground.push(...laid.ground);
    structures.push(...laid.structures);
    spots.push(...laid.spots);
  }

  const made: PlaceFile = {
    formatVersion: making,
    centre: { lat: centre.lat, lon: centre.lon },
    radius,
    source: { name: 'overture', release: raw.release },
    buildings,
    streets,
    ground,
    points,
    structures,
    spots,
    fences: making < 3 ? [] : fencesOf(raw, centre, radius),
  };
  return ok(making < 4 ? made : withStations(made));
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
