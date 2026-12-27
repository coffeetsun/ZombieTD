import { doorOf, type LeafLook } from '../../content/innerDoors.ts';
import { pieceOf } from '../../content/furniture.ts';
import { SHARED } from '../../content/homes.ts';
import { createRng } from '../../core/rng.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import { INNER } from './cores.ts';
import { meet, type Quad, quadOf } from './fit.ts';
import type { Frame } from './frame.ts';
import type { Placed } from './furnish.ts';
import { homeOfRooms, homesOf } from './home.ts';
import { hasHomes } from './household.ts';
import type { FloorPlan, InnerDoor } from './plan.ts';
import { type Ground, groundOf } from './room.ts';
import { shopsOn } from './shop.ts';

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
/** The same for front doors, which are drawn apart: `DoorLeaves` in `render` lays them like `swept` here. */
export const WIDE_OPEN = 1.75;
/** Tried on the way there: so near to each other that nothing fits between two of them. */
const STEPS = [0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84, 0.96, 1.08, 1.2, 1.32, 1.42, OPEN] as const;
/** No leaf is wider, in metres. */
const WIDEST = 1.3;
/** Half as thick as a leaf is with a finger's room around it. */
const THICK = 0.04;

/** How the front of a shop stands open to a concourse or a hall. */
export interface ShopFront {
  /** Place in the plan's doors. */
  door: number;
  /** Panes of glass that slide aside as somebody comes. 0 is an open front with a shutter rolled up over it. */
  panes: 0 | 1 | 2 | 3;
}
/** Rooms that shops of a mall or a station stand open to. */
const HALLWAYS: ReadonlySet<string> = new Set(['corridor', 'hall', 'food-court', 'station-hall', 'metro-hall', 'bus-hall', 'ferry-hall', 'paid-hall', 'platform-hall']);
/** How often a front has a shutter, and how wide a pane is at most, in metres. */
const [SHUTTERS, PANE] = [0.55, 1.65];
/** An open front narrower than this has glass: a shutter needs something to roll over. */
const NARROW = 1.5;

/** The fronts of the shops of a floor of a mall or a station, by the plan alone: old floors have them too. */
export function shopFronts(plan: FloorPlan, frame: Frame, seed: number): ShopFront[] {
  if (plan.rule !== 'mall' && frame.kind !== 'mall' && frame.kind !== 'station') return [];
  const rng = createRng(seed).fork('fronts', frame.id, plan.floor);
  const shops = new Set(shopsOn(plan, frame, seed).map((s) => s.front));
  return plan.doors.flatMap((d, door): ShopFront[] => {
    if (d.outer !== null) return [];
    const [shop, way] = shops.has(d.a) ? [d.a, d.b] : [d.b, d.a];
    if (!shops.has(shop) || shops.has(way) || !HALLWAYS.has(plan.rooms[way]?.use ?? '')) return [];
    if (d.width >= NARROW && rng.fork(shop).next() < SHUTTERS) return [{ door, panes: 0 }];
    return [{ door, panes: Math.min(3, Math.max(d.width > 1 ? 2 : 1, Math.ceil(d.width / PANE))) as 1 | 2 | 3 }];
  });
}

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

/** The front doors of the homes of a floor, over shops as well: each is there and shut whatever lies behind it. */
export const frontsOf = (plan: FloorPlan, frame: Frame): Set<InnerDoor> => new Set(hasHomes(plan, frame) ? homesOf(plan, frame).flatMap((h) => (h.door ? [h.door] : [])) : []);

/** All that a door sweeps that opens away from (`nx`, `nz`): of two leaves when it is wide. */
function swept(d: InnerDoor, nx: number, nz: number): Quad[] {
  const [rx, rz] = [nz, -nx];
  const sides = d.width > 1 ? [-1, 1] : [-1];
  const wide = d.width / sides.length;
  return sides.flatMap((side) => Array.from({ length: 15 }, (_, i): Quad => {
    const angle = (i / 14) * WIDE_OPEN;
    const [ax, az] = [-rx * side * Math.cos(angle) - nx * Math.sin(angle), -rz * side * Math.cos(angle) - nz * Math.sin(angle)];
    const [hx, hz] = [d.x + (rx * side * d.width) / 2, d.z + (rz * side * d.width) / 2];
    return { x: hx + (ax * wide) / 2, z: hz + (az * wide) / 2, c: -az, s: ax, hw: wide / 2, hd: THICK, y0: 0.03, y1: 2.05 };
  }));
}

/** The doors between the rooms of a floor that has these things in it. The front doors of homes are not among them. */
export const leavesIn = (plan: FloorPlan, frame: Frame, seed: number, placed: readonly Placed[]): Leaf[] => runAll(leafSteps(plan, frame, seed, placed));

export function* leafSteps(plan: FloorPlan, frame: Frame, seed: number, placed: readonly Placed[]): Steps<Leaf[]> {
  const rng = createRng(seed).fork('leaves', frame.id, plan.floor);
  const home = homeOfRooms(plan);
  const fronts = frontsOf(plan, frame);
  const things = Map.groupBy(placed.filter((p) => !pieceOf(p.piece).flat && p.y < 2.05), (p) => p.room);
  const rooms = new Map<number, { ground: Ground; quads: Quad[] }>();
  const roomOf = (id: number): { ground: Ground; quads: Quad[] } => {
    const r = plan.rooms[id];
    const had = rooms.get(id) ?? { ground: groundOf([r?.ring ?? [], ...(r?.holes ?? [])]), quads: (things.get(id) ?? []).map((p) => quadOf(p, pieceOf(p.piece))) };
    rooms.set(id, had);
    return had;
  };
  const open = new Set(shopFronts(plan, frame, seed).map((f) => f.door));
  const out: Leaf[] = [];
  const taken: { x: number; z: number; boxes: Quad[] }[] = [];
  // Front doors and those to the street swing in, whatever else there is. What is wider rolls up.
  for (const d of plan.doors) {
    if (d.outer !== null ? d.width > 2 : !fronts.has(d)) continue;
    const way = d.outer === null && SHARED.has(plan.rooms[d.a]?.use ?? '') ? -1 : 1;
    taken.push({ x: d.x, z: d.z, boxes: swept(d, d.nx * way, d.nz * way) });
  }
  for (const [door, d] of plan.doors.entries()) {
    // A shop of a mall stands open, or has glass that slides.
    if (d.outer !== null || fronts.has(d) || d.width > WIDEST || open.has(door)) continue;
    const [a, b] = [plan.rooms[d.a]?.use ?? '', plan.rooms[d.b]?.use ?? ''];
    const facts = doorOf(a, b);
    if (!facts) continue;
    if (out.length % 6 === 5) yield { done: door, total: plan.doors.length };
    const luck = rng.fork(door);
    const owner = home[d.a] ?? -1;
    const look = (owner >= 0 ? rng.fork('look', owner) : luck.fork('look')).pick(facts.looks);
    let best: { hinge: 1 | -1; into: [boolean, boolean]; boxes: Quad[]; worth: number } | null = null;
    const near = taken.filter((t) => Math.hypot(t.x - d.x, t.z - d.z) < d.width * 2 + 0.7);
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
