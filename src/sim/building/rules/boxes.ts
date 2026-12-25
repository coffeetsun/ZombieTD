import type { Seg } from '../../../core/planar.ts';
import type { Door } from '../doors.ts';

/** A shop that is a box behind its door. Its name ends in the place of that door in the frame's doors. */
export interface Unit {
  corner: [x: number, z: number][];
  name: string;
}

/** The walls around a unit. */
export const linesOf = ({ corner: c }: Unit): Seg[] => c.map((p, i): Seg => [...p, ...(c[(i + 1) % 4] as [number, number])]);

/** A box seen from a door: from side to side along its wall, and from so deep to so deep into the building. */
export function boxAt(d: Pick<Door, 'x' | 'z' | 'nx' | 'nz'>, left: number, right: number, from: number, to: number): [x: number, z: number][] {
  const p = (side: number, deep: number): [number, number] => [d.x - d.nz * side - d.nx * deep, d.z + d.nx * side - d.nz * deep];
  return [p(left, from), p(right, from), p(right, to), p(left, to)];
}

/** Whether two boxes share any floor. */
export function overlap(a: readonly [number, number][], b: readonly [number, number][]): boolean {
  for (const [p, q] of [[a, b], [b, a]] as const) {
    for (let i = 0; i < 2; i++) {
      const [s, t] = [p[i] as [number, number], p[i + 1] as [number, number]];
      const [nx, nz] = [t[1] - s[1], s[0] - t[0]];
      const reach = (list: readonly [number, number][]): [number, number] => {
        const on = list.map(([x, z]) => x * nx + z * nz);
        return [Math.min(...on), Math.max(...on)];
      };
      const [[a0, a1], [b0, b1]] = [reach(p), reach(q)];
      if (a1 <= b0 + 1e-6 || b1 <= a0 + 1e-6) return false;
    }
  }
  return true;
}
