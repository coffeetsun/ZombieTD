import { HOUSEHOLDS } from '../../content/people.ts';
import type { Frame } from '../building/frame.ts';
import type { Home } from '../building/home.ts';
import { type Living, livingOn, rolesOf } from '../building/household.ts';
import type { FloorPlan } from '../building/plan.ts';

/** Who lives in one home of a floor: the same people that it is furnished for. */
export interface Family {
  home: Home;
  living: Living;
  grown: number;
  children: number;
}

/** How many of them there are, from who they are and how many rooms of children they have. */
function membersOf(plan: FloorPlan, living: Living): { grown: number; children: number } {
  const { adults, children } = HOUSEHOLDS[living.people.who];
  const luck = living.luck.fork('members');
  let left = luck.next();
  let grown = adults.length;
  for (const [n, share] of adults.entries()) {
    left -= share;
    if (left < 0) {
      grown = n + 1;
      break;
    }
  }
  if (children === 0) return { grown, children: 0 };
  // Where no room is a child's, a small one sleeps with its parents.
  const rooms = Math.max(1, [...rolesOf(plan, living).values()].filter((role) => role === 'child').length);
  return { grown, children: Array.from({ length: rooms }, () => (luck.next() < children - 1 ? 2 : 1)).reduce<number>((a, b) => a + b, 0) };
}

/** The families of a floor, home by home. A house is one family over all its floors, and its ground floor says who they are. */
export const familiesOn = (plan: FloorPlan, frame: Frame, seed: number): Family[] =>
  livingOn(plan, frame, seed).map((living) => ({ home: living.home, living, ...membersOf(plan, living) }));
