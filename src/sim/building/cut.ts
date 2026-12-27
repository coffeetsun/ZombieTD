import { layOutSteps, type NetEdge, type Seg, type Shape, segsOf, sizeOf, spotIn, straighten, widthOf } from '../../core/planar.ts';
import { contains } from '../../core/poly.ts';
import type { Steps } from '../../core/steps.ts';
import { at, type Core, corners, INNER, liftBox, longOf, offBox, OUTER, serves, stairBox, stepsBox, within } from './cores.ts';
import { isMoving, seenOn } from './escalators.ts';
import type { Frame } from './frame.ts';
import type { FloorPlan, InnerDoor, Room, Wall } from './plan.ts';
import { groundOf } from './room.ts';
import type { Storey } from './storeys.ts';

/**
 * Cutting a floor into rooms, shared by every rule. A rule only draws lines and says what the spots between them are
 * for. What comes out always fills the floor: pieces too small or too thin go to a neighbour, every room gets a door
 * where one fits, and a room that can have none is opened to the one beside it.
 */
export interface Cut {
  lines: Seg[];
  /** What a piece of floor is for, by a spot well inside it. Pieces with the same name that touch are one room. */
  useAt(x: number, z: number): Use;
  /** Rooms of this use are joined to the others last. A door leads there from whatever is named first. */
  order: readonly string[];
  /**
   * For floors of homes: what a door from a room that can be reached to one that cannot is worth, the least first, or
   * null where there must be none. The floor begins at what is `shared` then, and `order` is not asked.
   */
  leads?(from: Use, to: Use): number | null;
  /** Rooms that have a door between them although both can be reached already: a visit goes round then. */
  also?(a: Use, b: Use): boolean;
  /** How wide a door between two rooms is, the first that finds room. */
  widths?(a: Use, b: Use): readonly number[];
}

export interface Use {
  use: string;
  /** Pieces are one room only when this is the same as well: which shop, or which side of a wall. Null keeps pieces apart. */
  name: string | null;
  core?: number;
  /** The home that a room is part of. */
  home?: number;
  /** The room of a home that its front door opens into. */
  entry?: boolean;
  /** It stays a room of its own though it is small: a landing. */
  keep?: true;
  /** So small that its door is at the end of a wall: the rest of it is in one piece then. */
  aside?: true;
}

const DOOR = 0.9;
const NARROWEST = [DOOR] as const;
/** No side of an inner door is nearer to the end of its wall than this. */
const FROM_END = 0.3;
const SMALLEST = 4;
/** A piece narrower than this is no room. */
const NARROW = 0.8;
/** The same for a room of a home, which may be a closet. */
const OWN_ROOM = [1.3, 0.55] as const;
const SLIVER = 0.4;
/** Somebody needs this much room around them on both sides of a door, and stands this far from its middle. */
const [PERSON, STEP] = [0.32, 0.6];

const STOP = { done: 0, total: 1 };

const rectangle = (corner: readonly (readonly [number, number])[]): Seg[] => corner.map((p, i): Seg => [...p, ...(corner[(i + 1) % corner.length] as readonly [number, number])]);

/** The lines around the stairs and lifts of a floor. */
export const coreLines = (cores: readonly Core[]): Seg[] =>
  cores.flatMap((c) => {
    const lift = liftBox(c);
    return [...(c.open ? [] : rectangle(corners(c, stairBox(c), INNER / 2))), ...(lift ? rectangle(corners(c, lift, INNER / 2)) : [])];
  });

/** Which stair or lift a spot is in. An open stair has no room of its own. */
export function coreUse(cores: readonly Core[], x: number, z: number): Use | null {
  for (const c of cores) {
    // Most spots are nowhere near.
    const reach = longOf(c) + c.lane + 3;
    if (Math.abs(x - c.x) > reach || Math.abs(z - c.z) > reach) continue;
    const lift = liftBox(c);
    if (lift && offBox(c, lift, x, z) < INNER / 2) return { use: 'lift', name: `lift ${c.id}`, core: c.id };
    if (!c.open && offBox(c, stairBox(c), x, z) < INNER / 2) return { use: 'core', name: `core ${c.id}`, core: c.id };
  }
  return null;
}

/** Every stair that stands on a floor, as it is. */
export const allOn = (frame: Frame, floor: number): Core[] => frame.cores.filter((c) => serves(c, floor));
/** The escalators of a floor that stand open in a mall. */
export const movingOn = (frame: Frame, floor: number): Core[] => (frame.metro ? [] : allOn(frame, floor).filter((c) => c.open && isMoving(c)));
/** The stairs as a rule sees them: without the escalators that stand open, and those of a tower by the end that they have on this floor. */
export const coresOn = (frame: Frame, floor: number): Core[] => allOn(frame, floor).flatMap((c) => (frame.metro || !isMoving(c) ? [c] : c.open ? [] : [seenOn(c, floor)]));

interface Piece {
  use: Use;
  size: number;
  wide: number;
}

/** A straight stretch of wall between two rooms. */
interface Run {
  a: number;
  b: number;
  ax: number;
  az: number;
  bx: number;
  bz: number;
}

/** Joins edges that go straight on between the same two rooms. */
function runsOf(edges: readonly NetEdge[], name: (face: number) => number): Run[] {
  const ends = new Map<string, number[]>();
  const key = (x: number, z: number): string => `${x},${z}`;
  const live = edges.flatMap((e) => {
    const [a, b] = [e.left < 0 ? -1 : name(e.left), e.right < 0 ? -1 : name(e.right)];
    return a === b ? [] : [{ a, b, ax: e.ax, az: e.az, bx: e.bx, bz: e.bz }];
  });
  live.forEach((e, i) => {
    for (const k of [key(e.ax, e.az), key(e.bx, e.bz)]) {
      const list = ends.get(k);
      if (list) list.push(i);
      else ends.set(k, [i]);
    }
  });
  const used = new Uint8Array(live.length);
  const out: Run[] = [];
  live.forEach((e, i) => {
    if (used[i]) return;
    used[i] = 1;
    const run = { ...e };
    const [dx, dz] = [e.bx - e.ax, e.bz - e.az];
    const long = Math.hypot(dx, dz);
    for (const ahead of [true, false]) {
      for (;;) {
        const [x, z] = ahead ? [run.bx, run.bz] : [run.ax, run.az];
        // Where a third wall begins, the wall still goes on.
        const next = ends.get(key(x, z))?.find((j) => {
          const o = live[j] as Run;
          if (used[j]) return false;
          const [ox, oz] = [o.bx - o.ax, o.bz - o.az];
          const turn = (ox * dz - oz * dx) / long / Math.hypot(ox, oz);
          // A short piece may be a hair off by the rounding of its ends.
          if (Math.abs(turn) > 0.003 && Math.abs(ox * dz - oz * dx) / long > 0.003) return false;
          const same = ox * dx + oz * dz > 0;
          return (same ? o.a === run.a && o.b === run.b : o.a === run.b && o.b === run.a) && (ahead ? (same ? o.ax === x && o.az === z : o.bx === x && o.bz === z) : same ? o.bx === x && o.bz === z : o.ax === x && o.az === z);
        });
        if (next === undefined) break;
        used[next] = 1;
        const o = live[next] as Run;
        const [px, pz] = o.ax === x && o.az === z ? [o.bx, o.bz] : [o.ax, o.az];
        if (ahead) [run.bx, run.bz] = [px, pz];
        else [run.ax, run.az] = [px, pz];
      }
    }
    out.push(run);
  });
  return out;
}

/** Everything about doors on a floor whose rooms are named but not yet final. */
class Doors {
  private readonly runs: readonly Run[];
  private readonly cores: readonly Core[];
  private readonly coreOf: (room: number) => Use;
  private readonly widths: NonNullable<Cut['widths']>;
  private readonly known = new Map<string, InnerDoor | null>();
  readonly beside = new Map<number, Map<number, Run[]>>();

  constructor(runs: readonly Run[], cores: readonly Core[], use: (room: number) => Use, widths: Cut['widths'] = () => NARROWEST) {
    this.widths = widths;
    this.runs = runs;
    this.cores = cores;
    this.coreOf = use;
    for (const r of runs) {
      if (r.a < 0 || r.b < 0) continue;
      for (const [p, q] of [[r.a, r.b], [r.b, r.a]] as const) {
        const mine = this.beside.get(p) ?? new Map<number, Run[]>();
        mine.set(q, [...(mine.get(q) ?? []), r]);
        this.beside.set(p, mine);
      }
    }
  }

  /** Whether somebody has room to stand here, away from walls and slopes. */
  private roomy(x: number, z: number, more: number): boolean {
    for (const r of this.runs) {
      const least = (r.a < 0 || r.b < 0 ? OUTER : INNER / 2) + PERSON;
      // Most walls are nowhere near.
      if (x + least < Math.min(r.ax, r.bx) || x - least > Math.max(r.ax, r.bx) || z + least < Math.min(r.az, r.bz) || z - least > Math.max(r.az, r.bz)) continue;
      const dx = r.bx - r.ax;
      const dz = r.bz - r.az;
      const t = Math.max(0, Math.min(1, ((x - r.ax) * dx + (z - r.az) * dz) / (dx * dx + dz * dz)));
      const ox = x - r.ax - dx * t;
      const oz = z - r.az - dz * t;
      if (ox * ox + oz * oz < least ** 2) return false;
    }
    return this.cores.every((c) => offBox(c, stepsBox(c), x, z) >= PERSON - 0.05 + more);
  }

  /** Whether nothing lies across the way through a door: two walls may run a hand's width apart. */
  private through(own: Run, [ax, az]: readonly [number, number], [bx, bz]: readonly [number, number]): boolean {
    const [dx, dz] = [bx - ax, bz - az];
    return this.runs.every((r) => {
      if (r === own) return true;
      if ((r.ax - ax) * dz - (r.az - az) * dx > 0 === (r.bx - ax) * dz - (r.bz - az) * dx > 0) return true;
      const [ex, ez] = [r.bx - r.ax, r.bz - r.az];
      return (ax - r.ax) * ez - (az - r.az) * ex > 0 === (bx - r.ax) * ez - (bz - r.az) * ex > 0;
    });
  }

  /** A room with a stair is entered over its landing. */
  private lands(room: number, x: number, z: number): boolean {
    const { use, core } = this.coreOf(room);
    const c = this.cores.find((k) => k.id === core);
    if (!c) return true;
    const [u, v] = within(c, x, z);
    return use !== 'core' || (u < c.land && Math.abs(v) < c.lane);
  }

  between(p: number, q: number): InnerDoor | null {
    const [a, b] = p < q ? [p, q] : [q, p];
    const name = `${a} ${b}`;
    const known = this.known.get(name);
    if (known !== undefined) return known;
    const runs = [...(this.beside.get(a)?.get(b) ?? [])].sort((r, s) => Math.hypot(s.bx - s.ax, s.bz - s.az) - Math.hypot(r.bx - r.ax, r.bz - r.az));
    const lift = this.cores.find((c) => c.id === [a, b].map(this.coreOf).find((u) => u.use === 'lift')?.core);
    if (lift) {
      // As near as can be to the landing beside it.
      const [x, z] = at(lift, 0, 0);
      const spots = runs.flatMap((r) => [...this.along(r)]).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z));
      return this.keep(name, spots[0] ?? null);
    }
    if (this.coreOf(a).aside || this.coreOf(b).aside) {
      const spots = runs.slice(0, 1).flatMap((r) => [...this.along(r)]);
      const [first] = spots;
      const last = first && spots.reduce((far, d) => (Math.hypot(d.x - first.x, d.z - first.z) > Math.hypot(far.x - first.x, far.z - first.z) + 0.01 ? d : far));
      if (last) return this.keep(name, last);
    }
    // Not right beside the first step, if there is another spot.
    for (const width of this.widths(this.coreOf(a), this.coreOf(b))) for (const more of [0.12, 0]) for (const r of runs) for (const door of this.along(r, more, width)) return this.keep(name, door);
    return this.keep(name, null);
  }

  private keep(name: string, door: InnerDoor | null): InnerDoor | null {
    this.known.set(name, door);
    return door;
  }

  /** Every spot for a door in a wall, from its middle outward. */
  *along(r: Run, more = 0, width = DOOR): Generator<InnerDoor> {
    const [a, b] = r.a < r.b ? [r.a, r.b] : [r.b, r.a];
    const long = Math.hypot(r.bx - r.ax, r.bz - r.az);
    const most = long / 2 - width / 2 - FROM_END;
    if (most < 0) return;
    const [dx, dz] = [(r.bx - r.ax) / long, (r.bz - r.az) / long];
    // Left of the way from a to b, seen from above, is where `r.a` lies.
    const way = r.a === a ? 1 : -1;
    const [nx, nz] = [-dz * way, dx * way];
    for (let k = 0; k * 0.15 <= most + 0.15; k++) {
      for (const off of k === 0 ? [0] : [Math.min(most, k * 0.15), -Math.min(most, k * 0.15)]) {
        const [x, z] = [(r.ax + r.bx) / 2 + dx * off, (r.az + r.bz) / 2 + dz * off];
        const [near, far] = [[x - nx * STEP, z - nz * STEP], [x + nx * STEP, z + nz * STEP]] as [[number, number], [number, number]];
        if (this.lands(a, ...near) && this.lands(b, ...far) && this.roomy(...near, more) && this.roomy(...far, more) && this.through(r, near, far)) yield { a, b, x, z, nx, nz, width, outer: null };
      }
    }
  }
}

/** Makes the plan of a floor from a rule's lines. */
export function* cutFloor(frame: Frame, storey: Storey, { lines, useAt, order, leads, also, widths }: Cut, rule: string, version: number): Steps<FloorPlan> {
  const cores = coresOn(frame, storey.floor);
  const grounds = storey.shapes.map(groundOf);
  const outside = storey.floor === 0 ? frame.doors : [];
  const laid = yield* layOutSteps([...storey.shapes.flatMap(segsOf), ...coreLines(cores), ...lines]);
  const { faces, edges } = laid;
  yield STOP;
  const pieces = faces.map((face): Piece | null => {
    const spot = spotIn(face);
    if (!spot || !grounds.some((g) => g.has(spot.x, spot.z))) return null;
    return { use: coreUse(cores, spot.x, spot.z) ?? useAt(spot.x, spot.z), size: sizeOf(face), wide: widthOf(face) };
  });
  const parent = faces.map((_, i) => i);
  const root = (i: number): number => {
    let at = i;
    while (parent[at] !== at) at = parent[at] as number;
    return at;
  };
  const piece = (i: number): Piece => pieces[root(i)] as Piece;
  /** The first takes in the second. One that takes in a `whole` room also takes its front door. */
  const join = (into: number, from: number, whole = false): void => {
    const [p, q] = [root(into), root(from)];
    if (p === q) return;
    const [a, b] = [pieces[p] as Piece, pieces[q] as Piece];
    parent[q] = p;
    pieces[p] = { use: whole && b.use.entry && !a.use.entry && a.use.home === b.use.home ? { ...a.use, entry: true } : a.use, size: a.size + b.size, wide: Math.max(a.wide, b.wide) };
  };
  const inner = edges.map((e) => ({ ...e, left: pieces[e.left] ? e.left : -1, right: pieces[e.right] ? e.right : -1, long: Math.hypot(e.bx - e.ax, e.bz - e.az) }));
  const shared = inner.filter((e) => e.left >= 0 && e.right >= 0);
  for (const e of shared) if (piece(e.left).use.name !== null && piece(e.left).use.name === piece(e.right).use.name) join(e.left, e.right);
  // A room that lines cross is as wide as all of it, not as its widest part.
  const round = new Map<number, number>();
  for (const e of inner) {
    const [l, r] = [e.left < 0 ? -1 : root(e.left), e.right < 0 ? -1 : root(e.right)];
    if (l !== r) for (const i of [l, r]) if (i >= 0) round.set(i, (round.get(i) ?? 0) + e.long);
  }
  for (const [i, long] of round) {
    const own = pieces[i] as Piece;
    own.wide = Math.max(own.wide, (2 * own.size) / long);
  }
  let rounds = 0;
  /** Pieces that nobody can take. */
  const done = new Set<number>();
  // Pieces that are no rooms, the smallest first.
  for (;;) {
    const roots = faces.map((_, i) => i).filter((i) => pieces[i] && parent[i] === i);
    const poor = roots.filter((i) => {
      const { use, size, wide } = pieces[i] as Piece;
      const [least, thin] = use.home === undefined && !use.keep ? [SMALLEST, NARROW] : OWN_ROOM;
      return use.core === undefined && (size < least || wide < thin) && !done.has(i);
    }).sort((a, b) => (pieces[a] as Piece).size - (pieces[b] as Piece).size)[0];
    if (poor === undefined) break;
    if (rounds++ % 8 === 7) yield STOP;
    const { wide } = pieces[poor] as Piece;
    const beside = new Map<number, number>();
    for (const e of shared) {
      const [l, r] = [root(e.left), root(e.right)];
      if (l !== r && (l === poor || r === poor)) beside.set(l === poor ? r : l, (beside.get(l === poor ? r : l) ?? 0) + e.long);
    }
    const worth = ([i, long]: [number, number]): number => {
      const { use } = pieces[i] as Piece;
      // A sliver behind a stair belongs to the stair. Anything wider is somebody's nook.
      if (use.core !== undefined) return wide < SLIVER ? long + 2 : -1;
      return long + (use.use === (pieces[poor] as Piece).use.use ? 3 : 0) - (use.use === 'corridor' ? 2 : 0) + (use.home !== undefined && use.home === (pieces[poor] as Piece).use.home ? 30 : 0) + 10;
    };
    const best = [...beside].sort((p, q) => worth(q) - worth(p) || p[0] - q[0])[0];
    if (!best || worth(best) < 0) done.add(poor);
    else join(best[0], poor);
  }

  let doors: InnerDoor[] = [];
  // Doors, from the first room on: each room is joined to those that can be reached already.
  for (;;) {
    yield STOP;
    const runs = runsOf(inner, root);
    const make = new Doors(runs, cores, (i) => piece(i).use, widths);
    const rooms = faces.map((_, i) => i).filter((i) => pieces[i] && parent[i] === i);
    const rank = (i: number): number => {
      const at = order.indexOf(piece(i).use.use);
      return at < 0 ? order.length : at;
    };
    doors = [];
    const reached = new Set<number>();
    let alone: number | null = null;
    if (leads) {
      alone = yield* byWorth(make, rooms, reached, doors, leads);
    } else {
      for (const first of [...rooms].sort((a, b) => rank(a) - rank(b) || piece(b).size - piece(a).size)) {
        if (reached.has(first)) continue;
        // A piece of floor that touches none of those before it begins anew.
        if (reached.size > 0 && [...(make.beside.get(first)?.keys() ?? [])].length > 0 && connected(make, first, reached)) {
          alone = first;
          break;
        }
        reached.add(first);
        const list = [first];
        for (let k = 0; k < list.length; k++) {
          // Rooms that others lead on from come first in the list.
          list.splice(k, list.length - k, ...list.slice(k).sort((a, b) => rank(a) - rank(b)));
          if (k % 3 === 2) yield STOP;
          const from = list[k] as number;
          for (const to of [...(make.beside.get(from)?.keys() ?? [])].sort((a, b) => rank(a) - rank(b) || a - b)) {
            if (reached.has(to)) continue;
            const door = make.between(from, to);
            if (!door) continue;
            doors.push(door);
            reached.add(to);
            list.push(to);
          }
        }
      }
    }
    if (alone === null) {
      if (also) for (const a of rooms) for (const b of make.beside.get(a)?.keys() ?? []) {
        if (a >= b || !also(piece(a).use, piece(b).use) || doors.some((d) => (d.a === a && d.b === b) || (d.a === b && d.b === a))) continue;
        const door = make.between(a, b);
        if (door) doors.push(door);
      }
      break;
    }
    // Every wall it has is too short for a door: it is opened to whatever it shares the most wall with.
    const long = [...(make.beside.get(alone) ?? [])].map(([i, r]) => [i, r.reduce((s, e) => s + Math.hypot(e.bx - e.ax, e.bz - e.az), 0) - (piece(i).use.use === 'lift' || (leads && piece(i).use.core !== undefined && piece(alone as number).use.core === undefined) ? 1000 : 0) + (leads && reached.has(i) ? 200 : 0) + (piece(i).use.home !== undefined && piece(i).use.home === piece(alone as number).use.home ? 500 : 0)] as const).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    const [into] = long[0] as readonly [number, number];
    if (leads) {
      const [own, other] = [piece(alone), piece(into)];
      // In a home the larger of two rooms goes on being what it was. Nobody's room goes into a stair.
      if (own.use.home !== undefined && own.use.home === other.use.home && own.size > other.size) join(alone, into, true);
      else join(into, alone, true);
      continue;
    }
    if (piece(alone).use.core !== undefined || piece(into).use.core === undefined) join(into, alone);
    else join(alone, into);
  }

  /** Doors where they are worth the most, one after the other. Gives back a room that has none, or null. */
  function* byWorth(make: Doors, rooms: readonly number[], reached: Set<number>, found: InnerDoor[], worth: NonNullable<Cut['leads']>): Steps<number | null> {
    const faceAt = (x: number, z: number): number => faces.findIndex((f, i) => pieces[i] && contains(f, x, z));
    const spots = [...cores.filter((c) => c.open).map((c) => faceAt(...at(c, c.land / 2, 0))), ...outside.map((d) => faceAt(d.x - d.nx * 0.45, d.z - d.nz * 0.45))];
    const starts = new Set([...spots.filter((i) => i >= 0).map(root), ...rooms.filter((i) => piece(i).use.core !== undefined && piece(i).use.use === 'core')]);
    // On a floor in pieces each begins at its own stairs. Where there are none at all, at the largest room.
    if (starts.size === 0) starts.add([...rooms].sort((a, b) => piece(b).size - piece(a).size)[0] as number);
    // Stairs first, then where customers come in: a shop leads on to its stock, and the stock's own door is only its second.
    const early = (i: number): number => (piece(i).use.use === 'core' ? 2 : piece(i).use.entry ? 1 : 0);
    const inTurn = [...starts].sort((a, b) => early(b) - early(a));
    const [first] = inTurn;
    const queue: { from: number; to: number; cost: number }[] = [];
    const add = (i: number): void => {
      reached.add(i);
      for (const to of make.beside.get(i)?.keys() ?? []) {
        const cost = reached.has(to) ? null : worth(piece(i).use, piece(to).use);
        if (cost !== null) queue.push({ from: i, to, cost });
      }
    };
    const grow = function* (): Steps<void> {
      let n = 0;
      while (queue.length > 0) {
        if (n++ % 6 === 5) yield STOP;
        queue.sort((a, b) => a.cost - b.cost || a.from - b.from || a.to - b.to);
        const { from, to } = queue.shift() as (typeof queue)[number];
        if (reached.has(to)) continue;
        const door = make.between(from, to);
        if (!door) continue;
        found.push(door);
        add(to);
      }
    };
    if (first !== undefined) add(first);
    yield* grow();
    // Whatever else has a stair or a door to the street of its own.
    for (const i of inTurn) {
      if (reached.has(i)) continue;
      add(i);
      yield* grow();
    }
    // A room of a home that can be reached first, then whatever is smallest.
    const homes = new Set([...reached].map((i) => piece(i).use.home));
    const left = rooms.filter((i) => !reached.has(i)).sort((a, b) => Number(homes.has(piece(b).use.home) && piece(b).use.home !== undefined) - Number(homes.has(piece(a).use.home) && piece(a).use.home !== undefined) || piece(a).size - piece(b).size);
    for (const i of left) if (connected(make, i, reached)) return i;
    if (left.length === 0) return null;
    // It touches nothing that can be reached: a piece of floor of its own, with no stair.
    return null;
  }

  const roots = faces.map((_, i) => i).filter((i) => pieces[i] && parent[i] === i);
  const uses = roots.map((i) => (pieces[i] as Piece).use);
  doors = doors.map((d) => ({ ...d, a: roots.indexOf(d.a), b: roots.indexOf(d.b) }));
  yield STOP;
  const net = laid.join(faces.map((_, i) => (pieces[i] ? roots.indexOf(root(i)) : -1)));
  yield STOP;

  const rooms = uses.map((use, id): Room => {
    const [ring, ...holes] = (net.faces[id] ?? []).map((r) => straighten(r));
    return { id, use: use.use, ring: ring ?? [], holes, area: sizeOf([ring ?? [], ...holes]), core: use.core ?? null };
  });
  const walls = runsOf(net.edges, (i) => i).map((r): Wall => ({ ax: r.ax, az: r.az, bx: r.bx, bz: r.bz, outer: r.a < 0 || r.b < 0, rooms: [r.a, r.b] }));
  outside.forEach((d) => {
    const spot = ontoWall(walls, d.x, d.z);
    const room = rooms.find((r) => groundOf([r.ring, ...r.holes]).has(d.x - d.nx * 0.45, d.z - d.nz * 0.45));
    if (room) doors.push({ a: room.id, b: -1, ...spot, nx: d.nx, nz: d.nz, width: d.width, outer: frame.doors.indexOf(d) });
  });
  return {
    building: frame.building,
    floor: storey.floor,
    rule,
    version,
    rooms,
    walls,
    doors,
    stairs: allOn(frame, storey.floor).map((c) => ({ core: c.id, up: c.to > storey.floor, down: c.from < storey.floor })),
    fellBack: false,
  };
}

/** Every spot where one of these rooms could have one more inner door. */
export function* moreDoors(plan: FloorPlan, frame: Frame, near: ReadonlySet<number>): Generator<InnerDoor> {
  const runs = plan.walls.map((w): Run => ({ a: w.rooms[0], b: w.rooms[1], ax: w.ax, az: w.az, bx: w.bx, bz: w.bz }));
  const make = new Doors(runs, coresOn(frame, plan.floor), (id) => ({ use: plan.rooms[id]?.use ?? '', name: null, ...(plan.rooms[id]?.core === null ? {} : { core: plan.rooms[id]?.core as number }) }));
  for (const r of runs) if (r.a >= 0 && r.b >= 0 && (near.has(r.a) || near.has(r.b))) yield* make.along(r);
}

/** Whether a room touches, over any number of others, one that is reached. */
function connected(make: Doors, from: number, reached: ReadonlySet<number>): boolean {
  const seen = new Set([from]);
  for (const i of seen) {
    if (reached.has(i)) return true;
    for (const next of make.beside.get(i)?.keys() ?? []) seen.add(next);
  }
  return false;
}

/** The spot of the outer walls that is nearest: a door may stand a few centimetres off after parts were joined. */
export function ontoWall(walls: readonly Wall[], x: number, z: number): { x: number; z: number } {
  let best = { x, z, off: 0.5 };
  for (const w of walls) {
    if (!w.outer) continue;
    const [dx, dz] = [w.bx - w.ax, w.bz - w.az];
    const t = Math.max(0, Math.min(1, ((x - w.ax) * dx + (z - w.az) * dz) / (dx * dx + dz * dz)));
    const [px, pz] = [w.ax + dx * t, w.az + dz * t];
    const off = Math.hypot(px - x, pz - z);
    if (off < best.off) best = { x: px, z: pz, off };
  }
  return { x: best.x, z: best.z };
}

/** The stretches of a line inside a shape. */
export function clipLine(shape: Shape, ax: number, az: number, bx: number, bz: number): Seg[] {
  const [dx, dz] = [bx - ax, bz - az];
  const cuts: number[] = [];
  for (const ring of shape) {
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const [px, pz, qx, qz] = [ring[j], ring[j + 1], ring[i], ring[i + 1]] as [number, number, number, number];
      const [s, t] = [(px - ax) * dz - (pz - az) * dx, (qx - ax) * dz - (qz - az) * dx];
      if (s > 0 === t > 0) continue;
      const k = s / (s - t);
      const [x, z] = [px + (qx - px) * k, pz + (qz - pz) * k];
      cuts.push(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    }
  }
  cuts.sort((a, b) => a - b);
  const out: Seg[] = [];
  for (let k = 0; k + 1 < cuts.length; k += 2) {
    const [from, to] = [Math.max(0, cuts[k] as number), Math.min(1, cuts[k + 1] as number)];
    if (to - from > 1e-6) out.push([ax + dx * from, az + dz * from, ax + dx * to, az + dz * to]);
  }
  return out;
}
