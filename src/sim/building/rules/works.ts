import { WORKS_UPPER } from '../../../content/works.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan } from '../plan.ts';
import type { Storey } from '../storeys.ts';
import { worksOf } from '../works.ts';
import { hallFloor, type Side } from './sides.ts';
import { wing } from './wings.ts';

export const WORKS = 1;
const RULE = ['works', WORKS] as const;
const clamp = (v: number, least: number, most: number): number => Math.min(most, Math.max(least, v));

/** Works: a hall behind the bay with what belongs to it at its sides, and smaller ones above. */
export function* works(frame: Frame, storey: Storey, _: Rng, whole: Rng): Steps<FloorPlan> {
  const { area, floor } = storey;
  const rented = new Set([...frame.tenants.doors].filter(([, t]) => t.trade !== 'hardware').map(([i]) => i));
  if (floor > 0 && area > 110) return yield* wing(frame, storey, { rule: RULE, programme: WORKS_UPPER, wide: 2.4, reach: 14, halls: [], let: new Set() }, whole.fork('wing', floor));
  const { hall, sides } = programmeOf(frame, area, floor, whole);
  return yield* hallFloor(frame, storey, { rule: RULE, hall, sides, let: rented }, whole.fork('sides', floor));
}

/** Rooms grow with the floor, but not as fast. */
function programmeOf(frame: Frame, area: number, floor: number, whole: Rng): { hall: string; sides: Side[] } {
  const by = (share: number, least: number, most: number): number => clamp(area * share, least, most);
  const office = by(0.02, 10, 42);
  const toilet = by(0.006, 3.4, 12);
  const some = (from: number, ...rooms: Side['rooms']): Side['rooms'] => (area >= from ? rooms : []);
  // The plan says which of the two it is, so whoever furnishes it does not ask again.
  const { farm } = worksOf(frame, whole.fork('farm').int(0, 1_000_000));
  switch (floor < 0 ? 'warehouse' : frame.sort) {
    case 'tank':
      return { hall: 'tank-hall', sides: [] };
    case 'farm':
      return { hall: farm, sides: [{ rooms: [['feed-store', by(0.08, 8, 40)], ...some(500, ['stock', by(0.02, 8, 24)], ['toilet', toilet])], near: 'far' }] };
    case 'workshop':
      return { hall: 'garage-hall', sides: [{ rooms: [['front-office', by(0.09, 9, 26)], ['toilet', toilet]], near: 'main' }, { rooms: [...some(110, ['oil-store', by(0.03, 5, 13)]), ...some(240, ['stock', by(0.05, 9, 40)], ['changing', by(0.03, 8, 18)])], near: 'far' }] };
    case 'depot':
      return { hall: 'depot-hall', sides: [{ rooms: [['duty-room', by(0.03, 12, 40)], ['toilet', toilet], ...some(400, ['mess', by(0.02, 15, 44)], ['changing', by(0.015, 9, 30)])], near: 'main' }, { rooms: [['fuel-store', by(0.02, 9, 32)], ...some(500, ['toolroom', by(0.015, 9, 30)])], near: 'far' }] };
    case 'factory':
      return { hall: 'factory-hall', sides: [
        { rooms: [['materials-store', by(0.07, 14, 220)], ...some(260, ['toolroom', by(0.014, 9, 32)])], near: 'bay' },
        { rooms: [['works-office', office], ['toilet', toilet], ...some(300, ['quality', by(0.012, 10, 32)], ['changing', by(0.013, 9, 40)]), ...some(900, ['mess', by(0.014, 16, 60)])], near: 'main' },
        { rooms: some(200, ['goods-store', by(0.06, 14, 200)]), near: 'far' },
      ] };
    default:
      return { hall: 'warehouse-hall', sides: [
        { rooms: [['works-office', office], ['toilet', toilet], ...some(420, ['mess', by(0.01, 15, 56)], ['changing', by(0.006, 9, 30)])], near: 'main' },
        { rooms: some(420, ['drivers', by(0.006, 9, 22)]), near: 'bay' },
        { rooms: some(420, ['cage', by(0.012, 12, 44)]), near: 'far' },
      ] };
  }
}
