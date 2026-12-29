import type { Role } from '../../content/patterns.ts';
import type { FirmType } from '../../content/firms.ts';
import type { Frame } from '../building/frame.ts';
import { hasHomes, type Household, livingOn, rolesOf } from '../building/household.ts';
import type { FloorPlan, Room } from '../building/plan.ts';
import { shopsOn } from '../building/shop.ts';
import { type Deals, peopleIn, wingOn } from '../building/wing.ts';
import { lets } from '../building/tenants.ts';

/** What a room is and whose, for whoever asks what is in its cupboards. */
export interface Whose {
  role: Role | null;
  /** Where somebody lives, whose home it is by its place on the floor. */
  home: number | null;
  /** Null in what is shared: corridors, stairs, lobbies. */
  people: Household | null;
  /** What is sold or done there. */
  trade: Deals | null;
  firm: FirmType | null;
  /** The front room of the shop or practice that it is of, which is its name on this floor. */
  unit?: number;
  /** How many people live there, for things that show them. */
  heads: number;
  /** Square metres of the home, or of the room. */
  area: number;
}

const HEADS: Readonly<Record<Household['who'], number>> = { one: 1, couple: 2, old: 2, sharers: 3, family: 4 };

const known = new WeakMap<FloorPlan, Map<number, Whose>>();

/** What each room of a floor is and whose, by the same rules as its furniture. Remembered by the plan. */
export function whoseOn(plan: FloorPlan, frame: Frame, seed: number): ReadonlyMap<number, Whose> {
  const had = known.get(plan);
  if (had) return had;
  const out = new Map<number, Whose>();
  const areaOf = (id: number): number => (plan.rooms[id] as Room).area;
  for (const shop of shopsOn(plan, frame, seed)) for (const [id, role] of shop.rooms) out.set(id, { role, home: null, people: shop.people, trade: shop.trade, firm: null, unit: shop.front, heads: 0, area: areaOf(id) });
  const wing = wingOn(plan, frame, seed);
  if (wing) for (const [id, role] of wing.rooms) if (!out.has(id)) out.set(id, { role, home: null, people: peopleIn(wing, id), trade: wing.trade, firm: wing.firms.find((f) => f.rooms.has(id))?.type ?? null, heads: 0, area: areaOf(id) });
  if (hasHomes(plan, frame)) for (const living of livingOn(plan, frame, seed)) {
    const area = living.home.rooms.reduce((s, r) => s + areaOf(r), 0);
    const children = living.people.who === 'family' ? 1 + (living.home.rooms.length > 5 ? 1 : 0) : 0;
    const heads = living.people.who === 'old' ? 1 + (living.home.id % 2) : living.people.who === 'family' ? 2 + children : HEADS[living.people.who];
    for (const [id, role] of rolesOf(plan, living)) if (!out.has(id)) out.set(id, { role, home: living.home.id, people: living.people, trade: null, firm: null, heads, area });
  }
  for (const r of plan.rooms) if (!out.has(r.id)) out.set(r.id, { role: lets(frame.kind) && (r.use === 'store' || r.use === 'room') ? 'stock' : (r.use as Role), home: null, people: null, trade: null, firm: null, heads: 0, area: r.area });
  known.set(plan, out);
  return out;
}
