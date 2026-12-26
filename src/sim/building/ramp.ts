import { type Shape } from '../../core/planar.ts';
import { ontoWall } from './cut.ts';
import type { Door } from './doors.ts';
import type { FloorPlan } from './plan.ts';
import { groundOf } from './room.ts';
import type { Storey } from './storeys.ts';

/**
 * The way down for cars from the street to a parking deck right below the ground floor: a straight lane inside the
 * building, from a gap in its wall to the deck. It is a room of the lowest floor whose own floor slopes, so that
 * whoever walks in from the street is on that floor from the first step. The ground floor goes around it.
 */
export interface Ramp {
  /** The middle of its upper end, on the outline, and one metre in from there. */
  x: number;
  z: number;
  dx: number;
  dz: number;
  /** The gap in the wall that it begins at. */
  door: Door;
}

/** Metres: between the walls of the lane, how long it is, the level bits at its ends, and what of it the ground floor has no room over. */
export const RAMP = { wide: 4.4, run: 16.6, head: 0.9, foot: 1.3, notch: 14.6 } as const;
/** The floor before its lower end that a car needs to turn into a lane of the deck, and how far its sides stay from a corner. */
const [BEFORE, FROM_CORNER] = [6.4, 3.2];
/** Metres: how wide the gate is with its posts. */
const GATE = 3.3;
/** Metres that a door may lie beside the outline of its floor. */
const BESIDE = 0.25;
const PAST = 0.4;
/** Floor beside it on the ground floor, for a way or a narrow room. */
const PASS = 2.2;
/** The floor that it leads to. */
export const RAMP_FLOOR = -1;
/** Where the street is in the list of a frame's doors that this one is not in. */
export const RAMP_DOOR = 1000;

export const rampAt = (door: Door): Ramp => ({ x: door.x, z: door.z, dx: -door.nx, dz: -door.nz, door });

/** Metres into the building along the ramp, and to the side of its middle. */
export const alongRamp = (r: Pick<Ramp, 'x' | 'z' | 'dx' | 'dz'>, x: number, z: number): [u: number, v: number] => [(x - r.x) * r.dx + (z - r.z) * r.dz, (z - r.z) * r.dx - (x - r.x) * r.dz];
export const spotOfRamp = (r: Pick<Ramp, 'x' | 'z' | 'dx' | 'dz'>, u: number, v: number): [x: number, z: number] => [r.x + r.dx * u - r.dz * v, r.z + r.dz * u + r.dx * v];

export const isOnRamp = (r: Ramp, x: number, z: number, more = 0): boolean => {
  const [u, v] = alongRamp(r, x, z);
  return u > -PAST - more && u < RAMP.run + more && Math.abs(v) < RAMP.wide / 2 + more;
};

/** From 1 at the street down to 0 on the deck: how much of the way up somebody is so many metres in. */
export const riseAt = (u: number): number => Math.max(0, Math.min(1, 1 - (u - RAMP.head) / (RAMP.run - RAMP.head - RAMP.foot)));

/** Its corners, `run` metres long, from a little beyond the outline on. */
export const cornersOf = (r: Ramp, run: number = RAMP.run, grow = 0): [x: number, z: number][] => [[-PAST, -1], [run + grow, -1], [run + grow, 1], [-PAST, 1]].map(([u, v]) => spotOfRamp(r, u as number, (v as number) * (RAMP.wide / 2 + grow)));

/** Whether a floor has room for it, for the walls beside it, and for whoever drives off it. */
export function fitsRamp(shapes: readonly Shape[], door: Pick<Door, 'x' | 'z' | 'nx' | 'nz'>): boolean {
  const r = { x: door.x, z: door.z, dx: -door.nx, dz: -door.nz };
  const g = shapes.map(groundOf).find((s) => s.has(...spotOfRamp(r, 0.4, 0)));
  if (!g || notched(g.shape, r) === g.shape || !isStraight(g.shape, r)) return false;
  const side = RAMP.wide / 2;
  for (let u = 0.35; u <= RAMP.run + BEFORE; u += 0.6) for (const v of [-side - 0.35, -side / 2, 0, side / 2, side + 0.35]) if (!g.has(...spotOfRamp(r, u, v))) return false;
  // On the ground floor one gets around it, on both sides and behind it.
  for (let u = 0.35; u <= RAMP.notch + PASS; u += 0.6) for (const v of [-side - PASS, side + PASS]) if (!g.has(...spotOfRamp(r, u, v))) return false;
  // The wall that it begins at goes on straight to both sides.
  return [-1, 1].every((k) => {
    const [x, z] = spotOfRamp(r, 0.3, k * (side + FROM_CORNER));
    return g.has(x, z) && !g.has(...spotOfRamp(r, -0.3, k * (side + FROM_CORNER)));
  });
}

/** Whether the outline does not bend where the gate is. */
function isStraight([ring = []]: Shape, r: Pick<Ramp, 'x' | 'z' | 'dx' | 'dz'>): boolean {
  for (let i = 0; i < ring.length; i += 2) {
    const [u, v] = alongRamp(r, ring[i] as number, ring[i + 1] as number);
    if (Math.abs(u) < 0.5 && Math.abs(v) < GATE / 2) return false;
  }
  return true;
}

/** A shape with a notch where the ramp is. The shape itself where its outline is not as `fitsRamp` found it. */
function notched(shape: Shape, r: Pick<Ramp, 'x' | 'z' | 'dx' | 'dz'>): Shape {
  const [ring, ...holes] = shape;
  if (!ring) return shape;
  const n = ring.length / 2;
  const at = (i: number): [number, number] => [ring[(i % n) * 2] as number, ring[(i % n) * 2 + 1] as number];
  const side = RAMP.wide / 2;
  /** The edge that a spot lies on. */
  const edgeOf = (x: number, z: number): number => {
    for (let i = 0; i < n; i++) {
      const [[ax, az], [bx, bz]] = [at(i), at(i + 1)];
      const long = Math.hypot(bx - ax, bz - az);
      if (long < 1e-6) continue;
      const t = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long;
      if (t >= -0.01 && t <= long + 0.01 && Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / long < BESIDE) return i;
    }
    return -1;
  };
  const [p, q] = [spotOfRamp(r, 0, -side), spotOfRamp(r, 0, side)];
  let [i, k] = [edgeOf(...p), edgeOf(...q)];
  if (i < 0 || k < 0) return shape;
  // Along the ring first comes the one whose edge goes toward the other.
  const [[ax, az], [bx, bz]] = [at(i), at(i + 1)];
  let [first, second, v] = [p, q, -side];
  if ((bx - ax) * (q[0] - p[0]) + (bz - az) * (q[1] - p[1]) < 0) [first, second, i, k, v] = [q, p, k, i, side];
  const out: number[] = [];
  // All corners from behind the second round to the first, and then into the notch and out of it.
  for (let j = k + 1; ; j++) {
    out.push(...at(j));
    if (j % n === i % n) break;
    if (j > k + n + 1) return shape;
  }
  /** Right on the outline, which is not always where the wall is that the door is in. */
  const onto = ([x, z]: [number, number], edge: number): [number, number] => {
    const [[cx, cz], [ex, ez]] = [at(edge), at(edge + 1)];
    const t = ((x - cx) * (ex - cx) + (z - cz) * (ez - cz)) / ((ex - cx) ** 2 + (ez - cz) ** 2);
    return [cx + (ex - cx) * t, cz + (ez - cz) * t];
  };
  out.push(...onto(first, i), ...spotOfRamp(r, RAMP.notch, v), ...spotOfRamp(r, RAMP.notch, -v), ...onto(second, k));
  return [out, ...holes];
}

/** The ground floor without the ramp. */
export const withoutRamp = (s: Storey, r: Ramp): Storey => {
  const shapes = s.shapes.map((shape) => (groundOf(shape).has(...spotOfRamp(r, 0.4, 0)) ? notched(shape, r) : shape));
  return { ...s, shapes, area: s.area - RAMP.wide * RAMP.notch };
};

/** The middle of the way off it and over the deck, for keeping stairs out of it. */
export const offRamp = (r: Ramp): [x: number, z: number][] => Array.from({ length: 12 }, (_, i) => spotOfRamp(r, RAMP.notch - 1 + i * 0.8, 0));

/** A plan of the floor that a ramp leads to with the two doors of it: from the street, and off its lower end, and no others into it. */
export function withRampDoors(plan: FloorPlan, r: Ramp | null | undefined): FloorPlan {
  if (!r || plan.floor !== RAMP_FLOOR) return plan;
  const roomAt = (u: number): number => plan.rooms.findIndex((o) => groundOf([o.ring, ...o.holes]).has(...spotOfRamp(r, u, 0)));
  const [lane, deck] = [roomAt(RAMP.run / 2), roomAt(RAMP.run + 0.6)];
  if (lane < 0 || deck < 0) return plan;
  const street = { a: lane, b: -1, ...ontoWall(plan.walls, r.x, r.z), nx: r.door.nx, nz: r.door.nz, width: r.door.width, outer: RAMP_DOOR };
  if (lane === deck) return { ...plan, doors: [...plan.doors, street] };
  const [x, z] = spotOfRamp(r, RAMP.run, 0);
  return { ...plan, doors: [...plan.doors.filter((d) => d.a !== lane && d.b !== lane), { a: lane, b: deck, x, z, nx: r.dx, nz: r.dz, width: 3.6, outer: null }, street] };
}
