import { type SurfaceId, tileIndex } from '../../content/surfaces.ts';
import { type Colour, shade } from '../../core/colour.ts';
import { area, centroid, contains } from '../../core/poly.ts';
import { hash32 } from '../../core/rng.ts';
import { partOf, runAll, type Steps } from '../../core/steps.ts';
import type { Ground, PlaceFile, Street } from '../place/shape.ts';
import { DECK, type DeckLine, deckSteps, pierHalf, piersOf } from './bridges.ts';
import { type Junction, junctionSteps } from './junctions.ts';
import { lanesEach } from './lanes.ts';
import { type LandUse, landSteps } from './landUse.ts';
import { countrySteps } from './country.ts';
import { drawBanks, drawFlat, drawInStreets, drawPiers } from './railMesh.ts';
import { railSteps, sectionSteps } from './rails.ts';
import { drawBays, drawDrives, drawWays } from './carMarks.ts';
import { type CarPlan, NO_CARS } from './cars.ts';
import { drawGroundUse, edging, isForSomething } from './groundUses.ts';
import { drawPosts, drawStations } from './stationMesh.ts';
import { drawPlatform, drawStructure, platformsOf } from './structures.ts';
import { type Brush, fillArea, fillRings, MeshBuilder, type MeshData, plain, type Point, soundRings, SURFACE, TILE_METRES } from './mesh.ts';
import { inset } from './roofs.ts';

/**
 * Everything flat. The layers lie a few centimetres apart and cross each other at every junction, so they are meant
 * to be painted in order, later triangles over earlier ones, and not sorted by depth.
 */
export interface GroundMeshes {
  /** The land, with green on it. */
  ground: MeshData;
  /** Paved squares, then pavements and their kerbs, then roads, then crossings. */
  streets: MeshData;
  /** The water's surface and its banks. It lies below the land. */
  water: MeshData;
  /** The outline of the water at ground level: where the land is left open. */
  waterMask: MeshData;
  bridges: MeshData;
  /** Where the land is lawn and where it is paved. */
  land: LandUse;
}

/** How far the ground goes on past the place. */
export const SKIRT = 300;
const LOW = -0.3;
const GREEN = 0.02;
const ROAD = 0.04;
export const PAVEMENT = 0.15;
export const PAVEMENT_WIDTH = 2;
export const KERB = 0.15;
const DECK_THICK = 0.6;
const RAILING = 1.1;
const RAILING_THICK = 0.2;
const SIDES = 96;
/** The darker water along a bank is this wide. */
const SHALLOWS = 1;

const CROSSING = 3;
const CROSSING_BACK = 2;
/** Two crossings nearer than this, in metres, are one. */
const CROSSING_APART = 5;
/** A path that meets a road at a smaller angle runs along it. */
const CROSSING_ANGLE = Math.sin((35 * Math.PI) / 180);

const WHITE: Colour = [255, 255, 255];
const t = tileIndex;
/** Lines on the road, as the shader reads them. */
const MARKS = { none: 0, street: 1, main: 2 } as const;
/** In places made since step 10 a road's lines say its lanes: how many there are in all, whether they go both ways, and whether it has lines at its edges. */
const LANES = { from: 16, both: 32, edges: 64 } as const;
const marksOf = (place: PlaceFile, s: Street): number => {
  if (place.formatVersion < 3) return s.cls === 'main' ? MARKS.main : s.cls === 'street' && s.width >= 6 ? MARKS.street : MARKS.none;
  if (s.cls !== 'main' && s.cls !== 'street') return MARKS.none;
  const [each, both] = [lanesEach(s), s.oneWay === 0];
  // Where there is one lane there is nothing to part.
  if (s.cls === 'street' && ((!both && each === 1) || s.width < 6)) return MARKS.none;
  return LANES.from + each * (both ? 2 : 1) + (both ? LANES.both : 0) + (s.cls === 'main' ? LANES.edges : 0);
};

/** Tiles that take turns: mostly the first, some of the second, few of the third. */
const field = (a: SurfaceId, b: SurfaceId, c: SurfaceId, tint: Colour = WHITE, kind: number = SURFACE.field): Brush => ({ ...plain(t(a), tint), tiles: [t(a), t(b), t(c), 0], more: [0, 0, kind, 0] });
const FIELDS: Record<string, Brush> = {
  green: field('grass-a', 'grass-b', 'grass-c'),
  slabs: field('paved-a', 'paved-a', 'paved-a'),
  bricks: field('paved-b', 'paved-b', 'paved-b'),
  railway: field('ballast', 'ballast', 'ballast'),
  wood: field('grass-c', 'grass-a', 'grass-c', [196, 200, 184]),
  site: field('earth', 'earth', 'earth', [222, 214, 206]),
  sand: field('earth', 'earth', 'earth', [255, 246, 222]),
};
/** What grows on farmland, by turns: rows of green, grain, bare earth and meadow. */
const CROPS: readonly Brush[] = [plain(t('field-rows')), plain(t('field-grain')), plain(t('field-rows'), [236, 244, 214]), plain(t('earth'), [226, 214, 204]), plain(t('field-grain'), [244, 238, 216]), FIELDS.green as Brush];
/** Metres of stone around a pond. */
const POND_EDGE = 0.5;
/** Metres around a farm where nothing is sown. */
const YARD = 8;
/** Metres: how large a parcel is, along the longest side of a field and across it, and the grass between two. */
const [PARCEL_LONG, PARCEL_WIDE, BALK] = [210, 130, 1.6];
/** The land is lawn or yard: the shader asks the map of land use. */
const LAND: Brush = { ...plain(t('grass-a')), tiles: [t('grass-a'), t('grass-b'), t('yard-a'), t('yard-b')], more: [t('grass-c'), t('earth'), SURFACE.land, 0] };
const WATER: Brush = { ...plain(t('water-a')), tiles: [t('water-a'), t('water-b'), 0, 0], more: [0, 0, SURFACE.water, 0] };

const SURFACES_OF: Record<Street['cls'], readonly [SurfaceId, SurfaceId, SurfaceId]> = {
  main: ['asphalt-a', 'asphalt-b', 'asphalt-c'],
  street: ['asphalt-a', 'asphalt-b', 'asphalt-c'],
  lane: ['asphalt-a', 'asphalt-b', 'asphalt-c'],
  footpath: ['path', 'path', 'path'],
  steps: ['steps', 'steps', 'steps'],
  rail: ['rail', 'rail', 'rail'],
};
const TINTS: Partial<Record<Street['cls'], Colour>> = { lane: [255, 253, 250], street: [246, 246, 248], main: [236, 237, 242] };

/** A strip whose pattern runs along it. */
function road([a, b, c]: readonly [SurfaceId, SurfaceId, SurfaceId], width: number, marks: number, tint: Colour = WHITE): Brush {
  return { ...plain(t(a), tint), tiles: [t(a), t(b), t(c), t('asphalt-centre')], more: [t('asphalt-edge'), 0, SURFACE.road, 0], facts: [width, marks, 0, 0] };
}

/** Lower ones are painted first. */
const ORDER: readonly Street['cls'][] = ['footpath', 'steps', 'rail', 'lane', 'street', 'main'];

/** `cars` says where they may stand: that is painted. */
export function* groundSteps(place: PlaceFile, cars: CarPlan = NO_CARS): Steps<GroundMeshes> {
  const meshes = { ground: new MeshBuilder(), streets: new MeshBuilder(), water: new MeshBuilder(), waterMask: new MeshBuilder(), bridges: new MeshBuilder() };
  const { streets } = meshes;
  const total = place.ground.length + place.streets.length;
  let done = 0;
  const { radius } = place;
  land(meshes.ground, radius + SKIRT);
  const houses = place.ground.some((g) => g.cls === 'field') ? place.buildings.map((b) => centroid(b.rings[0] ?? [])) : [];
  for (const [n, piece] of place.ground.entries()) {
    yield { done: done++, total };
    layArea(meshes, piece, radius, n, houses);
  }
  const junctions = yield* partOf(junctionSteps(place), { done, total });
  yield { done, total };
  const crossings = yield* partOf(crossingSteps(place), { done, total });
  const bare = yield* bareStretches(place, junctions, crossings, { done, total });
  const tracks = yield* partOf(railSteps(place), { done, total });
  const sections = yield* partOf(sectionSteps(tracks), { done, total });
  const own = tracks.length > 0;
  const level = ORDER.map((cls) => (cls === 'rail' && own ? [] : place.streets.flatMap((s, i) => (s.cls === cls && s.level === 'ground' ? [{ s, i }] : []))));
  const country = yield* partOf(countrySteps(place), { done, total });
  yield { done, total };
  const kerbed = level.flat().filter(({ s }) => (s.cls === 'main' || s.cls === 'street') && !country.has(s));

  const slabs = (s: Street): Brush => road(['pavement-a', 'pavement-b', 'pavement-b'], s.width + PAVEMENT_WIDTH * 2, MARKS.none);
  /** The same for each of them, with a stop now and then. */
  const each = function* <T>(list: readonly T[], act: (item: T) => void, every = 5): Steps<void> {
    for (const [n, item] of list.entries()) {
      if (n % every === every - 1) yield { done, total };
      act(item);
    }
    yield { done, total };
  };
  yield* each(kerbed, ({ s }) => joints(streets, line(s, PAVEMENT), s.width + PAVEMENT_WIDTH * 2, plain(t('pavement-a'))));
  yield* each(kerbed, ({ s }) => strip(streets, line(s, PAVEMENT), s.width + PAVEMENT_WIDTH * 2, slabs(s)));
  const dead = deadEnds(junctions);
  yield* each(kerbed, ({ s, i }) => kerbs(streets, line(s, PAVEMENT), s.width / 2, dead.has(`${i} 0`), dead.has(`${i} 1`)));
  yield* partOf(drawDrives(streets, cars, ROAD), { done, total });
  yield* partOf(drawFlat(streets, tracks, sections), { done, total });
  // Within a class first the round ends and bends, then the strips, so that no end is painted over a neighbour's lines.
  for (const same of level) {
    yield* each(same, ({ s }) => joints(streets, line(s, ROAD), s.width, plain(t(SURFACES_OF[s.cls][0]), TINTS[s.cls])));
    for (const { s, i } of same) {
      if (done++ % 5 === 0) yield { done, total };
      const marks = marksOf(place, s);
      strip(streets, line(s, ROAD), s.width, road(SURFACES_OF[s.cls], s.width, marks, TINTS[s.cls]), marks === MARKS.none ? [] : bare.get(i));
    }
  }
  if (place.formatVersion >= 3) yield* partOf(drawWays(streets, place, country, bare, ROAD), { done, total });
  yield* partOf(drawBays(streets, cars, ROAD), { done, total });
  for (const c of crossings) zebra(streets, c);
  yield* partOf(drawInStreets(streets, place, tracks), { done, total });
  yield { done, total };
  const lines = yield* partOf(deckSteps(place), { done, total });
  yield* partOf(drawBanks(meshes.bridges, tracks, sections), { done, total });
  yield* partOf(drawPiers(meshes.bridges, place, tracks, sections), { done, total });
  yield { done, total };
  const decks = place.structures.filter((s) => s.cls === 'deck');
  const onDeck = (x: number, z: number): boolean => decks.some((s) => contains(s.rings, x, z));
  yield* each(lines, (bridge) => deck(meshes.bridges, bridge.line, bridge.street, place.formatVersion < 3 ? null : marksOf(place, bridge.street), lines, onDeck), 1);
  yield* each(place.structures, (s) => drawStructure(meshes.bridges, place, s, (x, z) => onAnother(x, DECK, z, null, lines) || onDeck(x, z)), 4);
  yield* each(platformsOf(place), (s) => drawPlatform(meshes.bridges, place, s), 1);
  yield* partOf(drawStations(meshes.bridges, place), { done, total });
  drawPosts(meshes.bridges, place);
  const { ground, water, waterMask, bridges } = meshes;
  const green = yield* partOf(landSteps(place, radius + SKIRT), { done, total });
  yield { done, total };
  const fields = ground.done();
  yield { done, total };
  const roads = streets.done();
  yield { done, total };
  return { ground: fields, streets: roads, water: water.done(), waterMask: waterMask.done(), bridges: bridges.done(), land: green };
}

export const buildGround = (place: PlaceFile, cars: CarPlan = NO_CARS): GroundMeshes => runAll(groundSteps(place, cars));

function land(mesh: MeshBuilder, r: number): void {
  mesh.brush = LAND;
  const middle = mesh.corner(0, 0, 0, 0, 1, 0);
  for (let i = 0; i <= SIDES; i++) {
    const a = (i * 2 * Math.PI) / SIDES;
    const at = mesh.corner(r * Math.cos(a), 0, r * Math.sin(a), 0, 1, 0);
    if (i > 0) mesh.level(middle, at - 1, at);
  }
}

function layArea(to: Record<'ground' | 'streets' | 'water' | 'waterMask', MeshBuilder>, piece: Ground, radius: number, number: number, houses: readonly { x: number; z: number }[]): void {
  const { rings, cls, use } = piece;
  if (isForSomething(piece)) return drawGroundUse(to.streets, piece, GREEN);
  const sound = soundRings(rings);
  const filled = sound && fillArea(sound, radius);
  if (!sound || !filled) return;
  // Shapes were cut in a circle around the place. From that cut, water and green go on, out into the haze.
  const onRim = (ax: number, az: number, bx: number, bz: number): boolean => Math.min(Math.hypot(ax, az), Math.hypot(bx, bz)) > radius * 0.999;
  const lay = (mesh: MeshBuilder, y: number, brush: Brush, goesOn = true): void => {
    mesh.brush = brush;
    mesh.flat(filled.rings, filled.triangles, y);
    if (!goesOn) return;
    const out = (radius + SKIRT) / radius;
    const outer = filled.rings[0] as number[];
    for (let i = 0; i < outer.length; i += 2) {
      const k = (i + 2) % outer.length;
      const [ax, az, bx, bz] = [outer[i] as number, outer[i + 1] as number, outer[k] as number, outer[k + 1] as number];
      if (!onRim(ax, az, bx, bz)) continue;
      const [a, b, c, d] = [[ax, az], [bx, bz], [bx * out, bz * out], [ax * out, az * out]].map(([x, z]) => mesh.corner(x as number, y, z as number, 0, 1, 0)) as [number, number, number, number];
      mesh.level(a, b, c);
      mesh.level(a, c, d);
    }
  };
  if (cls === 'water') {
    lay(to.water, LOW, WATER);
    // Darker along the bank, where it lies in the shade.
    to.water.brush = { ...WATER, tint: [176, 184, 190] };
    sound.forEach((ring, r) => {
      const inner = inset(ring, r === 0 ? SHALLOWS : -SHALLOWS);
      for (let i = 0; i < ring.length; i += 2) {
        const k = (i + 2) % ring.length;
        if (onRim(ring[i] as number, ring[i + 1] as number, ring[k] as number, ring[k + 1] as number)) continue;
        const [a, b, c, d] = [[ring, i], [ring, k], [inner, k], [inner, i]].map(([list, at]) => to.water.corner((list as number[])[at as number] as number, LOW, (list as number[])[(at as number) + 1] as number, 0, 1, 0)) as [number, number, number, number];
        to.water.level(a, b, c);
        to.water.level(a, c, d);
      }
    });
    to.water.brush = plain(t('deck'), [190, 186, 180]);
    to.water.walls(sound, LOW, 0, true, onRim);
    lay(to.waterMask, 0, WATER);
    if (use === 'pond') edging(to.streets, sound[0] as number[], POND_EDGE, GREEN);
  } else if (cls === 'green' || cls === 'wood') lay(to.ground, GREEN, FIELDS[cls] as Brush);
  else if (cls === 'field') {
    lay(to.ground, GREEN, FIELDS.green as Brush);
    parcels(to.ground, sound, number, houses);
  }
  else if (use === 'site' || use === 'sand') lay(to.streets, GREEN, FIELDS[use] as Brush, false);
  // Railway land is as bare as a paved square. Small squares are sometimes laid in brick.
  else lay(to.streets, GREEN, FIELDS[cls === 'rail' ? 'railway' : use !== 'platform' && Math.abs(area(sound[0] as number[])) < 3000 && hash32('paving', number) % 3 === 0 ? 'bricks' : 'slabs'] as Brush, false);
}

/** The part of a ring that lies on one side of a line: where `x * nx + z * nz` is at least `from`. */
function cutAt(ring: readonly number[], nx: number, nz: number, from: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < ring.length; i += 2) {
    const k = (i + 2) % ring.length;
    const [ax, az, bx, bz] = [ring[i], ring[i + 1], ring[k], ring[k + 1]] as [number, number, number, number];
    const [a, b] = [ax * nx + az * nz - from, bx * nx + bz * nz - from];
    if (a >= 0) out.push(ax, az);
    if (a >= 0 !== b >= 0) out.push(ax + ((bx - ax) * a) / (a - b), az + ((bz - az) * a) / (a - b));
  }
  return out;
}

/** Farmland in parcels along its longest side, each with its own crop. */
function parcels(mesh: MeshBuilder, rings: readonly number[][], number: number, houses: readonly { x: number; z: number }[]): void {
  const outer = rings[0] as number[];
  let [long, turn] = [0, 0];
  for (let i = 0; i < outer.length; i += 2) {
    const k = (i + 2) % outer.length;
    const [dx, dz] = [(outer[k] as number) - (outer[i] as number), (outer[k + 1] as number) - (outer[i + 1] as number)];
    if (Math.hypot(dx, dz) > long) [long, turn] = [Math.hypot(dx, dz), Math.atan2(dz, dx)];
  }
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const [us, vs] = [outer.flatMap((x, i) => (i % 2 === 0 ? [x * c + (outer[i + 1] as number) * s] : [])), outer.flatMap((x, i) => (i % 2 === 0 ? [(outer[i + 1] as number) * c - x * s] : []))];
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  const [nu, nv] = [Math.max(1, Math.round((u1 - u0) / PARCEL_LONG)), Math.max(1, Math.round((v1 - v0) / PARCEL_WIDE))];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const [ua, ub] = [u0 + ((u1 - u0) * i) / nu + BALK, u0 + ((u1 - u0) * (i + 1)) / nu - BALK];
    const [va, vb] = [v0 + ((v1 - v0) * j) / nv + BALK, v0 + ((v1 - v0) * (j + 1)) / nv - BALK];
    const own = rings.map((ring) => cutAt(cutAt(cutAt(cutAt(ring, c, s, ua), -c, -s, -ub), -s, c, va), s, -c, -vb));
    // Around a farm the grass is left.
    if (houses.some(({ x, z }) => { const [u, v] = [x * c + z * s, z * c - x * s]; return u > ua - YARD && u < ub + YARD && v > va - YARD && v < vb + YARD; })) continue;
    const sound = soundRings(own);
    const triangles = sound && fillRings(sound);
    if (!sound || !triangles) continue;
    const luck = hash32('crop', number, i, j);
    mesh.brush = CROPS[luck % CROPS.length] as Brush;
    // Rows go along the field, or across it.
    mesh.flat(sound, triangles, GREEN, 1, turn + (luck % 7 === 0 ? Math.PI / 2 : 0));
  }
}

/** A street's own line at one height, without repeated points. */
function line({ pts }: Street, y: number): DeckLine {
  const out: DeckLine = [];
  for (let i = 0; i + 1 < pts.length; i += 2) {
    const [x, z] = [pts[i] as number, pts[i + 1] as number];
    const last = out.at(-1);
    if (!last || Math.hypot(last[0] - x, last[2] - z) > 1e-3) out.push([x, y, z]);
  }
  return out;
}

export type Stretch = readonly [from: number, to: number];

/** For each road with lines on it, the stretches where there are none because others cross, in metres along it. */
function* bareStretches(place: PlaceFile, junctions: readonly Junction[], crossings: readonly Crossing[], now: { done: number; total: number }): Steps<Map<number, Stretch[]>> {
  const bare = new Map<number, Stretch[]>();
  for (const [n, { x, z, arms }] of junctions.entries()) {
    if (n % 300 === 299) yield now;
    const real = arms.filter((a) => place.streets[a.street]?.cls !== 'lane');
    if (real.length < 3) continue;
    const seen = new Set<number>();
    for (const { street, at } of real) {
      if (seen.has(street)) continue;
      seen.add(street);
      const s = place.streets[street] as Street;
      const others = real.filter((a) => a.street !== street).map((a) => (place.streets[a.street] as Street).width);
      const reach = Math.max(s.width, ...others) / 2 + 0.6;
      let along = 0;
      for (let k = 0; k < at; k++) along += Math.hypot((s.pts[k * 2 + 2] as number) - (s.pts[k * 2] as number), (s.pts[k * 2 + 3] as number) - (s.pts[k * 2 + 1] as number));
      along += Math.hypot(x - (s.pts[at * 2] as number), z - (s.pts[at * 2 + 1] as number));
      bare.set(street, [...(bare.get(street) ?? []), [along - reach, along + reach]]);
    }
  }
  // Lines stop short of a crossing.
  const roads = place.streets.flatMap((s, i) => (s.level === 'ground' && (s.cls === 'main' || s.cls === 'street') ? [{ s, i }] : []));
  for (const [n, { s, i }] of roads.entries()) {
    if (n % 20 === 0) yield now;
    let along = 0;
    for (const p of pairs(s.pts)) {
      for (const c of crossings) {
        const t0 = (c.x - p.ax) * p.dx + (c.z - p.az) * p.dz;
        const off = Math.abs((c.x - p.ax) * p.dz - (c.z - p.az) * p.dx);
        if (off > 1 || t0 < 0 || t0 > p.long) continue;
        const slant = Math.abs(c.walk[0] * p.dx + c.walk[1] * p.dz) * 2;
        bare.set(i, [...(bare.get(i) ?? []), [along + t0 - 3 - slant, along + t0 + 3 + slant]]);
      }
      along += p.long;
    }
  }
  return bare;
}

/** The straight pieces of a strip along a line. Its pattern counts tiles across from the right side and along from the start. */
function strip(mesh: MeshBuilder, pts: DeckLine, width: number, brush: Brush, bare: readonly Stretch[] = []): void {
  const half = width / 2;
  const without: Brush = { ...brush, facts: [brush.facts[0], MARKS.none, 0, 0] };
  let walked = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay, az] = pts[i] as DeckLine[number];
    const [bx, by, bz] = pts[i + 1] as DeckLine[number];
    const long = Math.hypot(bx - ax, bz - az);
    const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
    const slope = (by - ay) / long;
    const up = 1 / Math.hypot(1, slope);
    const side = (s: number, way: number): number => {
      const [x, y, z] = [ax + dx * s, ay + slope * s, az + dz * s];
      return mesh.corner(x - dz * half * way, y, z + dx * half * way, -slope * dx * up, up, -slope * dz * up, (half + half * way) / TILE_METRES, (walked + s) / TILE_METRES);
    };
    const stops = [0, ...bare.flat().map((s) => s - walked).filter((s) => s > 0.05 && s < long - 0.05), long].sort((p, q) => p - q);
    for (let k = 0; k + 1 < stops.length; k++) {
      const [from, to] = [stops[k] as number, stops[k + 1] as number];
      const middle = walked + (from + to) / 2;
      mesh.brush = bare.some(([p, q]) => middle > p && middle < q) ? without : brush;
      const [a, b, c, d] = [side(from, 1), side(to, 1), side(to, -1), side(from, -1)];
      mesh.level(a, b, c);
      mesh.level(a, c, d);
    }
    walked += long;
  }
}

/** What fills the outside of the bends of a strip and, unless `open`, rounds off its ends. */
function joints(mesh: MeshBuilder, pts: DeckLine, width: number, brush: Brush, open = false): void {
  if (pts.length < 2) return;
  mesh.brush = brush;
  const half = width / 2;
  const angles = pts.slice(1).map((b, i) => Math.atan2(b[2] - (pts[i] as DeckLine[number])[2], b[0] - (pts[i] as DeckLine[number])[0]));
  const last = pts.length - 1;
  for (let i = 1; i < last; i++) {
    const turn = wrap((angles[i] as number) - (angles[i - 1] as number));
    // The gap is on the outside of the bend, a quarter turn from the way in.
    if (Math.abs(turn) * half > 0.02) fan(mesh, pts[i] as DeckLine[number], (angles[i - 1] as number) - Math.sign(turn) * (Math.PI / 2), turn, half, true);
  }
  if (open) return;
  fan(mesh, pts[0] as DeckLine[number], (angles[0] as number) + Math.PI / 2, Math.PI, half);
  fan(mesh, pts[last] as DeckLine[number], (angles[last - 1] as number) - Math.PI / 2, Math.PI, half);
}

const wrap = (angle: number): number => {
  const a = angle % (2 * Math.PI);
  return a > Math.PI ? a - 2 * Math.PI : a <= -Math.PI ? a + 2 * Math.PI : a;
};

/**
 * A piece of a disc around a point, from one angle on by `turn`. Its corners are all on the rim. With `through` it
 * starts from the far side of the disc, so that it reaches over the middle however small the turn is.
 */
function fan(mesh: MeshBuilder, [x, y, z]: DeckLine[number], from: number, turn: number, r: number, through = false): void {
  const steps = Math.max(1, Math.ceil((Math.abs(turn) / Math.PI) * (r > 1.5 ? 8 : 4)));
  const rim = (angle: number): number => mesh.corner(x + r * Math.cos(angle), y, z + r * Math.sin(angle), 0, 1, 0);
  const first = through ? rim(from + Math.PI) : rim(from);
  let before = through ? rim(from) : -1;
  for (let i = 1; i <= steps; i++) {
    const next = rim(from + (turn * i) / steps);
    if (before >= 0) mesh.level(first, before, next);
    before = next;
  }
}

/** The ends of roads where nothing goes on, as "street 0" for the first point and "street 1" for the last. */
function deadEnds(junctions: readonly Junction[]): Set<string> {
  return new Set(junctions.flatMap(({ arms }) => (arms.length === 1 && arms[0] ? [`${arms[0].street} ${arms[0].step === 1 ? 0 : 1}`] : [])));
}

/** The stones between road and pavement: their faces to the road, and their tops. Roads painted later leave them out of junctions. */
function kerbs(mesh: MeshBuilder, pts: DeckLine, half: number, roundStart: boolean, roundEnd: boolean): void {
  if (pts.length < 2) return;
  const way = (i: number): [number, number] => {
    const [a, b] = [pts[Math.max(0, Math.min(pts.length - 2, i))] as Point, pts[Math.max(1, Math.min(pts.length - 1, i + 1))] as Point];
    const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
    return [(b[0] - a[0]) / long, (b[2] - a[2]) / long];
  };
  /** The line moved to one side. At a bend it is the corner of the two moved pieces. */
  const beside = (off: number): [number, number][] =>
    pts.map(([x, , z], i) => {
      const [p, q] = [way(i - 1), way(i)];
      const [sx, sz] = [-p[1] - q[1], p[0] + q[0]];
      const size = Math.hypot(sx, sz);
      if (size < 0.2) return [x - q[1] * off, z + q[0] * off];
      const reach = Math.min(2, 2 / size) * off;
      return [x + (sx / size) * reach, z + (sz / size) * reach];
    });
  const stones = (inner: readonly [number, number][], outer: readonly [number, number][]): void => {
    let walked = 0;
    for (let i = 0; i + 1 < inner.length; i++) {
      const [a, b, c, d] = [inner[i], inner[i + 1], outer[i + 1], outer[i]] as [[number, number], [number, number], [number, number], [number, number]];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (long < 1e-3) continue;
      const [v0, v1] = [walked / TILE_METRES, (walked + long) / TILE_METRES];
      mesh.brush = plain(t('kerb'));
      mesh.face([[a[0], PAVEMENT, a[1]], [b[0], PAVEMENT, b[1]], [c[0], PAVEMENT, c[1]], [d[0], PAVEMENT, d[1]]], [0, 1, 0], (_, k) => [k < 2 ? 0.02 : 0.07, k === 1 || k === 2 ? v1 : v0]);
      mesh.brush = plain(t('kerb'), [170, 168, 170]);
      mesh.face([[a[0], ROAD, a[1]], [b[0], ROAD, b[1]], [b[0], PAVEMENT, b[1]], [a[0], PAVEMENT, a[1]]], [a[0] - d[0], 0, a[1] - d[1]], (_, k) => [k < 2 ? 0.02 : 0.055, k === 1 || k === 2 ? v1 : v0]);
      walked += long;
    }
  };
  for (const side of [1, -1]) stones(beside(half * side), beside((half + KERB) * side));
  const round = (at: Point, from: number): void => {
    const arc = (r: number): [number, number][] => Array.from({ length: 9 }, (_, i) => [at[0] + r * Math.cos(from + (i * Math.PI) / 8), at[2] + r * Math.sin(from + (i * Math.PI) / 8)]);
    stones(arc(half), arc(half + KERB));
  };
  const [first, last] = [way(0), way(pts.length - 1)];
  if (roundStart) round(pts[0] as Point, Math.atan2(first[1], first[0]) + Math.PI / 2);
  if (roundEnd) round(pts[pts.length - 1] as Point, Math.atan2(last[1], last[0]) - Math.PI / 2);
}

/** A place to cross: its middle, the way people walk over it, the way of the road, and how far it is from kerb to kerb along the walk. */
export interface Crossing {
  x: number;
  z: number;
  walk: readonly [number, number];
  road: readonly [number, number];
  long: number;
}

/** Where the map has a footpath over a road, and where a street ends at a main road. */
export const crossingsOf = (place: PlaceFile): readonly Crossing[] => runAll(crossingSteps(place));

const knownCrossings = new WeakMap<PlaceFile, readonly Crossing[]>();

/** The same in steps, worked out once for a place. */
export function* crossingSteps(place: PlaceFile): Steps<readonly Crossing[]> {
  const found = knownCrossings.get(place) ?? (yield* findCrossings(place, yield* junctionSteps(place)));
  knownCrossings.set(place, found);
  return found;
}

function* findCrossings(place: PlaceFile, junctions: readonly Junction[]): Steps<Crossing[]> {
  const total = place.streets.length;
  const found: Crossing[] = [];
  const add = (c: Crossing): void => {
    const near = found.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < CROSSING_APART && Math.abs(o.walk[0] * c.walk[0] + o.walk[1] * c.walk[1]) > 0.7);
    if (!near) found.push(c);
  };
  const roads = place.streets.filter((s) => s.level === 'ground' && (s.cls === 'main' || s.cls === 'street'));
  const paths = place.streets.filter((s) => s.level === 'ground' && s.cls === 'footpath');
  const pieces = roads.flatMap((s) => pairs(s.pts).map((p) => ({ ...p, width: s.width })));
  for (const [n, path] of paths.entries()) {
    if (n % 5 === 4) yield { done: total, total };
    for (const f of pairs(path.pts)) {
      for (const r of pieces) {
        if (Math.max(f.ax, f.bx) < Math.min(r.ax, r.bx) || Math.min(f.ax, f.bx) > Math.max(r.ax, r.bx) || Math.max(f.az, f.bz) < Math.min(r.az, r.bz) || Math.min(f.az, f.bz) > Math.max(r.az, r.bz)) continue;
        const across = f.dx * r.dz - f.dz * r.dx;
        if (Math.abs(across) < CROSSING_ANGLE) continue;
        const along = ((r.ax - f.ax) * r.dz - (r.az - f.az) * r.dx) / across;
        const onRoad = ((r.ax - f.ax) * f.dz - (r.az - f.az) * f.dx) / across;
        if (along < 0 || along > f.long || onRoad < 0 || onRoad > r.long) continue;
        add({ x: f.ax + f.dx * along, z: f.az + f.dz * along, walk: [f.dx, f.dz], road: [r.dx, r.dz], long: r.width / Math.abs(across) });
      }
    }
  }
  for (const [n, { x, z, arms }] of junctions.entries()) {
    if (n % 100 === 99) yield { done: total, total };
    const mains = arms.filter((a) => place.streets[a.street]?.cls === 'main');
    for (const arm of arms) {
      const s = place.streets[arm.street] as Street;
      const ends = arms.filter((a) => a.street === arm.street).length === 1;
      if (s.cls === 'lane' || !ends) continue;
      // It ends at a main road that passes by, or at one that is cut here into two.
      const past = mains.filter((m) => m.street !== arm.street && Math.abs(m.dx * arm.dx + m.dz * arm.dz) < 0.8);
      if (past.length < 2 || (s.cls === 'main' && arms.some((a) => a !== arm && a.dx * arm.dx + a.dz * arm.dz < -0.8))) continue;
      const back = Math.max(...past.map((m) => (place.streets[m.street] as Street).width)) / 2 + CROSSING_BACK + CROSSING / 2;
      const next = s.pts.slice(arm.step === 1 ? arm.at * 2 + 2 : arm.at * 2 - 2).slice(0, 2) as [number, number];
      if (Math.hypot(next[0] - x, next[1] - z) < back + CROSSING / 2) continue;
      add({ x: x + arm.dx * back, z: z + arm.dz * back, walk: [-arm.dz, arm.dx], road: [arm.dx, arm.dz], long: s.width });
    }
  }
  return found;
}

function pairs(pts: readonly number[]): { ax: number; az: number; bx: number; bz: number; dx: number; dz: number; long: number }[] {
  const out = [];
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const [ax, az, bx, bz] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]] as [number, number, number, number];
    const long = Math.hypot(bx - ax, bz - az);
    if (long > 1e-3) out.push({ ax, az, bx, bz, dx: (bx - ax) / long, dz: (bz - az) / long, long });
  }
  return out;
}

function zebra(mesh: MeshBuilder, { x, z, walk, road: way, long }: Crossing): void {
  mesh.brush = plain(t('zebra'));
  const corner = (s: number, r: number): number => mesh.corner(x + walk[0] * s + way[0] * r, ROAD, z + walk[1] * s + way[1] * r, 0, 1, 0, (s + long / 2) / TILE_METRES, r / TILE_METRES);
  const [a, b, c, d] = [corner(-long / 2, -CROSSING / 2), corner(long / 2, -CROSSING / 2), corner(long / 2, CROSSING / 2), corner(-long / 2, CROSSING / 2)];
  mesh.level(a, b, c);
  mesh.level(a, c, d);
}

/** Whether a spot lies on another deck of about the same height, where a railing would bar the way. */
function onAnother(x: number, y: number, z: number, own: Street | null, all: readonly { street: Street; line: DeckLine }[]): boolean {
  return all.some(({ street, line: pts }) => {
    if (street === own) return false;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay, az] = pts[i] as DeckLine[number];
      const [bx, by, bz] = pts[i + 1] as DeckLine[number];
      const long = (bx - ax) ** 2 + (bz - az) ** 2;
      const s = long === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long));
      if (Math.hypot(ax + (bx - ax) * s - x, az + (bz - az) * s - z) < street.width / 2 - 0.05 && Math.abs(ay + (by - ay) * s - y) < 1.5) return true;
    }
    return false;
  });
}

/** Railings are cut into pieces about this long where another deck may join. */
const RAILING_PIECE = 4;

/** A raised deck with its sides, railings, underside and piers. */
function deck(mesh: MeshBuilder, pts: DeckLine, street: Street, own: number | null, all: readonly { street: Street; line: DeckLine }[], onDeck: (x: number, z: number) => boolean): void {
  const { cls, width } = street;
  const half = width / 2;
  const under = (y: number): number => Math.max(0, y - DECK_THICK);
  joints(mesh, pts, width, plain(t(SURFACES_OF[cls][0]), TINTS[cls]), true);
  const marks = own ?? (cls === 'main' ? MARKS.main : cls === 'street' ? MARKS.street : MARKS.none);
  strip(mesh, pts, width, road(SURFACES_OF[cls], width, marks, TINTS[cls]));
  const concrete = plain(t('deck'), [236, 234, 232]);
  const rail = plain(t('render'), [205, 206, 208]);
  pts.slice(1).forEach((b, i) => {
    const a = pts[i] as DeckLine[number];
    const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const [dx, dz] = [(b[0] - a[0]) / long, (b[2] - a[2]) / long];
    const edge = ([x, , z]: readonly [number, number, number], way: number, off = half): [number, number] => [x - dz * off * way, z + dx * off * way];
    const [la, lb, ra, rb] = [edge(a, -1), edge(b, -1), edge(a, 1), edge(b, 1)];
    mesh.brush = concrete;
    mesh.wall(...la, ...lb, [under(a[1]), under(b[1])], [a[1], b[1]]);
    mesh.wall(...rb, ...ra, [under(b[1]), under(a[1])], [b[1], a[1]]);
    if (i === 0 && a[1] > 0) mesh.wall(...ra, ...la, under(a[1]), a[1]);
    if (i === pts.length - 2 && b[1] > 0) mesh.wall(...lb, ...rb, under(b[1]), b[1]);
    if (under(a[1]) > 0 || under(b[1]) > 0) {
      const slope = (under(b[1]) - under(a[1])) / long;
      const down = 1 / Math.hypot(1, slope);
      const low = ([x, z]: [number, number], y: number): number => mesh.corner(x, under(y), z, slope * dx * down, -down, slope * dz * down);
      const [p, q, r, s] = [low(la, a[1]), low(lb, b[1]), low(rb, b[1]), low(ra, a[1])];
      mesh.level(p, q, r, -1);
      mesh.level(p, r, s, -1);
    }
    // A ramp has railings from where a fall would hurt.
    mesh.brush = rail;
    const pieces = Math.max(1, Math.round(long / RAILING_PIECE));
    for (const way of [-1, 1]) {
      const at = (n: number): Point => [a[0] + ((b[0] - a[0]) * n) / pieces, a[1] + ((b[1] - a[1]) * n) / pieces, a[2] + ((b[2] - a[2]) * n) / pieces];
      const open = (n: number): boolean => {
        const middle = at(n + 0.5);
        if (middle[1] > DECK - 0.5 && onDeck(...edge(middle, way))) return true;
        return middle[1] < 0.4 || onAnother(...([edge(middle, way)[0], middle[1], edge(middle, way)[1]] as [number, number, number]), street, all);
      };
      for (let n = 0; n < pieces; n++) {
        if (open(n)) continue;
        let last = n;
        while (last + 1 < pieces && !open(last + 1)) last++;
        railing(mesh, at(n), at(last + 1), (p, off) => edge(p, way, half - off), [-dz * way, dx * way]);
        n = last;
      }
    }
  });
  mesh.brush = concrete;
  for (const { x, z, dx, dz, y } of piersOf(pts)) pier(mesh, x, z, dx, dz, pierHalf(width), under(y));
}

function railing(mesh: MeshBuilder, a: Point, b: Point, edge: (p: Point, off: number) => [number, number], out: readonly [number, number]): void {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const spot = (p: Point, off: number, up: number): Point => {
    const [x, z] = edge(p, off);
    return [x, p[1] + up, z];
  };
  const uv = (p: Point, i: number): [number, number] => [i === 1 || i === 2 ? long / TILE_METRES : 0, -p[1] / TILE_METRES];
  mesh.face([spot(a, 0, 0), spot(b, 0, 0), spot(b, 0, RAILING), spot(a, 0, RAILING)], [out[0], 0, out[1]], uv);
  mesh.face([spot(a, RAILING_THICK, 0), spot(b, RAILING_THICK, 0), spot(b, RAILING_THICK, RAILING), spot(a, RAILING_THICK, RAILING)], [-out[0], 0, -out[1]], uv);
  mesh.face([spot(a, 0, RAILING), spot(b, 0, RAILING), spot(b, RAILING_THICK, RAILING), spot(a, RAILING_THICK, RAILING)], [0, 1, 0], (_, i) => [i === 1 || i === 2 ? long / TILE_METRES : 0, i < 2 ? 0 : 0.06]);
}

function pier(mesh: MeshBuilder, x: number, z: number, dx: number, dz: number, [along, across]: readonly [number, number], top: number): void {
  const corner = (u: number, v: number): [number, number] => [x + dx * along * u - dz * across * v, z + dz * along * u + dx * across * v];
  const ring = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  mesh.brush = { ...mesh.brush, tint: shade([236, 234, 232], 0.9) };
  ring.forEach((a, i) => mesh.wall(...a, ...(ring[(i + 1) % 4] as [number, number]), 0, top));
}
