import { isTrade } from '../../../content/units.ts';
import type { Kind } from '../../../content/kinds.ts';
import { createRng } from '../../../core/rng.ts';
import { runAll, type Steps } from '../../../core/steps.ts';
import { mend, reachSteps } from '../floorWalk.ts';
import type { Frame } from '../frame.ts';
import { homeOfRooms } from '../home.ts';
import type { FloorPlan, FloorRule } from '../plan.ts';
import { rounded } from '../stored.ts';
import type { Storey } from '../storeys.ts';
import { bare, open } from './bare.ts';
import { clinic } from './clinic.ts';
import { flats, plainFlat } from './flats.ts';
import { hotel } from './hotel.ts';
import { house } from './house.ts';
import { mall } from './mall.ts';
import { offices } from './offices.ts';
import { school } from './school.ts';
import { shops } from './shops.ts';
import { station } from './station.ts';

/**
 * How each kind of building is cut into rooms. A later step adds a rule to this list and names it for its kinds. A
 * floor that somebody has seen is kept in the save, so a rule may change: its version goes up then.
 */
export const RULES: Readonly<Record<string, FloorRule>> = { bare, flats, house, shops, clinic, station, offices, school, hotel, mall };

const RULE_OF: Partial<Record<Kind, string>> = { flats: 'flats', house: 'house', shop: 'shops', food: 'shops', supermarket: 'shops', hospital: 'clinic', police_fire: 'station', office: 'offices', school: 'school', hotel: 'hotel', mall: 'mall' };

export const ruleFor = (kind: Kind): string => RULE_OF[kind] ?? 'bare';

/** Where a floor of these cannot be mended the first rule cuts it. */
const GIVES_WAY: ReadonlySet<string> = new Set(['flats', 'shops', 'clinic', 'station', 'offices', 'school', 'hotel', 'mall']);

/** A rule's own plan where all of it can be walked, else the first rule's, and at last one open room around the stairs. */
export function* planWith(rule: FloorRule, frame: Frame, storey: Storey, seed: number): Steps<FloorPlan> {
  const plan = rounded(yield* rule(frame, storey, createRng(seed).fork('floor', frame.id, storey.floor), createRng(seed).fork('building', frame.id)));
  if ((yield* reachSteps(plan, frame)).ok) return plan;
  if (GIVES_WAY.has(plan.rule)) {
    // Not from one home into the next, if it can be helped.
    const home = homeOfRooms(plan);
    const shop = (i: number): boolean => isTrade(plan.rooms[i]?.use ?? '');
    const own = rounded(yield* mend(plan, frame, (a, b) => home[a] === home[b] && !(shop(a) && shop(b))));
    if ((yield* reachSteps(own, frame)).ok) return own;
  }
  const mended = rounded(yield* mend(plan, frame));
  if ((yield* reachSteps(mended, frame)).ok) return mended;
  if (plan.rule === 'flats') {
    const one = yield* plainFlat(frame, storey);
    const plain = one && rounded(one);
    return plain && (yield* reachSteps(plain, frame)).ok ? plain : yield* planWith(bare, frame, storey, seed);
  }
  if (GIVES_WAY.has(plan.rule)) return yield* planWith(bare, frame, storey, seed);
  return yield* openFloor(frame, storey);
}

/** One open room around the stairs. */
export function* openFloor(frame: Frame, storey: Storey): Steps<FloorPlan> {
  const whole = rounded(yield* open(frame, storey));
  return (yield* reachSteps(whole, frame)).ok ? whole : rounded(yield* mend(whole, frame));
}

/** The plan of one floor. It depends on the seed, the building and the floor's number, never on what was made before. */
export function* planSteps(frame: Frame, floor: number, seed: number): Steps<FloorPlan | null> {
  const storey = frame.storeys.find((s) => s.floor === floor);
  return storey ? yield* planWith(RULES[frame.rule] ?? bare, frame, storey, seed) : null;
}

export const planFloor = (frame: Frame, floor: number, seed: number): FloorPlan | null => runAll(planSteps(frame, floor, seed));
