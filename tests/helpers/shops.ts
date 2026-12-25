import { TRADE_FACTS, type Trade } from '../../src/content/trades.ts';
import { backOf, isTrade } from '../../src/content/units.ts';
import { contains } from '../../src/core/poly.ts';
import { at } from '../../src/sim/building/cores.ts';
import type { Frame } from '../../src/sim/building/frame.ts';
import type { FloorPlan, Room } from '../../src/sim/building/plan.ts';

/** A shop on a floor: the room that customers come into, and what belongs to it. */
export interface Shop {
  trade: Trade;
  room: Room;
  rooms: Room[];
  area: number;
}

/** The shops of a plan, by its rooms and doors alone. */
export function shopsOf(plan: FloorPlan): Shop[] {
  return plan.rooms.filter((r) => isTrade(r.use)).map((room) => {
    const own = new Set([room.id]);
    for (const id of own) for (const d of plan.doors) {
      const other = d.a === id ? d.b : d.b === id ? d.a : -1;
      if (other >= 0 && backOf(plan.rooms[other]?.use ?? '')) own.add(other);
    }
    const rooms = [...own].map((id) => plan.rooms[id] as Room);
    return { trade: room.use as Trade, room, rooms, area: rooms.reduce((s, r) => s + r.area, 0) };
  });
}

/** What is wrong with the shops of a floor. */
export function shopFlaws(plan: FloorPlan, frame: Frame): string[] {
  const out: string[] = [];
  for (const s of shopsOf(plan)) {
    const name = `${s.trade} of ${s.area.toFixed(0)} m² in room ${s.room.id}`;
    const uses = s.rooms.map((r) => r.use);
    if (s.area >= 40 && s.rooms.length < 2) out.push(`${name} has no back room`);
    if (TRADE_FACTS[s.trade].does === 'cooks' && s.area >= 40 && !uses.includes('galley')) out.push(`${name} has no kitchen`);
    if (s.room.area < s.area * 0.4) out.push(`${name}: only ${s.room.area.toFixed(0)} m² are for customers`);
    // Nobody walks through one shop into another.
    for (const d of plan.doors) if (d.outer === null && (d.a === s.room.id || d.b === s.room.id) && isTrade(plan.rooms[d.a]?.use ?? '') && isTrade(plan.rooms[d.b]?.use ?? '')) out.push(`${name} opens into another shop`);
    const enters = plan.doors.some((d) => (d.a === s.room.id || d.b === s.room.id) && (d.outer !== null || ['corridor', 'hall', 'lobby', 'core'].includes(plan.rooms[d.a === s.room.id ? d.b : d.a]?.use ?? '')));
    if (!enters && frame.rule === 'shops') out.push(`${name} has no way in`);
  }
  return out;
}

/** Whether somebody who comes from the street gets to a stair of the ground floor only through a shop. */
export function throughShop(plan: FloorPlan, frame: Frame): boolean {
  const open = (id: number): boolean => !isTrade(plan.rooms[id]?.use ?? '') && !backOf(plan.rooms[id]?.use ?? '');
  const reached = new Set(plan.doors.filter((d) => d.outer !== null && open(d.a)).map((d) => d.a));
  for (const id of reached) for (const d of plan.doors) {
    const other = d.a === id ? d.b : d.b === id ? d.a : -1;
    if (other >= 0 && open(other)) reached.add(other);
  }
  // A stair without walls stands in the room that holds its landing.
  return plan.stairs.every(({ core }) => {
    const c = frame.cores[core] as Frame['cores'][number];
    const [x, z] = at(c, c.land * 0.4, 0);
    return ![...reached].some((id) => plan.rooms[id]?.core === core || contains([plan.rooms[id]?.ring ?? [], ...(plan.rooms[id]?.holes ?? [])], x, z));
  });
}
