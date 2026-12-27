import { corners, liftBox, serves, stairBox } from '../../src/sim/building/cores.ts';
import type { Frame } from '../../src/sim/building/frame.ts';
import { contains } from '../../src/core/poly.ts';

/** Every corner of a stair and its lift is inside every storey it serves. One up to a platform ends out of doors. */
export function stairsInside(frame: Frame): boolean {
  return frame.cores.every((c) =>
    frame.storeys.filter((s) => serves(c, s.floor)).every((s) =>
      [stairBox(c), liftBox(c)].every((box) => box === null || corners(c, box, 0.2).every(([x, z]) => s.shapes.some((shape) => contains(shape, x, z))))));
}
