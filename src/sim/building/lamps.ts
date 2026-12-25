import type { Frame } from './frame.ts';
import { homesOf } from './home.ts';
import type { FloorPlan } from './plan.ts';
import { burns, shopsOn } from './shop.ts';
import { lampsOf, windowsOf } from './windows.ts';

/** For each room of a floor when its lamps are lit: a home and a shop have one switch for all their rooms. */
export function litOf(plan: FloorPlan, frame: Frame, seed: number): number[] {
  const shops = shopsOn(plan, frame, seed);
  const always = new Set(shops.filter((s) => burns(plan, s)).flatMap((s) => [...s.rooms.keys()]));
  return lampsOf(plan, windowsOf(frame, plan), [...homesOf(plan, frame), ...shops.map((s) => ({ rooms: [...s.rooms.keys()] }))], always);
}
