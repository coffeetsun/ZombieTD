import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan } from '../plan.ts';
import type { Storey } from '../storeys.ts';
import { groundOf } from '../room.ts';
import { MALL_FROM } from '../tenants.ts';
import { mall } from './mall.ts';
import { offices } from './offices.ts';
import { letFloor } from './shops.ts';
import { hallFloor, type Side } from './sides.ts';

export const TERMINAL = 2;
const RULE = ['terminal', TERMINAL] as const;
const clamp = (v: number, least: number, most: number): number => Math.min(most, Math.max(least, v));
/** Square metres of a floor over the hall up to which one firm has it. */
const ONE_TO = 170;
/** The same of a small station from which on there are gates in it. */
const GATES_FROM = 70;
/** Metres across on average, up to which a station is a long narrow hall. */
const SLIM = 11;

/** Stations: a hall behind the main doors, gates across the way to the trains, and shops and offices above. */
export function* terminal(frame: Frame, storey: Storey, rng: Rng, whole: Rng): Steps<FloorPlan> {
  const { area, floor } = storey;
  if (floor > 0) {
    // Shops where many people come up, and firms over them.
    if (floor === 1 && area > MALL_FROM) return yield* mall(frame, storey, rng, whole);
    return area > ONE_TO ? yield* offices(frame, storey, rng, whole) : yield* letFloor(frame, storey, whole, RULE);
  }
  const by = (share: number, least: number, most: number): number => clamp(area * share, least, most);
  const some = (from: number, ...rooms: Side['rooms']): Side['rooms'] => (area >= from ? rooms : []);
  const toilet = by(0.008, 4, 15);
  const rented = new Set(frame.tenants.doors.keys());
  const base = { rule: RULE, let: rented, other: 'paid-hall' };
  const luck = whole.fork('sides', floor);
  // Shops of the map that have no door to the street stand along the hall, and open into it.
  // Where the hall is hardly wider than a platform there are few, and none beyond the gates.
  const [u0, v0, u1, v1] = groundOf(storey.shapes[0] ?? []).box;
  const slim = area / Math.max(1, u1 - u0, v1 - v0) < SLIM;
  const shops: Side[] = (frame.tenants.floors.get(0) ?? []).slice(0, slim ? 3 : undefined).map((t, n) => ({ rooms: [[t.trade, by(0.03, 14, 62) * (0.8 + 0.4 * luck.fork('shop', n).next())]], near: n % 3 === 2 && !slim ? 'far' : 'main' }));
  switch (frame.sort) {
    case 'bus':
    case 'ferry':
      return yield* hallFloor(frame, storey, { ...base, hall: `${frame.sort}-hall`, sides: [
        { rooms: [['ticket-office', by(0.05, 9, 34)], ['toilet', toilet], ...some(300, ['toilet', toilet])], near: 'main' },
        { rooms: some(140, ['duty-room', by(0.03, 10, 30)], ['stock', by(0.015, 5, 24)]), near: 'far' },
        ...shops,
      ] }, luck);
    case 'metro':
      return yield* hallFloor(frame, storey, { ...base, hall: 'metro-hall', most: 0.34, ...(area >= GATES_FROM ? { split: { use: 'paid-hall', at: 0.46 } } : {}), sides: [
        { rooms: area >= GATES_FROM ? [['ticket-office', by(0.05, 8, 26)], ...some(200, ['toilet', toilet])] : [], near: 'main' },
        { rooms: some(150, ['caretaker', by(0.02, 6, 14)], ['toilet', toilet]), near: 'far' },
        ...shops,
      ] }, luck);
    default:
      return yield* hallFloor(frame, storey, { ...base, hall: 'station-hall', most: 0.4, split: { use: 'paid-hall', at: 0.55 }, sides: [
        { rooms: [['ticket-office', by(0.02, 14, 60)], ['toilet', toilet], ['toilet', toilet]], near: 'main' },
        { rooms: some(600, ['waiting-room', by(0.02, 20, 120)], ['lost-property', by(0.008, 10, 36)]), near: 'main' },
        { rooms: [['staffroom', by(0.008, 10, 40)], ['control-room', by(0.008, 12, 44)], ['caretaker', by(0.004, 6, 18)], ...some(1500, ['toilet', toilet], ['toilet', toilet])], near: 'far' },
        ...shops,
      ] }, luck);
  }
}
