import { isTrade } from '../../content/units.ts';
import { HALL_USES, wingRoom } from '../../content/wings.ts';
import type { RoomLook } from '../../content/insides.ts';
import type { Role } from '../../content/patterns.ts';
import type { Trade } from '../../content/trades.ts';
import { wingLook } from '../../content/wingLooks.ts';
import { createRng } from '../../core/rng.ts';
import type { Frame } from './frame.ts';
import type { Household } from './household.ts';
import type { FloorPlan } from './plan.ts';

/** The rooms of a hospital or a station that are nobody's shop: what each is, and in which colours. Worked out from the plan alone. */
export interface WingOn {
  trade: Trade;
  rooms: Map<number, Role>;
  people: Household;
}

/** An office is one wherever it is. */
const AS: Readonly<Record<string, Role>> = { bureau: 'office' };
const HALLS: ReadonlySet<string> = new Set(HALL_USES);

export function wingOn(plan: FloorPlan, frame: Frame, seed: number): WingOn | null {
  if (plan.rule !== 'clinic' && plan.rule !== 'station') return null;
  const rooms = new Map<number, Role>();
  // What belongs to a small practice is furnished with it.
  const practice = plan.rooms.some((r) => isTrade(r.use) && (r.use === 'hospital' || r.use === 'police'));
  for (const r of plan.rooms) {
    if (r.use === 'corridor' || r.use === 'hall') rooms.set(r.id, plan.rule === 'clinic' ? 'hallway' : 'passage');
    else if (!practice && (wingRoom(r.use) || HALLS.has(r.use))) rooms.set(r.id, AS[r.use] ?? (r.use as Role));
    else if (r.use === 'store') rooms.set(r.id, 'stock');
  }
  const luck = createRng(seed).fork('wing', frame.id);
  const turn = (): number => luck.int(0, 59);
  // A whole house buys the same of everything; each floor has walls of its own.
  const people: Household = { who: 'one', tidy: luck.pick([1, 1, 2] as const), wealth: 1, era: 'new', wood: turn(), cloth: turn(), paint: turn(), wall: turn() + plan.floor + 1, floor: turn(), tiles: turn() };
  return { trade: plan.rule === 'clinic' ? 'hospital' : (frame.station ?? 'police'), rooms, people };
}

/** What a room of it wears. Rooms of one kind that lie beside each other are not all alike. */
export const lookOfWing = ({ trade, people }: WingOn, role: Role, room: number): RoomLook | null => {
  const each = role === 'ward' || role === 'consult' || role === 'office' ? room : 0;
  return wingLook(role, trade !== 'hospital', people.wall + each);
};
