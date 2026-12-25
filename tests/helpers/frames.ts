import { corners, liftBox, stairBox } from '../../src/sim/building/cores.ts';
import type { Frame } from '../../src/sim/building/frame.ts';
import { contains } from '../../src/core/poly.ts';

/** Every corner of a stair and its lift is inside every storey it serves. */
export function stairsInside(frame: Frame): boolean {
  return frame.cores.every((c) =>
    frame.storeys.filter((s) => s.floor >= c.from && s.floor <= c.to).every((s) =>
      [stairBox(c), liftBox(c)].every((box) => box === null || corners(c, box, 0.2).every(([x, z]) => s.shapes.some((shape) => contains(shape, x, z))))));
}
