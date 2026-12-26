import { runAll } from '../../src/core/steps.ts';
import { furnishing } from '../../src/sim/building/furnish.ts';
import type { FloorPlan } from '../../src/sim/building/plan.ts';
import { planFloor } from '../../src/sim/building/rules/index.ts';
import type { Building } from '../../src/sim/place/shape.ts';
import { frameIn } from './city.ts';
import type { Landmark } from './landmarks.ts';
import { placeOf } from './places.ts';
import { type Unit, unitsOn } from './sameness.ts';

/** How many buildings of a kind are looked at, and on which floors: two that lie one over the other, and the street's for shops. */
const LOOKED: Partial<Record<Building['kind'], readonly [buildings: number, floors: readonly number[]]>> = {
  flats: [8, [0, 1, 2]], shop: [14, [0, 1]], food: [14, [0, 1]], hotel: [3, [2, 3]], school: [3, [1, 2]], office: [5, [0, 2, 3]], hospital: [2, [1, 2]], mall: [1, [0]],
};
/** Square metres. Larger floors take seconds and hold more of the same. */
const MOST = 4000;

/** Flats, shops, hotel rooms, classrooms, offices and wards of a landmark, furnished: enough of each to hold them against each other. */
export function sampledUnits(name: Landmark, kinds: readonly Building['kind'][] = Object.keys(LOOKED) as Building['kind'][]): Unit[] {
  const { buildings } = placeOf(name);
  const out: Unit[] = [];
  for (const kind of kinds) {
    const [many, floors] = LOOKED[kind] ?? [0, []];
    let taken = 0;
    for (const [i, b] of buildings.entries()) {
      if (taken >= many) break;
      if (b.kind !== kind) continue;
      const frame = frameIn(name, i);
      const own = frame?.storeys.filter((s) => floors.includes(s.floor) && s.area <= MOST && s.area > 60) ?? [];
      if (!frame || own.length === 0) continue;
      const before = out.length;
      for (const { floor } of own) {
        const plan = planFloor(frame, floor, 1) as FloorPlan;
        out.push(...unitsOn(plan, frame, 1, runAll(furnishing(plan, frame, 1)).placed));
      }
      if (out.length > before) taken++;
    }
  }
  return out;
}
