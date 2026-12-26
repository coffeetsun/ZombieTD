import { CIVIC_FLOORS } from '../../../content/wings.ts';
import { WORSHIP } from '../../../content/sorts.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan } from '../plan.ts';
import type { Storey } from '../storeys.ts';
import type { LargeWish } from './large.ts';
import { type HallFloor, hallFloor, type Side } from './sides.ts';
import { small } from './station.ts';
import { type HallWish, wing } from './wings.ts';

export const PUBLICS = 1;
const RULE = ['publics', PUBLICS] as const;
const clamp = (v: number, least: number, most: number): number => Math.min(most, Math.max(least, v));
/** Square metres: a police box, a place with a few counters, and from where on a town hall has corridors. */
const [BOX, OFFICE] = [60, 520];
/** The same of a museum's rooms, and of a floor that is one of them. */
const [ROOM_OF_IT, ONE_ROOM] = [150, 120];

/** Places for everybody: a tall hall for what they are there for, and what belongs to it at its sides. */
export function* publics(frame: Frame, storey: Storey, _: Rng, whole: Rng): Steps<FloorPlan> {
  const { area, floor } = storey;
  const sort = frame.sort ?? 'hall';
  const luck = whole.fork('sides', floor);
  if (sort === 'civic' && area <= BOX && frame.named === 'police') return yield* small(frame, storey, 'police', whole, RULE);
  const again = sort === 'museum' || sort === 'library';
  if ((sort === 'civic' && area > OFFICE) || (floor > 0 && !again && area > BOX)) return yield* townHall(frame, storey, whole);
  const { hall, ...made } = programmeOf(frame, area, floor, whole);
  return yield* hallFloor(frame, storey, { rule: RULE, let: new Set(frame.tenants.doors.keys()), other: 'stock', hall, ...made }, luck);
}

/** What there is on a floor. Rooms grow with it, but not as fast. */
function programmeOf(frame: Frame, area: number, floor: number, whole: Rng): Pick<HallFloor, 'hall' | 'sides' | 'split' | 'ring' | 'most'> {
  const by = (share: number, least: number, most: number): number => clamp(area * share, least, most);
  const some = (from: number, ...rooms: Side['rooms']): Side['rooms'] => (area >= from ? rooms : []);
  const toilet = by(0.012, 3.2, 14);
  const { sort } = frame;
  if (sort && WORSHIP.has(sort)) {
    if (sort === 'shrine' && area < 70) return { hall: 'shrine-room', sides: [] };
    const hall = sort === 'mosque' ? 'prayer-hall' : sort === 'temple' || sort === 'shrine' ? 'temple-hall' : sort === 'synagogue' ? 'synagogue-hall' : sort === 'church' ? 'nave' : 'quiet-hall';
    // Nothing takes the wall that everybody looks at: all rooms are by the door.
    return { hall, most: 0.34, sides: [
      ...(sort === 'mosque' ? [{ rooms: some(70, ['ablution', by(0.07, 9, 36)]), near: 'main' as const }] : []),
      { rooms: [...some(90, ['vestry', by(0.035, 9, 34)], ['toilet', toilet]), ...some(260, ['stock', by(0.015, 5, 24)])], near: 'main' },
      { rooms: some(420, ['parish', by(0.08, 26, 110)], ['galley', by(0.02, 8, 24)]), near: 'main' },
    ] };
  }
  switch (sort) {
    case 'library':
      return { hall: 'stacks', sides: [
        { rooms: [...some(220, [floor === 0 ? 'childrens' : 'study-room', by(0.09, 20, 80)]), ['toilet', toilet], ...some(320, ['bureau', by(0.03, 12, 40)])], near: 'main' },
        { rooms: some(300, ['study-room', by(0.05, 16, 56)], ...(floor === 0 ? [['closed-stack', by(0.07, 16, 160)] as const] : [])), near: 'far' },
      ] };
    case 'museum':
      return { hall: 'gallery', ...(area > ONE_ROOM ? { ring: ROOM_OF_IT } : {}), sides: [
        { rooms: [...some(110, ['cloakroom', by(0.03, 9, 40)]), ...some(60, ['toilet', toilet]), ...some(700, ['toilet', toilet])], near: 'main' },
        { rooms: [...some(180, ['collection', by(0.07, 15, 220)]), ...some(500, ['conservation', by(0.03, 15, 70)], ['bureau', by(0.02, 12, 36)])], near: 'far' },
      ] };
    case 'theatre':
      return { hall: 'foyer', split: { use: 'auditorium', at: area > 2000 ? 0.17 : area > 900 ? 0.24 : 0.32 }, sides: [
        { rooms: [['box-office', by(0.016, 10, 24)], ['toilet', toilet], ...some(420, ['toilet', toilet])], near: 'main' },
        { rooms: some(320, ['foyer-bar', by(0.035, 16, 80)], ...(area > 700 ? [['projection', by(0.008, 9, 24)] as const] : [])), near: 'main' },
        { rooms: some(260, ['dressing', by(0.025, 10, 38)], ['props', by(0.03, 13, 80)], ...(area > 900 ? [['dressing', by(0.02, 10, 34)] as const] : [])), near: 'far' },
      ] };
    case 'sports': {
      const swims = area > 380 && whole.fork('swims').next() < 0.3;
      return { hall: swims ? 'pool-hall' : 'sports-hall', sides: [
        { rooms: [...some(150, ['desk-hall', by(0.02, 10, 34)], ['changing', by(0.03, 9, 44)], ['changing', by(0.03, 9, 44)]), ['toilet', toilet]], near: 'main' },
        { rooms: some(220, ['kit-store', by(0.03, 11, 70)], ['sick-room', by(0.01, 8.5, 20)]), near: 'far' },
        { rooms: some(900, ['exercise', by(0.06, 40, 88)]), near: 'main' },
      ] };
    }
    case 'civic':
      return { hall: 'public-hall', sides: [
        { rooms: [...some(70, ['bureau', by(0.07, 11, 34)]), ['toilet', toilet], ...some(150, ['bureau', by(0.07, 11, 34)], ['archive', by(0.04, 5, 26)])], near: 'far' },
        { rooms: some(260, [frame.named === 'court' ? 'courtroom' : 'chamber', by(0.24, 52, 120)]), near: 'far' },
      ] };
    default:
      return { hall: 'community-hall', sides: [
        { rooms: [['toilet', toilet], ...some(90, ['galley', by(0.05, 7, 22)]), ...some(260, ['desk-hall', by(0.03, 10, 24)])], near: 'main' },
        { rooms: [...some(60, ['stock', by(0.06, 5, 40)]), ...some(320, ['meeting', by(0.07, 14, 40)])], near: 'far' },
      ] };
  }
}

/** Town halls and courts, and the floors over any other hall: corridors with offices on both sides. */
function* townHall(frame: Frame, storey: Storey, whole: Rng): Steps<FloorPlan> {
  const { area, floor } = storey;
  const main = frame.doors.find((d) => d.kind === 'main');
  const court = frame.named === 'court';
  const civic = frame.sort === 'civic';
  const halls: HallWish[] = main && civic ? [{ use: 'public-hall', door: main, wide: [6, 18], deep: [5, 14], size: clamp(area * 0.12, 48, 240), always: true }] : [];
  // Where all of them meet, and in a court a second room like it.
  const large: LargeWish[] = floor === 0 && civic ? Array.from({ length: court && area > 1500 ? 3 : 1 }, (_, i) => ({ use: court ? 'courtroom' as const : 'chamber' as const, size: [56, clamp(area * 0.09, 70, 210 - i * 20)] as const, across: 6.6 })) : [];
  const programme = floor < 0 ? CIVIC_FLOORS.below : floor > 0 ? CIVIC_FLOORS.above : court ? CIVIC_FLOORS.court : CIVIC_FLOORS.ground;
  return yield* wing(frame, storey, { rule: RULE, programme, wide: area > 900 ? 2.2 : 1.75, reach: 7.4, halls, large, let: new Set(frame.tenants.doors.keys()) }, whole.fork('wing', floor));
}
