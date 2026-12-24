import type { Building } from '../place/shape.ts';

/** The solids of a building: its parts when it has any, else its outline up to its height. */
export const solidsOf = (b: Building): Building['parts'] => (b.parts.length > 0 ? b.parts : [{ rings: b.rings, base: 0, height: b.height }]);
