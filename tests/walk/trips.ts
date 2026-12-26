import type { Kind } from '../../src/content/kinds.ts';
import { runAll } from '../../src/core/steps.ts';
import { outsideOf } from '../../src/sim/building/doors.ts';
import { freeIn } from '../../src/sim/building/floorWalk.ts';
import { furnishing } from '../../src/sim/building/furnish.ts';
import type { FloorPlan } from '../../src/sim/building/plan.ts';
import { planFloor } from '../../src/sim/building/rules/index.ts';
import { frameIn } from '../helpers/city.ts';
import type { Landmark } from '../helpers/landmarks.ts';
import { placeOf } from '../helpers/places.ts';

export interface Trip {
  building: number;
  kind: Kind;
  /** One spot on each floor that is gone to, in this order. */
  stops: { floor: number; x: number; z: number }[];
  /** Right before its main door. */
  door: { x: number; z: number };
}

/** Square metres. Larger floors take seconds to furnish and are no other walk. */
const MOST = 5000;

/** Buildings of all kinds, those near the middle first, in an order that goes from one to the next. In each the ground floor, one above it, and once in a while the basement. */
export function tripsIn(name: Landmark, many = 20): Trip[] {
  const { buildings } = placeOf(name);
  const byKind = Map.groupBy(buildings.map((b, building) => ({ b, building, off: Math.hypot(b.rings[0]?.[0] ?? 0, b.rings[0]?.[1] ?? 0) })).sort((p, q) => p.off - q.off), ({ b }) => b.kind);
  const out: Trip[] = [];
  let basements = 0;
  for (let round = 0; round < buildings.length && out.length < many; round++) {
    for (const [kind, list] of byKind) {
      const building = list[round]?.building;
      if (building === undefined || out.length >= many) continue;
      const frame = frameIn(name, building);
      const [door] = frame?.doors ?? [];
      const ground = frame?.storeys.find((s) => s.floor === 0);
      if (!frame || !door || !ground || ground.area < 12 || ground.area > MOST) continue;
      const above = frame.storeys.filter((s) => s.floor > 0 && s.floor < 4 && s.area < MOST);
      const below = basements < 2 ? frame.storeys.find((s) => s.floor === -1 && s.area < MOST) : undefined;
      if (below) basements++;
      const floors = [0, ...(below ? [-1] : []), ...(above.length > 0 ? [(above[round % above.length] as (typeof above)[number]).floor] : [])];
      const stops = floors.map((floor) => {
        const plan = planFloor(frame, floor, 1) as FloorPlan;
        return { floor, ...freeIn(plan, runAll(furnishing(plan, frame, 1)).map) };
      });
      out.push({ building, kind, stops, door: outsideOf(door) });
    }
  }
  const left = [...out];
  const ordered: Trip[] = [];
  let here = { x: 0, z: 0 };
  while (left.length > 0) {
    const off = ({ door }: Trip): number => Math.hypot(door.x - here.x, door.z - here.z);
    const next = left.reduce((a, b) => (off(b) < off(a) ? b : a));
    left.splice(left.indexOf(next), 1);
    ordered.push(next);
    here = next.door;
  }
  return ordered;
}
