import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan } from '../plan.ts';
import { RAMP_FLOOR } from '../ramp.ts';
import type { Storey } from '../storeys.ts';
import { hallFloor, type Side } from './sides.ts';

export const DECKS = 2;
/** Square metres from which on there is somebody who sweeps. */
const SWEPT = 500;

/** A parking deck: one floor of bays with a lobby of glass before every stair. The bays are laid when it is furnished: `src/sim/building/bays.ts`. */
export function* decks(frame: Frame, storey: Storey, _: Rng, whole: Rng, rule: readonly [string, number] = ['decks', DECKS], below: readonly Side[] = []): Steps<FloorPlan> {
  const own = new Set([...frame.tenants.doors].filter(([, t]) => t.trade !== 'hardware').map(([i]) => i));
  return yield* hallFloor(frame, storey, {
    rule, hall: 'deck', other: 'deck', landing: 'deck-lobby', let: own, ramp: storey.floor === RAMP_FLOOR ? frame.ramp : null,
    sides: storey.floor === 0 && storey.area > SWEPT ? [{ rooms: [['sweeper-store', 11], ...(storey.area > 1500 ? [['toilet', 6] as const] : [])], near: 'far' }] : below,
  }, whole.fork('sides', storey.floor));
}
