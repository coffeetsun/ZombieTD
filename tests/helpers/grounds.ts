import { runAll } from '../../src/core/steps.ts';
import { at } from '../../src/sim/building/cores.ts';
import type { Frame } from '../../src/sim/building/frame.ts';
import { furnishing } from '../../src/sim/building/furnish.ts';
import type { FloorPlan } from '../../src/sim/building/plan.ts';
import { chartOf } from '../../src/sim/city/chart.ts';
import { indexAt, type WalkMap } from '../../src/sim/city/walk.ts';

/** The piece of free floor right by a spot, or -1. */
function pieceBy(map: WalkMap, x: number, z: number): number {
  const chart = chartOf(map);
  for (let far = 0; far <= 3; far++) for (let a = -far; a <= far; a++) for (let b = -far; b <= far; b++) {
    const k = indexAt(map, x + a * map.cell, z + b * map.cell);
    const found = k < 0 ? -1 : chart.regionAt(k, 0);
    if (found >= 0) return found;
  }
  return -1;
}

/** Of all gaps so many lead to a stair at least: a stair may fill a slim house from side to side, and one goes around then. */
const MOST = 0.85;

/** Under a block that stands open: the stairs that one cannot get to from outside, and the gaps that lead to none when there are many, with all that stands there. */
export function shutOffUnder(plan: FloorPlan, frame: Frame, seed = 1): string[] {
  const { map } = runAll(furnishing(plan, frame, seed));
  const stairs = frame.cores.map((c) => ({ name: `stair ${c.id}`, piece: pieceBy(map, ...at(c, c.land * 0.4, 0)) }));
  const gaps = frame.doors.filter((d) => d.kind === 'open').map((d) => ({ name: `gap at ${d.x.toFixed(1)}, ${d.z.toFixed(1)}`, piece: pieceBy(map, d.x - d.nx * 0.5, d.z - d.nz * 0.5) }));
  const [entered, climbed] = [gaps, stairs].map((list) => new Set(list.map((o) => o.piece).filter((p) => p >= 0))) as [Set<number>, Set<number>];
  const lost = gaps.filter((o) => !climbed.has(o.piece));
  // Between columns with a car behind them nobody walks in.
  const many = plan.rooms.some((r) => r.use === 'void-deck') && lost.length > gaps.length * (1 - MOST);
  return [...stairs.filter((o) => !entered.has(o.piece)), ...(many ? lost : [])].map((o) => o.name);
}
