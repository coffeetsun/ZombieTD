import { BEHIND_COUNTER, FOUND_IN, FOUND_IN_ROOM, MORE_OF_HOME, ON_STAIRS } from '../../content/finds.ts';
import { type Part, ROOM_CROWDS, ROOM_ELSE } from '../../content/people.ts';
import type { Trade } from '../../content/trades.ts';
import { COMES_TO, STAFF_OF, WARDROBE_OF, type Wardrobe } from '../../content/wear.ts';
import { createRng, type Rng } from '../../core/rng.ts';
import type { Frame } from '../building/frame.ts';
import { hasHomes } from '../building/household.ts';
import type { FloorPlan } from '../building/plan.ts';
import { schoolOf } from '../building/schools.ts';
import { type Shop, shopsOn } from '../building/shop.ts';
import { wingOn } from '../building/wing.ts';
import { type Family, familiesOn } from './families.ts';

/** One of those who were there. */
export interface Person {
  /** Their name for chance: the same one each time that the floor is asked. */
  id: string;
  part: Part;
  wardrobe: Wardrobe;
  /** The room they are in. */
  room: number;
  /** Their home on this floor, or null. */
  home: number | null;
  old: boolean;
}

const PASSED: ReadonlySet<string> = new Set(['corridor', 'lobby', 'hall', 'residents', 'washing', 'lockers', 'cycles']);

/** Draws rooms by how many people are in each at such an hour. */
function drawer(plan: FloorPlan, use: (id: number) => string, only: (id: number) => boolean = () => true): (luck: Rng) => number {
  const own = plan.rooms.filter((r) => r.use !== 'lift' && only(r.id));
  const list = own.length > 0 ? own : plan.rooms;
  const weights = list.map((r) => r.area * (ROOM_CROWDS[use(r.id)] ?? ROOM_ELSE) + 1e-6);
  const all = weights.reduce((a, b) => a + b, 0);
  return (luck) => {
    let left = luck.next() * all;
    for (const [i, w] of weights.entries()) if ((left -= w) < 0) return list[i]?.id ?? 0;
    return list.at(-1)?.id ?? 0;
  };
}

/** Those of a floor where people live: a home at a time, some of them with more than one. */
function* neighbours(plan: FloorPlan, frame: Frame, seed: number, luck: Rng): Generator<Person> {
  const rooms = (id: number): string => plan.rooms[id]?.use ?? '';
  const stairs = drawer(plan, rooms, (id) => PASSED.has(rooms(id)));
  const passer = (n: number): Person => ({ id: `${frame.id}/${plan.floor}/on the way ${n}`, part: 'resident', wardrobe: 'home', room: stairs(luck.fork('on the way', n)), home: null, old: false });
  const order = familiesOn(plan, frame, seed).map((family) => ({ family, turn: luck.fork('home', family.home.id).next() })).sort((a, b) => a.turn - b.turn || a.family.home.id - b.family.home.id).map((o) => o.family);
  const hasStairs = plan.rooms.some((r) => PASSED.has(r.use));
  /** One more round of it takes those who were left over. */
  const taken = new Map<Family, number>();
  let n = 0;
  const own = function* (family: Family, most: number): Generator<Person> {
    const { home, living, grown } = family;
    const each = luck.fork('of', home.id);
    const inside = drawer(plan, rooms, (id) => home.rooms.includes(id) && rooms(id) !== 'balcony');
    for (let k = taken.get(family) ?? 0; k < Math.min(grown, most); k++) {
      taken.set(family, k + 1);
      yield { id: `${frame.id}/${plan.floor}/${home.id}/${k}`, part: 'resident', wardrobe: 'home', room: inside(each.fork(k)), home: home.id, old: living.people.who === 'old' };
    }
  };
  for (const family of order) {
    const more = luck.fork('more', family.home.id);
    let most = 1;
    while (most <= MORE_OF_HOME.length && more.next() < (MORE_OF_HOME[most - 1] as number)) most++;
    yield* own(family, most);
    if (hasStairs && more.next() < ON_STAIRS * 1.5) yield passer(n++);
  }
  for (const family of order) yield* own(family, Infinity);
  for (;;) yield passer(n++);
}

/** Those of any other floor: each in a room as full rooms are drawn, and there for what one goes there for. */
function* strangers(plan: FloorPlan, frame: Frame, seed: number, luck: Rng): Generator<Person> {
  const shopOf = new Map<number, Shop>();
  for (const shop of shopsOn(plan, frame, seed)) for (const id of shop.rooms.keys()) shopOf.set(id, shop);
  const wing = wingOn(plan, frame, seed);
  const role = (id: number): string => shopOf.get(id)?.rooms.get(id) ?? wing?.rooms.get(id) ?? plan.rooms[id]?.use ?? '';
  const room = drawer(plan, (id) => (role(id) in ROOM_CROWDS ? role(id) : (plan.rooms[id]?.use ?? '')));
  // Those who learn are children, but in a college.
  const grown = frame.kind !== 'school' || schoolOf(frame) === 'college';
  const partIn = (id: number, own: Rng): { part: Part; trade: Trade | null } => {
    const shop = shopOf.get(id);
    if (shop) {
      const works = shop.trade === 'office' ? 'worker' : 'staff';
      return shop.front === id && works === 'staff' && own.next() >= BEHIND_COUNTER ? { part: COMES_TO[shop.trade] ?? 'customer', trade: null } : { part: works, trade: shop.trade };
    }
    const part = own.pick(FOUND_IN_ROOM[role(id)] ?? FOUND_IN[wing?.house ?? 'small']);
    return { part: frame.kind === 'school' && !grown && part === 'student' ? 'teacher' : part, trade: null };
  };
  for (let n = 0; ; n++) {
    const own = luck.fork('one', n);
    const at = room(own);
    const { part, trade } = partIn(at, own);
    yield { id: `${frame.id}/${plan.floor}/${n}`, part, wardrobe: (trade && part === 'staff' && STAFF_OF[trade]) || WARDROBE_OF[part], room: at, home: null, old: own.next() < 0.12 };
  }
}

/** Over shops there are homes and shops on one floor: both, by how much of it is whose. */
function* both(homes: Generator<Person>, others: Generator<Person>, share: number, luck: Rng): Generator<Person> {
  for (;;) yield (luck.next() < share ? homes : others).next().value as Person;
}

/** So many of the people of a floor, in the order in which they turn: asked for more, there come others after the same ones. */
export function personsOn(plan: FloorPlan, frame: Frame, seed: number, count: number): Person[] {
  const luck = createRng(seed).fork('persons', frame.id, plan.floor);
  const area = (ids: Iterable<number>): number => [...ids].reduce((sum, id) => sum + (plan.rooms[id]?.area ?? 0), 0);
  const lived = hasHomes(plan, frame) ? area(familiesOn(plan, frame, seed).flatMap((f) => f.home.rooms)) : 0;
  const rented = lived > 0 ? area(shopsOn(plan, frame, seed).flatMap((s) => [...s.rooms.keys()])) : 1;
  const all = lived === 0 ? strangers(plan, frame, seed, luck) : rented === 0 ? neighbours(plan, frame, seed, luck) : both(neighbours(plan, frame, seed, luck), strangers(plan, frame, seed, luck), lived / (lived + rented), luck.fork('whose'));
  const out: Person[] = [];
  while (out.length < count) out.push(all.next().value as Person);
  return out;
}
