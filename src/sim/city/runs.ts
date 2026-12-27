import { type Box, BoxGrid } from '../../core/grid.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import type { PlaceFile } from '../place/shape.ts';
import type { DeckLine } from './bridges.ts';
import { railSteps, type Track } from './rails.ts';

/**
 * The tracks of a place put together into runs: a run is what a train goes along without choosing, from one end to the
 * other, with its length, where other runs come into it, and what is at its two ends. The map cuts a track wherever
 * anything about it changes; here the pieces that go straight on are one again. Trains stand on runs, and will drive on them.
 */

export type RunEnd =
  /** It goes on beyond the edge of the place, into a tunnel, or stops at buffers. */
  | { kind: 'edge' | 'tunnel' | 'buffers' }
  /** It comes into another run there. */
  | { kind: 'joins'; run: number; at: number };

/** Where another run ends in this one. */
export interface Joint {
  at: number;
  run: number;
  /** Which end of that one it is. */
  end: 0 | 1;
}

export interface Run {
  id: number;
  line: DeckLine;
  /** Metres from its beginning to each point of the line. */
  gone: number[];
  long: number;
  /** For each piece of the line whether it is on a viaduct. */
  raised: boolean[];
  /** A tram, which stops at a kerb and not at a platform. */
  tram: boolean;
  ends: [RunEnd, RunEnd];
  joints: Joint[];
}

/** Metres that the map's line of a tram is wide in places of the fourth way; that of any other railway is wider. */
export const TRAM_WIDTH = 3;
/** Ends nearer than this are one, in metres, and an end so near to another track comes into it. */
const [SAME, TOUCHES] = [0.36, 0.6];
/** The cosine of how much a run may turn where two pieces meet. */
const STRAIGHT = 0.9;

const known = new WeakMap<PlaceFile, readonly Run[]>();
/** Worked out once for a place. Those whose rails are gone are not among them. */
export function* runSteps(place: PlaceFile): Steps<readonly Run[]> {
  const found = known.get(place) ?? (yield* findRuns(place));
  known.set(place, found);
  return found;
}
export const runsOf = (place: PlaceFile): readonly Run[] => known.get(place) ?? runAll(runSteps(place));
const STOP = { done: 0, total: 1 };

interface End {
  track: number;
  /** 0 is where its line begins. */
  end: 0 | 1;
  x: number;
  z: number;
  /** The way out of the track there. */
  dx: number;
  dz: number;
}

function endOf({ line }: Track, track: number, end: 0 | 1): End {
  const [x, , z] = line[end === 0 ? 0 : line.length - 1] as DeckLine[number];
  // A little further in: the last few centimetres may point anywhere.
  let k = end === 0 ? 1 : line.length - 2;
  const step = end === 0 ? 1 : -1;
  while (line[k + step] && Math.hypot((line[k] as DeckLine[number])[0] - x, (line[k] as DeckLine[number])[2] - z) < 2) k += step;
  const [px, , pz] = line[k] as DeckLine[number];
  const long = Math.hypot(x - px, z - pz) || 1;
  return { track, end, x, z, dx: (x - px) / long, dz: (z - pz) / long };
}

function* findRuns(place: PlaceFile): Steps<Run[]> {
  const tracks = (yield* railSteps(place)).filter((t) => t.street.use !== 'bare');
  yield STOP;
  const ends = tracks.flatMap((t, i) => [endOf(t, i, 0), endOf(t, i, 1)]);
  const order = new Map(ends.map((e, i) => [e, i]));
  /** The end that each end goes on with. */
  const next = new Map<End, End>();
  const cells = Map.groupBy(ends, (e) => `${Math.round(e.x / 4)},${Math.round(e.z / 4)}`);
  const nearTo = (e: End): End[] => {
    const [cx, cz] = [Math.round(e.x / 4), Math.round(e.z / 4)];
    const out: End[] = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cells.get(`${cx + i},${cz + j}`) ?? []) if (o !== e && Math.hypot(o.x - e.x, o.z - e.z) < SAME) out.push(o);
    return out;
  };
  // Of all that meet somewhere the straightest pairs are one run each.
  const pairs = ends.flatMap((e, i) => nearTo(e).flatMap((o) => ((order.get(o) as number) > i ? [{ e, o, straight: -(e.dx * o.dx + e.dz * o.dz) }] : []))).filter((p) => p.straight > STRAIGHT && p.e.track !== p.o.track);
  pairs.sort((a, b) => b.straight - a.straight);
  for (const { e, o } of pairs) if (!next.has(e) && !next.has(o)) (next.set(e, o), next.set(o, e));

  yield STOP;
  const other = (e: End): End => ends[e.track * 2 + (1 - e.end)] as End;
  const done = new Set<number>();
  const runs: (Run & { first: End; last: End })[] = [];
  const add = (first: End): void => {
    const line: DeckLine = [];
    const raised: boolean[] = [];
    let from = first;
    for (;;) {
      done.add(from.track);
      const t = tracks[from.track] as Track;
      const pts = from.end === 0 ? t.line : t.line.toReversed();
      for (const p of pts) {
        const last = line.at(-1);
        if (last && Math.hypot(last[0] - p[0], last[2] - p[2]) < SAME) continue;
        if (last) raised.push(t.raised);
        line.push([p[0], p[1], p[2]]);
      }
      const on = next.get(other(from));
      if (!on || done.has(on.track)) break;
      from = on;
    }
    if (line.length < 2) return;
    const gone = [0];
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]] as [DeckLine[number], DeckLine[number]];
      gone.push((gone[i - 1] as number) + Math.hypot(b[0] - a[0], b[2] - a[2]));
    }
    runs.push({ id: runs.length, line, gone, long: gone.at(-1) as number, raised, tram: tracks[first.track]?.street.width === TRAM_WIDTH, ends: [{ kind: 'buffers' }, { kind: 'buffers' }], joints: [], first, last: other(from) });
  };
  // From the ends that nothing goes on from; what is left after that are rings.
  for (const e of ends) if (!next.has(e) && !done.has(e.track)) add(e);
  for (const e of ends) if (!done.has(e.track)) add(e);

  yield STOP;
  const tunnels = place.streets.filter((s) => s.cls === 'rail' && s.level === 'tunnel').flatMap((s) => [[s.pts[0], s.pts[1]], [s.pts.at(-2), s.pts.at(-1)]] as [number, number][]);
  const boxes = new BoxGrid(runs.map((r): Box => boxOf(r.line)), 32);
  for (const run of runs) {
    if (run.id % 4 === 3) yield STOP;
    for (const end of [0, 1] as const) {
      const { x, z } = end === 0 ? run.first : run.last;
      const into = joinOf(boxes.within([x - TOUCHES, z - TOUCHES, x + TOUCHES, z + TOUCHES]).map((i) => runs[i] as Run), run.id, x, z);
      if (into) {
        run.ends[end] = { kind: 'joins', ...into };
        runs[into.run]?.joints.push({ at: into.at, run: run.id, end });
      } else if (Math.hypot(x, z) > place.radius - 2) run.ends[end] = { kind: 'edge' };
      else if (tunnels.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 2)) run.ends[end] = { kind: 'tunnel' };
    }
  }
  for (const run of runs) run.joints.sort((a, b) => a.at - b.at || a.run - b.run);
  return runs.map(({ first: _, last: __, ...run }) => run);
}

/** What a line covers. */
export function boxOf(line: DeckLine): Box {
  let [a, b, c, d]: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, , z] of line) [a, b, c, d] = [Math.min(a, x), Math.min(b, z), Math.max(c, x), Math.max(d, z)];
  return [a, b, c, d];
}

/** The run that goes past a spot, but not this one. */
function joinOf(runs: readonly Run[], except: number, x: number, z: number): { run: number; at: number } | null {
  let best: { run: number; at: number; off: number } | null = null;
  for (const r of runs) {
    if (r.id === except) continue;
    const near = nearestOn(r, x, z);
    if (near.off < TOUCHES && (best === null || near.off < best.off)) best = { run: r.id, at: near.at, off: near.off };
  }
  return best && { run: best.run, at: best.at };
}

/** The nearest spot of a run: metres along it, and how far off it is. */
export function nearestOn({ line, gone }: Pick<Run, 'line' | 'gone'>, x: number, z: number): { at: number; off: number } {
  let [at, off] = [0, Infinity];
  for (let i = 1; i < line.length; i++) {
    const [[ax, , az], [bx, , bz]] = [line[i - 1], line[i]] as [DeckLine[number], DeckLine[number]];
    const [dx, dz] = [bx - ax, bz - az];
    const size = dx * dx + dz * dz;
    const t = size === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / size));
    const far = Math.hypot(ax + dx * t - x, az + dz * t - z);
    if (far < off) [at, off] = [(gone[i - 1] as number) + Math.sqrt(size) * t, far];
  }
  return { at, off };
}

export interface OnRun {
  x: number;
  y: number;
  z: number;
  /** One metre along it, seen from above. Left of it is `x + dz, z - dx`. */
  dx: number;
  dz: number;
  /** Whether it is on a viaduct there. */
  raised: boolean;
}

/** A spot so many metres along a run. Its way turns smoothly from piece to piece. */
export function spotOn({ line, gone, raised, long }: Pick<Run, 'line' | 'gone' | 'raised' | 'long'>, at: number): OnRun {
  const s = Math.max(0, Math.min(long, at));
  let [low, high] = [1, line.length - 1];
  while (low < high) {
    const k = (low + high) >> 1;
    if ((gone[k] as number) < s) low = k + 1;
    else high = k;
  }
  const [a, b] = [line[low - 1], line[low]] as [DeckLine[number], DeckLine[number]];
  const size = (gone[low] as number) - (gone[low - 1] as number) || 1;
  const t = (s - (gone[low - 1] as number)) / size;
  const way = (i: number): [number, number] => {
    const [p, q] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]] as [DeckLine[number], DeckLine[number]];
    const l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1;
    return [(q[0] - p[0]) / l, (q[2] - p[2]) / l];
  };
  const [[ux, uz], [vx, vz]] = [way(low - 1), way(low)];
  const [wx, wz] = [ux + (vx - ux) * t, uz + (vz - uz) * t];
  const w = Math.hypot(wx, wz) || 1;
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, dx: wx / w, dz: wz / w, raised: raised[low - 1] ?? false };
}
