import { FIRMS, type FirmType, firmOfRoom, TURNS } from '../../content/firms.ts';
import type { Role } from '../../content/patterns.ts';
import { isTrade } from '../../content/units.ts';
import { wingRoom } from '../../content/wings.ts';
import { createRng } from '../../core/rng.ts';
import type { Frame } from './frame.ts';
import type { Household } from './household.ts';
import type { FloorPlan, Room } from './plan.ts';
import { windowsOf } from './windows.ts';

/** Who rents a part of an office floor: of what type it is, which rooms are its own, and in which colours. Worked out from the plan alone. */
export interface Firm {
  type: FirmType;
  /** The room that its front door opens into. */
  main: number;
  rooms: Map<number, Role>;
  people: Household;
}

/** Rooms that are somebody else's to furnish, or everybody's. */
const SHARED: ReadonlySet<string> = new Set(['corridor', 'core', 'lift', 'hall', 'office-lobby']);
/** What a room is called here, and what it is to whoever furnishes it. */
export const FIRM_ROLES: Readonly<Record<string, Role>> = { bureau: 'office', meeting: 'meeting-room' };
const TIDY: Readonly<Partial<Record<FirmType, readonly (0 | 1 | 2)[]>>> = { legal: [2, 1, 2], board: [2], studio: [1, 0, 1], tech: [1, 0], calls: [1, 0, 1] };
const WEALTH: Readonly<Partial<Record<FirmType, 0 | 1 | 2>>> = { legal: 2, board: 2, calls: 0, empty: 0 };

/** The firms of a floor, in the order of their rooms. No two of them have the same colours, and neither do those of the floor below. */
export function firmsOn(plan: FloorPlan, frame: Frame, seed: number): Firm[] {
  const out: Firm[] = [];
  const luck = createRng(seed).fork('firms of', frame.id);
  const base = Array.from({ length: 6 }, () => luck.int(0, 59));
  const floor = plan.floor + 20;
  const add = (type: FirmType, main: Room, rooms: Map<number, Role>): void => {
    const own = luck.fork(plan.floor, main.id);
    const n = out.length;
    // Each colour goes on by a step of its own from floor to floor, so that no two floors one over the other are alike.
    const turn = (i: number, by: number): number => (base[i] as number) + n + floor * by;
    out.push({ type, main: main.id, rooms, people: { who: 'one', tidy: own.pick(TIDY[type] ?? [1, 1, 2]), wealth: WEALTH[type] ?? 1, era: frame.age.era, wear: Math.min(1, frame.age.wear * (0.3 + 0.9 * own.fork('wear').next())), habits: null, wood: turn(0, 1), cloth: turn(1, 3), paint: turn(2, 2), wall: turn(3, 1), floor: turn(4, 2), tiles: turn(5, 1) } });
  };
  if (plan.rule === 'bare') {
    kept(plan, frame, add);
    return out;
  }
  const taken = new Set<number>();
  for (const main of plan.rooms) {
    const type = firmOfRoom(main.use);
    if (!type) continue;
    const rooms = new Map<number, Role>([[main.id, main.use as Role]]);
    for (const [r] of rooms) for (const d of plan.doors) {
      const other = plan.rooms[d.a === r ? d.b : d.b === r ? d.a : -1];
      if (!other || rooms.has(other.id) || taken.has(other.id) || other.core !== null || SHARED.has(other.use) || firmOfRoom(other.use) || isTrade(other.use) || !wingRoom(other.use)) continue;
      taken.add(other.id);
      rooms.set(other.id, FIRM_ROLES[other.use] ?? (other.use as Role));
    }
    add(type, main, rooms);
  }
  return out;
}

/** A floor from before firms had rooms of their own: each room is what suits its size and its light, and all of a floor is one firm. */
function kept(plan: FloorPlan, frame: Frame, add: (type: FirmType, main: Room, rooms: Map<number, Role>) => void): void {
  if (plan.floor <= 0) return;
  const glass = new Set(windowsOf(frame, plan).map((g) => g.room));
  const type = TURNS.filter((t) => FIRMS[t].plan === 'floor')[plan.floor % 4] as FirmType;
  const [lit, dark]: [Role[], Role[]] = [['meeting-room', 'cell', 'manager', 'cell'], ['archive', 'print', 'pantry', 'servers']];
  const rooms = new Map<number, Role>();
  const own = plan.rooms.filter((r) => (r.use === 'room' || r.use === 'hall') && r.core === null).sort((a, b) => b.area - a.area || a.id - b.id);
  if (own.length === 0) return;
  let [n, m] = [0, 0];
  for (const r of own) {
    if (r.area < 5) rooms.set(r.id, 'stock');
    else if (glass.has(r.id)) rooms.set(r.id, r.area > 34 ? (FIRMS[type].main as Role) : r.area > 20 ? 'meeting-room' : (lit[n++ % lit.length] as Role));
    else rooms.set(r.id, r.area > 60 ? (FIRMS[type].main as Role) : (dark[m++ % dark.length] as Role));
  }
  add(type, own[0] as Room, rooms);
}
