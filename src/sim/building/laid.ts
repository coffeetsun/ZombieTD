import { pieceOf } from '../../content/furniture.ts';
import type { Role } from '../../content/patterns.ts';
import { RANKS, type Ranks } from '../../content/ranks.ts';
import type { Rng } from '../../core/rng.ts';
import type { Steps } from '../../core/steps.ts';
import type { WalkMap } from '../city/walk.ts';
import { deckOf } from './bays.ts';
import { INNER, OUTER } from './cores.ts';
import { coresOn } from './cut.ts';
import { meet, type Placed, type Quad, quadOf } from './fit.ts';
import type { Frame } from './frame.ts';
import type { Household } from './household.ts';
import type { FloorPlan, Room } from './plan.ts';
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
  const gates = gatesBefore(plan, room, people);
  const out: Placed[] = [...panesBetween(plan, room), ...gates];
  if (role === 'deck') return [...out, ...(yield* deckOf(plan, room, map, coresOn(frame, plan.floor), rng.fork('deck'), { last: !frame.storeys.some((s) => s.floor > plan.floor) }))];
  const list = (RANKS[role] ?? []).filter((r) => (!r.size || (room.area >= r.size[0] && room.area <= r.size[1])) && (!r.tall || (tall >= r.tall[0] && tall < r.tall[1])));
  if (list.length === 0) return out;
  const finish = ({ is, finishes, wears }: ReturnType<typeof pieceOf>): number => {
    const n = finishes.length;
    if (is === 'engine') return rng.int(0, n - 1);
    return (wears === 'wood' || is === 'table' ? people.wood : wears === 'cloth' || is === 'seat' ? people.cloth : people.paint) % n;
  };
  const ranks = yield* bestOf(list, rng.pick(list), (spec, view) => ranksIn(plan, room, map, coresOn(frame, plan.floor), spec, rng.fork('ranks'), finish, tall, glass, view));
  // Nobody sits in the way out of the gates.
  if (role === 'cages-hall') out.push(...numbered(ranks, flats));
  out.push(...ranks.filter((p) => !gates.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 3.4)));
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
function gatesBefore(plan: FloorPlan, room: Room, people: Household): Placed[] {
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
    const v = BEHIND + (from ? 0 : 0.5) + gate.size[1] / 2;
    const half = (lanes * LANE) / 2;
    // One gate more than there are lanes: the last ones stand at the glass.
    const row = Array.from({ length: lanes + 1 }, (_, i) => put('gate-ticket', -half + i * LANE, v, false));
    // One can go on along the hall behind each of them, or it is not put there.
    const beyond = (p: Placed): Quad => {
      const far = (p.piece === 'gate-ticket' ? gate.size[1] : fence.size[0]) / 2 + WALKS / 2;
      return { x: p.x + nx * far, z: p.z + nz * far, c: nx, s: nz, hw: 0.1, hd: WALKS / 2, y0: 0, y1: 2 };
    };
    const side = half + gate.size[0] / 2 + fence.size[1] / 2 + 0.01;
    // Where a wall is that near, it does what the glass would.
    return [...row, ...[-1, 1].map((s) => put('fence-glass', s * side, (from ? INNER / 2 : OUTER) + fence.size[0] / 2 + 0.01, true))].filter((p) => !walls.some(({ w, q }) => Math.abs((w.bx - w.ax) * d.nx + (w.bz - w.az) * d.nz) > 0.1 * Math.hypot(w.bx - w.ax, w.bz - w.az) && meet(q, quadOf(p, pieceOf(p.piece)), 0.02)) && !walls.some(({ q }) => meet(q, beyond(p), 0)));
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
