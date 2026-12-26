import type { Frame } from './frame.ts';
import { isOpen } from './ground.ts';
import { homesOf } from './home.ts';
import type { FloorPlan } from './plan.ts';
import { roomsOf } from './rooms.ts';
import { burns, shopsOn } from './shop.ts';
import { lampsOf, windowsOf } from './windows.ts';
import { wingOn } from './wing.ts';

/** Those that are dark at night like everybody's rooms. */
const WAKES: Readonly<Record<string, false>> = { ward: false, 'ward-bath': false, consult: false, treat: false, bureau: false, meeting: false, bunks: false, stock: false, records: false, linen: false, exercise: false };

/** Offices and schools are dark but for whoever comes in, and whoever watches. */
const WATCHES: ReadonlySet<string> = new Set(['office-lobby', 'guard']);
/** A mall is dark when it is shut, but for its concourses and whoever watches it. */
const SHUT: ReadonlySet<string> = new Set(['corridor', 'guard']);
/** In a hotel somebody comes home late: its lobby and its corridors never go dark. */
const LATE: ReadonlySet<string> = new Set(['hotel-lobby', 'corridor', 'nook', 'hotel-bar']);

/** Works are shut at night, but for whoever sits by the door. */
const WORKS_AT_NIGHT: ReadonlySet<string> = new Set(['duty-room', 'drivers']);

/** Places for everybody are dark but for where one comes in. */
const BY_THE_DOOR: ReadonlySet<string> = new Set(['foyer', 'desk-hall', 'guard', 'cloakroom']);

/** Of small buildings only these are for whoever comes by at night: a shed or a garage is dark. */
const ON_THE_STREET: ReadonlySet<string> = new Set(['kiosk', 'hut', 'toilet']);
/** What a house has below it is lit while somebody is down there. */
const cellarOf = (plan: FloorPlan, frame: Frame): boolean => plan.floor < 0 && (frame.kind === 'house' || frame.kind === 'misc');

/** For each room of a floor when its lamps are lit: a home, a shop and a firm have one switch for all their rooms. */
export function litOf(plan: FloorPlan, frame: Frame, seed: number): number[] {
  const shops = shopsOn(plan, frame, seed);
  const always = new Set(shops.filter((s) => burns(plan, s)).flatMap((s) => [...s.rooms.keys()]));
  // Somebody is always up in a hospital and at a station.
  const wing = wingOn(plan, frame, seed);
  if (!cellarOf(plan, frame)) for (const id of wing?.rooms.keys() ?? []) {
    const use = plan.rooms[id]?.use ?? '';
    if (wing?.house === 'hotel' ? LATE.has(use) : wing?.house === 'mall' ? SHUT.has(use) : wing?.house === 'office' || wing?.house === 'school' ? WATCHES.has(use) : wing?.house === 'works' ? WORKS_AT_NIGHT.has(use) : wing?.house === 'public' ? BY_THE_DOOR.has(use) : wing?.house === 'small' ? ON_THE_STREET.has(use) : (WAKES[use] ?? true)) always.add(id);
  }
  // Whoever comes home crosses the ground under the block.
  if (isOpen(frame.ground) && plan.floor === 0) for (const r of plan.rooms) if (r.use === 'void-deck' || r.use === 'deck') always.add(r.id);
  return lampsOf(plan, windowsOf(frame, plan), [...homesOf(plan, frame), ...(wing?.house === 'hotel' ? roomsOf(plan).map((r) => ({ rooms: [r.room, r.bath] })) : []), ...[...shops, ...(wing?.firms ?? [])].map((s) => ({ rooms: [...s.rooms.keys()] }))], always);
}
