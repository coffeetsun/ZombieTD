/** Somebody alive at a door: when they push it open by walking, which one they stand beside, and who is in the way of it. */

interface Opening {
  x: number;
  z: number;
  nx: number;
  nz: number;
  width: number;
}
export interface Passer {
  x: number;
  z: number;
  /** Which way they go, one metre long, and how fast. */
  hx: number;
  hz: number;
  speed: number;
}

/** Metres before a door at which a hand reaches it, and the seconds that it takes to swing out of the way. */
const [HAND, SWINGS] = [0.45, 0.3];
/** Somebody this near to its line stands in it, in metres. */
const IN_IT = 0.4;
/** From so far one can reach for it to push it shut. */
export const WITHIN = 1.5;

const across = (d: Opening, x: number, z: number): number => (x - d.x) * d.nx + (z - d.z) * d.nz;
const aside = (d: Opening, x: number, z: number): number => (z - d.z) * d.nx - (x - d.x) * d.nz;

export const inDoorway = (d: Opening, x: number, z: number): boolean => Math.abs(across(d, x, z)) < IN_IT && Math.abs(aside(d, x, z)) < d.width / 2 + 0.1;

/** Whether somebody goes through a door just now, and not past it. */
export function isPushed(d: Opening, p: Passer): boolean {
  if (p.speed <= 0.05) return false;
  const [off, side] = [across(d, p.x, p.z), aside(d, p.x, p.z)];
  if (Math.abs(off) < IN_IT / 2 && Math.abs(side) < d.width / 2) return true;
  const toward = -Math.sign(off) * (p.hx * d.nx + p.hz * d.nz);
  if (toward < 0.3 || Math.abs(off) > HAND + p.speed * SWINGS) return false;
  // Where their way crosses its line.
  const at = side + ((p.hz * d.nx - p.hx * d.nz) * Math.abs(off)) / toward;
  return Math.abs(at) < d.width / 2 + 0.05;
}

/** Metres from a spot to a door, reckoned from its nearer edge. */
export const toDoor = (d: Opening, x: number, z: number): number => Math.hypot(across(d, x, z), Math.max(0, Math.abs(aside(d, x, z)) - d.width / 2));

/** The nearest door that somebody can reach from where they stand. */
export function besideDoor<D extends Opening>(doors: readonly D[], { x, z }: { x: number; z: number }, within = WITHIN): D | null {
  let best: { d: D; far: number } | null = null;
  for (const d of doors) {
    const far = toDoor(d, x, z);
    if (far <= within && (!best || far < best.far)) best = { d, far };
  }
  return best?.d ?? null;
}

/** Metres from its line at which somebody stands before a door that does not open. */
const STANDS = 0.34;
/** Whether a step from here to there runs into a door that does not open: over its line, or nearer to it than one can stand. */
export function runsInto(d: Opening, from: { x: number; z: number }, to: { x: number; z: number }): boolean {
  const [was, is] = [across(d, from.x, from.z), across(d, to.x, to.z)];
  if (was * is > 0 && (Math.abs(is) >= STANDS || Math.abs(is) >= Math.abs(was))) return false;
  if (was === is) return false;
  // Where it is when it comes that near, or here when it is that near already.
  const t = was * is > 0 ? 1 : was / (was - is);
  return Math.abs(aside(d, from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t)) < d.width / 2 + 0.15;
}
