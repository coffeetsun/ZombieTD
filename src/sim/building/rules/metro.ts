import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan } from '../plan.ts';
import type { Storey } from '../storeys.ts';
import { cutFloor } from '../cut.ts';
import { hallFloor } from './sides.ts';

export const METRO = 1;
const RULE = ['metro', METRO] as const;

/** The floors of a station below ground: a hall with gates across the way, and below it the platform, which is one hall with its tracks. */
export function* metro(frame: Frame, storey: Storey, _rng: Rng, whole: Rng): Steps<FloorPlan> {
  if (storey.floor === frame.metro?.floor) return yield* cutFloor(frame, storey, { lines: [], useAt: () => ({ use: 'platform-hall', name: 'platform', keep: true }), order: [] }, ...RULE);
  const by = (share: number, least: number, most: number): number => Math.min(most, Math.max(least, storey.area * share));
  return yield* hallFloor(frame, storey, { rule: RULE, let: new Set(), hall: 'metro-hall', other: 'paid-hall', most: 0.24, split: { use: 'paid-hall', at: frame.metro?.gates ?? 0.4 }, sides: [
    { rooms: [['ticket-office', by(0.03, 9, 26)]], near: 'main' },
    { rooms: [['toilet', by(0.012, 5, 12)], ['duty-room', by(0.02, 9, 20)]], near: 'far' },
  ] }, whole.fork('sides', storey.floor));
}
