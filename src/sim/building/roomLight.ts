import type { Steps } from '../../core/steps.ts';
import type { FloorPlan, Room } from './plan.ts';
import type { Glass } from './windows.ts';

/** Which room each square of a floor belongs to, for whoever draws its light: two bytes a square, its id and one more, the lower first. 0 is no room. */
export interface RoomMap {
  x0: number;
  z0: number;
  cell: number;
  wide: number;
  high: number;
  data: Uint8Array<ArrayBuffer>;
}

/** Metres of a square, and on floors of more squares than this twice as many. */
const CELL = 0.25;
const MOST = 500_000;
const AT_ONCE = 60_000;

export function* roomMapSteps(plan: FloorPlan): Steps<RoomMap | null> {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { ring } of plan.rooms) for (let i = 0; i < ring.length; i += 2) [x0, z0, x1, z1] = [Math.min(x0, ring[i] as number), Math.min(z0, ring[i + 1] as number), Math.max(x1, ring[i] as number), Math.max(z1, ring[i + 1] as number)];
  if (!(x1 > x0)) return null;
  let cell = CELL;
  while (((x1 - x0) / cell + 2) * ((z1 - z0) / cell + 2) > MOST) cell *= 2;
  [x0, z0] = [x0 - cell, z0 - cell];
  const [wide, high] = [Math.ceil((x1 - x0) / cell) + 1, Math.ceil((z1 - z0) / cell) + 1];
  const data = new Uint8Array(wide * high * 2);
  let count = 0;
  for (const [n, room] of plan.rooms.entries()) {
    fill(room);
    if (count < AT_ONCE) continue;
    count = 0;
    yield { done: n, total: plan.rooms.length };
  }
  return { x0, z0, cell, wide, high, data };

  /** Row by row, between where its outline crosses the row. */
  function fill({ id, ring, holes }: Room): void {
    const zs = ring.filter((_, i) => i % 2 === 1);
    const from = Math.max(0, Math.floor((Math.min(...zs) - z0) / cell));
    const to = Math.min(high - 1, Math.ceil((Math.max(...zs) - z0) / cell));
    for (let row = from; row <= to; row++) {
      const z = z0 + (row + 0.5) * cell;
      const cuts: number[] = [];
      for (const r of [ring, ...holes]) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
        const [az, bz] = [r[i + 1] as number, r[j + 1] as number];
        if (az > z !== bz > z) cuts.push((r[i] as number) + (((r[j] as number) - (r[i] as number)) * (z - az)) / (bz - az));
      }
      cuts.sort((a, b) => a - b);
      for (let k = 0; k + 1 < cuts.length; k += 2) {
        for (let col = Math.max(0, Math.ceil(((cuts[k] as number) - x0) / cell - 0.5)); col < wide && x0 + (col + 0.5) * cell < (cuts[k + 1] as number); col++) {
          const at = (row * wide + col) * 2;
          data[at] = (id + 1) & 255;
          data[at + 1] = (id + 1) >> 8;
        }
      }
      count += wide;
    }
  }
}

/** The room that is written for a spot, or null. The shader does the same. */
export function roomIn({ x0, z0, cell, wide, high, data }: RoomMap, x: number, z: number): number | null {
  const [c, r] = [Math.floor((x - x0) / cell), Math.floor((z - z0) / cell)];
  if (c < 0 || r < 0 || c >= wide || r >= high) return null;
  const at = (r * wide + c) * 2;
  const id = (data[at] as number) + 256 * (data[at + 1] as number) - 1;
  return id < 0 ? null : id;
}

/** What decides the light of the rooms of a floor. */
export interface Burning {
  power: boolean;
  /** The share of the city's windows that are lit, and how far it is night. */
  lit: number;
  night: number;
  /** Lamps that somebody switched on or off, by room. */
  switched?: Readonly<Record<string, 0 | 1>> | undefined;
}
/** Square metres from which on a room is a hall, whose lamps burn all day. */
const HALL = 240;

/** For each room whether its lamps burn, and from 0 to 1 how much of the day comes in: all of it through glass, a little of it into the middle of a floor, none below ground. */
export function lightOf(plan: FloorPlan, lamps: readonly number[], glass: readonly Pick<Glass, 'room'>[], { power, lit, night, switched }: Burning): { on: boolean; day: number }[] {
  const seesOut = new Set(glass.map((g) => g.room));
  const below = plan.floor < 0;
  return plan.rooms.map((r) => {
    const day = below ? 0 : seesOut.has(r.id) || r.use === 'balcony' || r.use === 'void-deck' || r.use === 'deck' ? 1 : 0.35;
    const own = switched?.[r.id];
    // Where nobody lives and no window looks out, on a corridor and a stair, the lamps burn by themselves.
    const rule = below || (lamps[r.id] ?? 1) <= lit || (lamps[r.id] ?? 1) >= 1 || r.core !== null || r.use === 'corridor' || (night < 0.5 && (day < 1 || r.area > HALL));
    return { on: power && (own === undefined ? rule : own === 1), day };
  });
}
