import { contains, distanceToRing } from '../../core/poly.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import type { PlaceFile, Street } from '../place/shape.ts';
import type { DeckLine } from './bridges.ts';

/**
 * The railways of a place made since step 10, with their heights: every track of the map, on viaducts where it is on a
 * bridge, and on a bank that rises to them and falls away from them where it is on the ground. Tracks that run side by
 * side share what carries them. Nothing is said of tunnels.
 */

/** Metres: how high a viaduct is over a street, and over another bridge. */
const [HIGH, OVER] = [5, 5.4];
/** A bridge that nothing goes under, as over a ditch, is no higher than this if it is short. */
const [LOW, SHORT] = [0.6, 60];
/** How steep a bank rises to a viaduct, and how steep at most where a street crosses it or a bridge goes over it. */
const [BANK, STEEP] = [0.035, 0.08];
/** Metres between two points of a track. */
const STEP = 6;
/** Two ends of track nearer than this are one, in metres. */
const SAME = 0.35;
/** Tracks side by side: how far from middle to middle at most, and how unlike in height. */
const [BESIDE, LEVEL] = [11, 1];
/** Half of what carries one track by itself. */
export const TRACK_HALF = 2.3;
const CELL = 24;

export interface Track {
  street: Street;
  /** Which of the place's streets it is. */
  index: number;
  /** Its middle with its height. */
  line: DeckLine;
  /** On a viaduct from this point to the next. */
  raised: boolean;
}

interface Edge {
  a: number;
  b: number;
  long: number;
  bridge: boolean;
  street: number;
}

const known = new WeakMap<PlaceFile, readonly Track[]>();
/** Worked out once for a place, and only for those that know which of their decks is which. */
export function* railSteps(place: PlaceFile): Steps<readonly Track[]> {
  const found = known.get(place) ?? (place.formatVersion < 3 ? [] : yield* findTracks(place));
  known.set(place, found);
  return found;
}
export const railsOf = (place: PlaceFile): readonly Track[] => runAll(railSteps(place));

function* findTracks(place: PlaceFile): Steps<Track[]> {
  const rails = place.streets.flatMap((s, i) => (s.cls === 'rail' && s.level !== 'tunnel' ? [{ s, i }] : []));
  if (rails.length === 0) return [];
  const at: [number, number][] = [];
  const cells = new Map<string, number[]>();
  /** Only the ends of a track may be the end of another: two that cross are not joined. */
  const nodeOf = (x: number, z: number, isEnd: boolean): number => {
    const [cx, cz] = [Math.floor(x), Math.floor(z)];
    if (isEnd) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const n of cells.get(`${cx + i},${cz + j}`) ?? []) {
      const [px, pz] = at[n] as [number, number];
      if (Math.hypot(px - x, pz - z) < SAME) return n;
    }
    const n = at.push([x, z]) - 1;
    // A point of the map in the middle of one track may be where another begins.
    cells.set(`${cx},${cz}`, [...(cells.get(`${cx},${cz}`) ?? []), n]);
    return n;
  };
  const edges: Edge[] = [];
  const lines = new Map<number, number[]>();
  // Ends last, so that they find the points of other tracks.
  for (const [n, { s, i }] of rails.entries()) {
    if (n % 5 === 4) yield { done: 0, total: 1 };
    const nodes: number[] = [];
    const last = s.pts.length - 2;
    for (let k = 0; k <= last; k += 2) {
      const [x, z] = [s.pts[k] as number, s.pts[k + 1] as number];
      const before = nodes.at(-1);
      if (before !== undefined) {
        const [px, pz] = at[before] as [number, number];
        const long = Math.hypot(x - px, z - pz);
        if (long < 0.05) continue;
        const parts = Math.max(1, Math.ceil(long / STEP));
        for (let p = 1; p < parts; p++) nodes.push(nodeOf(px + ((x - px) * p) / parts, pz + ((z - pz) * p) / parts, false));
      }
      nodes.push(nodeOf(x, z, true));
    }
    lines.set(i, nodes);
    for (let k = 1; k < nodes.length; k++) {
      const [a, b] = [nodes[k - 1] as number, nodes[k] as number];
      const [[ax, az], [bx, bz]] = [at[a] as [number, number], at[b] as [number, number]];
      edges.push({ a, b, long: Math.hypot(bx - ax, bz - az), bridge: s.level === 'bridge', street: i });
    }
  }
  yield { done: 0, total: 1 };

  const crossings = yield* crossingsOf(place, at, edges);
  /** How high each viaduct is: pieces that hang together, or run side by side, are one. */
  const high = yield* heightsOf(at, edges, crossings.over);

  // From the viaducts a bank falls away; where something crosses at street level the track is on the ground.
  const top = at.map(() => 0);
  for (const [k, e] of edges.entries()) if (e.bridge) for (const n of [e.a, e.b]) top[n] = Math.max(top[n] as number, high[k] as number);
  const opened = yield* clearOver(edges, crossings, top);
  yield* spread(edges, (e, from, to) => {
    const least = (top[from] as number) - e.long * BANK;
    return !e.bridge && least > (top[to] as number) + 1e-6 ? ((top[to] = least), true) : false;
  });
  const free = at.map(() => Infinity);
  for (const n of crossings.level) if (!opened.has(n)) free[n] = 0;
  yield* spread(edges, (e, from, to) => {
    const most = (free[from] as number) + e.long * STEEP;
    return most < (free[to] as number) - 1e-6 ? ((free[to] = most), true) : false;
  });
  const tall = at.map((_, n) => Math.max(0, Math.min(top[n] as number, free[n] as number)));
  const onDeck = (n: number, m: number): boolean => opened.has(n) || opened.has(m);
  return rails.flatMap(({ s, i }): Track[] => {
    const nodes = lines.get(i) ?? [];
    const runs: { raised: boolean; line: DeckLine[number][] }[] = [];
    nodes.forEach((n, k) => {
      const [x, z] = at[n] as [number, number];
      const spot: DeckLine[number] = [x, Math.round((tall[n] as number) * 100) / 100, z];
      const next = nodes[k + 1];
      runs.at(-1)?.line.push(spot);
      if (next === undefined) return;
      const raised = s.level === 'bridge' || onDeck(n, next);
      if (runs.at(-1)?.raised !== raised) runs.push({ raised, line: [spot] });
    });
    return runs.flatMap(({ raised, line }) => (line.length > 1 ? [{ street: s, index: i, line, raised }] : []));
  });
}

/**
 * A street that crosses a track so near to a viaduct with a street under it that the track could not come down in
 * between goes under it too: the map says of one that it is a bridge, and of the other only nothing. Gives back where.
 */
function* clearOver(edges: readonly Edge[], { over, level }: Crossed, top: number[]): Steps<Set<number>> {
  const opened = new Set<number>();
  if (level.size === 0) return opened;
  const must = top.map(() => 0);
  for (const [k, e] of edges.entries()) if (over[k]?.any) for (const n of [e.a, e.b]) must[n] = top[n] as number;
  for (let more = true; more; ) {
    more = false;
    yield* spread(edges, (e, from, to) => {
      const least = (must[from] as number) - e.long * STEEP;
      return least > (must[to] as number) + 1e-6 ? ((must[to] = least), true) : false;
    });
    for (const n of level) {
      if (opened.has(n) || (must[n] as number) < STEEP) continue;
      opened.add(n);
      [must[n], top[n]] = [HIGH, Math.max(HIGH, top[n] as number)];
      more = true;
    }
  }
  return opened;
}

/** Goes over all pieces, both ways, until nothing changes. */
function* spread(edges: readonly Edge[], act: (e: Edge, from: number, to: number) => boolean): Steps<void> {
  for (let again = true, round = 0; again && round < 400; round++) {
    again = false;
    for (const e of edges) again = act(e, e.a, e.b) || again;
    for (let i = edges.length - 1; i >= 0; i--) {
      const e = edges[i] as Edge;
      again = act(e, e.b, e.a) || again;
    }
    if (round % 4 === 3) yield { done: 0, total: 1 };
  }
}

interface Crossed {
  /** For each piece on a bridge, the highest tier under it that is a bridge itself (0: none), and whether it goes over anything at all. */
  over: { tier: number; any: boolean }[];
  /** Points where the track must lie on the ground. */
  level: Set<number>;
}

function* crossingsOf(place: PlaceFile, at: readonly (readonly [number, number])[], edges: readonly Edge[]): Steps<Crossed> {
  const out: Crossed = { over: edges.map(() => ({ tier: 0, any: false })), level: new Set() };
  const cells = new Map<string, number[]>();
  const each = (ax: number, az: number, bx: number, bz: number, act: (key: string) => void): void => {
    for (let x = Math.floor(Math.min(ax, bx) / CELL); x <= Math.floor(Math.max(ax, bx) / CELL); x++) for (let z = Math.floor(Math.min(az, bz) / CELL); z <= Math.floor(Math.max(az, bz) / CELL); z++) act(`${x},${z}`);
  };
  for (const [k, e] of edges.entries()) {
    const [[ax, az], [bx, bz]] = [at[e.a] as [number, number], at[e.b] as [number, number]];
    each(ax, az, bx, bz, (key) => {
      const list = cells.get(key);
      if (list) list.push(k);
      else cells.set(key, [k]);
    });
  }
  const isWithin = place.formatVersion < 4 ? null : withinStations(place);
  for (const [n, s] of place.streets.entries()) {
    if (n % 40 === 39) yield { done: 0, total: 1 };
    if (s.level === 'tunnel') continue;
    for (let i = 0; i + 3 < s.pts.length; i += 2) {
      const [cx, cz, dx, dz] = [s.pts[i], s.pts[i + 1], s.pts[i + 2], s.pts[i + 3]] as [number, number, number, number];
      const seen = new Set<number>();
      each(cx, cz, dx, dz, (key) => {
        for (const k of cells.get(key) ?? []) seen.add(k);
      });
      for (const k of seen) {
        const e = edges[k] as Edge;
        if (e.street === n) continue;
        const [[ax, az], [bx, bz]] = [at[e.a] as [number, number], at[e.b] as [number, number]];
        const across = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx);
        if (Math.abs(across) < 0.3 * e.long * Math.hypot(dx - cx, dz - cz)) continue;
        const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / across;
        const u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / across;
        if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const own = place.streets[e.street] as Street;
        const over = out.over[k] as Crossed['over'][number];
        if (e.bridge) {
          if (s.level === 'ground') over.any = true;
          else if (s.tier < own.tier) [over.any, over.tier] = [true, Math.max(over.tier, s.tier || 1)];
        } else if (s.cls !== 'rail' && !(isWithin && (s.cls === 'footpath' || s.cls === 'steps') && isWithin(ax + (bx - ax) * t, az + (bz - az) * t))) out.level.add(t < 0.5 ? e.a : e.b);
      }
    }
  }
  return out;
}

/** Metres around a platform that belong to its station. */
const STATION_ROUND = 14;
/**
 * Whether a spot is at a station: on its platforms, or on the tracks beside them. The ways that people take there lead
 * under the tracks and over them, whatever the map says of their height, so no track comes down to the ground for them.
 * Asked since the fourth way, and of the platforms alone: buildings are cut to suit the tracks afterwards.
 */
function withinStations(place: PlaceFile): (x: number, z: number) => boolean {
  const all = place.ground.flatMap((g) => (g.use === 'platform' && g.rings[0] ? [g.rings[0]] : []));
  return (x, z) => all.some((ring) => contains([ring], x, z) || distanceToRing(ring, x, z) < STATION_ROUND);
}

/** The height of each piece that is on a bridge. */
function* heightsOf(at: readonly (readonly [number, number])[], edges: readonly Edge[], over: Crossed['over']): Steps<number[]> {
  const group = edges.map((_, i) => i);
  const root = (i: number): number => {
    let r = i;
    while (group[r] !== r) r = group[r] as number;
    while (group[i] !== r) [i, group[i]] = [group[i] as number, r];
    return r;
  };
  const by = new Map<number, number>();
  for (const [k, e] of edges.entries()) {
    if (!e.bridge) continue;
    for (const n of [e.a, e.b]) {
      const o = by.get(n);
      if (o === undefined) by.set(n, k);
      else group[root(k)] = root(o);
    }
  }
  yield { done: 0, total: 1 };
  // Side by side.
  const cells = new Map<string, number[]>();
  const middle = (e: Edge): [number, number] => {
    const [[ax, az], [bx, bz]] = [at[e.a] as [number, number], at[e.b] as [number, number]];
    return [(ax + bx) / 2, (az + bz) / 2];
  };
  for (const [k, e] of edges.entries()) {
    if (k % 500 === 499) yield { done: 0, total: 1 };
    if (!e.bridge) continue;
    const [x, z] = middle(e);
    const [cx, cz] = [Math.floor(x / 8), Math.floor(z / 8)];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cells.get(`${cx + i},${cz + j}`) ?? []) {
      const [ox, oz] = middle(edges[o] as Edge);
      if (Math.hypot(ox - x, oz - z) < BESIDE && isAlong(at, e, edges[o] as Edge)) group[root(k)] = root(o);
    }
    cells.set(`${cx},${cz}`, [...(cells.get(`${cx},${cz}`) ?? []), k]);
  }
  const long = new Map<number, number>();
  const tiers = new Map<number, { tier: number; any: boolean }>();
  for (const [k, e] of edges.entries()) {
    if (!e.bridge) continue;
    const r = root(k);
    long.set(r, (long.get(r) ?? 0) + e.long);
    const now = tiers.get(r) ?? { tier: 0, any: false };
    const o = over[k] as Crossed['over'][number];
    tiers.set(r, { tier: Math.max(now.tier, o.tier), any: now.any || o.any });
  }
  return edges.map((e, k) => {
    if (!e.bridge) return 0;
    const r = root(k);
    const { tier, any } = tiers.get(r) ?? { tier: 0, any: false };
    return tier > 0 ? HIGH + OVER : any || (long.get(r) ?? 0) > SHORT ? HIGH : LOW;
  });
}

function isAlong(at: readonly (readonly [number, number])[], p: Edge, q: Edge): boolean {
  const way = (e: Edge): [number, number] => {
    const [[ax, az], [bx, bz]] = [at[e.a] as [number, number], at[e.b] as [number, number]];
    return [(bx - ax) / e.long, (bz - az) / e.long];
  };
  const [[a, b], [c, d]] = [way(p), way(q)];
  return Math.abs(a * d - b * c) < 0.3;
}

/** A spot of a track with how far what carries it reaches to its left and right, and whether another track goes on there. */
export interface Section {
  x: number;
  y: number;
  z: number;
  /** One metre along the track. Left is `-dz, dx` turned back: at `x + dz * left`. */
  dx: number;
  dz: number;
  left: number;
  right: number;
  leftOpen: boolean;
  rightOpen: boolean;
}

/** For each track its sections: how wide it is carried at each point, so that neighbours meet halfway between them. */
export function* sectionSteps(tracks: readonly Track[]): Steps<Section[][]> {
  type Piece = { track: number; ax: number; ay: number; az: number; bx: number; by: number; bz: number };
  const cells = new Map<string, Piece[]>();
  for (const [track, { line }] of tracks.entries()) {
    line.slice(1).forEach((b, i) => {
      const a = line[i] as DeckLine[number];
      const piece: Piece = { track, ax: a[0], ay: a[1], az: a[2], bx: b[0], by: b[1], bz: b[2] };
      for (let x = Math.floor((Math.min(a[0], b[0]) - BESIDE) / CELL); x <= Math.floor((Math.max(a[0], b[0]) + BESIDE) / CELL); x++) for (let z = Math.floor((Math.min(a[2], b[2]) - BESIDE) / CELL); z <= Math.floor((Math.max(a[2], b[2]) + BESIDE) / CELL); z++) {
        const list = cells.get(`${x},${z}`);
        if (list) list.push(piece);
        else cells.set(`${x},${z}`, [piece]);
      }
    });
  }
  const out: Section[][] = [];
  for (const [n, { line }] of tracks.entries()) {
    if (n % 4 === 3) yield { done: 0, total: 1 };
    out.push(line.map(([x, y, z], i): Section => {
      const [p, q] = [line[Math.max(0, i - 1)] as DeckLine[number], line[Math.min(line.length - 1, i + 1)] as DeckLine[number]];
      const long = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1;
      const [dx, dz] = [(q[0] - p[0]) / long, (q[2] - p[2]) / long];
      const near: [number, number] = [Infinity, Infinity];
      for (const o of cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
        if (o.track === n) continue;
        const [ex, ez] = [o.bx - o.ax, o.bz - o.az];
        const size = Math.hypot(ex, ez);
        if (Math.abs(ex * dz - ez * dx) > size * 0.3) continue;
        // Where it is nearest to this spot.
        const s = ((x - o.ax) * ex + (z - o.az) * ez) / (size * size);
        const t = Math.max(0, Math.min(1, s));
        if (Math.abs(s - t) * size > 1.5) continue;
        const [ox, oy, oz] = [o.ax + ex * t, o.ay + (o.by - o.ay) * t, o.az + ez * t];
        if (Math.abs(oy - y) > LEVEL) continue;
        const off = (ox - x) * dz - (oz - z) * dx;
        const side = off > 0 ? 0 : 1;
        if (Math.abs(off) > 0.3) near[side] = Math.min(near[side] as number, Math.abs(off));
      }
      const [l, r] = near.map((d) => (d < BESIDE ? { half: d / 2, open: true } : { half: TRACK_HALF, open: false })) as [{ half: number; open: boolean }, { half: number; open: boolean }];
      return { x, y, z, dx, dz, left: l.half, right: r.half, leftOpen: l.open, rightOpen: r.open };
    }));
  }
  return out;
}

/** What a viaduct stands on: one pier for all tracks side by side. */
export interface RailPier {
  x: number;
  z: number;
  dx: number;
  dz: number;
  /** The height of the deck, and how far the deck reaches to each side of the pier's middle. */
  y: number;
  half: number;
  /** Columns: how far each is from the middle, across. */
  columns: number[];
}
/** Metres between piers, and how far one may be moved along to stand beside a road. */
const [PIER_EVERY, MOVES] = [27, [0, 3, -3, 6, -6, 9, -9, 12, -12]];
/** Half a column along the track and across it. */
export const [COLUMN_ALONG, COLUMN_ACROSS] = [0.8, 1.05];
/** A deck wider than this stands on two columns. */
const TWO_FROM = 11.5;
/** A viaduct lower than this is a bank. */
export const PIER_FROM = 2.2;

/** Sections by where they are, in squares as large as the furthest that is looked. */
type Near = (x: number, z: number, y: number, except: number) => Section | null;

function nearOf(sections: readonly Section[][]): Near {
  type Entry = { s: Section; track: number; order: number };
  const cells = new Map<number, Entry[]>();
  const key = (cx: number, cz: number): number => (cx + 4096) * 8192 + cz + 4096;
  let order = 0;
  sections.forEach((own, track) => {
    for (const s of own) {
      const k = key(Math.floor(s.x / STEP), Math.floor(s.z / STEP));
      const list = cells.get(k);
      if (list) list.push({ s, track, order: order++ });
      else cells.set(k, [{ s, track, order: order++ }]);
    }
  });
  return (x, z, y, except) => {
    let best: Entry | null = null;
    let least = STEP;
    const [cx, cz] = [Math.floor(x / STEP), Math.floor(z / STEP)];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cells.get(key(cx + i, cz + j)) ?? []) {
      if (o.track === except || Math.abs(o.s.y - y) >= LEVEL) continue;
      const off = Math.hypot(o.s.x - x, o.s.z - z);
      // Of two as near the first, whichever square it is in.
      if (off < least || (off === least && best !== null && o.order < best.order)) [best, least] = [o, off];
    }
    return best?.s ?? null;
  };
}

/** `isFree` says whether a column may stand on a spot: not on a road, a railway, or in a building. */
export function* pierSteps(tracks: readonly Track[], sections: readonly Section[][], isFree: (x: number, z: number) => boolean): Steps<RailPier[]> {
  const piers: RailPier[] = [];
  const near = nearOf(sections);
  yield { done: 0, total: 1 };
  let tried = 0;
  for (const [n, { line, raised }] of tracks.entries()) {
    if (!raised) continue;
    const own = sections[n] as Section[];
    let next = PIER_EVERY / 2;
    let gone = 0;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [own[i - 1] as Section, own[i] as Section];
      const long = Math.hypot(b.x - a.x, b.z - a.z);
      for (; next <= gone + long; next += PIER_EVERY) {
        if (tried++ % 6 === 5) yield { done: 0, total: 1 };
        for (const move of MOVES) {
          const found = pierAt(own, next + move, near, n);
          if (!found) continue;
          if (!found.columns.every((c) => [-1, 0, 1].every((k) => isFree(found.x + found.dz * c + found.dx * COLUMN_ALONG * k, found.z - found.dx * c + found.dz * COLUMN_ALONG * k)))) continue;
          if (!piers.some((p) => Math.hypot(p.x - found.x, p.z - found.z) < PIER_EVERY * 0.6)) piers.push(found);
          break;
        }
      }
      gone += long;
    }
  }
  return piers;
}

function pierAt(own: readonly Section[], along: number, near: Near, n: number): RailPier | null {
  let gone = 0;
  for (let i = 1; i < own.length; i++) {
    const [a, b] = [own[i - 1] as Section, own[i] as Section];
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    if (along < gone || along > gone + long) {
      gone += long;
      continue;
    }
    const t = (along - gone) / long;
    const [x, z, y] = [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, a.y + (b.y - a.y) * t];
    if (y < PIER_FROM) return null;
    const { dx, dz } = t < 0.5 ? a : b;
    // From this track out to both sides, as long as others go on beside it.
    let [left, right] = [0, 0];
    for (const side of [1, -1]) {
      let [at, open] = side === 1 ? [a.left, a.leftOpen] : [a.right, a.rightOpen];
      for (let k = 0; open && k < 6; k++) {
        const [px, pz] = [x + dz * side * (at + at), z - dx * side * (at + at)];
        const o = near(px, pz, y, n);
        if (!o) break;
        const same = o.dx * dx + o.dz * dz > 0;
        const [out, on] = (side === 1) === same ? [o.left, o.leftOpen] : [o.right, o.rightOpen];
        const off = (o.x - x) * dz * side - (o.z - z) * dx * side;
        if (off <= at) break;
        at = off + out;
        open = on;
      }
      if (side === 1) left = at;
      else right = at;
    }
    const middle = (left - right) / 2;
    const half = (left + right) / 2;
    return { x: x + dz * middle, z: z - dx * middle, dx, dz, y, half, columns: half * 2 > TWO_FROM ? [-half * 0.52, half * 0.52] : [0] };
  }
  return null;
}
