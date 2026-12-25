import { contains } from '../../src/core/poly.ts';
import { homesOf, type Home } from '../../src/sim/building/home.ts';
import type { Frame } from '../../src/sim/building/frame.ts';
import { windowsOf } from '../../src/sim/building/windows.ts';
import type { FloorPlan, Room } from '../../src/sim/building/plan.ts';
import { groundOf } from '../../src/sim/building/room.ts';

export const usesOf = (plan: FloorPlan, home: Home): string[] => home.rooms.map((r) => (plan.rooms[r] as Room).use);

export const COOKS = ['kitchen', 'open', 'studio'];
export const SLEEPS = ['bedroom', 'studio', 'bedsit'];
const NARROW = ['entry', 'landing', 'balcony', 'closet'];

/** The side of the largest square, laid along the building's walls, that fits between the lines of a room's walls. */
export function across(room: Room, turn = groundOf([room.ring]).turn): number {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const own = (i: number): [number, number] => [(room.ring[i] as number) * c + (room.ring[i + 1] as number) * s, (room.ring[i + 1] as number) * c - (room.ring[i] as number) * s];
  let [u0, v0, u1, v1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < room.ring.length; i += 2) {
    const [u, v] = own(i);
    [u0, v0, u1, v1] = [Math.min(u0, u), Math.min(v0, v), Math.max(u1, u), Math.max(v1, v)];
  }
  const cell = 0.05;
  const [cols, rows] = [Math.floor((u1 - u0) / cell + 0.5), Math.floor((v1 - v0) / cell + 0.5)];
  let before = new Int32Array(cols + 1);
  let most = 0;
  for (let r = 0; r < rows; r++) {
    const now = new Int32Array(cols + 1);
    for (let k = 0; k < cols; k++) {
      const [u, v] = [u0 + (k + 0.5) * cell, v0 + (r + 0.5) * cell];
      if (!contains([room.ring, ...room.holes], u * c - v * s, u * s + v * c)) continue;
      now[k + 1] = 1 + Math.min(now[k] as number, before[k] as number, before[k + 1] as number);
      most = Math.max(most, now[k + 1] as number);
    }
    before = now;
  }
  return most * cell;
}

/** What is wrong with the homes of a floor, apart from what is wrong with any floor. */
export function homeFlaws(plan: FloorPlan, frame: Frame, { windows = true, width = 1.7 } = {}): string[] {
  const out: string[] = [];
  const glass = windowsOf(frame, plan);
  for (const home of homesOf(plan, frame)) {
    const name = `home ${home.number ?? ''}`;
    const uses = usesOf(plan, home);
    const has = (list: readonly string[]): boolean => uses.some((u) => list.includes(u));
    const fronts = plan.doors.filter((d) => d.outer === null && home.rooms.includes(d.a) !== home.rooms.includes(d.b));
    if (plan.rule === 'flats' && fronts.length !== 1) out.push(`${name} has ${fronts.length} doors to the corridor`);
    if (plan.rule === 'flats' && !has(['bath', 'studio'])) out.push(`${name} has no bathroom: ${uses}`);
    if (plan.rule === 'flats' && !has(COOKS)) out.push(`${name} has no place to cook: ${uses}`);
    if (plan.rule === 'flats' && !has(SLEEPS)) out.push(`${name} has no place to sleep: ${uses}`);
    if (windows && plan.rule === 'flats' && !glass.some((g) => home.rooms.includes(g.room))) out.push(`${name} has no window`);
    for (const id of home.rooms) {
      const room = plan.rooms[id] as Room;
      if (!NARROW.includes(room.use) && across(room) < (room.use === 'wc' ? Math.min(width, 1.4) : width)) out.push(`${name}: a ${room.use} is ${across(room).toFixed(2)} across`);
    }
    // From the front door on, never through a bedroom or a bathroom to a bedroom.
    const reached = new Set(plan.rule === 'flats' ? [home.entry] : home.rooms.filter((r) => ['entry', 'landing', 'living', 'open', 'studio'].includes((plan.rooms[r] as Room).use)));
    for (const id of reached) {
      if (['bedroom', 'bath', 'wc', 'closet'].includes((plan.rooms[id] as Room).use)) continue;
      for (const d of plan.doors) if (d.outer === null && home.rooms.includes(d.a) && home.rooms.includes(d.b)) {
        if (d.a === id) reached.add(d.b);
        if (d.b === id) reached.add(d.a);
      }
    }
    for (const id of home.rooms) if ((plan.rooms[id] as Room).use === 'bedroom' && !reached.has(id)) out.push(`${name}: a bedroom behind another`);
  }
  return out;
}
