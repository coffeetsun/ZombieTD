import type { Frame } from './frame.ts';
import { homesOf } from './home.ts';
import type { FloorPlan } from './plan.ts';
import { burns, shopsOn } from './shop.ts';
import { lampsOf, windowsOf } from './windows.ts';
import { wingOn } from './wing.ts';

/** Those that are dark at night like everybody's rooms. */
const WAKES: Readonly<Record<string, false>> = { ward: false, 'ward-bath': false, consult: false, treat: false, bureau: false, meeting: false, bunks: false, stock: false, records: false, linen: false, exercise: false };

/** Offices and schools are dark but for whoever comes in, and whoever watches. */
const WATCHES: ReadonlySet<string> = new Set(['office-lobby', 'guard']);

/** For each room of a floor when its lamps are lit: a home, a shop and a firm have one switch for all their rooms. */
export function litOf(plan: FloorPlan, frame: Frame, seed: number): number[] {
  const shops = shopsOn(plan, frame, seed);
  const always = new Set(shops.filter((s) => burns(plan, s)).flatMap((s) => [...s.rooms.keys()]));
  // Somebody is always up in a hospital and at a station.
  const wing = wingOn(plan, frame, seed);
  for (const id of wing?.rooms.keys() ?? []) {
    const use = plan.rooms[id]?.use ?? '';
    if (wing?.house === 'office' || wing?.house === 'school' ? WATCHES.has(use) : (WAKES[use] ?? true)) always.add(id);
  }
  return lampsOf(plan, windowsOf(frame, plan), [...homesOf(plan, frame), ...[...shops, ...(wing?.firms ?? [])].map((s) => ({ rooms: [...s.rooms.keys()] }))], always);
}
