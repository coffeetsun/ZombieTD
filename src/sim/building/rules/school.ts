import { type Programme, SCHOOL_FLOORS, SUBJECTS, type WingUse } from '../../../content/wings.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan } from '../plan.ts';
import { schoolOf } from '../schools.ts';
import type { Storey } from '../storeys.ts';
import type { LargeWish } from './large.ts';
import { shuffled } from './units.ts';
import { type HallWish, wing } from './wings.ts';

export const SCHOOL = 1;
/** Square metres of a ground floor from which on a school has a hall and somewhere to eat. */
const HALLS_FROM = 520;
/** Metres across a corridor, by the middles of its walls. */
const [WIDE, NARROW] = [2.55, 1.7];

const clamp = (v: number, least: number, most: number): number => Math.min(most, Math.max(least, v));

/** Schools: classrooms along the windows, a hall and a canteen on the ground, and rooms for one subject above. */
export function* school(frame: Frame, storey: Storey, _: Rng, whole: Rng): Steps<FloorPlan> {
  const kind = schoolOf(frame);
  const { area, floor } = storey;
  const small = kind === 'nursery' || kind === 'tuition';
  const luck = whole.fork('school');
  const main = frame.doors.find((d) => d.kind === 'main');
  const halls: HallWish[] = main ? [{ use: 'school-hall', door: main, wide: small ? [2.6, 6] : [5, 14], deep: small ? [2.2, 5] : [3.6, 10], size: small ? clamp(area * 0.1, 8, 26) : clamp(area * 0.07, 30, 120), always: true }] : [];
  const large: LargeWish[] = [];
  if (floor === 0 && !small && area >= HALLS_FROM) {
    const size = clamp(area * 0.2, 120, 440);
    large.push({ use: luck.next() < 0.6 ? 'sports-hall' : 'assembly', size: [100, size], across: 9 });
    const eats = clamp(area * 0.11, 78, 260);
    large.push({ use: 'canteen', size: [58, eats], across: 6, behind: { use: 'galley', deep: clamp(eats / 26, 2.7, 5) } });
  }
  return yield* wing(frame, storey, {
    rule: ['school', SCHOOL],
    programme: programmeOf(frame, storey, kind, shuffled(luck, SUBJECTS)),
    wide: small ? NARROW : WIDE,
    reach: small ? 6.6 : 9.6,
    halls,
    large,
    let: new Set(frame.tenants.doors.keys()),
  }, whole.fork('wing', floor));
}

function programmeOf(frame: Frame, storey: Storey, kind: ReturnType<typeof schoolOf>, subjects: readonly WingUse[]): Programme {
  if (storey.floor < 0) return SCHOOL_FLOORS.below;
  const floors = SCHOOL_FLOORS[kind];
  const own: Programme = storey.floor === 0 ? floors.ground : floors.above;
  if (kind !== 'school' && kind !== 'college') return own;
  // Two subjects on each floor, by turns. A school of one floor has one of them beside its classrooms.
  const above = frame.storeys.filter((s) => s.floor > 0).length;
  const at = (i: number): WingUse => subjects[i % subjects.length] as WingUse;
  const mine = storey.floor === 0 ? (above < 2 ? [at(4), at(3)] : []) : [at(storey.floor * 2 - 2), at(storey.floor * 2 - 1)];
  // After what nobody can do without.
  const toilets = own.must.filter((u) => u === 'toilet');
  const rest = own.must.filter((u) => u !== 'toilet');
  return { ...own, must: storey.floor === 0 ? [...own.must, ...mine] : [...toilets, ...mine, ...rest] };
}
