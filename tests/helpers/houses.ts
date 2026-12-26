import { contains } from '../../src/core/poly.ts';
import { at } from '../../src/sim/building/cores.ts';
import type { Frame } from '../../src/sim/building/frame.ts';
import type { FloorPlan } from '../../src/sim/building/plan.ts';
import { planFlaws } from './floors.ts';

const useAt = (plan: FloorPlan, x: number, z: number): string | undefined => plan.rooms.find((r) => contains([r.ring, ...r.holes], x, z))?.use;

/** What is wrong with a house as a whole. */
export function houseFlaws(frame: Frame, plans: readonly FloorPlan[]): string[] {
  const out: string[] = [];
  for (const plan of plans) {
    out.push(...planFlaws(plan, frame).filter((f) => !/opens nowhere/.test(f) || frame.shut.length === 0).map((f) => `floor ${plan.floor}: ${f}`));
    // What lies below ground is asked about in `rules/below.test.ts`.
    if (plan.rule === 'below' && plan.floor < 0) continue;
    if (plan.rule !== 'house') {
      out.push(`floor ${plan.floor}: made by ${plan.rule}`);
      continue;
    }
    const alone = plan.rooms.length === 1;
    for (const { core } of plan.stairs) {
      const c = frame.cores[core];
      const use = c && useAt(plan, ...at(c, c.land * 0.4, 0));
      // In a small house the stair stands in the room itself.
      const small = (use === 'open' || use === 'bedsit') && plan.rooms.length < 4;
      if (!alone && !small && plan.floor >= 0 && use !== 'landing' && use !== 'entry') out.push(`floor ${plan.floor}: the stair is in a ${use}`);
    }
    if (plan.floor !== 0) continue;
    for (const d of plan.doors) {
      if (d.outer === null) continue;
      const [kind, use] = [frame.doors[d.outer]?.kind, plan.rooms[d.a]?.use ?? ''];
      if (kind === 'main' && !['entry', 'landing', 'living', 'open', 'studio'].includes(use)) out.push(`the front door opens into a ${use}`);
      if (kind === 'back' && !alone && !['kitchen', 'utility', 'open', 'living', 'dining', 'entry', 'landing'].includes(use)) out.push(`the back door opens into a ${use}`);
    }
    if (!plan.rooms.some((r) => ['kitchen', 'open', 'studio'].includes(r.use))) out.push('no kitchen on the ground floor');
  }
  const uses = plans.flatMap((p) => p.rooms.map((r) => r.use));
  if (!uses.some((u) => u === 'bath' || u === 'studio')) out.push(`no bathroom: ${uses}`);
  if (!uses.some((u) => ['bedroom', 'studio', 'bedsit'].includes(u))) out.push(`no bedroom: ${uses}`);
  if (plans.some((p) => p.floor > 0 && p.rooms.length > 1 && !p.rooms.some((r) => r.use === 'bedroom' || r.use === 'bedsit'))) out.push('no bedroom upstairs');
  return out;
}
