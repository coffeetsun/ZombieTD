import type { Frame } from './frame.ts';

/** What kind of school a building is: for the smallest, for after school, for all, or for students. */
export type SchoolKind = 'nursery' | 'tuition' | 'school' | 'college';

/** Square metres of all its floors, and of its ground floor. */
const [NURSERY, COLLEGE, BLOCK] = [400, 9000, 260];

/** By its size alone: the map's word for it is not kept in a place. */
export function schoolOf({ storeys }: Pick<Frame, 'storeys'>): SchoolKind {
  const above = storeys.filter((s) => s.floor >= 0);
  const all = above.reduce((s, o) => s + o.area, 0);
  const ground = above.find((s) => s.floor === 0)?.area ?? 0;
  if (all < NURSERY) return above.length > 2 ? 'tuition' : 'nursery';
  return ground < BLOCK ? 'tuition' : all > COLLEGE ? 'college' : 'school';
}
