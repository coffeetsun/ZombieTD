import { THINGS } from '../../src/content/things.ts';
import type { Frame } from '../../src/sim/building/frame.ts';
import type { Furnished } from '../../src/sim/building/furnish.ts';
import type { FloorPlan } from '../../src/sim/building/plan.ts';
import { containerOf, contentsOf } from '../../src/sim/things/contents.ts';
import { standAt } from '../../src/sim/things/reach.ts';
import { bulkOfAll } from '../../src/sim/things/stack.ts';

/** What came of looking into every container of the floors that were furnished. */
export interface Contents {
  containers: number;
  things: number;
  /** Milliseconds for all of them, and for finding out where one stands before each. */
  took: number;
  stood: number;
  wrong: string[];
  /** Those that nobody could stand before. */
  shut: string[];
}
export const noContents = (): Contents => ({ containers: 0, things: 0, took: 0, stood: 0, wrong: [], shut: [] });

export function addContents(out: Contents, plan: FloorPlan, frame: Frame, { placed, map }: Furnished): void {
  const at = `${frame.building}/${plan.floor}`;
  const keys = new Set<string>();
  for (const p of placed) {
    const began = performance.now();
    const c = containerOf(p, plan, frame, 1);
    const held = c ? contentsOf(c, 1) : [];
    out.took += performance.now() - began;
    if (!c) continue;
    out.containers++;
    if (keys.has(c.key)) out.wrong.push(`${at}: two are ${c.key}`);
    keys.add(c.key);
    if (bulkOfAll(held) > c.litres + 1e-6) out.wrong.push(`${at}: ${c.key} holds ${bulkOfAll(held).toFixed(1)} of ${c.litres} l`);
    for (const s of held) {
      out.things += s.n;
      if (!THINGS[s.id] || !Number.isInteger(s.n) || s.n < 1) out.wrong.push(`${at}: ${c.key} holds ${s.n} ${s.id}`);
    }
    const stood = performance.now();
    if (!standAt(p, plan, map)) out.shut.push(`${at}: ${c.key} in room ${p.room} ${plan.rooms[p.room]?.use}`);
    out.stood += performance.now() - stood;
  }
}

export const sayContents = (title: string, c: Contents): void =>
  void process.stdout.write(`${title}: ${c.containers} containers with ${c.things} things in ${c.took.toFixed(0)} ms, stood before in ${c.stood.toFixed(0)} ms, ${c.shut.length} of them by nobody\n`);
