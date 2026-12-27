import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan, FloorRule } from '../plan.ts';
import type { Storey } from '../storeys.ts';
import { clinic } from './clinic.ts';
import { decks } from './decks.ts';
import { hotel } from './hotel.ts';
import { mall } from './mall.ts';
import { metro } from './metro.ts';
import { offices } from './offices.ts';
import { school } from './school.ts';
import { hallFloor, type HallFloor, type Side } from './sides.ts';
import { station } from './station.ts';

export const BELOW = 3;
const RULE = ['below', BELOW] as const;
/** Square metres from which on cars stand under a house of firms, a hotel or shops, and under a block of flats. */
const [CARS_FROM, CARS_UNDER_FLATS] = [900, 2500];

/** The rules of these say themselves what is below them. */
const OWN: Readonly<Partial<Record<Frame['kind'], FloorRule>>> = { office: offices, hotel, mall, hospital: clinic, school, police_fire: station };

/** Whoever comes here comes by car. */
const DRIVEN_TO: ReadonlySet<Frame['kind']> = new Set<Frame['kind']>(['office', 'hotel', 'mall']);

/** Floors below ground: what a house keeps there, and the plant that all of it hangs on. */
export function* below(frame: Frame, storey: Storey, rng: Rng, whole: Rng): Steps<FloorPlan> {
  const { area, floor } = storey;
  const own = OWN[frame.kind];
  if (frame.metro) return yield* metro(frame, storey, rng, whole);
  const plant = (share: number, least: number, most: number): Side => ({ rooms: [['boiler-room', Math.min(most, Math.max(least, area * share))]], near: 'far' });
  // Where the map has shops below there are shops, and else by luck; every floor under those is for cars.
  const shops = frame.kind === 'mall' && floor === -1 && ((frame.tenants.floors.get(floor)?.length ?? 0) > 0 || whole.fork('below').next() < 0.5);
  // Since step 10 there is a deck only where cars have a way down to it.
  const cars = frame.kind === 'parking' || frame.ramp ? true : frame.ramp === null ? false : (area > CARS_FROM && DRIVEN_TO.has(frame.kind) && !shops) || (area > CARS_UNDER_FLATS && frame.kind === 'flats');
  if (cars) return yield* decks(frame, storey, rng, whole, RULE, [plant(0.03, 14, 80), { rooms: [['stock', Math.min(40, area * 0.02)]], near: 'far' }]);
  if (own) return yield* own(frame, storey, rng, whole);
  // Shops along concourses below a large station, where the map has more of them than its hall has room for.
  if (frame.kind === 'station' && floor === -1 && frame.tenants.floors.has(floor)) return yield* mall(frame, storey, rng, whole);
  return yield* hallFloor(frame, storey, { rule: RULE, ...programmeOf(frame, area, plant), let: new Set() }, whole.fork('sides', floor));
}

function programmeOf(frame: Frame, area: number, plant: (share: number, least: number, most: number) => Side): Pick<HallFloor, 'hall' | 'sides' | 'other' | 'most'> {
  const by = (share: number, least: number, most: number): number => Math.min(most, Math.max(least, area * share));
  const some = (from: number, ...rooms: Side['rooms']): Side['rooms'] => (area >= from ? rooms : []);
  switch (frame.kind) {
    case 'flats':
      return { hall: 'cages-hall', sides: [
        { rooms: [['washing', by(0.04, 12, 46)], ['cycles', by(0.06, 14, 70)]], near: 'stairs' },
        plant(0.05, 12, 64),
        { rooms: [['refuse', by(0.02, 7, 24)]], near: 'stairs' },
      ] };
    case 'house':
      return { hall: 'cellar-hall', other: 'cellar-hall', most: 0.6, sides: [plant(0.1, 4, 9), { rooms: some(34, ['larder', by(0.12, 4.4, 9)]), near: 'far' }, { rooms: some(56, ['hobby-room', by(0.26, 13, 26)]), near: 'far' }] };
    case 'shop':
    case 'food':
    case 'supermarket':
      return { hall: 'stock-hall', sides: [plant(0.06, 4.4, 40), { rooms: [...some(40, ['cold', by(0.1, 5, 30)]), ...some(90, ['staffroom', by(0.1, 10, 30)], ['toilet', by(0.03, 3, 8)])], near: 'stairs' }] };
    case 'public':
      return frame.sort === 'library'
        ? { hall: 'closed-stack', other: 'closed-stack', sides: [plant(0.05, 8, 50), { rooms: some(160, ['stock', by(0.05, 8, 40)]), near: 'far' }] }
        : { hall: 'stock-hall', sides: [plant(0.06, 6, 60), { rooms: [...some(60, ['archive', by(0.08, 7, 38)]), ...some(260, ['staffroom', by(0.05, 12, 36)], ['toilet', by(0.02, 3, 10)])], near: 'stairs' }, { rooms: some(320, [frame.sort === 'museum' ? 'collection' : 'props', by(0.12, 20, 86)]), near: 'far' }] };
    case 'misc':
      return { hall: 'bunker', other: 'bunker', sides: area > 24 ? [plant(0.12, 4, 12)] : [] };
    default:
      return { hall: 'stock-hall', sides: [plant(0.06, 8, 80), { rooms: [...some(90, ['staffroom', by(0.05, 10, 36)], ['changing', by(0.05, 9, 40)]), ...some(160, ['toilet', by(0.02, 3, 12)], ['archive', by(0.03, 6, 36)])], near: 'stairs' }] };
  }
}
