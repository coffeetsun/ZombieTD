import { type Frame, frameOf } from '../../src/sim/building/frame.ts';
import { homesOf } from '../../src/sim/building/home.ts';
import { reaches } from '../../src/sim/building/floorWalk.ts';
import type { FloorPlan } from '../../src/sim/building/plan.ts';
import { planFloor } from '../../src/sim/building/rules/index.ts';
import { windowsOf } from '../../src/sim/building/windows.ts';
import { propsAndMap } from '../../src/sim/city/props.ts';
import { COOKS, SLEEPS, usesOf } from './homes.ts';
import type { Landmark } from './landmarks.ts';
import { placeOf } from './places.ts';

/** What blocks do with floor that no window reaches: every room that all of them share, by its use. */
export interface Blocks {
  floors: number;
  fell: number;
  /** Shares of all floor area. */
  share: Map<string, number>;
  /** The largest storage room, and where it is. */
  largest: { size: number; where: string };
  homes: number;
  dark: string[];
  lack: string[];
  cutOff: string[];
}

/** One in `of` of the blocks of flats of a landmark: the ground floor, the first and the one in the middle, which stands for all the others. */
export function blocksOf(name: Landmark, of: number, share = 0): Blocks {
  const place = placeOf(name);
  const { doors } = propsAndMap(place, 1);
  const out: Blocks = { floors: 0, fell: 0, share: new Map(), largest: { size: 0, where: '' }, homes: 0, dark: [], lack: [], cutOff: [] };
  let whole = 0;
  place.buildings.map((b, i) => ({ b, i })).filter(({ b }) => b.kind === 'flats').forEach(({ i }, n) => {
    if (n % of !== share) return;
    const frame = frameOf(place, i, 1, doors);
    if (!frame) return;
    const above = frame.storeys.filter((s) => s.floor > 0);
    const middle = above[above.length >> 1];
    for (const s of frame.storeys.filter((v) => v.floor === 0 || v.floor === 1 || v === middle)) {
      const plan = planFloor(frame, s.floor, 1) as FloorPlan;
      const weight = s.floor === 0 ? 1 : s === middle && s.floor !== 1 ? above.length - 1 : 1;
      whole += s.area * weight;
      out.floors++;
      if (plan.fellBack || plan.rule !== 'flats') out.fell++;
      for (const r of plan.rooms) {
        out.share.set(r.use, (out.share.get(r.use) ?? 0) + r.area * weight);
        if (r.use === 'store' && r.area > out.largest.size) out.largest = { size: r.area, where: `building ${i}, floor ${s.floor}` };
      }
      checkHomes(plan, frame, `${i}/${s.floor}`, out);
      if (!reaches(plan, frame).ok) out.cutOff.push(`${i}/${s.floor}`);
    }
  });
  for (const [use, size] of out.share) out.share.set(use, size / whole);
  return out;
}

function checkHomes(plan: FloorPlan, frame: Frame, where: string, out: Blocks): void {
  const glass = windowsOf(frame, plan);
  for (const h of homesOf(plan, frame)) {
    out.homes++;
    const uses = usesOf(plan, h);
    if (!glass.some((g) => h.rooms.includes(g.room))) out.dark.push(`${where} ${h.number}`);
    if (!uses.some((u) => COOKS.includes(u)) || !uses.some((u) => SLEEPS.includes(u)) || !uses.some((u) => u === 'bath' || u === 'studio')) out.lack.push(`${where} ${h.number}: ${uses}`);
  }
}

export const inWords = (b: Blocks): string =>
  `${b.floors} floors, ${b.fell} fell back, ${b.homes} homes, ${b.dark.length} with no window; largest store ${b.largest.size.toFixed(0)} m² (${b.largest.where}); ${[...b.share].filter(([u]) => ['corridor', 'store', 'laundry', 'cycles', 'lockers', 'plant', 'residents', 'refuse'].includes(u)).map(([u, s]) => `${u} ${(s * 100).toFixed(1)}%`).join(', ')}`;
