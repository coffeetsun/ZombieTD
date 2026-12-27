import { area, contains, distanceToRing, distanceToStretch } from '../../core/poly.ts';
import { type Box, BoxGrid } from '../../core/grid.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import type { PlaceFile } from '../place/shape.ts';
import { type Around, aroundOf, aroundSteps } from './around.ts';
import { nearestOn, type Run, runSteps, spotOn } from './runs.ts';
import { solidsOf } from './solids.ts';

/**
 * The platforms of a place of the fourth way. The map has areas for them that are off by up to some metres, which is too
 * far for a door that one steps through: here each is laid again along its track, at the height of a train's floor,
 * between two tracks as an island or beside one. Where the map has none at a station, the place got areas for them when
 * it was made (`src/sim/place/stations.ts`).
 */

/** Metres: how high a platform is over the rails, and one where a tram stops; and from the middle of a track to its edge. */
export const [PLATFORM_UP, KERB_UP, EDGE] = [1.1, 0.3, 1.55];
/** Metres that a platform is wide at least and at most beside one track, and how far apart two tracks may lie with one island between them. */
const [NARROW, WIDE, ISLAND] = [2.4, 9, 26];
/** The same of one beside a single track, where nothing else is in the way: with room for a stair. */
const ONE_SIDED = 3.5;
/** An area of the map counts for a track when it begins no further from it than this, and covers so much across it. */
const [BEGINS, COVERS] = [6.5, 1.2];
/** What lies between an area's far side and the next track up to so many metres is platform as well. */
const LEFT_OVER = 4.5;
/** Metres between two looks along a track. */
const STEP = 2;
/** Metres that a platform is long at least and at most, a gap in it that the map only forgot, and how fast its far side may come nearer. */
const [SHORTEST, LONGEST, GAP, SLANT] = [30, 230, 9, 0.28];
/** Since the fifth way one that the map draws shorter than this grows along its track up to it, where nothing is in the way: two cars stop at it then, and stairs find room. */
const GROWS = 60;
/** How thick a platform is that stands on columns, and from which height over the ground of its track one does. */
export const [THICK, STANDS_FROM] = [0.85, 3.9];

/** A platform cut across at one spot of its track. */
export interface Cut {
  /** Metres along the run. */
  s: number;
  /** The middle of the track there, the height of its rails, and one metre along it. */
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  /** Metres from the middle of the track to the near and the far edge. */
  near: number;
  far: number;
  /** The far side is the edge of another track's train. */
  island: boolean;
}

/** An edge that trains stop at. */
export interface PlatformEdge {
  platform: number;
  run: number;
  /** 1 when the platform is left of the run, as `dz, -dx` points. */
  side: 1 | -1;
  from: number;
  to: number;
}

export interface Platform {
  id: number;
  run: number;
  side: 1 | -1;
  cuts: Cut[];
  /** Its surface over the rails. */
  up: number;
  /** Which of the tracks it is long for. */
  edges: PlatformEdge[];
  /** Its outline, and the middle of it. */
  ring: number[];
  x: number;
  z: number;
  long: number;
}

/** A spot of a platform: so many metres off the middle of its track. */
export const acrossAt = (c: Pick<Cut, 'x' | 'z' | 'dx' | 'dz'>, side: 1 | -1, off: number): [x: number, z: number] => [c.x + c.dz * side * off, c.z - c.dx * side * off];

const cellOf = (cx: number, cz: number): number => cx * 100_000 + cz;
/** Tracks by squares, for asking which comes first on a line across one of them. */
class Beside {
  private readonly cells = new Map<number, { run: Run; i: number }[]>();
  *fill(runs: readonly Run[]): Steps<void> {
    let done = 0;
    for (const run of runs) {
      for (let i = 1; i < run.line.length; i++) {
        if (++done % 400 === 0) yield STOP;
        const [[ax, , az], [bx, , bz]] = [run.line[i - 1], run.line[i]] as [Run['line'][number], Run['line'][number]];
        for (let cx = Math.floor((Math.min(ax, bx) - ISLAND) / ISLAND); cx <= Math.floor((Math.max(ax, bx) + ISLAND) / ISLAND); cx++) {
          for (let cz = Math.floor((Math.min(az, bz) - ISLAND) / ISLAND); cz <= Math.floor((Math.max(az, bz) + ISLAND) / ISLAND); cz++) {
            const list = this.cells.get(cellOf(cx, cz));
            if (list) list.push({ run, i });
            else this.cells.set(cellOf(cx, cz), [{ run, i }]);
          }
        }
      }
    }
  }

  /** The first other track on one side of a spot of a track. */
  next(own: number, x: number, z: number, wx: number, wz: number): { off: number; run: number; at: number; y: number } | null {
    let best: { off: number; run: number; at: number; y: number } | null = null;
    for (const { run, i } of this.cells.get(cellOf(Math.floor(x / ISLAND), Math.floor(z / ISLAND))) ?? []) {
      if (run.id === own) continue;
      const [[ax, ay, az], [bx, by, bz]] = [run.line[i - 1], run.line[i]] as [Run['line'][number], Run['line'][number]];
      const [ex, ez] = [bx - ax, bz - az];
      const across = wx * ez - wz * ex;
      if (Math.abs(across) < 1e-6) continue;
      const off = ((ax - x) * ez - (az - z) * ex) / across;
      const t = ((ax - x) * wz - (az - z) * wx) / across;
      if (off < 0.4 || t < 0 || t > 1 || (best && off >= best.off)) continue;
      best = { off, run: run.id, at: (run.gone[i - 1] as number) + ((run.gone[i] as number) - (run.gone[i - 1] as number)) * t, y: ay + (by - ay) * t };
    }
    return best;
  }
}

/** Where a line from a spot goes through an outline: from and to, in metres along it. */
function throughs(rings: readonly (readonly number[])[], x: number, z: number, wx: number, wz: number): [number, number][] {
  const cuts: number[] = [];
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const [ax, az, bx, bz] = [ring[j], ring[j + 1], ring[i], ring[i + 1]] as [number, number, number, number];
      const [ex, ez] = [bx - ax, bz - az];
      const across = wx * ez - wz * ex;
      if (Math.abs(across) < 1e-9) continue;
      const t = ((ax - x) * wz - (az - z) * wx) / across;
      if (t < 0 || t >= 1) continue;
      cuts.push(((ax - x) * ez - (az - z) * ex) / across);
    }
  }
  cuts.sort((a, b) => a - b);
  return Array.from({ length: cuts.length >> 1 }, (_, k): [number, number] => [cuts[k * 2] as number, cuts[k * 2 + 1] as number]);
}

const known = new WeakMap<PlaceFile, readonly Platform[]>();
/** Every platform of a place, worked out once. None in places of older ways. */
export function* platformSteps(place: PlaceFile): Steps<readonly Platform[]> {
  const found = known.get(place) ?? (place.formatVersion < 4 ? [] : yield* laySteps(place, yield* runSteps(place), place.ground.filter((g) => g.use === 'platform').map((g) => g.rings)));
  known.set(place, found);
  return found;
}
export const platformsIn = (place: PlaceFile): readonly Platform[] => known.get(place) ?? runAll(platformSteps(place));
const STOP = { done: 0, total: 1 };

type Look = Cut & { other: { run: number; at: number } | null };

/** The platforms along these tracks where the areas say that there are some. */
export const layAlong = (place: PlaceFile, runs: readonly Run[], areas: readonly (readonly (readonly number[])[])[]): Platform[] => runAll(laySteps(place, runs, areas));
function* laySteps(place: PlaceFile, runs: readonly Run[], areas: readonly (readonly (readonly number[])[])[]): Steps<Platform[]> {
  if (runs.length === 0 || areas.length === 0) return [];
  yield* aroundSteps(place);
  const beside = new Beside();
  yield* beside.fill(runs);
  yield STOP;
  const stands = new InWay(place, yield* boxSteps(place));
  yield STOP;
  const boxes = areas.map((rings) => boxOf(rings[0] ?? []));
  const found: { run: Run; side: 1 | -1; looks: Look[] }[] = [];
  for (const run of runs) {
    for (const side of [1, -1] as const) {
      const looks: (Look | null)[] = [];
      for (let s = 0; s <= run.long; s += STEP) {
        looks.push(lookAt(run, side, s));
        if (looks.length % 40 === 39) yield STOP;
      }
      // What is there in one stretch, over gaps that the map forgot.
      let now: Look[] = [];
      const close = (): void => {
        if ((now.at(-1)?.s ?? 0) - (now[0]?.s ?? 0) >= SHORTEST) found.push({ run, side, looks: now });
        now = [];
      };
      for (const l of looks) {
        if (!l) continue;
        const last = now.at(-1);
        if (last && l.s - last.s > GAP) close();
        now.push(l);
      }
      close();
    }
  }
  found.sort((a, b) => lengthOf(b.looks) - lengthOf(a.looks) || a.run.id - b.run.id || b.side - a.side);

  /** Stretches of tracks that have a platform on a side. */
  const taken: { run: number; side: 1 | -1; from: number; to: number }[] = [];
  const isTaken = (run: number, side: 1 | -1, s: number): boolean => taken.some((t) => t.run === run && t.side === side && s >= t.from && s <= t.to);
  const out: Platform[] = [];
  for (const { run, side, looks } of found) {
    // Where tracks part, two of them may have the same platform beside them.
    const isLaid = (l: Look): boolean => [l.near + 0.3, (l.near + l.far) / 2, l.far - 0.3].some((off) => out.some((p) => contains([p.ring], ...acrossAt(l, side, off))));
    const free = looks.filter((l) => !isTaken(run.id, side, l.s) && !isLaid(l));
    yield STOP;
    for (const short of stretches(free)) {
      const own = place.formatVersion < 5 ? short : grown(run, side, short);
      const made = platformOf(out.length, run, side, own, runs);
      if (!made) continue;
      out.push(made);
      for (const e of made.edges) taken.push({ run: e.run, side: e.side, from: e.from - GAP, to: e.to + GAP });
    }
  }
  return out;

  /** The same platform, longer at both of its ends by turns: between the same two tracks, or as wide as it was beside one. */
  function grown(run: Run, side: 1 | -1, own: readonly Look[]): Look[] {
    const looks = [...own];
    const goesOn = [true, true];
    while (lengthOf(looks) < GROWS && (goesOn[0] || goesOn[1])) {
      for (const end of [0, 1] as const) {
        if (!goesOn[end] || lengthOf(looks) >= GROWS) continue;
        const last = looks.at(-end) as Look;
        const s = last.s + (end === 0 ? -STEP : STEP);
        const next = s < 0 || s > run.long || isTaken(run.id, side, s) ? null : onward(run, side, s, last);
        const isLaid = next && [next.near + 0.3, (next.near + next.far) / 2, next.far - 0.3].some((off) => out.some((p) => contains([p.ring], ...acrossAt(next, side, off))));
        if (!next || isLaid) goesOn[end] = false;
        else if (end === 0) looks.unshift(next);
        else looks.push(next);
      }
    }
    return looks;
  }
  function onward(run: Run, side: 1 | -1, s: number, last: Look): Look | null {
    const { x, y, z, dx, dz } = spotOn(run, s);
    const other = beside.next(run.id, x, z, dz * side, -dx * side);
    const room = other ? other.off - EDGE : Infinity;
    if (last.island && !(other && other.run === last.other?.run && other.off < ISLAND && Math.abs(other.y - y) < 0.5)) return null;
    const far = last.island ? room : Math.min(last.far, room);
    if (far - EDGE < NARROW) return null;
    const cut: Cut = { s, x, y, z, dx, dz, near: EDGE, far, island: last.island };
    return stands.isFree(cut, side) ? { ...cut, other: last.island && other ? { run: other.run, at: other.at } : null } : null;
  }

  function lookAt(run: Run, side: 1 | -1, s: number): Look | null {
    const { x, y, z, dx, dz } = spotOn(run, s);
    const [wx, wz] = [dz * side, -dx * side];
    let [least, most] = [Infinity, 0];
    const other = beside.next(run.id, x, z, wx, wz);
    const room = other ? other.off - EDGE : Infinity;
    for (const [i, rings] of areas.entries()) {
      const box = boxes[i] as Box;
      if (x < box[0] - ISLAND || x > box[2] + ISLAND || z < box[1] - ISLAND || z > box[3] + ISLAND) continue;
      for (const [a, b] of throughs(rings, x, z, wx, wz)) {
        // An area beyond the next track belongs to that one.
        if (b < 1 || Math.max(a, 1) > room - 0.3) continue;
        [least, most] = [Math.min(least, Math.max(a, 1)), Math.max(most, Math.min(b, room))];
      }
    }
    if (least > BEGINS || most - least < COVERS) return null;
    const isIsland = other !== null && other.off < ISLAND && room - most < LEFT_OVER && Math.abs(other.y - y) < 0.5;
    const far = Math.min(isIsland ? room : Math.max(EDGE + ONE_SIDED, Math.min(most, EDGE + WIDE)), room);
    if (far - EDGE < NARROW) return null;
    const cut: Cut = { s, x, y, z, dx, dz, near: EDGE, far, island: isIsland };
    return stands.isFree(cut, side) ? { ...cut, other: isIsland && other ? { run: other.run, at: other.at } : null } : null;
  }
}

const lengthOf = (looks: readonly Look[]): number => (looks.at(-1)?.s ?? 0) - (looks[0]?.s ?? 0);

/** Pieces of a list of looks with no gap in them. */
function stretches(looks: readonly Look[]): Look[][] {
  const out: Look[][] = [];
  for (const l of looks) {
    const last = out.at(-1);
    if (last && l.s - (last.at(-1) as Look).s <= GAP) last.push(l);
    else out.push([l]);
  }
  return out.filter((o) => lengthOf(o) >= SHORTEST);
}

function platformOf(id: number, run: Run, side: 1 | -1, all: readonly Look[], runs: readonly Run[]): Platform | null {
  // Where another track comes nearer the far side goes in slowly, and never over that track.
  const eased = all.map((l) => ({ ...l, far: Math.min(...all.map((o) => o.far + SLANT * Math.abs(o.s - l.s))) }));
  let [from, to] = [0, eased.length];
  const fits = (l: Look | undefined): boolean => l !== undefined && l.far - l.near >= NARROW;
  while (from < to && !fits(eased[from])) from++;
  while (to > from && !fits(eased[to - 1])) to--;
  let cuts: Look[] = eased.slice(from, to);
  if (cuts.some((c) => !fits(c))) {
    // A waist in the middle: only the longer part.
    const parts: Look[][] = [[]];
    for (const c of cuts) fits(c) ? parts.at(-1)?.push(c) : parts.push([]);
    cuts = parts.sort((a, b) => b.length - a.length)[0] ?? [];
  }
  if (lengthOf(cuts) > LONGEST) {
    const drop = Math.floor((lengthOf(cuts) - LONGEST) / STEP / 2);
    cuts = cuts.slice(drop, cuts.length - drop);
  }
  if (lengthOf(cuts) < SHORTEST) return null;
  const first = cuts[0] as Look;
  const last = cuts.at(-1) as Look;
  const edges: PlatformEdge[] = [{ platform: id, run: run.id, side, from: first.s, to: last.s }];
  // The other side, where one track goes along it for long enough.
  const along = new Map<number, Look[]>();
  for (const [i, c] of cuts.entries()) if (c.other && Math.abs(c.far - (all[from + i] as Look).far) < 0.12) along.set(c.other.run, [...(along.get(c.other.run) ?? []), c]);
  for (const [n, looks] of along) {
    const ats = looks.map((l) => (l.other as { at: number }).at);
    const [a, b] = [Math.min(...ats), Math.max(...ats)];
    if (b - a < SHORTEST) continue;
    const o = runs[n] as Run;
    const mid = looks[looks.length >> 1] as Look;
    const at = spotOn(o, (mid.other as { at: number }).at);
    const [mx, mz] = acrossAt(mid, side, (mid.near + mid.far) / 2);
    edges.push({ platform: id, run: n, side: (mx - at.x) * at.dz - (mz - at.z) * at.dx > 0 ? 1 : -1, from: a, to: b });
  }
  return { id, run: run.id, side, up: run.tram ? KERB_UP : PLATFORM_UP, edges, ...shapeOf(cuts.map(({ other: _, ...c }): Cut => c), side) };
}

function shapeOf(cuts: Cut[], side: 1 | -1): Pick<Platform, 'cuts' | 'ring' | 'x' | 'z' | 'long'> {
  const mid = cuts[cuts.length >> 1] as Cut;
  const [x, z] = acrossAt(mid, side, (mid.near + mid.far) / 2);
  return { cuts, ring: [...cuts.flatMap((c) => acrossAt(c, side, c.near)), ...cuts.toReversed().flatMap((c) => acrossAt(c, side, c.far))], x, z, long: (cuts.at(-1) as Cut).s - (cuts[0] as Cut).s };
}

/** The part of a platform between two of its cuts, and as much of its edges. */
export function shortened(p: Platform, from: number, to: number, runs: readonly Run[]): Platform {
  const cuts = p.cuts.slice(from, to);
  const [a, b] = [cuts[0], cuts.at(-1)] as [Cut, Cut];
  const edges = p.edges.flatMap((e): PlatformEdge[] => {
    const run = runs[e.run] as Run;
    const ends = e.run === p.run ? [a.s, b.s] : [a, b].map((c) => nearestOn(run, ...acrossAt(c, p.side, c.far + EDGE)).at);
    const [low, high] = [Math.max(e.from, Math.min(...ends)), Math.min(e.to, Math.max(...ends))];
    return high - low < SHORTEST / 2 ? [] : [{ ...e, from: low, to: high }];
  });
  return { ...p, edges, ...shapeOf(cuts, p.side) };
}

const boxOf = (ring: readonly number[]): Box => {
  let [a, b, c, d]: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < ring.length; i += 2) [a, b, c, d] = [Math.min(a, ring[i] as number), Math.min(b, ring[i + 1] as number), Math.max(c, ring[i] as number), Math.max(d, ring[i + 1] as number)];
  return [a, b, c, d];
};

/** What each building covers. A station's own has nothing in it: platforms may lie in one. */
function* boxSteps(place: PlaceFile): Steps<Box[]> {
  const out: Box[] = [];
  for (const b of place.buildings) {
    out.push(boxOf(b.kind === 'station' ? [] : (b.rings[0] ?? [])));
    if (out.length % 1500 === 0) yield STOP;
  }
  yield STOP;
  return out;
}

/**
 * What a platform cannot go through: buildings that are no station, streets that cross the rails, the edge of the place.
 * It ends at a bridge that goes over the tracks as well: the walk map has one deck over a spot, and that one is the bridge's.
 */
class InWay {
  private readonly around: Around;
  private readonly radius: number;
  private readonly bridges: { ax: number; az: number; bx: number; bz: number; half: number }[];
  private readonly decks: number[][][];
  private readonly buildings: PlaceFile['buildings'];
  /** What stands of a building, worked out when somebody asks for it. */
  private readonly solids = new Map<number, ReturnType<typeof solidsOf>>();
  private readonly solidsBy: BoxGrid;
  private readonly bridgesBy: BoxGrid;
  constructor(place: PlaceFile, boxes: readonly Box[]) {
    this.around = aroundOf(place);
    this.radius = place.radius;
    this.bridges = place.streets.filter((s) => s.level === 'bridge' && s.cls !== 'rail').flatMap((s) => Array.from({ length: s.pts.length / 2 - 1 }, (_, i) => ({ ax: s.pts[i * 2] as number, az: s.pts[i * 2 + 1] as number, bx: s.pts[i * 2 + 2] as number, bz: s.pts[i * 2 + 3] as number, half: Math.max(1.2, s.width) / 2 + 0.8 })));
    this.decks = place.structures.filter((s) => s.cls === 'deck').map((s) => s.rings);
    this.buildings = place.buildings;
    this.solidsBy = new BoxGrid(boxes);
    this.bridgesBy = new BoxGrid(this.bridges.map((b): Box => [Math.min(b.ax, b.bx) - b.half, Math.min(b.az, b.bz) - b.half, Math.max(b.ax, b.bx) + b.half, Math.max(b.az, b.bz) + b.half]), 32);
  }

  private solidsAt(k: number): ReturnType<typeof solidsOf> {
    const found = this.solids.get(k) ?? solidsOf(this.buildings[k] as PlaceFile['buildings'][number]);
    this.solids.set(k, found);
    return found;
  }

  isFree(c: Cut, side: 1 | -1): boolean {
    // A flight of steps that comes down in the middle of a wide platform counts as well.
    const looks = Math.max(2, Math.ceil((c.far - c.near) / 1.8));
    for (let k = 0; k <= looks; k++) {
      const off = c.near + 0.2 + ((c.far - c.near - 0.4) * k) / looks;
      const [x, z] = acrossAt(c, side, off);
      if (Math.hypot(x, z) > this.radius - 3) return false;
      const here: Box = [x, z, x, z];
      if (this.solidsBy.within(here).some((k) => this.solidsAt(k).some((s) => s.height > c.y + 0.3 && s.base < c.y + 4 && contains(s.rings, x, z)))) return false;
      if (this.bridgesBy.within(here).map((i) => this.bridges[i] as (typeof this.bridges)[number]).some((b) => distanceToStretch(x, z, b.ax, b.az, b.bx, b.bz) < b.half) || this.decks.some((rings) => contains(rings, x, z))) return false;
      if (c.y < STANDS_FROM && this.around.streetNear(x, z, 0.4, (s) => s.cls !== 'rail' && s.cls !== 'footpath' && s.cls !== 'steps')) return false;
    }
    return true;
  }
}

/** The surface of a platform at a spot, over the ground, or null beside it. */
export function platformAt(p: Platform, runs: readonly Run[], x: number, z: number): number | null {
  if (!contains([p.ring], x, z)) return null;
  const run = runs[p.run] as Run;
  return spotOn(run, nearestOn(run, x, z).at).y + p.up;
}

/** Whether an area of the map says that there are platforms near a spot. */
export const hasAreaNear = (place: Pick<PlaceFile, 'ground'>, x: number, z: number, within: number): boolean => place.ground.some((g) => g.use === 'platform' && Math.abs(area(g.rings[0] ?? [])) > 60 && (contains(g.rings, x, z) || distanceToRing(g.rings[0] ?? [], x, z) < within));
