import { HOTEL_FLOORS, type Programme } from '../../../content/wings.ts';
import { TRADE_FACTS } from '../../../content/trades.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import type { Frame } from '../frame.ts';
import { hotelOf, leisureOf } from '../hotels.ts';
import type { FloorPlan } from '../plan.ts';
import type { Storey } from '../storeys.ts';
import type { LargeWish } from './large.ts';
import { type HallWish, wing } from './wings.ts';

export const HOTEL = 1;
/** Floors over the ground from which on the two at the top have suites. */
const TALL = 6;
const clamp = (v: number, least: number, most: number): number => Math.min(most, Math.max(least, v));

/** Hotels: a lobby and somewhere to eat on the ground, and rooms along corridors above, each with its bathroom by its door. */
export function* hotel(frame: Frame, storey: Storey, _: Rng, whole: Rng): Steps<FloorPlan> {
  // Its style is no matter here: that is for whoever furnishes it.
  const { kind } = hotelOf(frame, 0);
  const { area, floor } = storey;
  const small = kind === 'guesthouse';
  const main = frame.doors.find((d) => d.kind === 'main');
  const halls: HallWish[] = main ? [{ use: 'hotel-lobby', door: main, wide: small ? [2.8, 5] : [6, 18], deep: small ? [2.6, 5] : [4.4, 15], size: small ? clamp(area * 0.12, 11, 26) : clamp(area * 0.15, 42, 260), always: true }] : [];
  const large: LargeWish[] = [];
  const over = frame.storeys.filter((s) => s.floor > 0);
  const leisure = small ? null : leisureOf({ storeys: frame.storeys, id: frame.id }, whole.fork('leisure').int(0, 1_000_000));
  let programme: Programme = floor < 0 ? HOTEL_FLOORS.hotel.below : small ? (floor === 0 ? HOTEL_FLOORS.guesthouse.ground : HOTEL_FLOORS.guesthouse.rooms) : floor === 0 ? HOTEL_FLOORS.hotel.ground : HOTEL_FLOORS.hotel.rooms;
  if (floor === 0 && !small) {
    // Whoever rents a part of the house and cooks saves it its own kitchen.
    const eats = [...frame.tenants.doors.values()].some((t) => TRADE_FACTS[t.trade].does === 'cooks');
    const size = clamp(area * 0.16, 62, 300);
    if (!eats && area > 300) large.push({ use: 'restaurant-hall', size: [48, size], across: 5.4, behind: { use: 'galley', deep: clamp(size / 24, 2.6, 5.5) } });
  }
  if (!small && floor > 0) {
    if (leisure?.floor === floor) {
      programme = HOTEL_FLOORS.hotel[leisure.use];
      if (leisure.use === 'pool') large.push({ use: 'pool-hall', size: [58, clamp(area * 0.34, 80, 330)], across: 6.2 });
    } else if (over.length >= TALL && floor >= (over.at(-1)?.floor ?? 0) - 1) programme = HOTEL_FLOORS.hotel.suites;
  }
  const sleeps = programme.least !== undefined;
  return yield* wing(frame, storey, {
    rule: ['hotel', HOTEL],
    programme,
    wide: floor === 0 && !small ? 2.1 : small ? 1.45 : 1.75,
    reach: sleeps ? 7.4 : 8,
    halls,
    large,
    let: new Set(frame.tenants.doors.keys()),
  }, whole.fork('wing', floor));
}
