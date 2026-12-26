import type { RoomLook } from '../../content/insides.ts';
import { BACK_LOOKS, OLD_SHOP, TRADE_LOOKS } from '../../content/tradeLooks.ts';
import { MALL_FLOORS } from '../../content/mall.ts';
import type { Role } from '../../content/patterns.ts';
import { TRADE_FACTS, type Trade } from '../../content/trades.ts';
import { backOf, type BackUse, isTrade } from '../../content/units.ts';
import { createRng } from '../../core/rng.ts';
import type { Frame } from './frame.ts';
import { type Household, isOld } from './household.ts';
import type { FloorPlan, Room } from './plan.ts';
import { lets } from './tenants.ts';

/** A shop, a place to eat, a practice or an office on a floor: its rooms, and how it looks. Worked out from the plan alone, so that floors from old saves have them too. */
export interface Shop {
  id: number;
  trade: Trade;
  /** The room that people come into. */
  front: number;
  /** What each of its rooms is to whoever furnishes it. */
  rooms: Map<number, Role>;
  /** Its colours, and how tidy it is kept. */
  people: Household;
}

const known = new WeakMap<FloorPlan, Shop[]>();

/** In a unit of somebody else's building a doctor's is a practice, and firemen who rent a room have an office. */
const AS: Partial<Record<Trade, Role>> = { hospital: 'clinic', fire: 'office' };
/** In a room of a floor that an older version made: smaller ones are no shop. */
const SHOP_FROM = 9;
/** The same in a mall, whose bare rooms were everything at once. */
const KEPT_SHOP = 14;

/** The shops of a floor. Those beside each other are one place apart in every list, so that no two are alike. */
export function shopsOn(plan: FloorPlan, frame: Frame, seed: number): Shop[] {
  const had = known.get(plan);
  if (had) return had;
  const fronts: { room: Room; trade: Trade }[] = [];
  const upstairs = [...(frame.tenants.floors.get(plan.floor) ?? [])];
  const luck = createRng(seed).fork('shops', frame.id, plan.floor);
  for (const room of [...plan.rooms].sort((a, b) => b.area - a.area)) {
    if (isTrade(room.use)) fronts.push({ room, trade: room.use });
    // Before shops had rooms of their own they were one bare room behind their door.
    else if (room.use === 'unit') {
      const door = plan.doors.find((d) => d.a === room.id && d.outer !== null && frame.tenants.doors.has(d.outer));
      fronts.push({ room, trade: frame.tenants.doors.get(door?.outer ?? -1)?.trade ?? 'gifts' });
    } else if (room.use === 'room' && plan.rule === 'bare' && frame.kind === 'mall' && room.area > KEPT_SHOP) fronts.push({ room, trade: luck.fork('kept', room.id).pick(MALL_FLOORS[plan.floor < 0 ? 'below' : 'dress']) });
    else if (room.use === 'room' && plan.rule === 'bare' && lets(frame.kind) && plan.floor > 0) fronts.push({ room, trade: room.area < SHOP_FROM ? 'office' : (upstairs.shift()?.trade ?? 'office') });
  }
  const [c, s] = lieOfRooms(plan);
  const along = (r: Room): number => {
    let [x, z] = [0, 0];
    for (let i = 0; i < r.ring.length; i += 2) [x, z] = [x + (r.ring[i] as number), z + (r.ring[i + 1] as number)];
    return ((x * c + z * s) * 2) / r.ring.length;
  };
  fronts.sort((a, b) => along(a.room) - along(b.room) || a.room.id - b.room.id);
  const base = Array.from({ length: 6 }, () => luck.int(0, 59));
  const old = isOld(frame) || frame.age.era === 'old';
  // A back room with a way to two shops is the first one's.
  const claimed = new Set<number>();
  const out = fronts.map(({ room, trade }, id): Shop => {
    const own = luck.fork('shop', room.id);
    const turn = (i: number): number => (base[i] as number) + id;
    const rooms = new Map<number, Role>([[room.id, room.area < SHOP_FROM && room.use === 'room' ? 'stock' : (AS[trade] ?? trade)]]);
    for (const [r] of rooms) for (const d of plan.doors) {
      const other = d.a === r ? d.b : d.b === r ? d.a : -1;
      const use = plan.rooms[other]?.use ?? '';
      if (!backOf(use) || claimed.has(other)) continue;
      claimed.add(other);
      rooms.set(other, use as BackUse);
    }
    return {
      id,
      trade,
      front: room.id,
      rooms,
      people: { who: 'one', tidy: own.pick([1, 1, 2, 2, 2, 0] as const), wealth: own.pick([0, 1, 1, 2] as const), era: old ? 'old' : 'new', wear: Math.min(1, frame.age.wear * (0.3 + 0.9 * own.fork('wear').next())), habits: null, wood: turn(0), cloth: turn(1), paint: turn(2), wall: turn(3), floor: turn(4), tiles: turn(5) },
    };
  });
  known.set(plan, out);
  return out;
}

/** Along the longest outer wall. */
function lieOfRooms(plan: FloorPlan): [number, number] {
  let [best, way]: [number, [number, number]] = [0, [1, 0]];
  for (const w of plan.walls) {
    const long = Math.hypot(w.bx - w.ax, w.bz - w.az);
    if (w.outer && long > best) [best, way] = [long, [(w.bx - w.ax) / long, (w.bz - w.az) / long]];
  }
  return way;
}

const from = <T>(list: readonly T[], i: number): T => list[i % list.length] as T;

/** What the walls and the floor of a room of a shop wear. */
export function shopLook(role: Role, trade: Trade, people: Household): RoomLook {
  const back = BACK_LOOKS[role as BackUse];
  const { walls, floors } = back ?? TRADE_LOOKS[trade];
  if (back) return { wall: from(walls, people.tiles), floor: from(floors, people.tiles + people.floor) };
  // In an old house every other shop has what was there before it.
  if (people.era === 'old' && people.paint % 2 === 0) return { wall: from(OLD_SHOP.walls, people.wall), floor: from(OLD_SHOP.floors, people.floor) };
  return { wall: from(walls, people.wall), floor: from(floors, people.floor) };
}

/** Whether light burns there all night: behind every shopfront, and where somebody is always up. */
export const burns = (plan: FloorPlan, { trade, front }: Shop): boolean => trade === 'convenience' || trade === 'hospital' || trade === 'police' || trade === 'fire' || (plan.floor === 0 && TRADE_FACTS[trade].does !== 'works' && plan.doors.some((d) => d.outer !== null && d.a === front));
