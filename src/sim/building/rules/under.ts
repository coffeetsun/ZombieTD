import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan } from '../plan.ts';
import type { Storey } from '../storeys.ts';
import { hallFloor, type Side } from './sides.ts';

export const UNDER = 1;
/** Square metres from which on somebody keeps a broom under the block. */
const SWEPT = 500;

/**
 * The ground floor of a block that stands open: one floor between its columns, with the stairs and lifts in it. A room is
 * only where the outline has no gaps (`openings` in `doors.ts`): shops of the map, and now and then one for the residents.
 */
export function* under(frame: Frame, storey: Storey, _: Rng, whole: Rng): Steps<FloorPlan> {
  const parking = frame.ground === 'parking';
  const hall = parking ? 'deck' : 'void-deck';
  const sides: Side[] = parking ? [] : [{ rooms: [['residents', 34]], near: 'far', deep: [4, 7] }];
  if (storey.area > SWEPT) sides.push({ rooms: [['refuse', 6]], near: 'far' });
  return yield* hallFloor(frame, storey, { rule: ['under', UNDER], hall, other: hall, let: new Set(frame.tenants.doors.keys()), sides }, whole.fork('sides', 0));
}
