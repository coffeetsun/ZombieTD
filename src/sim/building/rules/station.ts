import type { Trade } from '../../../content/trades.ts';
import { FIRE_FLOORS, POLICE_FLOORS, type Programme } from '../../../content/wings.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan } from '../plan.ts';
import type { Storey } from '../storeys.ts';
import type { Tenant } from '../tenants.ts';
import { letFloor } from './shops.ts';
import { type HallWish, wing } from './wings.ts';

/** 2: no large stores without windows, and none behind another. */
export const STATION = 2;
/** Square metres of a floor up to which a police station is a desk with a few rooms behind it, and a fire station a watch room. */
const SMALL = { police: 130, fire: 60 } as const;

/** Police and fire stations. Which of the two it is was decided before its doors were: a fire engine needs one. */
export function* station(frame: Frame, storey: Storey, _: Rng, whole: Rng): Steps<FloorPlan> {
  const rule = ['station', STATION] as const;
  const trade = frame.station ?? 'police';
  if (storey.area <= SMALL[trade] && storey.floor >= 0) return yield* small(frame, storey, trade, whole, rule);
  const main = frame.doors.find((d) => d.kind === 'main');
  const bay = frame.doors.find((d) => d.kind === 'bay');
  const halls: HallWish[] = [];
  if (trade === 'police' && main) halls.push({ use: 'front-desk', door: main, wide: [4.5, 10], deep: [3, 9], size: Math.min(80, Math.max(22, storey.area * 0.14)) });
  if (trade === 'fire') {
    const size = Math.min(190, storey.area * 0.42);
    if (bay) halls.push({ use: 'engines', door: bay, wide: [3.6, 13], deep: [5, 17], size });
    else if (main) halls.push({ use: 'gear-hall', door: main, wide: [5, 12], deep: [6, 15], size: size * 0.8 });
    if (bay && main) halls.push({ use: 'front-desk', door: main, wide: [3.5, 6], deep: [2.8, 6], size: Math.min(32, storey.area * 0.09) });
  }
  return yield* wing(frame, storey, {
    rule,
    programme: programmeOf(frame, storey, trade),
    wide: 1.75,
    reach: 7,
    halls,
    let: new Set([...frame.tenants.doors].filter(([, t]) => t.trade !== 'police' && t.trade !== 'fire').map(([i]) => i)),
  }, whole.fork('wing', storey.floor));
}

function programmeOf(frame: Frame, storey: Storey, trade: 'police' | 'fire'): Programme {
  const floors = trade === 'police' ? POLICE_FLOORS : FIRE_FLOORS;
  if (storey.floor < 0) return floors.below;
  if (storey.floor === 0) return frame.storeys.some((s) => s.floor > 0 && s.area > SMALL[trade]) ? floors.ground : floors.only;
  return storey.floor === 1 ? floors.first : floors.above;
}

/** A small one lets its floors to itself: a waiting room on each, with what lies behind it. */
export function* small(frame: Frame, storey: Storey, trade: Trade, whole: Rng, rule: readonly [string, number]): Steps<FloorPlan> {
  const own: Tenant = { point: null, trade };
  const doors = new Map(frame.tenants.doors);
  const main = frame.doors.findIndex((d) => d.kind === 'main');
  if (doors.size === 0 && main >= 0) doors.set(main, own);
  const floors = new Map(frame.storeys.filter((s) => s.floor > 0).map((s) => [s.floor, Array.from({ length: s.area > 190 ? 2 : 1 }, () => own)]));
  return yield* letFloor({ ...frame, tenants: { doors, floors, left: [] } }, storey, whole, rule, trade);
}
