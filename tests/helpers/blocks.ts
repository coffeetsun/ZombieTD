import type { Frame } from '../../src/sim/building/frame.ts';
import { homesOf } from '../../src/sim/building/home.ts';
import { reaches } from '../../src/sim/building/floorWalk.ts';
import type { FloorPlan } from '../../src/sim/building/plan.ts';
import { windowsOf } from '../../src/sim/building/windows.ts';
import { COOKS, SLEEPS, usesOf } from './homes.ts';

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

export const noBlocks = (): Blocks => ({ floors: 0, fell: 0, share: new Map(), largest: { size: 0, where: '' }, homes: 0, dark: [], lack: [], cutOff: [] });

/** One more floor of a block: the ground floor, the first or the one in the middle, which stands for all the others. Areas are square metres until they are shared out. */
export function addBlock(out: Blocks, plan: FloorPlan, frame: Frame, i: number): void {
  const above = frame.storeys.filter((s) => s.floor > 0);
  const { floor } = plan;
  const weight = floor > 1 ? above.length - 1 : 1;
  out.floors++;
  if (plan.fellBack || !(plan.rule === 'flats' || plan.rule === 'under')) out.fell++;
  for (const r of plan.rooms) {
    out.share.set(r.use, (out.share.get(r.use) ?? 0) + r.area * weight);
    if (r.use === 'store' && r.area > out.largest.size) out.largest = { size: r.area, where: `building ${i}, floor ${floor}` };
  }
  checkHomes(plan, frame, `${i}/${floor}`, out);
  if (!reaches(plan, frame).ok) out.cutOff.push(`${i}/${floor}`);
}

/** Makes shares of all that floor out of the areas. */
export function shareOut(out: Blocks): void {
  const whole = [...out.share.values()].reduce((s, v) => s + v, 0);
  for (const [use, size] of out.share) out.share.set(use, size / whole);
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
  `${b.floors} floors, ${b.fell} fell back, ${b.homes} homes, ${b.dark.length} with no window; largest store ${b.largest.size.toFixed(0)} m² (${b.largest.where}); ${[...b.share].filter(([u]) => ['corridor', 'store', 'washing', 'cycles', 'lockers', 'plant', 'residents', 'refuse'].includes(u)).map(([u, s]) => `${u} ${(s * 100).toFixed(1)}%`).join(', ')}`;
