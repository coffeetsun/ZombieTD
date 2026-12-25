import type { Frame } from './frame.ts';
import { homesOf } from './home.ts';
import type { FloorPlan } from './plan.ts';
import { burns, shopsOn } from './shop.ts';
import { lampsOf, windowsOf } from './windows.ts';
import { wingOn } from './wing.ts';

/** Those that are dark at night like everybody's rooms. */
const WAKES: Readonly<Record<string, false>> = { ward: false, 'ward-bath': false, consult: false, treat: false, bureau: false, meeting: false, bunks: false, stock: false, records: false, linen: false, exercise: false };

/** For each room of a floor when its lamps are lit: a home and a shop have one switch for all their rooms. */
export function litOf(plan: FloorPlan, frame: Frame, seed: number): number[] {
  const shops = shopsOn(plan, frame, seed);
  const always = new Set(shops.filter((s) => burns(plan, s)).flatMap((s) => [...s.rooms.keys()]));
  // Somebody is always up in a hospital and at a station.
  for (const id of wingOn(plan, frame, seed)?.rooms.keys() ?? []) if (WAKES[plan.rooms[id]?.use ?? ''] ?? true) always.add(id);
  return lampsOf(plan, windowsOf(frame, plan), [...homesOf(plan, frame), ...shops.map((s) => ({ rooms: [...s.rooms.keys()] }))], always);
}
