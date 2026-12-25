import { pieceOf } from '../../src/content/furniture.ts';
import { type FirmType, firmOfRoom } from '../../src/content/firms.ts';
import { runAll } from '../../src/core/steps.ts';
import { type Frame, frameOf } from '../../src/sim/building/frame.ts';
import { furnishing, type Placed } from '../../src/sim/building/furnish.ts';
import type { FloorPlan, Room } from '../../src/sim/building/plan.ts';
import { planFloor } from '../../src/sim/building/rules/index.ts';
import type { Building, PlacePoint } from '../../src/sim/place/shape.ts';
import type { WalkMap } from '../../src/sim/city/walk.ts';
import { doorsOn } from './city.ts';
import { solid, square, street, town } from './places.ts';

/** A building of one kind between two streets, or with one on each of its sides and so with windows all round. */
export function built(kind: Building['kind'], ring: number[] | number[][], floors: number, seed = 1, more: Partial<Building> = {}, points: PlacePoint[] = [], round = false): Frame {
  const rings = (typeof ring[0] === 'number' ? [ring] : ring) as number[][];
  const place = town({ radius: 200, buildings: [solid('a', rings, floors * 3.6, { kind, floors: Array.from({ length: floors }, () => 3.6), shops: points.map((_, i) => i), ...more })], streets: round ? sides(rings[0] as number[]) : [street([-150, -8, 150, -8]), street([-150, 110, 150, 110])] });
  place.points = points;
  const frame = frameOf(place, 0, seed, doorsOn(place, seed));
  if (!frame) throw new Error('no frame');
  return frame;
}
function sides(ring: readonly number[]): ReturnType<typeof street>[] {
  const [xs, zs] = [ring.filter((_, i) => i % 2 === 0), ring.filter((_, i) => i % 2 === 1)];
  const [x0, x1, z0, z1] = [Math.min(...xs) - 8, Math.max(...xs) + 8, Math.min(...zs) - 8, Math.max(...zs) + 8];
  return [street([-150, z0, 150, z0]), street([-150, z1, 150, z1]), street([x0, -150, x0, 150]), street([x1, -150, x1, 150])];
}
export const planOn = (f: Frame, floor: number, seed = 1): FloorPlan => planFloor(f, floor, seed) as FloorPlan;
export const [WIDE, RING, ELL] = [square(0, 0, 50, 30), [square(0, 0, 46, 40), square(14, 12, 18, 16)], [0, 0, 44, 0, 44, 16, 17, 16, 17, 42, 0, 42]];

export const all = (p: FloorPlan, ...uses: string[]): Room[] => p.rooms.filter((r) => uses.includes(r.use));
export const beside = (p: FloorPlan, id: number): Room[] => p.doors.flatMap((d) => (d.a === id ? [d.b] : d.b === id ? [d.a] : [])).flatMap((o) => p.rooms[o] ?? []);
export const isWay = (r: Room | undefined): boolean => r !== undefined && ['corridor', 'core', 'office-lobby', 'hall'].includes(r.use);

/** Firms as they come out of a plan: a first room, and whatever hangs together with it by doors. */
export function firmsIn(p: FloorPlan): { type: FirmType; main: Room; rooms: Room[] }[] {
  return p.rooms.flatMap((main) => {
    const type = firmOfRoom(main.use);
    if (!type) return [];
    const own = new Set([main.id]);
    for (const id of own) for (const o of beside(p, id)) if (!isWay(o) && o.core === null && !firmOfRoom(o.use)) own.add(o.id);
    return [{ type, main, rooms: [...own].map((i) => p.rooms[i] as Room) }];
  });
}

/** A floor with all that stands on it. */
export interface Full {
  plan: FloorPlan;
  placed: Placed[];
  map: WalkMap;
  patterns: Map<number, string>;
}
export const fullOn = (f: Frame, floor: number, seed = 1): Full => {
  const plan = planOn(f, floor, seed);
  return { plan, ...runAll(furnishing(plan, f, seed)) };
};
export const thingsIn = ({ placed }: Full, room: Room): Placed[] => placed.filter((p) => p.room === room.id);
export const goodsIn = (list: readonly Placed[]): string[] => list.map((p) => pieceOf(p.piece).goods);
/** Metres from a spot to the nearest pane of those given. */
export const offGlass = (x: number, z: number, panes: readonly { ax: number; az: number; bx: number; bz: number }[]): number =>
  Math.min(...panes.map(({ ax, az, bx, bz }) => {
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t);
  }));
