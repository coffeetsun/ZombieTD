import { isTrade } from '../../../content/units.ts';
import type { Kind } from '../../../content/kinds.ts';
import { createRng } from '../../../core/rng.ts';
import { runAll, type Steps } from '../../../core/steps.ts';
import { mend, reachSteps } from '../floorWalk.ts';
import type { Frame } from '../frame.ts';
import { isOpen } from '../ground.ts';
import { homeOfRooms } from '../home.ts';
import type { FloorPlan, FloorRule } from '../plan.ts';
import { rounded } from '../stored.ts';
import { withRampDoors } from '../ramp.ts';
import type { Storey } from '../storeys.ts';
import { bare, open } from './bare.ts';
import { clinic } from './clinic.ts';
import { flats, plainFlat } from './flats.ts';
import { hotel } from './hotel.ts';
import { house } from './house.ts';
import { mall } from './mall.ts';
import { metro } from './metro.ts';
import { offices, plainOffices } from './offices.ts';
import { school } from './school.ts';
import { shops } from './shops.ts';
import { station } from './station.ts';
import { below } from './below.ts';
import { decks } from './decks.ts';
import { publics } from './publics.ts';
import { smalls } from './small.ts';
import { terminal } from './terminal.ts';
import { under } from './under.ts';
import { works } from './works.ts';

/**
 * How each kind of building is cut into rooms. A later step adds a rule to this list and names it for its kinds. A
 * floor that somebody has seen is kept in the save, so a rule may change: its version goes up then.
 */
export const RULES: Readonly<Record<string, FloorRule>> = { bare, flats, house, shops, clinic, station, offices, school, hotel, mall, works, terminal, decks, publics, smalls, under, metro };

const RULE_OF: Partial<Record<Kind, string>> = { flats: 'flats', house: 'house', shop: 'shops', food: 'shops', supermarket: 'shops', hospital: 'clinic', police_fire: 'station', office: 'offices', school: 'school', hotel: 'hotel', mall: 'mall', industrial: 'works', station: 'terminal', parking: 'decks', public: 'publics', misc: 'smalls' };

export const ruleFor = (kind: Kind): string => RULE_OF[kind] ?? 'bare';

/** Where a floor of these cannot be mended the first rule cuts it. */
const GIVES_WAY: ReadonlySet<string> = new Set(['flats', 'shops', 'clinic', 'station', 'offices', 'school', 'hotel', 'mall', 'works', 'terminal', 'decks', 'publics', 'smalls', 'below', 'under', 'metro']);

/** Rules with rooms so large that one may reach around a corner or a stair, and end where nobody gets to. */
const OPENS_HALVES: ReadonlySet<string> = new Set(['offices', 'school', 'hotel', 'mall', 'works', 'terminal', 'decks', 'publics', 'smalls', 'below', 'under', 'metro']);
/** What everybody walks through. */
const WAYS: ReadonlySet<string> = new Set(['corridor', 'core', 'food-court', 'school-hall', 'office-lobby', 'hotel-lobby', 'warehouse-hall', 'factory-hall', 'garage-hall', 'depot-hall', 'barn', 'glasshouse', 'tank-hall', 'station-hall', 'paid-hall', 'platform-hall', 'metro-hall', 'bus-hall', 'ferry-hall', 'deck', 'void-deck', 'nave', 'synagogue-hall', 'prayer-hall', 'temple-hall', 'quiet-hall', 'stacks', 'gallery', 'foyer', 'public-hall', 'community-hall', 'shed', 'garage', 'cellar-hall', 'cages-hall', 'stock-hall', 'closed-stack', 'bunker', 'shelter']);

/** The plan with a door to every end of a room that is shut off: from a way that everybody uses, or else from a room of the same people. A whole school is that. */
function* halvesOpened(plan: FloorPlan, frame: Frame): Steps<FloorPlan> {
  const isWay = (i: number): boolean => WAYS.has(plan.rooms[i]?.use ?? '');
  const group = plan.rooms.map((r) => r.id);
  const find = (i: number): number => (group[i] === i ? i : find(group[i] as number));
  for (const d of plan.doors) if (d.outer === null && !isWay(d.a) && !isWay(d.b)) group[find(d.a)] = find(d.b);
  let best = plan;
  for (const allowed of [(a: number, b: number) => isWay(a) !== isWay(b), (a: number, b: number) => plan.rule === 'school' || find(a) === find(b)]) {
    const more = rounded(yield* mend(best, frame, allowed));
    const { ok, halves } = yield* reachSteps(more, frame);
    if (ok) best = more;
    if (ok && halves.length === 0) break;
  }
  return best;
}

/** A rule's own plan where all of it can be walked, else the first rule's, and at last one open room around the stairs. */
export function* planWith(rule: FloorRule, frame: Frame, storey: Storey, seed: number): Steps<FloorPlan> {
  const plan = rounded(withRampDoors(yield* rule(frame, storey, createRng(seed).fork('floor', frame.id, storey.floor), createRng(seed).fork('building', frame.id)), frame.ramp));
  const { ok, halves } = yield* reachSteps(plan, frame);
  if (ok) return halves.length > 0 && OPENS_HALVES.has(plan.rule) ? yield* halvesOpened(plan, frame) : plan;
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
  if (plan.rule === 'offices') {
    const some = yield* plainOffices(frame, storey, createRng(seed).fork('building', frame.id));
    const plain = some && rounded(some);
    if (plain && (yield* reachSteps(plain, frame)).ok) return plain;
  }
  if (GIVES_WAY.has(plan.rule)) return yield* planWith(bare, frame, storey, seed);
  return yield* openFloor(frame, storey);
}

/** One open room around the stairs. */
export function* openFloor(frame: Frame, storey: Storey): Steps<FloorPlan> {
  const whole = rounded(withRampDoors(yield* open(frame, storey), frame.ramp));
  return (yield* reachSteps(whole, frame)).ok ? whole : rounded(yield* mend(whole, frame));
}

/** The plan of one floor. It depends on the seed, the building and the floor's number, never on what was made before. */
export function* planSteps(frame: Frame, floor: number, seed: number): Steps<FloorPlan | null> {
  const storey = frame.storeys.find((s) => s.floor === floor);
  // Whatever is below ground has one rule for all kinds.
  const rule = floor < 0 && frame.rule !== 'bare' ? below : floor === 0 && isOpen(frame.ground) ? under : RULES[frame.rule] ?? bare;
  return storey ? yield* planWith(rule, frame, storey, seed) : null;
}

export const planFloor = (frame: Frame, floor: number, seed: number): FloorPlan | null => runAll(planSteps(frame, floor, seed));
