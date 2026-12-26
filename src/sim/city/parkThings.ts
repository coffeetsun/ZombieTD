import type { PropKind } from '../../content/props.ts';
import type { SpotKind } from '../../content/mapped.ts';
import { area, centroid, contains, distanceToRing } from '../../core/poly.ts';
import type { Rng } from '../../core/rng.ts';
import type { Steps } from '../../core/steps.ts';
import type { Ground, PlaceFile, Street } from '../place/shape.ts';
import type { Around } from './around.ts';
import { courtsOn, lieOf, type Rect, spotIn } from './courts.ts';
import type { Prop } from './props.ts';

/**
 * What stands in parks, on playgrounds, courts and graveyards, along the paths, and where the map knows of a bench, a
 * tap or a hedge: for places made since step 10. Trees come later, and keep off all of it.
 */

export interface Hand {
  place: PlaceFile;
  around: Around;
  rng: Rng;
  now: { done: number; total: number };
  /** Puts a thing there if nothing is in its way. */
  put(p: Prop): boolean;
  /** Puts it there whatever stands beside it: flowers in their bed, stones in a row. */
  keep(p: Prop): void;
}

const isWay = (s: Street): boolean => s.cls === 'footpath' || s.cls === 'steps';
const thing = (kind: PropKind, x: number, z: number, turn = 0, blocks = 0, variant = 0): Prop => ({ kind, x, z, y: 0, turn, variant, blocks });
export const isPark = ({ cls, use }: Ground): boolean => cls === 'green' && (use === 'park' || use === 'garden');

export function* parkThings(hand: Hand): Steps<void> {
  if (hand.place.formatVersion < 3) return;
  yield* mapped(hand);
  yield* grounds(hand);
  yield* fences(hand);
  yield* alongPaths(hand);
}

/** How the map's small things are called here, and how much room somebody leaves around each. */
const KNOWN: Readonly<Partial<Record<SpotKind, readonly [kind: PropKind, blocks: number]>>> = {
  bench: ['bench', 0.45], bin: ['bin', 0.25], hydrant: ['hydrant', 0.15], bollard: ['bollard', 0.1], fountain: ['fountain', 1.8], statue: ['statue', 0.75], tap: ['tap', 0.2], table: ['table', 0.95],
};

/** What the map knows the spot of. */
function* mapped({ place, around, put }: Hand): Steps<void> {
  for (const [n, { x, z, cls }] of place.spots.entries()) {
    if (n % 30 === 29) yield STOP;
    if (cls === 'shelter') {
      // Two tables under it, or benches where it is small.
      const roof = place.structures.find((s) => s.cls === 'canopy' && contains(s.rings, x, z));
      if (!roof) continue;
      const lie = lieOf(roof.rings[0] as number[]);
      if (lie.wide > 5) for (const u of [-1.35, 1.35]) put(thing('table', ...spotIn(lie, u, 0), lie.turn + Math.PI / 2, 0.95));
      else put(thing('table', x, z, lie.turn, 0.95));
      continue;
    }
    const known = KNOWN[cls];
    if (!known) continue;
    const [kind, blocks] = known;
    // Whoever sits looks at the way that goes past.
    const way = kind === 'bench' ? around.streetNear(x, z, 8, (s) => s.cls !== 'rail') : null;
    const turn = way ? Math.atan2(way.z - z, way.x - x) - Math.PI / 2 : Math.round((x * 7 + z * 3) % 4) * (Math.PI / 2);
    put(thing(kind, x, z, turn, blocks, Math.abs(Math.round(x + z))));
  }
}

const STOP = { done: 0, total: 1 };

/** Things to play on, the most wanted first: the room each needs, and what a person walks around. */
const PLAY: readonly (readonly [kind: PropKind, long: number, wide: number, blocks: number])[] = [['slide', 4.6, 2.4, 1], ['swing', 4.4, 3.4, 1], ['climber', 4.4, 4.2, 1.6], ['seesaw', 3.8, 1.7, 0.5], ['spring', 1.9, 1.7, 0.3], ['spring', 1.9, 1.7, 0.3], ['climber', 4.4, 4.2, 1.6], ['swing', 4.4, 3.4, 1], ['slide', 4.6, 2.4, 1]];
const TRAIN: readonly (readonly [kind: PropKind, long: number, wide: number, blocks: number])[] = [['bars', 3.2, 1.8, 0.3], ['stepper', 2, 1.6, 0.4], ['stepper', 2, 1.6, 0.4], ['bars', 3.2, 1.8, 0.3], ['stepper', 2, 1.6, 0.4]];
/** Square metres of a playground that each thing in it needs. */
const [PLAY_EACH, TRAIN_EACH] = [17, 10];

function* grounds(hand: Hand): Steps<void> {
  for (const [n, g] of hand.place.ground.entries()) {
    if (g.use === null) continue;
    const ring = g.rings[0] ?? [];
    const size = Math.abs(area(ring));
    const luck = hand.rng.fork('ground', n);
    if (g.use === 'playground' || g.use === 'fitness') {
      yield hand.now;
      const [list, each] = g.use === 'fitness' ? [TRAIN, TRAIN_EACH] : [PLAY, PLAY_EACH];
      equip(hand, g, list.slice(0, Math.max(2, Math.floor(size / each))), luck);
    } else if (g.use === 'bed') flowers(hand, g, luck);
    else if (g.use === 'graves') yield* graves(hand, g, luck);
    else if (g.use === 'plaza' && size > 60 && size < 260) middle(hand, g);
    else if (g.use === 'tennis' || g.use === 'basketball' || g.use === 'football' || g.use === 'pitch') {
      yield hand.now;
      for (const c of courtsOn(g)) {
        const at = (u: number, v: number): [number, number] => spotIn(c, u, v);
        if (c.game === 'tennis') hand.put(thing('net', ...at(0, 0), c.turn + Math.PI / 2, 0.3));
        // Rings hang over the ends, and look at the middle.
        if (c.game === 'basketball') for (const way of [1, -1]) hand.put(thing('hoop', ...at((c.long / 2 + 0.2) * way, 0), c.turn + (way > 0 ? Math.PI : 0), 0.15));
        if (c.game === 'half') hand.put(thing('hoop', ...at(c.long / 2 + 0.2, 0), c.turn + Math.PI, 0.15));
        if (c.game === 'football') for (const way of [1, -1]) hand.put(thing('goal', ...at((c.long / 2) * way, 0), c.turn + (way > 0 ? Math.PI / 2 : -Math.PI / 2), 0.4, c.long > 62 ? 1 : 0));
      }
    }
  }
}

/** Puts things on a ground one by one, each where it has the room it needs. */
function equip({ put }: Hand, { rings }: Ground, list: typeof PLAY, luck: Rng): void {
  const lie = lieOf(rings[0] as number[]);
  const here: Rect[] = [];
  for (const [kind, long, wide, blocks] of list) {
    for (let tries = 0; tries < 40; tries++) {
      const quarter = luck.next() < 0.5 ? 0 : Math.PI / 2;
      const [l, w] = quarter === 0 ? [long, wide] : [wide, long];
      if (l > lie.long - 0.3 || w > lie.wide - 0.3) continue;
      const [u, v] = [(luck.next() - 0.5) * (lie.long - l - 0.3), (luck.next() - 0.5) * (lie.wide - w - 0.3)];
      if (here.some((o) => Math.abs(o.x - u) < (o.long + l) / 2 && Math.abs(o.z - v) < (o.wide + w) / 2)) continue;
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => spotIn(lie, u + ((a as number) * l) / 2, v + ((b as number) * w) / 2));
      if (!corners.every(([x, z]) => contains(rings, x, z))) continue;
      const [x, z] = spotIn(lie, u, v);
      if (!put(thing(kind, x, z, lie.turn + quarter + (luck.next() < 0.5 ? Math.PI : 0), blocks, luck.int(0, 3)))) continue;
      here.push({ x: u, z: v, turn: 0, long: l, wide: w });
      break;
    }
  }
}

/** Rows of flowers, of one kind or of two. */
function flowers({ keep }: Hand, { rings }: Ground, luck: Rng): void {
  const lie = lieOf(rings[0] as number[]);
  const [first, both] = [luck.int(0, 1), luck.next() < 0.4];
  const [n, m] = [Math.max(1, Math.round((lie.long - 0.3) / 1.15)), Math.max(1, Math.round((lie.wide - 0.2) / 0.62))];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const [u, v] = [((i + 0.5) / n - 0.5) * (lie.long - 0.2), ((j + 0.5) / m - 0.5) * (lie.wide - 0.1)];
    const [x, z] = spotIn(lie, u, v);
    if (contains(rings, x, z) && distanceToRing(rings[0] as number[], x, z) > 0.28) keep(thing('flowers', x, z, lie.turn + (luck.next() - 0.5) * 0.3 + (luck.next() < 0.5 ? Math.PI : 0), 0, first + (both && j % 2 === 1 ? 1 : 0)));
  }
}

/** In the middle of a round place without a bed: something to look at. */
function middle({ place, put }: Hand, g: Ground): void {
  const at = centroid(g.rings[0] as number[]);
  if (!place.ground.some((o) => isPark(o) && contains(o.rings, at.x, at.z)) || place.ground.some((o) => o.use === 'bed' && contains(o.rings, at.x, at.z))) return;
  if (contains(g.rings, at.x, at.z)) put(thing(Math.abs(Math.round(at.x)) % 2 === 0 ? 'fountain' : 'statue', at.x, at.z, 0, 1.2, Math.abs(Math.round(at.z))));
}

/** Rows of stones, with ways between them, and gaps where nobody lies yet. */
function* graves({ place, around, keep, now }: Hand, { rings }: Ground, luck: Rng): Steps<void> {
  const lie = lieOf(rings[0] as number[]);
  const [ROW, NEXT, MOST] = [3, 1.5, 900];
  let left = MOST;
  for (let v = -lie.wide / 2 + 2; v < lie.wide / 2 - 1.5; v += ROW) {
    yield now;
    for (let u = -lie.long / 2 + 2, n = 0; u < lie.long / 2 - 1.5 && left > 0; u += NEXT, n++) {
      const [draw, lean] = [luck.next(), luck.next()];
      if (n % 12 === 11 || draw < 0.22) continue;
      const [x, z] = spotIn(lie, u, v);
      if (!contains(rings, x, z) || rings.some((r) => distanceToRing(r, x, z) < 1.2) || around.roofAt(x, z, -1, 3) > 0 || around.streetNear(x, z, 0.8) || Math.hypot(x, z) > place.radius - 2) continue;
      keep(thing('grave', x, z, lie.turn + (lean - 0.5) * 0.12, 0.3, Math.floor(draw * 100) % 3));
      left--;
    }
  }
}

/** Hedges, walls and fences of the map, in pieces of 2 m, open where a way goes through. */
function* fences({ place, around, put, now }: Hand): Steps<void> {
  let left = 1400;
  for (const { pts, cls } of place.fences) {
    yield now;
    for (let i = 0; i + 3 < pts.length && left > 0; i += 2) {
      const [ax, az, bx, bz] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]] as [number, number, number, number];
      const long = Math.hypot(bx - ax, bz - az);
      const n = Math.round(long / 2);
      for (let k = 0; k < n; k++) {
        const [x, z] = [ax + ((bx - ax) * (k + 0.5)) / n, az + ((bz - az) * (k + 0.5)) / n];
        if (around.streetNear(x, z, 1.1, isWay)) continue;
        const kind = cls === 'hedge' ? 'hedge' : cls === 'wall' ? 'stoneWall' : 'railing';
        if (put(thing(kind, x, z, Math.atan2(bz - az, bx - ax), kind === 'railing' ? 0.05 : 0.2))) left--;
      }
    }
  }
}

function lengthOf(pts: readonly number[]): number {
  let long = 0;
  for (let i = 0; i + 3 < pts.length; i += 2) long += Math.hypot((pts[i + 2] as number) - (pts[i] as number), (pts[i + 3] as number) - (pts[i + 1] as number));
  return long;
}

/** Metres of path from one bench to the next, and from one lamp to the next, and how many of each there are at most. */
const [BENCHES, LAMPS, MOST_OF_EACH] = [17, 24, 420];

/** Benches, bins and lamps along the paths of parks. */
function* alongPaths({ place, around, rng, put, now }: Hand): Steps<void> {
  const parks = place.ground.filter(isPark);
  if (parks.length === 0) return;
  const inPark = (x: number, z: number): boolean => parks.some((g) => contains(g.rings, x, z));
  const paths: { s: Street; n: number }[] = [];
  let whole = 0;
  for (const [n, s] of place.streets.entries()) {
    if (n % 200 === 199) yield now;
    if (s.cls !== 'footpath' || s.level !== 'ground') continue;
    const k = Math.floor(s.pts.length / 4) * 2;
    if (!inPark(s.pts[k] as number, s.pts[k + 1] as number)) continue;
    paths.push({ s, n });
    whole += lengthOf(s.pts);
  }
  const wide = Math.max(1, whole / (BENCHES * MOST_OF_EACH));
  let count = 0;
  for (const { s, n } of paths) {
    yield now;
    const luck = rng.fork('path', n);
    const side = luck.next() < 0.5 ? 1 : -1;
    for (const [every, first] of [[LAMPS * wide, Math.min(LAMPS * wide * 0.4, lengthOf(s.pts) * 0.7)], [BENCHES * wide, Math.min(6, lengthOf(s.pts) * 0.4)]] as const) {
      let [next, gone, turn] = [first, 0, side];
      for (let i = 0; i + 3 < s.pts.length; i += 2) {
        const [ax, az, bx, bz] = [s.pts[i], s.pts[i + 1], s.pts[i + 2], s.pts[i + 3]] as [number, number, number, number];
        const long = Math.hypot(bx - ax, bz - az);
        const [dx, dz] = [(bx - ax) / (long || 1), (bz - az) / (long || 1)];
        for (; next <= gone + long; next += every) {
          const [x, z] = [ax + dx * (next - gone), az + dz * (next - gone)];
          turn = -turn as 1 | -1;
          const isLamp = every === LAMPS * wide;
          const off = (s.width / 2 + (isLamp ? 0.35 : 0.62)) * turn;
          const [px, pz] = [x - dz * off, z + dx * off];
          if (!inPark(px, pz) || around.streetNear(px, pz, isLamp ? 0.15 : 0.3, isWay)) continue;
          if (isLamp) put(thing('parkLamp', px, pz, 0, 0.12));
          else if ((next === first || luck.next() < 0.8) && put(thing('bench', px, pz, Math.atan2(-dz * turn, -dx * turn), 0.45)) && count++ % 3 === 0) put(thing('bin', px + dx * 1.5, pz + dz * 1.5, 0, 0.25));
        }
        gone += long;
      }
    }
  }
}
