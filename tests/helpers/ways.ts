import { runAll } from '../../src/core/steps.ts';
import type { Spot } from '../../src/sim/city/levels.ts';
import { findPath, type Path } from '../../src/sim/city/path.ts';
import { isFree, type WalkMap } from '../../src/sim/city/walk.ts';

/** Metres from the middle of a person to their side. */
export const R = 0.3;
export const go = (map: WalkMap, from: Spot, to: Spot, opts?: Parameters<typeof findPath>[3]): Path => runAll(findPath(map, from, to, opts));
/** The first spot of a path where nobody could stand, or null. */
export const blockedAt = (map: WalkMap, { points }: Path): string | null => {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1] as Spot, points[i] as Spot];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1));
    for (let k = 0; k <= n; k++) {
      const [x, z] = [a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n];
      // Half a centimetre: the spots looked at are not the same ones.
      if (!isFree(map, x, z, R - 0.005, b.level)) return `${x}, ${z} on ${b.level}`;
    }
  }
  return null;
};
