import { fillAll, partOf, runAll, type Steps } from '../../core/steps.ts';
import type { PlaceFile, Street } from '../place/shape.ts';
import { DECK, type DeckLine, deckSteps, pierHalf, piersOf } from './bridges.ts';
import { solidsOf } from './buildings.ts';
import { chartOf } from './chart.ts';
import { crossingSteps } from './ground.ts';
import { type Decks, heightAt, JOIN, joins, type Spot, STEP } from './levels.ts';
import { soundRings } from './mesh.ts';
import { boardSteps } from './boarding.ts';
import { railPierSteps } from './railMesh.ts';
import { COLUMN_ACROSS, COLUMN_ALONG, PIER_FROM, railSteps, sectionSteps, TRACK_HALF } from './rails.ts';
import { footOf, platformsOf, postsOf, rimOf } from './structures.ts';

export type { Spot } from './levels.ts';

/** Where a person can stand, in squares: on the ground, and over it on `decks`. Outside a square is half a metre, inside it is smaller. */
export interface WalkMap {
  /** Metres along the side of a square. */
  cell: number;
  originX: number;
  originZ: number;
  width: number;
  height: number;
  /** What is at the middle of each square: 0 free, 1 building, 2 water, 3 past the edge of the place, 4 rails, 5 something in the street. */
  blocked: Uint8Array;
  /**
   * Centimetres from the middle of each square to the nearest thing that blocks, less than 0 inside it, and never
   * further than `SEES`. Read between the squares it follows walls at any angle, where squares alone would be steps.
   */
  clear: Int8Array;
  /** What a metre costs somebody who looks for a way over the ground, in tenths: people keep to pavements and crossings. */
  cost: Uint8Array;
  /** The bridges that people walk on. Null when there are none. */
  decks: Decks | null;
  /** Its decks have platforms among them, which one gets to by the halls of stations: whoever stands on one stays there. */
  boarded?: true;
  /** Goes up with every change, so that whoever worked something out from the map knows to do it again. */
  version: number;
}

const CELL = 0.5;
const [BUILDING, WATER, EDGE, RAIL, THING] = [1, 2, 3, 4, 5] as const;
/** Centimetres. */
const SEES = 100;
/** A solid that begins this high leaves room to walk under. */
const HEADROOM = 2.5;
/** A way over water or rails is never narrower than this. */
const NARROWEST_WAY = 1.2;
/** Nobody passes under a deck lower than this, in centimetres, except where a street does. */
const DUCK = 190;
/** The ground around the foot of a ramp counts as deck this many squares far. */
const APRON = 3;
/** Tenths a metre. Everything else costs `EASY`. */
const EASY = 10;
const COSTS = { lane: 15, street: 25, main: 60, crossing: 12, rail: 40 } as const;
/** How far a crossing reaches along the road, in metres. */
const CROSSING = 3.4;
/** Distances are written along pieces of wall no longer than this. */
const PIECE = 4;
/** An outline is filled in with a stop after about so many squares and corners. */
const FILLED = 50_000;

const NONE: ReadonlySet<number> = new Set();

/** How far the whole of it is, as every stop says. */
type Done = { done: number; total: number };

/** Under the blocks that are `open` the ground is free. Their columns are put there with their doors: see `doorSteps`. */
export function* walkSteps(place: PlaceFile, open: ReadonlySet<number> = NONE): Steps<WalkMap> {
  const { radius } = place;
  const width = Math.ceil((radius * 2) / CELL) + 2;
  const origin = (-width * CELL) / 2;
  const total = place.buildings.length + place.streets.length;
  const clear = yield* fillAll(new Int8Array(width * width), SEES, { done: 0, total });
  const cost = yield* fillAll(new Uint8Array(width * width), EASY, { done: 0, total });
  const map: WalkMap = { cell: CELL, originX: origin, originZ: origin, width, height: width, blocked: new Uint8Array(width * width), clear, cost, decks: null, version: 0 };
  yield { done: 0, total };

  const ways = place.streets.filter((s) => s.level === 'ground' && s.cls !== 'rail');
  const bridges = (yield* partOf(deckSteps(place), { done: 0, total })).filter(({ street }) => street.cls !== 'rail');
  const tracks = yield* partOf(railSteps(place), { done: 0, total });
  // Under a viaduct one can walk, but not where it comes down to the ground.
  const lying = tracks.flatMap(({ line, raised }) => line.slice(1).flatMap((b, i) => {
    const a = line[i] as DeckLine[number];
    return !raised || Math.min(a[1], b[1]) < PIER_FROM ? [{ pts: [a[0], a[2], b[0], b[2]], width: TRACK_HALF * 2 }] : [];
  }));
  const rails: readonly Pick<Street, 'pts' | 'width'>[] = tracks.length > 0 ? lying : place.streets.filter((s) => s.level === 'ground' && s.cls === 'rail');
  const wayWidth = (s: Street): number => Math.max(NARROWEST_WAY, s.width);
  // Only what is drawn can block: broken and tiny shapes are left out in the same way.
  const areas = (cls: 'water' | 'paved'): { rings: number[][] }[] =>
    place.ground.flatMap((g) => {
      const rings = g.cls === cls ? soundRings(g.rings) : null;
      return rings ? [{ rings }] : [];
    });
  const water = areas('water');
  const paved = areas('paved');

  const wet = new Uint8Array(water.length > 0 ? width * width : 0);
  for (const { rings } of water) {
    yield* fillSteps(map, rings, { done: 0, total }, (i) => (wet[i] = 1));
  }
  const railed = new Uint8Array(rails.length > 0 ? width * width : 0);
  for (const s of rails) {
    yield { done: 0, total };
    fillStrip(map, s.pts, s.width, (i) => (railed[i] = 1));
  }
  yield { done: 0, total };
  // Whatever lies over water or rails can be walked on.
  const street = new Uint8Array(wet.length + railed.length + bridges.length > 0 ? width * width : 0);
  const pier = new Uint8Array(wet.length);
  if (street.length > 0) {
    for (let n = 0; n < ways.length; n++) {
      yield { done: n, total };
      const s = ways[n] as Street;
      fillStrip(map, s.pts, wayWidth(s), (i) => (street[i] = 1));
    }
  }
  /** The same for each of a list, with a stop after every so many. */
  const each = function* <T>(list: readonly T[], every: number, act: (item: T) => void): Steps<void> {
    for (const [n, item] of list.entries()) {
      if (n % every === every - 1) yield { done: ways.length, total };
      act(item);
    }
    yield { done: ways.length, total };
  };
  if (pier.length > 0) for (const { rings } of paved) yield* fillSteps(map, rings, { done: ways.length, total }, (i) => (pier[i] = 1));
  for (let i = 0; i < street.length; i++) {
    if (i % 50_000 === 0) yield { done: ways.length, total };
    if (street[i]) continue;
    if (railed[i]) map.blocked[i] = RAIL;
    else if (wet[i] && !pier[i]) map.blocked[i] = WATER;
  }

  const near = (list: Uint8Array, x: number, z: number): boolean => list[indexAt(map, x, z)] === 1;
  if (wet.length > 0) {
    const crossed = (x: number, z: number): boolean => near(street, x, z) || near(pier, x, z);
    for (const { rings } of water) for (const ring of rings) yield* edgeSteps(ring, { done: ways.length, total }, (a, b, c, d) => stamp(map, a, b, c, d, (x, z) => !crossed(x, z)));
    const overWater = (x: number, z: number): boolean => near(wet, x, z) && !crossed(x, z);
    yield* each(ways, 2, (s) => sides(s.pts, wayWidth(s), (a, b, c, d, nx, nz) => stamp(map, a, b, c, d, (x, z) => overWater(x + nx * 0.3, z + nz * 0.3))));
    for (const { rings } of paved) {
      for (const ring of rings) {
        yield* edgeSteps(ring, { done: ways.length, total }, (a, b, c, d) => {
          const long = Math.hypot(c - a, d - b) || 1;
          const [nx, nz] = [((d - b) / long) * 0.3, (-(c - a) / long) * 0.3];
          stamp(map, a, b, c, d, (x, z) => overWater(x + nx, z + nz) || overWater(x - nx, z - nz));
        });
      }
    }
  }
  if (railed.length > 0) {
    yield* each(rails, 1, (s) => {
      sides(s.pts, s.width, (a, b, c, d) => stamp(map, a, b, c, d, (x, z) => !near(street, x, z)));
      // Their ends and bends are round.
      for (let i = 0; i + 1 < s.pts.length; i += 2) {
        const round = CIRCLE.map((v, k) => (s.pts[i + (k % 2)] as number) + (v * s.width) / 2);
        edges(round, true, (a, b, c, d) => stamp(map, a, b, c, d, (x, z) => !near(street, x, z)));
      }
    });
    const overRail = (x: number, z: number): boolean => near(railed, x, z) && !near(street, x, z);
    yield* each(ways, 2, (s) => sides(s.pts, wayWidth(s), (a, b, c, d, nx, nz) => stamp(map, a, b, c, d, (x, z) => overRail(x + nx * 0.3, z + nz * 0.3))));
  }

  yield { done: ways.length, total };
  yield* prices(map, place, { done: ways.length, total });
  yield { done: ways.length, total };
  const flats = place.structures.flatMap((s) => (s.cls === 'deck' ? [soundRings(s.rings)] : [])).filter((rings) => rings !== null);
  const feet = bridges.length > 0 ? yield* layDecks(map, bridges, flats, street, { done: ways.length, total }) : [];
  const { decks } = map;
  yield { done: ways.length, total };

  for (let n = 0; n < place.buildings.length; n++) {
    const now = { done: place.streets.length + n, total };
    yield now;
    for (const solid of solidsOf(place.buildings[n] as PlaceFile['buildings'][number])) {
      const sound = decks || solid.base < HEADROOM ? (solid.height > solid.base ? soundRings(solid.rings) : null) : null;
      if (sound && decks) {
        // A deck goes over what is lower than it, and under what begins high above it.
        const inWay = (i: number): boolean => {
          const high = decks.high[i] ?? -1;
          return high >= 0 && solid.height * 100 > high + 20 && solid.base * 100 < high + 200;
        };
        yield* fillSteps(map, sound, now, (i) => {
          if (inWay(i)) decks.clear[i] = -SEES;
        });
        for (const ring of sound) yield* edgeSteps(ring, now, (a, b, c, d) => stamp(map, a, b, c, d, (x, z) => inWay(indexAt(map, x, z)), decks.clear));
      }
      const rings = solid.base < HEADROOM && !open.has(n) ? sound : null;
      if (!rings) continue;
      yield* fillSteps(map, rings, now, (i) => (map.blocked[i] = BUILDING));
      for (const ring of rings) yield* edgeSteps(ring, now, (a, b, c, d) => stamp(map, a, b, c, d));
    }
  }
  yield { done: total, total };
  const structures = [...place.structures, ...platformsOf(place)];
  for (const s of structures) {
    if (s.cls === 'canopy' || s.cls === 'deck') continue;
    yield { done: total, total };
    const { x, z, r } = footOf(s);
    const rings = s.cls === 'tank' || s.cls === 'plinth' ? soundRings(s.rings) : [CIRCLE.map((v, k) => (k % 2 === 0 ? x : z) + v * r)];
    if (!rings) continue;
    yield* fillSteps(map, rings, { done: total, total }, (i) => (map.blocked[i] = BUILDING));
    for (const ring of rings) yield* edgeSteps(ring, { done: total, total }, (a, b, c, d) => stamp(map, a, b, c, d));
  }

  for (let row = 0; row < width; row++) {
    if (row % 5 === 0) yield { done: total, total };
    const z = origin + (row + 0.5) * CELL;
    // Between these the edge of the place is out of sight.
    const inner = Math.sqrt(Math.max(0, (radius - SEES / 100) ** 2 - z * z));
    for (let i = row * width, x = origin + CELL / 2; i < (row + 1) * width; i++, x += CELL) {
      if (map.blocked[i] !== 0) map.clear[i] = -(map.clear[i] as number);
      if (x > -inner && x < inner) continue;
      const room = (radius - Math.hypot(x, z)) * 100;
      if (room < 0 && map.blocked[i] === 0) map.blocked[i] = EDGE;
      map.clear[i] = Math.max(-SEES, Math.min(map.clear[i] as number, Math.floor(room)));
      if (decks && (decks.high[i] as number) >= 0) decks.clear[i] = Math.max(-SEES, Math.min(decks.clear[i] as number, Math.floor(room)));
    }
  }
  if (decks) {
    yield* aprons(map, decks, feet, { done: total, total });
    // What the map puts in the middle of a road under a bridge would close the road.
    for (const { street: s, line } of bridges) {
      const [halfLong, halfWide] = pierHalf(s.width);
      for (const { x, z, dx, dz } of piersOf(line)) if (street[indexAt(map, x, z)] !== 1) block(map, { x, z, turn: Math.atan2(dz, dx), halfLong, halfWide, round: 0 });
    }
  }
  if (tracks.length > 0) {
    const sections = yield* partOf(sectionSteps(tracks), { done: total, total });
    const piers = yield* partOf(railPierSteps(place, tracks, sections), { done: total, total });
    for (const { x, z, dx, dz, columns } of piers) for (const c of columns) block(map, { x: x + dz * c, z: z - dx * c, turn: Math.atan2(dz, dx), halfLong: COLUMN_ALONG, halfWide: COLUMN_ACROSS, round: 0 });
  }
  for (const s of structures) {
    yield { done: total, total };
    // Those that stand on a deck are in nobody's way on the ground.
    for (const { x, z, half, from } of postsOf(place, s)) if (from === 0) block(map, { x, z, turn: 0, halfLong: half, halfWide: half, round: 0 });
  }
  yield* partOf(boardSteps(map, place), { done: total, total });
  return map;
}

/** What it costs to walk where cars drive. */
function* prices(map: WalkMap, place: PlaceFile, now: Done): Steps<void> {
  const { cost } = map;
  // The busiest road wins where two meet.
  let laid = 0;
  for (const cls of ['rail', 'lane', 'street', 'main'] as const) {
    for (const s of place.streets) {
      if (s.level !== 'ground' || s.cls !== cls) continue;
      if (laid++ % 5 === 4) yield now;
      fillStrip(map, s.pts, s.width, (i) => (cost[i] = COSTS[cls]));
    }
  }
  yield now;
  for (const [n, { x, z, walk: [wx, wz], long }] of (yield* partOf(crossingSteps(place), now)).entries()) {
    if (n % 100 === 99) yield now;
    const [u, v] = [long / 2 + 1, CROSSING / 2];
    const corner = (a: number, b: number): [number, number] => [x + wx * a * u - wz * b * v, z + wz * a * u + wx * b * v];
    fill(map, [[...corner(-1, -1), ...corner(1, -1), ...corner(1, 1), ...corner(-1, 1)]], (i) => (cost[i] = Math.min(cost[i] as number, COSTS.crossing)));
  }
}

/** Puts the decks of bridges over the ground, and closes the room under their ramps. Gives the squares where a deck and the ground are one. */
function* layDecks(map: WalkMap, bridges: readonly { street: Street; line: DeckLine }[], flats: readonly number[][][], street: Uint8Array, now: Done): Steps<number[]> {
  const n = map.clear.length;
  const high = yield* fillAll(new Int16Array(n), -1, now);
  const clear = yield* fillAll(new Int8Array(n), -SEES, now);
  const decks: Decks = { high, clear, cost: new Uint8Array(n) };
  map.decks = decks;
  // The wide decks that ways lead over come first: where a way goes on into one it has no side.
  for (const rings of flats) {
    yield* fillSteps(map, rings, now, (i) => {
      high[i] = DECK * 100;
      clear[i] = SEES;
      decks.cost[i] = EASY;
    });
  }
  type Piece = { a: DeckLine[number]; b: DeckLine[number]; long: number; half: number };
  const pieces: Piece[] = [];
  for (const { street: s, line } of bridges) {
    for (const [k, b] of line.slice(1).entries()) {
      yield now;
      const a = line[k] as DeckLine[number];
      const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const half = Math.max(NARROWEST_WAY, s.width) / 2;
      const price = s.cls === 'main' || s.cls === 'street' || s.cls === 'lane' ? COSTS[s.cls] : EASY;
      fillStrip(map, [a[0], a[2], b[0], b[2]], half * 2, (i) => {
        const [x, z] = [map.originX + ((i % map.width) + 0.5) * CELL, map.originZ + (Math.floor(i / map.width) + 0.5) * CELL];
        const t = long < 1e-6 ? 0 : Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[2]) * (b[2] - a[2])) / long / long));
        high[i] = Math.max(high[i] as number, Math.round((a[1] + (b[1] - a[1]) * t) * 100));
        decks.clear[i] = SEES;
        decks.cost[i] = Math.max(decks.cost[i] as number, price);
      });
      if (long >= 1e-6) pieces.push({ a, b, long, half });
    }
  }
  for (const rings of flats) {
    yield now;
    const goesOn = (x: number, z: number): boolean => (high[indexAt(map, x, z)] ?? -1) > DECK * 100 - 60;
    for (const [n, ring] of rings.entries()) for (const { ax, az, bx, bz } of rimOf(ring, n === 0 ? 1 : -1, goesOn)) write(map, ax, az, bx, bz, clear);
  }
  const under = (i: number): boolean => {
    const h = high[i] ?? -1;
    return h >= JOIN && h < DUCK && street[i] !== 1;
  };
  for (const [n, { a, b, long, half }] of pieces.entries()) {
    if (n % 3 === 0) yield now;
    const bits = Math.max(1, Math.ceil(long / CELL));
    const [nx, nz] = [(b[2] - a[2]) / long, -(b[0] - a[0]) / long];
    for (let k = 0; k < bits; k++) {
      const at = (t: number, off: number): [number, number] => [a[0] + ((b[0] - a[0]) * t) / bits + nx * off, a[2] + ((b[2] - a[2]) * t) / bits + nz * off];
      const cm = (a[1] + ((b[1] - a[1]) * (k + 0.5)) / bits) * 100;
      for (const way of [1, -1]) {
        const beyond = indexAt(map, ...at(k + 0.5, (half + 0.3) * way));
        const next = high[beyond] ?? -1;
        // Over the side of a deck there is nothing, unless another deck goes on there.
        if (cm >= JOIN && (next < 0 || Math.abs(next - cm) > 60)) write(map, ...at(k, half * way), ...at(k + 1, half * way), decks.clear);
        if (cm >= JOIN && cm < DUCK && !under(beyond) && street[indexAt(map, ...at(k + 0.5, half * way))] !== 1) write(map, ...at(k, half * way), ...at(k + 1, half * way));
      }
      const then = cm + ((b[1] - a[1]) * 100) / bits;
      // Across the ramp, where it begins to be in the way and where it is high enough to go under.
      for (const limit of [JOIN, DUCK]) {
        if (cm < limit === then < limit || street[indexAt(map, ...at(k + 1, 0))] === 1) continue;
        write(map, ...at(k + 1, -half), ...at(k + 1, half));
      }
    }
  }
  const low: number[] = [];
  for (let i = 0; i < n; i++) {
    if (i % 50_000 === 0) yield now;
    const h = high[i] as number;
    if (h < 0) continue;
    if (h < JOIN) low.push(i);
    else if (under(i) && map.blocked[i] === 0) {
      map.blocked[i] = THING;
      // Where two ramps meet, or one goes round a bend, not every side of it was written above.
      const [col, row] = [i % map.width, Math.floor(i / map.width)];
      for (let k = 1; k <= 2; k++) ring(map, col, row, k, (j, c, r) => {
        const cm = Math.floor((Math.hypot(c - col, r - row) * CELL - CELL / 2) * 100);
        if (!under(j) && cm < (map.clear[j] as number)) map.clear[j] = cm;
      });
    }
  }
  return low;
}

function* aprons(map: WalkMap, decks: Decks, low: readonly number[], now: Done): Steps<void> {
  const { high, clear, cost } = decks;
  for (const [n, i] of low.entries()) {
    if (n % 1000 === 999) yield now;
    const [col, row] = [i % map.width, Math.floor(i / map.width)];
    for (let r = Math.max(0, row - APRON); r <= Math.min(map.height - 1, row + APRON); r++) {
      for (let c = Math.max(0, col - APRON); c <= Math.min(map.width - 1, col + APRON); c++) {
        const k = r * map.width + c;
        if ((high[k] as number) >= 0) continue;
        high[k] = 0;
        clear[k] = map.clear[k] as number;
        cost[k] = map.cost[k] as number;
      }
    }
  }
  // Along the sides of a wide bridge people walk as on a pavement.
  for (let i = 0; i < high.length; i++) {
    if (i % 200_000 === 0) yield now;
    if ((high[i] as number) >= JOIN && (clear[i] as number) < SEES) cost[i] = EASY;
  }
}

export const buildWalkMap = (place: PlaceFile, open?: ReadonlySet<number>): WalkMap => runAll(walkSteps(place, open));

/** Something that stands on the ground: a box around a spot, turned, with round corners of `round` metres. */
export interface Block {
  x: number;
  z: number;
  turn: number;
  halfLong: number;
  halfWide: number;
  round: number;
}

/** Every square that a thing has to do with, and how far its middle is from the thing's side: less than 0 under it. The squares come in order. */
export function eachBeside(map: WalkMap, { x, z, turn, halfLong, halfWide, round }: Block, each: (index: number, off: number) => void): void {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const reach = SEES / 100 + Math.hypot(halfLong, halfWide) + round;
  const from = (v: number, origin: number): number => Math.max(0, Math.floor((v - reach - origin) / map.cell));
  const to = (v: number, origin: number, size: number): number => Math.min(size - 1, Math.floor((v + reach - origin) / map.cell));
  for (let row = from(z, map.originZ); row <= to(z, map.originZ, map.height); row++) {
    const dz = map.originZ + (row + 0.5) * map.cell - z;
    for (let col = from(x, map.originX); col <= to(x, map.originX, map.width); col++) {
      const dx = map.originX + (col + 0.5) * map.cell - x;
      const [u, v] = [Math.abs(dx * c + dz * s) - halfLong, Math.abs(dz * c - dx * s) - halfWide];
      const off = (u > 0 || v > 0 ? Math.hypot(Math.max(u, 0), Math.max(v, 0)) : Math.max(u, v)) - round;
      if (off < SEES / 100) each(row * map.width + col, off);
    }
  }
}

/** Puts one more thing in the way. */
export function block(map: WalkMap, thing: Block): void {
  map.version++;
  eachBeside(map, thing, (i, off) => {
    const cm = Math.max(-SEES, Math.floor(off * 100));
    if (cm < (map.clear[i] as number)) map.clear[i] = cm;
    if (off < 0 && map.blocked[i] === 0) map.blocked[i] = THING;
    const high = map.decks?.high[i] ?? -1;
    if (map.decks && high >= 0 && high < 100 && cm < (map.decks.clear[i] as number)) map.decks.clear[i] = cm;
  });
}

/** What the squares beside some things were before those were put there, for whoever takes one away again: the squares in order, and what `clear`, `blocked` and `clear` of the decks said. */
export interface Beside {
  at: Int32Array;
  clear: Int8Array;
  blocked: Uint8Array;
  deck: Int8Array;
}
export function besideOf(map: WalkMap, thing: Block): Beside {
  const at: number[] = [];
  eachBeside(map, thing, (i) => at.push(i));
  return { at: Int32Array.from(at), clear: Int8Array.from(at, (i) => map.clear[i] as number), blocked: Uint8Array.from(at, (i) => map.blocked[i] as number), deck: Int8Array.from(map.decks ? at : [], (i) => map.decks?.clear[i] as number) };
}

/** Shuts the ground within an outline, as under any building. */
export function shutGround(map: WalkMap, rings: readonly (readonly number[])[]): void {
  for (const ring of rings) for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [ax, az, bx, bz] = [ring[j], ring[j + 1], ring[i], ring[i + 1]] as [number, number, number, number];
    const long = Math.hypot(bx - ax, bz - az);
    if (long > 1e-6) block(map, { x: (ax + bx) / 2, z: (az + bz) / 2, turn: Math.atan2(bz - az, bx - ax), halfLong: long / 2, halfWide: 0.01, round: 0 });
  }
  fill(map, rings, (i) => {
    map.blocked[i] = BUILDING;
    map.clear[i] = -Math.max(1, Math.abs(map.clear[i] as number));
  });
}

/** Opens a way along a line of spots, through whatever is there, but not where `keep` says no. Its middle can be walked on. */
export function openWay(map: WalkMap, line: readonly { x: number; z: number }[], keep: (x: number, z: number) => boolean): void {
  map.version++;
  for (let n = 0; n < line.length; n++) {
    const [a, b] = [line[n] as { x: number; z: number }, line[n + 1] ?? (line[n] as { x: number; z: number })];
    around(map, a.x, a.z, b.x, b.z, WAY, (i, off) => {
      const cm = Math.floor((WAY - off) * 100);
      if (off >= WAY || (map.blocked[i] === 0 && (map.clear[i] as number) >= cm)) return;
      const [x, z] = [map.originX + ((i % map.width) + 0.5) * map.cell, map.originZ + (Math.floor(i / map.width) + 0.5) * map.cell];
      if (!keep(x, z)) return;
      map.blocked[i] = 0;
      map.clear[i] = Math.max(map.clear[i] as number, cm);
    });
  }
}

/** Half the width of a way that is opened, in metres, with the room a person needs beside their middle. */
const WAY = 0.75;

export const indexAt = (map: WalkMap, x: number, z: number): number => {
  const [col, row] = [Math.floor((x - map.originX) / map.cell), Math.floor((z - map.originZ) / map.cell)];
  return col < 0 || row < 0 || col >= map.width || row >= map.height ? -1 : row * map.width + col;
};

/** Every square whose middle is inside the outline and in none of its holes. */
export function fill(map: WalkMap, rings: readonly (readonly number[])[], mark: (index: number) => void): void {
  const [first, last] = rowsOf(map, rings);
  fillRows(map, rings, first, last, mark);
}

/** The same with a stop now and then: a sea covers half the map, and its shore has thousands of corners. */
function* fillSteps(map: WalkMap, rings: readonly (readonly number[])[], now: Done, mark: (index: number) => void): Steps<void> {
  const [first, last] = rowsOf(map, rings);
  let [corners, low, high] = [0, Infinity, -Infinity];
  for (const ring of rings) {
    corners += ring.length / 2;
    for (let i = 0; i < ring.length; i += 2) [low, high] = [Math.min(low, ring[i] as number), Math.max(high, ring[i] as number)];
  }
  // About what one row takes: every corner is asked, and every square marked.
  const each = corners + Math.min(map.width, (high - low) / map.cell);
  const rows = Math.max(1, Math.floor(FILLED / each));
  for (let row = first; row <= last; row += rows) {
    if (row > first) yield now;
    fillRows(map, rings, row, Math.min(last, row + rows - 1), mark);
  }
}

/** The first and the last row that an outline touches. */
function rowsOf(map: WalkMap, rings: readonly (readonly number[])[]): [first: number, last: number] {
  let [low, high] = [Infinity, -Infinity];
  for (const ring of rings) for (let i = 1; i < ring.length; i += 2) [low, high] = [Math.min(low, ring[i] as number), Math.max(high, ring[i] as number)];
  // A hair more than the outline: which of two neighbours has a row on their line is decided below, by the same sum for both.
  return [Math.max(0, Math.ceil((low - map.originZ) / map.cell - 0.5 - 1e-6)), Math.min(map.height - 1, Math.floor((high - map.originZ) / map.cell - 0.5 + 1e-6))];
}

function fillRows(map: WalkMap, rings: readonly (readonly number[])[], first: number, last: number, mark: (index: number) => void): void {
  const cuts: number[] = [];
  for (let row = first; row <= last; row++) {
    const z = map.originZ + (row + 0.5) * map.cell;
    cuts.length = 0;
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const [az, bz] = [ring[j + 1] as number, ring[i + 1] as number];
        if (az > z !== bz > z) cuts.push((ring[j] as number) + (((ring[i] as number) - (ring[j] as number)) * (z - az)) / (bz - az));
      }
    }
    cuts.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cuts.length; k += 2) {
      const from = Math.max(0, Math.ceil(((cuts[k] as number) - map.originX) / map.cell - 0.5));
      const to = Math.min(map.width - 1, Math.floor(((cuts[k + 1] as number) - map.originX) / map.cell - 0.5));
      for (let col = from; col <= to; col++) mark(row * map.width + col);
    }
  }
}

/** Every square whose middle is within half the width of the line. The round ends are twelve-sided. */
function fillStrip(map: WalkMap, pts: readonly number[], width: number, mark: (index: number) => void): void {
  const half = width / 2;
  for (let i = 0; i + 1 < pts.length; i += 2) {
    const [ax, az] = [pts[i] as number, pts[i + 1] as number];
    fill(map, [CIRCLE.map((v, k) => (k % 2 === 0 ? ax : az) + v * half)], mark);
    if (i + 3 >= pts.length) return;
    const [bx, bz] = [pts[i + 2] as number, pts[i + 3] as number];
    const long = Math.hypot(bx - ax, bz - az);
    if (long < 1e-6) continue;
    const [nx, nz] = [((bz - az) / long) * half, (-(bx - ax) / long) * half];
    fill(map, [[ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz]], mark);
  }
}

const CIRCLE = Array.from({ length: 12 }, (_, i) => [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)]).flat();

type Edge = (ax: number, az: number, bx: number, bz: number) => void;

/** Each stretch of a line, or of a ring with the one that closes it, in short pieces. */
function edges(pts: readonly number[], closed: boolean, each: Edge): void {
  const n = pts.length;
  for (let i = 0; i + (closed ? 1 : 3) < n; i += 2) {
    const j = (i + 2) % n;
    const [ax, az] = [pts[i] as number, pts[i + 1] as number];
    const [dx, dz] = [(pts[j] as number) - ax, (pts[j + 1] as number) - az];
    const pieces = Math.max(1, Math.ceil(Math.hypot(dx, dz) / PIECE));
    for (let k = 0; k < pieces; k++) each(ax + (dx * k) / pieces, az + (dz * k) / pieces, ax + (dx * (k + 1)) / pieces, az + (dz * (k + 1)) / pieces);
  }
}

/** The same around a ring, with a stop now and then: the shore of a sea is long. */
function* edgeSteps(ring: readonly number[], now: Done, each: Edge): Steps<void> {
  const n = ring.length;
  let done = 0;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    const side = [ring[i], ring[i + 1], ring[j], ring[j + 1]] as [number, number, number, number];
    done += 1 + Math.ceil(Math.hypot(side[2] - side[0], side[3] - side[1]) / PIECE);
    if (done > 50) {
      done = 0;
      yield now;
    }
    edges(side, false, each);
  }
}

/** Both sides of a strip along a line, each with the way out of it. */
function sides(pts: readonly number[], width: number, each: (ax: number, az: number, bx: number, bz: number, nx: number, nz: number) => void): void {
  edges(pts, false, (ax, az, bx, bz) => {
    const long = Math.hypot(bx - ax, bz - az);
    if (long < 1e-6) return;
    const [nx, nz] = [(bz - az) / long, -(bx - ax) / long];
    const half = width / 2;
    for (const way of [1, -1]) {
      const [ox, oz] = [nx * half * way, nz * half * way];
      each(ax + ox, az + oz, bx + ox, bz + oz, nx * way, nz * way);
    }
  });
}

/** Every square near a piece of a line, with how far its middle is from it. */
function around(map: WalkMap, ax: number, az: number, bx: number, bz: number, reach: number, each: (index: number, off: number) => void): void {
  const [dx, dz] = [bx - ax, bz - az];
  const long = dx * dx + dz * dz;
  const from = (low: number, origin: number): number => Math.max(0, Math.floor((low - reach - origin) / map.cell));
  const to = (high: number, origin: number, size: number): number => Math.min(size - 1, Math.floor((high + reach - origin) / map.cell));
  const [col0, col1] = [from(Math.min(ax, bx), map.originX), to(Math.max(ax, bx), map.originX, map.width)];
  const row1 = to(Math.max(az, bz), map.originZ, map.height);
  for (let row = from(Math.min(az, bz), map.originZ); row <= row1; row++) {
    const pz = map.originZ + (row + 0.5) * map.cell - az;
    for (let col = col0; col <= col1; col++) {
      const px = map.originX + (col + 0.5) * map.cell - ax;
      const t = long === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + pz * dz) / long));
      const [ox, oz] = [px - dx * t, pz - dz * t];
      each(row * map.width + col, Math.sqrt(ox * ox + oz * oz));
    }
  }
}

/** Writes how near this piece of wall is. With `keep`, only along the bits whose middle it says yes to. */
function stamp(map: WalkMap, ax: number, az: number, bx: number, bz: number, keep?: (x: number, z: number) => boolean, to: Int8Array = map.clear): void {
  if (!keep) return write(map, ax, az, bx, bz, to);
  const bits = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / map.cell));
  for (let k = 0; k < bits; k++) {
    const at = (t: number): [number, number] => [ax + ((bx - ax) * t) / bits, az + ((bz - az) * t) / bits];
    if (keep(...at(k + 0.5))) write(map, ...at(k), ...at(k + 1), to);
  }
}

export const write = (map: WalkMap, ax: number, az: number, bx: number, bz: number, to: Int8Array = map.clear): void =>
  around(map, ax, az, bx, bz, SEES / 100, (i, off) => {
    const cm = Math.floor(off * 100);
    if (cm < (to[i] as number)) to[i] = cm;
  });

/** Metres to the nearest thing that blocks, read between the four squares around. */
export function room(map: WalkMap, x: number, z: number, level: 0 | 1): number {
  const clear = level === 1 ? map.decks?.clear : map.clear;
  const u = (x - map.originX) / map.cell - 0.5;
  const v = (z - map.originZ) / map.cell - 0.5;
  const [col, row] = [Math.floor(u), Math.floor(v)];
  if (!clear || !(col >= 0 && row >= 0 && col + 1 < map.width && row + 1 < map.height)) return -1;
  const [s, t] = [u - col, v - row];
  const i = row * map.width + col;
  const { width } = map;
  const near = (clear[i] as number) * (1 - s) + (clear[i + 1] as number) * s;
  const far = (clear[i + width] as number) * (1 - s) + (clear[i + width + 1] as number) * s;
  return (near * (1 - t) + far * t) / 100;
}

/** Whether a person this wide, up to nearly a metre from middle to side, can stand here. */
export const isFree = (map: WalkMap, x: number, z: number, radius: number, level: 0 | 1 = 0): boolean => room(map, x, z, level) >= radius;

/** Shorter than any wall is thick, seen by somebody who has a width. */
const STRIDE = 0.1;
/** Metres that a deck may rise in one stride. */
const RISE = STEP / 100 / 2;

/** One stride on one level, pushed back out of walls: straight away from them, which leaves the part that goes along. */
function stride(map: WalkMap, from: Spot, dx: number, dz: number, radius: number, level: 0 | 1): Spot | null {
  let [px, pz] = [from.x + dx, from.z + dz];
  for (let tries = 0; tries < 4 && !isFree(map, px, pz, radius, level); tries++) {
    const gx = room(map, px + 0.2, pz, level) - room(map, px - 0.2, pz, level);
    const gz = room(map, px, pz + 0.2, level) - room(map, px, pz - 0.2, level);
    const steep = Math.hypot(gx, gz);
    if (steep < 1e-6) break;
    const short = radius - room(map, px, pz, level) + 0.002;
    px += (gx / steep) * short;
    pz += (gz / steep) * short;
  }
  if (!isFree(map, px, pz, radius, level)) return null;
  const to: Spot = { x: px, z: pz, level };
  return level === 1 && Math.abs(heightAt(map, to) - heightAt(map, from)) > RISE ? null : to;
}

/** Goes that way as far as it can, sliding along what blocks, up ramps and down them. Starting from a free spot it always ends on one. */
export function move(map: WalkMap, from: Spot, dx: number, dz: number, radius: number): Spot {
  const strides = Math.max(1, Math.ceil(Math.hypot(dx, dz) / STRIDE));
  const [sx, sz] = [dx / strides, dz / strides];
  let at: Spot = { x: from.x, z: from.z, level: from.level };
  const gone = (to: Spot | null): number => (to ? (to.x - at.x) * sx + (to.z - at.z) * sz : -Infinity);
  for (let n = 0; n < strides; n++) {
    let next = stride(map, at, sx, sz, radius, at.level);
    // At the foot of a ramp, whichever goes further: the ramp or the ground beside it.
    if (map.decks && joins(map, indexAt(map, at.x, at.z))) {
      const other = stride(map, at, sx, sz, radius, at.level === 0 ? 1 : 0);
      const [low, high] = at.level === 0 ? [next, other] : [other, next];
      next = gone(low) >= gone(high) - 1e-6 ? low : high;
    }
    if (!next) break;
    at = next;
  }
  return at;
}

/** Somebody who can reach this many squares, or this share of a small place, is not shut in. */
const ROOMY = 40_000;
const ROOMY_SHARE = 0.2;
/** The same on the platforms of a station. */
const PLATFORM = 200;

/**
 * The nearest spot to stand on from which there is somewhere to go. A courtyard with no way out will do only when there
 * is nothing else. Somebody over water or rails is on the deck there; otherwise `level` says whether they are.
 */
export function nearestFree(map: WalkMap, x: number, z: number, radius: number, level: 0 | 1 = 0): Spot {
  const real = Number.isFinite(x) && Number.isFinite(z);
  const reach = (map.width * map.cell) / 2 - 1.5;
  const out = real ? Math.max(1, Math.hypot(x, z) / reach) : 1;
  const [sx, sz] = real ? [x / out, z / out] : [0, 0];

  const enough = Math.min(ROOMY, (Math.PI * reach * reach * ROOMY_SHARE) / (map.cell * map.cell));
  const chart = chartOf(map);
  const roomy = (i: number, on: 0 | 1): boolean => chart.sizeAt(i, on) >= (map.boarded && on === 1 && level === 1 ? PLATFORM : enough);

  const [col, row] = [Math.floor((sx - map.originX) / map.cell), Math.floor((sz - map.originZ) / map.cell)];
  let shut: Spot | null = null;
  for (const on of level === 1 ? ([1, 0] as const) : ([0, 1] as const)) {
    if (!isFree(map, sx, sz, radius, on)) continue;
    shut ??= { x: sx, z: sz, level: on };
    for (const dr of [0, -1, 1]) for (const dc of [0, -1, 1]) if (roomy((row + dr) * map.width + col + dc, on)) return { x: sx, z: sz, level: on };
  }
  let best: { spot: Spot; off: number } | null = null;
  // Outward in square rings, until no further ring can hold a nearer spot.
  for (let k = 0; k <= map.width && (best === null || (k - 1) * map.cell < (best as { off: number }).off); k++) {
    ring(map, col, row, k, (i, c, r) => {
      if ((map.clear[i] as number) < radius * 100) return;
      const spot: Spot = { x: map.originX + (c + 0.5) * map.cell, z: map.originZ + (r + 0.5) * map.cell, level: 0 };
      const off = Math.hypot(spot.x - sx, spot.z - sz);
      if (!isFree(map, spot.x, spot.z, radius)) return;
      shut ??= spot;
      if ((best === null || off < best.off) && roomy(i, 0)) best = { spot, off };
    });
  }
  return (best as { spot: Spot } | null)?.spot ?? shut ?? { x: sx, z: sz, level: 0 };
}

/** The squares `k` away from one, as a square ring around it. */
export function ring(map: WalkMap, col: number, row: number, k: number, each: (index: number, col: number, row: number) => void): void {
  for (let r = Math.max(0, row - k); r <= Math.min(map.height - 1, row + k); r++) {
    const step = r === row - k || r === row + k ? 1 : Math.max(1, 2 * k);
    for (let c = col - k; c <= col + k; c += step) if (c >= 0 && c < map.width) each(r * map.width + c, c, r);
  }
}
