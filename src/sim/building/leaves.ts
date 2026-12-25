import { doorOf, type LeafLook } from '../../content/innerDoors.ts';
import { pieceOf } from '../../content/furniture.ts';
import { SHARED } from '../../content/homes.ts';
import { createRng } from '../../core/rng.ts';
import { INNER } from './cores.ts';
import { meet, type Quad, quadOf } from './fit.ts';
import type { Frame } from './frame.ts';
import type { Placed } from './furnish.ts';
import { homeOfRooms, homesOf } from './home.ts';
import type { FloorPlan, InnerDoor } from './plan.ts';
import { type Ground, groundOf } from './room.ts';

/**
 * The leaf of a door between two rooms: worked out from the plan and from what stands there, and never kept. It is no
 * wall to anybody, so the walk map knows nothing of it.
 */
export interface Leaf {
  /** Place in the plan's doors. */
  door: number;
  look: LeafLook;
  /** The end of the door that it hangs at: 1 is to the right of who goes from a to b. */
  hinge: 1 | -1;
  /** How far it stands open when nobody is near, in radians: more than 0 into room b, less into a. */
  rest: number;
  /** Into which of the two rooms it may swing without meeting anything. */
  into: readonly [a: boolean, b: boolean];
}

/** As far as a leaf opens, in radians: right up to the side of its door. */
export const OPEN = 1.5;
/** Tried on the way there: so near to each other that nothing fits between two of them. */
const STEPS = [0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84, 0.96, 1.08, 1.2, 1.32, 1.42, OPEN] as const;
/** Half as thick as a leaf is with a finger's room around it. */
const THICK = 0.04;

const rightOf = ({ nx, nz }: Pick<InnerDoor, 'nx' | 'nz'>): readonly [number, number] => [-nz, nx];

/** The two ends of a leaf seen from above, the hinge first. */
export function leafLine(plan: FloorPlan, l: Pick<Leaf, 'door' | 'hinge'>, angle: number): [hinge: [number, number], tip: [number, number]] {
  const d = plan.doors[l.door] as InnerDoor;
  const [rx, rz] = rightOf(d);
  const [hx, hz] = [d.x + rx * l.hinge * (d.width / 2), d.z + rz * l.hinge * (d.width / 2)];
  const [c, s] = [Math.cos(angle) * d.width, Math.sin(angle) * d.width];
  return [[hx, hz], [hx - rx * l.hinge * c + d.nx * s, hz - rz * l.hinge * c + d.nz * s]];
}

/** The leaf at an angle, as a box on the floor. */
function boxOf(plan: FloorPlan, l: Pick<Leaf, 'door' | 'hinge'>, angle: number): Quad {
  const [[ax, az], [bx, bz]] = leafLine(plan, l, angle);
  const long = Math.hypot(bx - ax, bz - az) || 1;
  // Its front looks across it.
  return { x: (ax + bx) / 2, z: (az + bz) / 2, c: -(bz - az) / long, s: (bx - ax) / long, hw: long / 2, hd: THICK, y0: 0.03, y1: 2.05 };
}

/** The doors between the rooms of a floor that has these things in it. The front doors of flats are not among them. */
export function leavesIn(plan: FloorPlan, frame: Frame, seed: number, placed: readonly Placed[]): Leaf[] {
  const rng = createRng(seed).fork('leaves', frame.id, plan.floor);
  const home = homeOfRooms(plan);
  const fronts = new Set(frame.rule === 'flats' ? homesOf(plan, frame).flatMap((h) => (h.door ? [h.door] : [])) : []);
  const things = Map.groupBy(placed.filter((p) => !pieceOf(p.piece).flat && p.y < 2.05), (p) => p.room);
  const rooms = new Map<number, { ground: Ground; quads: Quad[] }>();
  const roomOf = (id: number): { ground: Ground; quads: Quad[] } => {
    const r = plan.rooms[id];
    const had = rooms.get(id) ?? { ground: groundOf([r?.ring ?? [], ...(r?.holes ?? [])]), quads: (things.get(id) ?? []).map((p) => quadOf(p, pieceOf(p.piece))) };
    rooms.set(id, had);
    return had;
  };
  const out: Leaf[] = [];
  const taken: { x: number; z: number; boxes: Quad[] }[] = [];
  // The front door of a flat swings into it, whatever else there is.
  for (const [door, d] of plan.doors.entries()) {
    if (!fronts.has(d)) continue;
    const way = SHARED.has(plan.rooms[d.a]?.use ?? '') ? 1 : -1;
    taken.push({ x: d.x, z: d.z, boxes: [0, ...STEPS].map((angle) => boxOf(plan, { door, hinge: way as 1 | -1 }, angle * way)) });
  }
  for (const [door, d] of plan.doors.entries()) {
    if (d.outer !== null || fronts.has(d)) continue;
    const [a, b] = [plan.rooms[d.a]?.use ?? '', plan.rooms[d.b]?.use ?? ''];
    const facts = doorOf(a, b);
    if (!facts) continue;
    const luck = rng.fork(door);
    const owner = home[d.a] ?? -1;
    const look = (owner >= 0 ? rng.fork('look', owner) : luck.fork('look')).pick(facts.looks);
    let best: { hinge: 1 | -1; into: [boolean, boolean]; boxes: Quad[]; worth: number } | null = null;
    const near = taken.filter((t) => Math.hypot(t.x - d.x, t.z - d.z) < d.width * 2 + 0.2);
    for (const hinge of [1, -1] as const) {
      const shut = boxOf(plan, { door, hinge }, 0);
      const boxes = [shut];
      if (near.some((t) => t.boxes.some((o) => meet(o, shut, 0)))) continue;
      const into = ([[d.a, -1], [d.b, 1]] as const).map(([id, way]) => {
        const { ground, quads } = roomOf(id);
        const swung = STEPS.map((angle) => boxOf(plan, { door, hinge }, angle * way));
        const clear = swung.every((q, i) => {
          const [, tip] = leafLine(plan, { door, hinge }, (STEPS[i] as number) * way);
          return (
            ground.has(...tip) && ground.off(...tip) > INNER / 2 - (i < 2 ? 0.08 : -0.02) &&
            !quads.some((o) => meet(o, q, 0)) && !near.some((t) => t.boxes.some((o) => meet(o, q, 0)))
          );
        });
        if (clear) boxes.push(...swung);
        return clear;
      }) as [boolean, boolean];
      // Best is a door that opens both ways and lies against the wall beside it then.
      const [, tip] = leafLine(plan, { door, hinge }, OPEN);
      const worth = (into[0] ? 2 : 0) + (into[1] ? 2 : 0) + (roomOf(d.b).ground.off(...tip) < 0.6 ? 0.8 : 0) + luck.next();
      if ((into[0] || into[1]) && (best === null || worth > best.worth)) best = { hinge, into, boxes, worth };
    }
    if (!best) continue;
    taken.push({ x: d.x, z: d.z, boxes: best.boxes });
    out.push({ door, look, hinge: best.hinge, into: best.into, rest: restOf(luck, facts.shut, best.into, facts.looks.includes('swing') || SHARED.has(a) === SHARED.has(b) ? null : SHARED.has(a) ? 1 : 0) });
  }
  return out;
}

/** Shut, or left open as far as somebody happened to push it: into the room that is not everybody's, where it can. */
function restOf(luck: ReturnType<typeof createRng>, shut: number, into: readonly [boolean, boolean], own: 0 | 1 | null): number {
  if (luck.next() < shut) return 0;
  const side = own !== null && into[own] ? own : into[0] && into[1] ? luck.int(0, 1) : into[1] ? 1 : 0;
  const far = luck.pick([0.18, 0.4, 0.75, 1.1, OPEN, OPEN]);
  return (side === 1 ? 1 : -1) * far;
}
