import { homeLook, type RoomLook, roomLook } from '../../content/insides.ts';
import type { Kind } from '../../content/kinds.ts';
import type { Role, Who } from '../../content/patterns.ts';
import { SURFACES } from '../../content/surfaces.ts';
import { createRng, type Rng } from '../../core/rng.ts';
import type { Frame } from './frame.ts';
import { type Habit, habitsIn } from '../../content/district.ts';
import { type Home, homesOf } from './home.ts';
import type { FloorPlan, Room } from './plan.ts';
import { shopLook, shopsOn } from './shop.ts';
import { lookOfWing, peopleIn, wingOn } from './wing.ts';

/** Who lives in a home and how, as far as rooms show it. Nobody is at home yet. */
export interface Household {
  who: Who;
  /** 0 is a mess and 2 is spotless. */
  tidy: 0 | 1 | 2;
  wealth: 0 | 1 | 2;
  era: 'old' | 'new';
  /** From 0 to 1: how far what they have is worn, and the walls around it stained. */
  wear: number;
  /** What they do as people do in that part of the world. Null where nobody lives: there is everything. */
  habits: ReadonlySet<Habit> | null;
  /** Which finish its wooden, its woven and its painted things have. */
  wood: number;
  cloth: number;
  paint: number;
  /** What its walls and floors are, as places in the lists of `src/content/insides.ts`. */
  wall: number;
  floor: number;
  tiles: number;
}

/** The home with its place on the floor and who lives in it. `luck` is the same for a home whenever it is asked. */
export interface Living {
  home: Home;
  people: Household;
  luck: Rng;
}

/** A block that was built as an old shophouse shows it inside too. */
export const isOld = (frame: Pick<Frame, 'pieces'>): boolean => {
  const [piece] = frame.pieces;
  return piece !== undefined && (SURFACES[piece.brush.tiles[0] as number] ?? '').startsWith('flats-shophouse');
};

/** Who lives on a floor, home by home. Homes side by side never have the same colours. */
export function livingOn(plan: FloorPlan, frame: Frame, seed: number): Living[] {
  const homes = homesOf(plan, frame);
  const house = homes.length === 1 && homes[0]?.number === null;
  const building = createRng(seed).fork('homes', frame.id);
  const floor = house ? building : building.fork(plan.floor);
  const old = isOld(frame) || frame.age.era === 'old';
  const base = Array.from({ length: 6 }, () => floor.int(0, 59));
  return homes.map((home) => {
    const luck = house ? building.fork('home') : floor.fork('home', home.id);
    // Some have done up what they live in, and some never will.
    const [hand, does] = [luck.fork('wear').next(), luck.fork('habits')];
    const wear = hand < 0.22 ? frame.age.wear * 0.15 : Math.min(1, frame.age.wear * (0.55 + 0.75 * hand));
    const size = home.rooms.reduce((s, r) => s + (plan.rooms[r] as Room).area, 0);
    const beds = home.rooms.filter((r) => plan.rooms[r]?.use === 'bedroom').length;
    const own = (list: readonly Who[]): Who => luck.pick(list);
    const who = house
      ? own(['family', 'family', 'family', 'couple', 'old', 'old', 'sharers'])
      : size < 36 || beds === 0 ? own(['one', 'one', 'one', 'couple', 'old', 'one']) : beds === 1 ? own(['couple', 'couple', 'one', 'old', 'family']) : own(['family', 'family', 'family', 'sharers', 'old', 'couple']);
    const step = (list: readonly (0 | 1 | 2)[]): 0 | 1 | 2 => luck.pick(list);
    // The next one along is always another place in every list, whatever its length.
    const turn = (i: number, by: number): number => (base[i] as number) + home.id * by;
    return {
      home,
      luck,
      people: {
        who,
        tidy: step(who === 'sharers' || who === 'family' ? [0, 0, 1, 1, 2] : who === 'old' ? [1, 1, 2, 2] : [0, 1, 1, 2]),
        wealth: step(old ? [0, 0, 1, 1, 2] : [0, 1, 1, 2]),
        era: isOld(frame) || (old && hand >= 0.22) ? 'old' : 'new',
        wear,
        habits: habitsIn(frame.region, (habit) => does.fork(habit).next()),
        wood: turn(0, 1),
        cloth: turn(1, 1),
        paint: turn(2, 1),
        wall: turn(3, 1),
        floor: turn(4, 1),
        tiles: turn(5, 1),
      },
    };
  });
}

/** What each room is to whoever furnishes it. Bedrooms are told apart, and the plain rooms of old saves get a use. */
export function rolesOf(plan: FloorPlan, { home, people }: Living): Map<number, Role> {
  const out = new Map<number, Role>();
  const rooms = home.rooms.map((id) => plan.rooms[id] as Room).sort((a, b) => b.area - a.area || a.id - b.id);
  let [beds, plains] = [0, 0];
  for (const r of rooms) {
    if (r.use === 'bedroom') {
      // The largest is the parents'. In a house upstairs it is the same.
      out.set(r.id, people.who === 'family' && beds > 0 ? 'child' : 'bedroom');
      beds++;
    } else if (r.use === 'room') {
      const house = home.number === null;
      const first = plains === 0;
      out.set(r.id, r.area < 6 ? (r.area > 3.2 ? 'bath' : 'closet') : house ? (first && plan.floor === 0 ? 'open' : plains === 1 && plan.floor === 0 ? 'study' : 'bedroom') : first && r.area >= 13 ? 'studio' : 'bedroom');
      plains++;
    } else out.set(r.id, r.use as Role);
  }
  return out;
}

/** Whether somebody lives on a floor: in blocks of flats and houses, and over shops. */
export const hasHomes = (plan: FloorPlan, frame: Frame): boolean => frame.rule === 'flats' || frame.rule === 'house' || plan.rule === 'shops';

/** What is no bare cellar though it is below ground. */
const TILED: ReadonlySet<Role> = new Set<Role>(['mortuary', 'washhouse', 'changing', 'toilet']);

/** What the walls and the floor of each room of a floor wear. */
export function looksOf(plan: FloorPlan, frame: Frame, seed: number, kind: Kind): RoomLook[] {
  const out = plan.rooms.map((r): RoomLook => ({ ...roomLook(kind, r.use, plan.floor), wear: frame.age.wear * (r.core !== null || r.use === 'core' ? 0.8 : 0.6) }));
  // Under a mall there are shops like everywhere in it.
  const cellar = plan.floor < 0 && plan.rule !== 'mall' && plan.rule !== 'below' && plan.rule !== 'metro';
  for (const { rooms, trade, people } of shopsOn(plan, frame, seed)) if (!cellar) for (const [id, role] of rooms) out[id] = { ...shopLook(role, trade, people), wear: people.wear };
  const wing = wingOn(plan, frame, seed);
  if (wing) for (const [id, role] of wing.rooms) if (!cellar || TILED.has(role)) out[id] = { ...(lookOfWing(wing, role, id) ?? (out[id] as RoomLook)), wear: peopleIn(wing, id).wear };
  if (!hasHomes(plan, frame)) return out;
  for (const { home, people } of livingOn(plan, frame, seed)) {
    let beds = 0;
    for (const id of home.rooms) {
      const { use } = plan.rooms[id] as Room;
      out[id] = { ...homeLook(plan.floor < 0 ? 'cellar' : use, people, beds), wear: people.wear };
      if (use === 'bedroom') beds++;
    }
  }
  return out;
}
