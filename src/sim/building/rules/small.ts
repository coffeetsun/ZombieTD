import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan } from '../plan.ts';
import type { Storey } from '../storeys.ts';
import { hallFloor, type Side } from './sides.ts';

export const SMALLS = 1;
const RULE = ['smalls', SMALLS] as const;
const HALL_OF: Readonly<Record<string, string>> = { shed: 'shed', garage: 'garage', kiosk: 'kiosk', toilets: 'toilet', guard: 'hut', shelter: 'shelter', plant: 'plant-hut', boathouse: 'boathouse', bunker: 'bunker' };
/** Square metres from which on public toilets have two sides, and from which on such a building has a second room. */
const [TWO_SIDES, SECOND] = [9, 24];

/** Sheds, garages, kiosks and huts: one room each, and one or two behind it where there is space. */
export function* smalls(frame: Frame, storey: Storey, _: Rng, whole: Rng): Steps<FloorPlan> {
  const { area, floor } = storey;
  const sort = frame.sort ?? 'shed';
  const by = (share: number, least: number, most: number): number => Math.min(most, Math.max(least, area * share));
  // What is above a hut is where its things are kept.
  const hall = floor === 0 ? (HALL_OF[sort] ?? 'shed') : 'shed';
  const behind: Side['rooms'] = floor !== 0 || area < SECOND ? [] :
    sort === 'kiosk' ? [['stock', by(0.16, 4.2, 26)], ...(area > 40 ? [['toilet', by(0.05, 3, 8)] as const] : [])]
      : sort === 'guard' ? [['toilet', by(0.12, 3, 6)]]
        : sort === 'bunker' || sort === 'boathouse' || sort === 'shed' ? [['stock', by(0.16, 4.4, 40)]]
          : [];
  return yield* hallFloor(frame, storey, {
    rule: RULE, hall, other: hall, let: new Set(frame.tenants.doors.keys()),
    ...(hall === 'toilet' && area > TWO_SIDES ? { split: { use: 'toilet', at: 0.5 } } : {}),
    sides: behind.length > 0 ? [{ rooms: behind, near: 'far' }] : [],
  }, whole.fork('sides', floor));
}
