import { HOSPITAL_FLOORS, type Programme } from '../../../content/wings.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan } from '../plan.ts';
import type { Storey } from '../storeys.ts';
import { small } from './station.ts';
import { wing } from './wings.ts';

/** 2: no large stores without windows, and none behind another. */
export const CLINIC = 2;
/** Square metres of a floor up to which a hospital is a practice or two. */
export const SMALL = 300;
/** Rooms of a hospital lie no further from a corridor: metres. */
const REACH = 7;
/** Metres between the middles of the walls of a corridor that beds are wheeled through. */
const WIDE = 2.25;

/** Hospitals: a small one is a practice on every floor, a large one has all that a hospital has. */
export function* clinic(frame: Frame, storey: Storey, _: Rng, whole: Rng): Steps<FloorPlan> {
  const rule = ['clinic', CLINIC] as const;
  const main = frame.doors.find((d) => d.kind === 'main');
  if (storey.area <= SMALL && storey.floor >= 0) return yield* small(frame, storey, 'hospital', whole, rule);
  return yield* wing(frame, storey, {
    rule,
    programme: programmeOf(frame, storey, whole.fork('floors')),
    wide: WIDE,
    reach: REACH,
    halls: main ? [{ use: 'reception', door: main, wide: [5, 15], deep: [3, 13], size: Math.min(140, Math.max(36, storey.area * 0.13)) }] : [],
    let: new Set([...frame.tenants.doors].filter(([, t]) => t.trade !== 'hospital' && t.trade !== 'clinic' && t.trade !== 'pharmacy').map(([i]) => i)),
  }, whole.fork('wing', storey.floor));
}

function programmeOf(frame: Frame, storey: Storey, luck: Rng): Programme {
  const { ground, wards, theatres, practices, below } = HOSPITAL_FLOORS;
  if (storey.floor < 0) return below;
  // Nothing on the map says that there is a floor below.
  if (storey.floor === 0) return frame.storeys.some((s) => s.floor < 0) ? ground : { ...ground, must: [...ground.must, 'mortuary', 'washhouse'] };
  const large = frame.storeys.filter((s) => s.floor > 0 && s.area > SMALL).map((s) => s.floor);
  // Where there are three floors or more, one is for operations, low down but not always the same.
  const theatre = large.length >= 2 ? (large[large.length > 3 ? luck.int(0, 1) : 0] as number) : null;
  if (storey.floor === theatre) return theatres;
  const day = large.length >= 5 ? (large.find((f) => f !== theatre) as number) : null;
  return storey.floor === day ? practices : wards;
}
