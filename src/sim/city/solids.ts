import type { Building } from '../place/shape.ts';

/** The solids of a building: its parts when it has any, else its outline up to its height. */
export const solidsOf = (b: Building): Building['parts'] => (b.parts.length > 0 ? b.parts : [{ rings: b.rings, base: 0, height: b.height }]);

/** The same of a block that stands open at street level: from its first floor up, for whoever looks or points under it. */
export const solidsOver = (b: Building): Building['parts'] => {
  const from = Math.max(0, (b.floors[0] ?? 3) - 0.3);
  return solidsOf(b).map((s) => (s.base === 0 && s.height > from ? { ...s, base: from } : s));
};
