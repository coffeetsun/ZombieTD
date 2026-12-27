import { pieceOf } from '../../content/furniture.ts';
import { inRamp, PALETTE, type RampName } from '../../content/palette.ts';
import type { Role } from '../../content/patterns.ts';
import type { Colour } from '../../core/colour.ts';
import { RANKS, type Ranks } from '../../content/ranks.ts';
import type { Rng } from '../../core/rng.ts';
import type { Steps } from '../../core/steps.ts';
import type { WalkMap } from '../city/walk.ts';
import { deckOf, stiltsOf } from './bays.ts';
import { INNER, isWell, OUTER } from './cores.ts';
import { allOn } from './cut.ts';
import { meet, type Placed, type Quad, quadOf } from './fit.ts';
import type { Frame } from './frame.ts';
import type { Household } from './household.ts';
import type { FloorPlan, Room } from './plan.ts';
import { APART } from './pools.ts';
import { groundOf } from './room.ts';
import { ranksIn, VIEWS, wallsAs } from './ranks.ts';
import type { Glass } from './windows.ts';

/** One layout by luck, and where a room has no place for its ranks or for what they look at, the next that has; at last they look another way. */
function* bestOf(list: readonly Ranks[], first: Ranks, lay: (spec: Ranks, view: number) => Steps<Placed[]>): Steps<Placed[]> {
  let best: { placed: Placed[]; worth: number } = { placed: [], worth: -1 };
  for (let view = 0; view < VIEWS; view++) for (const spec of [first, ...list.filter((o) => o !== first)]) {
    if (view > 0 && !spec.focus) continue;
    const placed = yield* lay(spec, view);
    const units: ReadonlySet<string> = new Set(spec.units.flat().map((p) => p.piece));
    const [rows, sees] = [placed.some((p) => units.has(p.piece)), !spec.focus || placed.some((p) => !units.has(p.piece))];
    if (rows && sees) return placed;
    const worth = (rows ? 2 : 0) + (sees ? 1 : 0);
    if (worth > best.worth) best = { placed, worth };
  }
  return best.placed;
}

/** What is laid out through a whole room at once, before it is furnished part by part: ranks, and what belongs to a wall between two rooms. */
export function* laidIn(plan: FloorPlan, frame: Frame, room: Room, role: Role, people: Household, map: WalkMap, rng: Rng, tall: number, flats: readonly string[], glass: readonly Glass[]): Steps<Placed[]> {
  const gates = gatesBefore(plan, room, people, frame.metro !== null || frame.cores.some(isWell));
  const out: Placed[] = [...panesBetween(plan, room), ...gates];
  if (role === 'deck' && frame.ground === 'parking') return [...out, ...(yield* stiltsOf(plan, room, map, allOn(frame, plan.floor), rng.fork('stilts')))];
  if (role === 'deck') return [...out, ...(yield* deckOf(plan, room, map, allOn(frame, plan.floor), rng.fork('deck'), { last: !frame.storeys.some((s) => s.floor > plan.floor) }))];
  if (role === 'void-deck') return [...out, ...columnsIn(plan, room, map, frame.pieces[0]?.brush.tint ?? [220, 215, 205])];
  const list = (RANKS[role] ?? []).filter((r) => (!r.size || (room.area >= r.size[0] && room.area <= r.size[1])) && (!r.tall || (tall >= r.tall[0] && tall < r.tall[1])));
  if (list.length === 0) return out;
  const finish = ({ is, finishes, wears }: ReturnType<typeof pieceOf>): number => {
    const n = finishes.length;
    if (is === 'engine') return rng.int(0, n - 1);
    return (wears === 'wood' || is === 'table' ? people.wood : wears === 'cloth' || is === 'seat' ? people.cloth : people.paint) % n;
  };
  const ranks = yield* bestOf(list, rng.pick(list), (spec, view) => ranksIn(plan, room, map, allOn(frame, plan.floor), spec, rng.fork('ranks'), finish, tall, glass, view));
  // Nobody sits in the way out of the gates.
  if (role === 'cages-hall') out.push(...numbered(ranks, flats));
  out.push(...ranks.filter((p) => !gates.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 3.4)));
  return out;
}

/** Metres that have to be free around a column under a block: at the outline there are columns enough. */
const COLUMN_FREE = 1.25;
/** Metres behind a gap in the outline that stay free. */
const BEHIND_GAP = 2.4;

/** Under a block: its columns in rows along the house, painted as it is, and a lamp between each four of them, where `poolsOf` has its light. */
function columnsIn(plan: FloorPlan, room: Room, map: WalkMap, tint: Colour): Placed[] {
  const g = groundOf([room.ring, ...room.holes]);
  const [u0, v0, u1, v1] = g.box;
  const clearAt = (x: number, z: number): number => {
    const [c, r] = [Math.floor((x - map.originX) / map.cell), Math.floor((z - map.originZ) / map.cell)];
    return c < 0 || r < 0 || c >= map.width || r >= map.height ? -1 : (map.clear[r * map.width + c] as number) / 100;
  };
  /** Whether nothing is within so many metres along the house and across it. */
  const isFree = (x: number, z: number, most: number): boolean => {
    const [u, v] = g.toOwn(x, z);
    return [-1, -0.5, 0, 0.5, 1].every((a) => [-1, 0, 1].every((b) => {
      const [px, pz] = g.fromOwn(u + a * most, v + b * most);
      return g.has(px, pz) && clearAt(px, pz) > 0.1;
    }));
  };
  const gaps = plan.doors.filter((d) => d.outer !== null);
  const out: Placed[] = [];
  const [nu, nv] = [Math.max(1, Math.round((u1 - u0) / APART)), Math.max(1, Math.round((v1 - v0) / APART))];
  const off = (finish: string): number => {
    const [ramp, step] = finish.split(' ') as [RampName, string];
    return ([0, 1, 2] as const).reduce<number>((sum, i) => sum + Math.abs((PALETTE[inRamp(ramp, Number(step))]?.[i] ?? 0) - tint[i]), 0);
  };
  const { finishes } = pieceOf('column-block');
  const finish = finishes.indexOf(finishes.reduce((a, b) => (off(b) < off(a) ? b : a)));
  for (let i = 0; i <= nu * 2; i++) for (let j = 0; j <= nv * 2; j++) {
    const [x, z] = g.fromOwn(u0 + ((u1 - u0) * i) / (nu * 2), v0 + ((v1 - v0) * j) / (nv * 2));
    if (i % 2 === 0 && j % 2 === 0) {
      if (isFree(x, z, COLUMN_FREE) && !gaps.some((d) => Math.hypot(d.x - x, d.z - z) < BEHIND_GAP)) out.push({ piece: 'column-block', x, z, y: 0, turn: g.turn, finish, room: room.id });
    } else if (i % 2 === 1 && j % 2 === 1 && isFree(x, z, 0.95)) out.push({ piece: 'lamp-tube', x, z, y: pieceOf('lamp-tube').hangs ?? 2.55, turn: g.turn + Math.PI / 2, finish: 0, room: room.id });
  }
  return out;
}

/** Each cage has the number of a flat on its door, for as long as there are any. */
function numbered(cages: readonly Placed[], flats: readonly string[]): Placed[] {
  const { size, hangs = 1.6 } = pieceOf('figure-cage');
  return cages.filter((p) => p.piece === 'cage').slice(0, flats.length).flatMap((p, n) => {
    const text = [...(flats[n] as string)];
    const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
    const v = pieceOf(p.piece).size[1] / 2 + size[1] / 2 + 0.004;
    return text.map((figure, i): Placed => {
      const u = -(i - (text.length - 1) / 2) * 0.11;
      return { piece: 'figure-cage', x: p.x + c * v - s * u, z: p.z + s * v + c * u, y: hangs, turn: p.turn, finish: Number(figure), room: p.room };
    });
  });
}

/** Metres from one lane through the gates to the next, and how far behind the way in they begin: a door needs that much floor. */
const [LANE, BEHIND] = [1.2, 1];
/** Metres behind a gate for whoever has come through it. */
const WALKS = 0.75;
const HALLS: ReadonlySet<string> = new Set(['station-hall', 'metro-hall']);
/** The line of gates behind a way in from the hall, and glass at both of its ends, so that nobody goes around it. */
function gatesBefore(plan: FloorPlan, room: Room, people: Household, around: boolean): Placed[] {
  if (room.use !== 'paid-hall') return [];
  const [gate, fence] = [pieceOf('gate-ticket'), pieceOf('fence-glass')];
  const walls = wallsAs(plan, room);
  return plan.doors.flatMap((d): Placed[] => {
    if (d.a !== room.id && d.b !== room.id) return [];
    // A wide way in from the street that leads right to the trains has gates of its own.
    const from = d.outer !== null ? null : plan.rooms[d.a === room.id ? d.b : d.a];
    if (from === null ? d.width <= 2 : !from || !HALLS.has(from.use)) return [];
    const way = d.a === room.id ? -1 : 1;
    const [nx, nz] = [d.nx * way, d.nz * way];
    const put = (piece: string, u: number, v: number, across: boolean): Placed => ({ piece, x: d.x + nx * v - nz * u, z: d.z + nz * v + nx * u, y: 0, turn: Math.atan2(nz, nx) + (across ? Math.PI / 2 : 0), finish: people.paint % pieceOf(piece).finishes.length, room: room.id });
    const lanes = Math.max(1, Math.round(d.width / LANE));
    const half = (lanes * LANE) / 2;
    const own = groundOf([room.ring, ...room.holes]);
    /** The floor before every other door of the hall. */
    const zones = plan.doors.filter((o) => o !== d && (o.a === room.id || o.b === room.id)).map((o): Quad => {
      const into = o.a === room.id ? -1 : 1;
      return { x: o.x + o.nx * into * 0.5, z: o.z + o.nz * into * 0.5, c: o.nx * into, s: o.nz * into, hw: o.width / 2 + 0.05, hd: 0.5, y0: 0, y1: 2 };
    });
    // One can go on along the hall behind each of them, or it is not put there.
    const beyond = (p: Placed): Quad => {
      const far = (p.piece === 'gate-ticket' ? gate.size[1] : fence.size[0]) / 2 + WALKS / 2;
      return { x: p.x + nx * far, z: p.z + nz * far, c: nx, s: nz, hw: 0.1, hd: WALKS / 2, y0: 0, y1: 2 };
    };
    const side = half + gate.size[0] / 2 + fence.size[1] / 2 + 0.01;
    /** The line so far behind the way in, without what would stand in a wall, and whether all of it is in nobody's way. */
    const line = (behind: number): { all: Placed[]; there: Placed[]; good: boolean } => {
      // One gate more than there are lanes: the last ones stand at the glass.
      const row = Array.from({ length: lanes + 1 }, (_, i) => put('gate-ticket', -half + i * LANE, behind + (from ? 0 : 0.5) + gate.size[1] / 2, false));
      // Where a wall is that near, it does what the glass would.
      const all = [...row, ...[-1, 1].map((s) => put('fence-glass', s * side, (from ? INNER / 2 : OUTER) + fence.size[0] / 2 + 0.01, true))].filter((p) => !walls.some(({ w, q }) => Math.abs((w.bx - w.ax) * d.nx + (w.bz - w.az) * d.nz) > 0.1 * Math.hypot(w.bx - w.ax, w.bz - w.az) && meet(q, quadOf(p, pieceOf(p.piece)), 0.02)) && !walls.some(({ q }) => meet(q, beyond(p), 0)));
      const there = all.filter((p) => {
        const { x, z, c, s, hw, hd } = quadOf(p, pieceOf(p.piece));
        return own.holds(([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([a, b]) => [x + c * hd * a - s * hw * b, z + s * hd * a + c * hw * b] as const));
      });
      return { all, there, good: there.length === all.length && !there.some((p) => zones.some((q) => meet(q, quadOf(p, pieceOf(p.piece)), 0))) };
    };
    const first = line(BEHIND);
    if (first.good || !around) return first.all;
    // A little nearer or further, if that is in nobody's way. Where the hall is no deeper than that there are none.
    for (const behind of [0.75, 1.3, 1.7, 2.2, 2.6, 3]) {
      const other = line(behind);
      if (other.good && other.there.length >= first.there.length) return other.there;
    }
    // Else without those before another door: a stair may come up right behind the way in.
    const left = first.there.filter((p) => !zones.some((q) => meet(q, quadOf(p, pieceOf(p.piece)), 0)));
    return left.filter((p) => p.piece === 'gate-ticket').length * 2 > lanes ? left : [];
  });
}

/** Whoever works in one of these sees into the hall before it. */
const SEES: ReadonlySet<string> = new Set(['works-office', 'duty-room', 'control-room']);
/** A pane in the wall beside the door of such a room, on both of its sides. */
function panesBetween(plan: FloorPlan, room: Room): Placed[] {
  const { size, hangs = 1 } = pieceOf('glass-inner');
  return plan.doors.flatMap((d): Placed[] => {
    if (d.outer !== null || (d.a !== room.id && d.b !== room.id)) return [];
    const [a, b] = [plan.rooms[d.a], plan.rooms[d.b]];
    if (!a || !b || SEES.has(a.use) === SEES.has(b.use) || [a, b].some((r) => r.use === 'core' || r.use === 'corridor')) return [];
    const wall = plan.walls.find((w) => {
      const long = Math.hypot(w.bx - w.ax, w.bz - w.az);
      return !w.outer && w.rooms.includes(d.a) && w.rooms.includes(d.b) && long > 1 && Math.abs((d.x - w.ax) * (w.bz - w.az) - (d.z - w.az) * (w.bx - w.ax)) / long < 0.05 && Math.abs((d.x - w.ax) * (w.bx - w.ax) + (d.z - w.az) * (w.bz - w.az)) <= long * long;
    });
    if (!wall) return [];
    const long = Math.hypot(wall.bx - wall.ax, wall.bz - wall.az);
    const [dx, dz] = [(wall.bx - wall.ax) / long, (wall.bz - wall.az) / long];
    const at = (d.x - wall.ax) * dx + (d.z - wall.az) * dz;
    // On the side of the door that has more wall.
    const [before, behind] = [at - d.width / 2, long - at - d.width / 2];
    const need = size[0] + 0.7;
    if (Math.max(before, behind) < need) return [];
    const t = before > behind ? at - d.width / 2 - 0.3 - size[0] / 2 : at + d.width / 2 + 0.3 + size[0] / 2;
    const way = d.a === room.id ? -1 : 1;
    const [nx, nz] = [d.nx * way, d.nz * way];
    const off = INNER / 2 + size[1] / 2 + 0.004;
    return [{ piece: 'glass-inner', x: wall.ax + dx * t + nx * off, z: wall.az + dz * t + nz * off, y: hangs, turn: Math.atan2(nz, nx), finish: 0, room: room.id }];
  });
}
