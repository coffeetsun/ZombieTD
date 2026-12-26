import { pieceOf } from '../../src/content/furniture.ts';
import type { RoomLook } from '../../src/content/insides.ts';
import type { Frame } from '../../src/sim/building/frame.ts';
import type { Placed } from '../../src/sim/building/furnish.ts';
import { homesOf } from '../../src/sim/building/home.ts';
import { livingOn, looksOf, rolesOf } from '../../src/sim/building/household.ts';
import type { FloorPlan, Room } from '../../src/sim/building/plan.ts';
import { roomsOf } from '../../src/sim/building/rooms.ts';
import { shopsOn } from '../../src/sim/building/shop.ts';
import { wingOn } from '../../src/sim/building/wing.ts';

/** A thing as somebody sees it who stands in the door of its room: `u` metres ahead and `v` to the side. */
export interface Thing {
  piece: string;
  finish: number;
  u: number;
  v: number;
}
export interface RoomThings {
  role: string;
  things: readonly Thing[];
}

/** Metres. A thing is in the same place when it is no further off than this. */
const NEAR = 0.5;

/** How many things of two lists of one piece are in the same places. */
function placesIn(a: readonly Thing[], b: readonly Thing[], mirror: 1 | -1): number {
  const left = [...b];
  let same = 0;
  for (const t of a) {
    const i = left.findIndex((o) => Math.hypot(o.u - t.u, o.v - t.v * mirror) <= NEAR);
    if (i < 0) continue;
    left.splice(i, 1);
    same++;
  }
  return same;
}

function coloursIn(a: readonly Thing[], b: readonly Thing[]): number {
  const left = b.map((t) => t.finish);
  return a.reduce((same, t) => {
    const i = left.indexOf(t.finish);
    if (i < 0) return same;
    left.splice(i, 1);
    return same + 1;
  }, 0);
}

/** For each thing three questions: is there such a one, does it stand there, has it that colour. How many are yes for both rooms. */
function agreed(a: RoomThings, b: RoomThings): number {
  const [of, other] = [Map.groupBy(a.things, (t) => t.piece), Map.groupBy(b.things, (t) => t.piece)];
  const pairs = [...of].flatMap(([piece, own]) => (other.has(piece) ? [[own, other.get(piece) as Thing[]] as const] : []));
  const plain = pairs.reduce((s, [p, q]) => s + Math.min(p.length, q.length) + coloursIn(p, q), 0);
  // A room and its mirror picture are the same room to whoever walks in.
  return 2 * (plain + Math.max(...([1, -1] as const).map((m) => pairs.reduce((s, [p, q]) => s + placesIn(p, q, m), 0))));
}
const asked = (r: RoomThings): number => 3 * r.things.length;

/** What share of the things, the places and the colours of two rooms agree: 1 for the same room, 0 where nothing is shared. */
export const sameness = (a: RoomThings, b: RoomThings): number => (asked(a) + asked(b) === 0 ? 1 : agreed(a, b) / (asked(a) + asked(b)));

/** The same for homes and shops of several rooms: each is held against the one of its role that it is most like. */
export function samenessOf(a: readonly RoomThings[], b: readonly RoomThings[]): number {
  const all = [...a, ...b].reduce((s, r) => s + asked(r), 0);
  if (all === 0) return 1;
  const left = [...b];
  let same = 0;
  for (const room of a) {
    const best = left.map((o, i) => [o.role === room.role ? agreed(room, o) : -1, i] as const).reduce((x, y) => (y[0] > x[0] ? y : x), [-1, -1] as const);
    if (best[0] < 0) continue;
    left.splice(best[1], 1);
    same += best[0];
  }
  return same / all;
}

/** Something that ought not to be like the others of its role: a flat, a shop, a hotel room, a classroom, an office cell, a ward. */
export interface Unit {
  role: string;
  building: number;
  floor: number;
  /** Its first room. */
  room: number;
  /** All of them, to draw them by. */
  ids: readonly number[];
  rooms: RoomThings[];
}

const HOTEL: ReadonlySet<string> = new Set(['room-single', 'room-double', 'room-twin', 'room-family', 'suite']);
const ROOMS: ReadonlySet<string> = new Set(['classroom', 'class-small', 'cell', 'partner', 'manager', 'ward', 'consult']);

const LIVED: ReadonlySet<string> = new Set(['living', 'open', 'studio', 'bedsit', 'bedroom', 'child', 'kitchen', 'bath', 'dining', 'study']);

/** The units of a furnished floor. Rooms of flats are told apart too, though it is the flats that must differ. */
export function unitsOn(plan: FloorPlan, frame: Frame, seed: number, placed: readonly Placed[]): Unit[] {
  const looks = looksOf(plan, frame, seed, frame.kind);
  const byRoom = Map.groupBy(placed, (p) => p.room);
  const roomThings = (id: number, role: string): RoomThings => thingsOf(plan, plan.rooms[id] as Room, role, byRoom.get(id) ?? [], looks[id]);
  const unit = (role: string, rooms: readonly (readonly [number, string])[]): Unit => ({ role, building: frame.building, floor: plan.floor, room: rooms[0]?.[0] ?? 0, ids: rooms.map(([id]) => id), rooms: rooms.map(([id, r]) => roomThings(id, r)) });
  const out: Unit[] = [];
  if ((frame.rule === 'flats' || plan.rule === 'shops') && plan.floor >= 0) for (const living of livingOn(plan, frame, seed)) if (homesOf(plan, frame).length > 1) {
    const roles = [...rolesOf(plan, living)];
    out.push(unit('flat', roles), ...roles.filter(([, role]) => LIVED.has(role)).map(([id, role]) => unit(`in a flat: ${role}`, [[id, role]])));
  }
  for (const s of shopsOn(plan, frame, seed)) out.push(unit(`shop ${s.trade}`, [...s.rooms]));
  const wing = wingOn(plan, frame, seed);
  if (wing?.house === 'hotel') for (const { room, bath } of roomsOf(plan)) out.push(unit(`hotel ${wing.rooms.get(room)}`, [room, ...(bath === null || bath < 0 ? [] : [bath])].map((id) => [id, wing.rooms.get(id) ?? ''])));
  for (const [id, role] of wing?.rooms ?? []) if (ROOMS.has(role) && !HOTEL.has(role)) out.push(unit(role, [[id, role]]));
  return out;
}

/** What is in a room as one sees it from its door, its walls and floor among it. */
function thingsOf(plan: FloorPlan, room: Room, role: string, placed: readonly Placed[], look: RoomLook | undefined): RoomThings {
  const door = plan.doors.find((d) => d.a === room.id || d.b === room.id);
  const way = door?.b === room.id ? 1 : -1;
  const [x, z, nx, nz] = door ? [door.x, door.z, door.nx * way, door.nz * way] : [room.ring[0] ?? 0, room.ring[1] ?? 0, 1, 0];
  const things = placed.filter((p) => p.piece !== 'figure').map((p): Thing => ({ piece: pieceOf(p.piece) && p.piece, finish: p.finish, u: (p.x - x) * nx + (p.z - z) * nz, v: (p.z - z) * nx - (p.x - x) * nz }));
  return { role, things: [...things, ...(look ? [look.wall, look.floor].map((piece): Thing => ({ piece, finish: 0, u: 0, v: 0 })) : [])] };
}

export interface Pair {
  role: string;
  sameness: number;
  a: Unit;
  b: Unit;
}

/** Every two units of one role that somebody may see one after the other. Homes and rooms of a building on one floor or on floors beside it, shops of one trade anywhere in a place. */
export function pairsOf(units: readonly Unit[]): Pair[] {
  const out: Pair[] = [];
  units.forEach((a, i) => {
    for (const b of units.slice(i + 1)) {
      if (a.role !== b.role) continue;
      const shop = a.role.startsWith('shop');
      if (!shop && (a.building !== b.building || Math.abs(a.floor - b.floor) > 1)) continue;
      out.push({ role: a.role, sameness: samenessOf(a.rooms, b.rooms), a, b });
    }
  });
  return out;
}
