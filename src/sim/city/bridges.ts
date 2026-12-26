import { contains } from '../../core/poly.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import type { PlaceFile, Street } from '../place/shape.ts';
import { aroundOf, aroundSteps } from './around.ts';

/** How high a deck stands above the ground, in metres. */
export const DECK = 5;
/** A ramp to the full height is this long. A bridge too short for two of them stays lower: no ramp is steeper than 1 in 8. */
const RAMP = 40;
/** A bridge that ends this near another one joins it. */
const JOIN = 0.5;
/** Bridges cut off by the edge of the place do not come down there. */
const RIM = 0.5;

/** A deck stands on a pier every so many metres, wherever it is higher than this. */
const PIER_EVERY = 20;
const PIER_FROM = 2;
export interface Pier {
  x: number;
  z: number;
  /** One metre along the deck, and the deck's height there. */
  dx: number;
  dz: number;
  y: number;
}

/** What a deck stands on. */
export function piersOf(line: DeckLine): Pier[] {
  const piers: Pier[] = [];
  let walked = PIER_EVERY / 2;
  line.slice(1).forEach((b, i) => {
    const a = line[i] as DeckLine[number];
    const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const [dx, dz] = [(b[0] - a[0]) / long, (b[2] - a[2]) / long];
    for (; walked < long; walked += PIER_EVERY) {
      const y = a[1] + ((b[1] - a[1]) * walked) / long;
      if (y > PIER_FROM) piers.push({ x: a[0] + dx * walked, z: a[2] + dz * walked, dx, dz, y });
    }
    walked -= long;
  });
  return piers;
}

/** Half of a pier along the deck, and across it. */
export const pierHalf = (width: number): [along: number, across: number] => [0.5, Math.max(0.5, width / 4)];

/** The line of a deck: x, y and z of each point, with a point wherever the slope changes. */
export type DeckLine = [x: number, y: number, z: number][];

interface Stretch {
  a: number;
  b: number;
  long: number;
}

/**
 * The bridges of a place with their heights. The map cuts one bridge into many pieces, so pieces that meet are one:
 * it comes down only where nothing goes on. Raised rail never comes down.
 */
export const deckLines = (place: PlaceFile): readonly { street: Street; line: DeckLine }[] => runAll(deckSteps(place));

const known = new WeakMap<PlaceFile, readonly { street: Street; line: DeckLine }[]>();

/** The same in steps, worked out once for a place. */
export function* deckSteps(place: PlaceFile): Steps<readonly { street: Street; line: DeckLine }[]> {
  const found = known.get(place) ?? (yield* findDecks(place));
  known.set(place, found);
  return found;
}

function* findDecks(place: PlaceFile): Steps<{ street: Street; line: DeckLine }[]> {
  const streets = place.streets.filter((s) => s.level === 'bridge');
  // Places that know more of their railways have these from `rails.ts`.
  const rails = streets.filter((s) => s.cls === 'rail' && place.formatVersion < 3).map((street) => ({ street, line: points(street).map(([x, z]): [number, number, number] => [x, DECK, z]) }));
  const roads = streets.filter((s) => s.cls !== 'rail');

  const nodes = new Map<string, number>();
  const at: [number, number][] = [];
  const nodeOf = (x: number, z: number): number => {
    const key = `${Math.round(x * 10)},${Math.round(z * 10)}`;
    const node = nodes.get(key) ?? at.push([x, z]) - 1;
    nodes.set(key, node);
    return node;
  };
  const stretches = (yield* joinEnds(roads.map(points))).map((pts) => {
    return pts.slice(1).flatMap(([x, z], i): Stretch[] => {
      const [px, pz] = pts[i] as [number, number];
      const [a, b] = [nodeOf(px, pz), nodeOf(x, z)];
      const [ax, az] = at[a] as [number, number];
      const [bx, bz] = at[b] as [number, number];
      return a === b ? [] : [{ a, b, long: Math.hypot(bx - ax, bz - az) }];
    });
  });
  const all = stretches.flat();

  /** How many stretches meet at each point, and how far it is along the bridge to where it touches the ground. */
  const meet = at.map(() => 0);
  for (const { a, b } of all) {
    meet[a] = (meet[a] as number) + 1;
    meet[b] = (meet[b] as number) + 1;
  }
  // One that ends on a wide deck has arrived.
  const decks = place.structures.filter((s) => s.cls === 'deck');
  const far = at.map(([x, z], i) => (meet[i] === 1 && Math.hypot(x, z) < place.radius - RIM && !decks.some((s) => contains(s.rings, x, z)) ? 0 : Infinity));
  if (place.formatVersion > 2) yield* keepIndoors(place, all, at, far);
  settle(all, (s) => {
    const [a, b] = [far[s.a] as number, far[s.b] as number];
    far[s.a] = Math.min(a, b + s.long);
    far[s.b] = Math.min(b, a + s.long);
    return far[s.a] !== a || far[s.b] !== b;
  });
  const lines = roads.map((street, i): { street: Street; line: DeckLine } => {
    const line: DeckLine = [];
    for (const { a, b, long } of stretches[i] ?? []) {
      const [ax, az] = at[a] as [number, number];
      const [bx, bz] = at[b] as [number, number];
      const [fa, fb] = [far[a] as number, far[b] as number];
      const height = (s: number): number => DECK * Math.min(1, Math.min(fa + s, fb + long - s) / RAMP);
      const bends = [(fb - fa + long) / 2, RAMP - fa, long - (RAMP - fb)]
        .filter((s) => s > 0.01 && s < long - 0.01)
        .sort((p, q) => p - q)
        .filter((s, k, sorted) => k === 0 || s - (sorted[k - 1] as number) > 0.01);
      if (line.length === 0) line.push([ax, height(0), az]);
      for (const s of bends) line.push([ax + ((bx - ax) * s) / long, height(s), az + ((bz - az) * s) / long]);
      line.push([bx, height(long), bz]);
    }
    return { street, line };
  });
  return [...lines, ...rails].filter(({ line }) => line.length > 1);
}

/** Metres beyond the end of a bridge in which a wall is looked for. */
const AT_WALL = [0, 0.8, 1.6];
/**
 * A footbridge that ends at a building goes into it on its upper floor, and does not come down before the wall: as long
 * as there is another end where people get up.
 */
function* keepIndoors(place: PlaceFile, all: readonly Stretch[], at: readonly (readonly [number, number])[], far: number[]): Steps<void> {
  yield* aroundSteps(place);
  const around = aroundOf(place);
  const piece = at.map((_, i) => i);
  const root = (i: number): number => {
    let r = i;
    while (piece[r] !== r) r = piece[r] as number;
    piece[i] = r;
    return r;
  };
  const beyond = new Map<number, [number, number]>();
  for (const { a, b, long } of all) {
    piece[root(a)] = root(b);
    const [ax, az, bx, bz] = [...(at[a] as [number, number]), ...(at[b] as [number, number])];
    beyond.set(a, [(ax - bx) / long, (az - bz) / long]);
    beyond.set(b, [(bx - ax) / long, (bz - az) / long]);
  }
  const ends = far.flatMap((f, i) => (f === 0 ? [i] : []));
  const isIndoors = (i: number): boolean => {
    const [[x, z], [dx, dz]] = [at[i] as [number, number], beyond.get(i) ?? [0, 0]];
    return AT_WALL.some((off) => around.roofAt(x + dx * off, z + dz * off, -1, DECK) > DECK + 1.5);
  };
  const indoors = new Set(ends.filter(isIndoors));
  const open = new Set(ends.filter((i) => !indoors.has(i)).map(root));
  for (const i of indoors) if (open.has(root(i))) far[i] = Infinity;
}

/**
 * The map often ends one bridge on the side of another without marking the spot on that one. Here every such end gets
 * a point on the other line, and moves onto it.
 */
function* joinEnds(lines: [number, number][][]): Steps<[number, number][][]> {
  for (const [n, line] of lines.entries()) {
    if (n % 10 === 9) yield { done: 0, total: 1 };
    for (const at of line.length > 1 ? [0, line.length - 1] : []) {
      const [x, z] = line[at] as [number, number];
      let best: { other: number; after: number; spot: [number, number]; off: number } | null = null;
      for (let other = 0; other < lines.length; other++) {
        const pts = lines[other] as [number, number][];
        if (other === n) continue;
        for (let i = 0; i + 1 < pts.length; i++) {
          const [ax, az] = pts[i] as [number, number];
          const [bx, bz] = pts[i + 1] as [number, number];
          // Most are nowhere near.
          if (x < Math.min(ax, bx) - JOIN || x > Math.max(ax, bx) + JOIN || z < Math.min(az, bz) - JOIN || z > Math.max(az, bz) + JOIN) continue;
          const long = Math.hypot(bx - ax, bz - az);
          const along = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long;
          // Near a point that is already there, that point is the joint.
          const s = along < JOIN ? 0 : along > long - JOIN ? long : along;
          const spot: [number, number] = s === 0 ? [ax, az] : s === long ? [bx, bz] : [ax + ((bx - ax) * s) / long, az + ((bz - az) * s) / long];
          const off = Math.hypot(spot[0] - x, spot[1] - z);
          if (off <= JOIN && (best === null || off < best.off)) best = { other, after: s === 0 || s === long ? -1 : i, spot, off };
        }
      }
      if (best === null) continue;
      line[at] = best.spot;
      if (best.after >= 0) lines[best.other]?.splice(best.after + 1, 0, [...best.spot]);
    }
  }
  return lines;
}

/** Goes over the stretches until none has anything left to change. */
function settle(all: readonly Stretch[], change: (s: Stretch) => boolean): void {
  for (let again = true, left = all.length + 1; again && left > 0; left--) {
    again = false;
    for (const s of all) again = change(s) || again;
  }
}

/** The points of a street, without repeats. */
function points({ pts }: Street): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < pts.length; i += 2) {
    const [x, z] = [pts[i] as number, pts[i + 1] as number];
    const last = out.at(-1);
    if (!last || Math.hypot(last[0] - x, last[1] - z) > 0.15) out.push([x, z]);
  }
  return out;
}
