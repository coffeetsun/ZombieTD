import { isTrade } from '../../content/units.ts';
import { HALL_USES, wingRoom } from '../../content/wings.ts';
import type { RoomLook } from '../../content/insides.ts';
import type { Role } from '../../content/patterns.ts';
import type { Trade } from '../../content/trades.ts';
import { firmLook, type HouseKind, wingLook } from '../../content/wingLooks.ts';
import { createRng } from '../../core/rng.ts';
import { type Firm, FIRM_ROLES, firmsOn } from './firm.ts';
import type { Frame } from './frame.ts';
import type { Household } from './household.ts';
import type { FloorPlan } from './plan.ts';

/** The rooms of a large house with a purpose that are nobody's shop: what each is, and in which colours. Worked out from the plan alone. */
export interface WingOn {
  house: HouseKind;
  /** What the house deals in, for its stores and its colours. */
  trade: Trade;
  rooms: Map<number, Role>;
  people: Household;
  /** Those who rent a part of the floor and have colours of their own. */
  firms: readonly Firm[];
  /** The room where the box for first aid hangs, one on each floor. */
  aid: number | null;
}

const HOUSES: Readonly<Partial<Record<Frame['kind'], HouseKind>>> = { hospital: 'hospital', police_fire: 'station', office: 'office' };
/** What its corridors are to whoever furnishes them. */
const WAYS: Readonly<Record<HouseKind, Role>> = { hospital: 'hallway', station: 'passage', office: 'landing-work' };
/** The hall behind the main door of a floor that is still bare. */
const FIRST: Readonly<Record<HouseKind, Role>> = { hospital: 'reception', station: 'front-desk', office: 'office-lobby' };
/** An office is one wherever it is. */
const AS: Readonly<Record<string, Role>> = { bureau: 'office' };
const HALLS: ReadonlySet<string> = new Set(HALL_USES);

export function wingOn(plan: FloorPlan, frame: Frame, seed: number): WingOn | null {
  const house = HOUSES[frame.kind];
  if (!house) return null;
  const clinic = house === 'hospital';
  const rooms = new Map<number, Role>();
  // What belongs to a small practice is furnished with it.
  const practice = plan.rooms.some((r) => isTrade(r.use) && (r.use === 'hospital' || r.use === 'police') && plan.rule !== 'bare');
  const firms = house === 'office' ? firmsOn(plan, frame, seed) : [];
  for (const f of firms) for (const [id, role] of f.rooms) rooms.set(id, role);
  for (const r of plan.rooms) {
    if (rooms.has(r.id)) continue;
    const first = r.use === 'hall' && plan.rule === 'bare' && plan.floor === 0 && r.area > 18;
    // A floor from before these had rooms of their own: bare ones, and one hall behind the door.
    if (first) rooms.set(r.id, FIRST[house]);
    else if (r.use === 'room' && r.core === null && house !== 'office') rooms.set(r.id, clinic ? (plan.floor > 0 && r.area > 16 ? 'ward' : 'consult') : r.area > 45 ? 'mess' : 'office');
    else if (r.use === 'corridor' || r.use === 'hall') rooms.set(r.id, plan.floor < 0 && r.use === 'hall' && r.area > 18 && house === 'office' ? 'stock' : WAYS[house]);
    else if (!practice && (wingRoom(r.use) || HALLS.has(r.use))) rooms.set(r.id, (house === 'office' ? FIRM_ROLES[r.use] : AS[r.use]) ?? (r.use as Role));
    else if (r.use === 'store') rooms.set(r.id, 'stock');
  }
  const luck = createRng(seed).fork('wing', frame.id);
  const turn = (): number => luck.int(0, 59);
  // A whole house buys the same of everything; each floor has walls of its own.
  const people: Household = { who: 'one', tidy: luck.pick([1, 1, 2] as const), wealth: 1, era: 'new', wood: turn(), cloth: turn(), paint: turn(), wall: turn() + Math.abs(plan.floor), floor: turn(), tiles: turn() };
  const trade: Trade = house === 'hospital' ? 'hospital' : house === 'station' ? (frame.station ?? 'police') : 'office';
  return { house, trade, rooms, people, firms, aid: plan.floor < 0 || clinic || house === 'station' ? null : aidOf(plan, rooms) };
}

/** Everybody passes the box for first aid: it hangs in the largest corridor, in the lobby, or else where there is most wall. */
function aidOf(plan: FloorPlan, rooms: ReadonlyMap<number, Role>): number | null {
  const worth = (id: number): number => {
    const { use, area } = plan.rooms[id] as FloorPlan['rooms'][number];
    return (HALLS.has(use) ? 3000 : use === 'corridor' && area > 9 ? 2000 : use === 'pantry' ? 1000 : 0) + area;
  };
  return [...rooms.keys()].reduce<number | null>((best, id) => (best === null || worth(id) > worth(best) ? id : best), null);
}

/** Whose colours a room has. */
export const peopleIn = ({ firms, people }: WingOn, room: number): Household => firms.find((f) => f.rooms.has(room))?.people ?? people;

/** What a room of it wears. Rooms of one kind that lie beside each other are not all alike. */
export function lookOfWing(wing: WingOn, role: Role, room: number): RoomLook | null {
  const firm = wing.firms.find((f) => f.rooms.has(room));
  if (firm) return firmLook(firm.type, role, firm.people, room);
  const each = role === 'ward' || role === 'consult' || role === 'office' ? room : 0;
  return wingLook(role, wing.house, wing.people.wall + each);
}
