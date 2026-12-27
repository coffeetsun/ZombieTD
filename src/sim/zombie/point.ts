import type { Line } from '../things/point.ts';

/** Somebody as they are drawn: where their feet are, and for one that lies the way to their head. */
export interface DrawnAt {
  x: number;
  y: number;
  z: number;
  lies?: { hx: number; hz: number } | null;
}

/** Metres from the middle of a body to its side, what a finger may miss it by, and what more for each metre that they are away. */
const [HALF, MISS, FAR_OFF] = [0.28, 0.1, 0.011];
/** Metres from feet to head. */
const LONG = 1.7;

/**
 * Whom a line from the eye meets, of those who are drawn. They are drawn leaning back to face the eye, so `up` is the way
 * up of the picture. With several under the finger the nearest is meant, and `isHidden` leaves out who stands behind
 * something, `far` metres from the eye.
 */
export function someoneAt<T extends DrawnAt>({ from, to }: Line, up: { x: number; y: number; z: number }, list: readonly T[], isHidden: (one: T, far: number) => boolean = () => false): T | null {
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  const size = Math.hypot(dx, dy, dz) || 1;
  const [ux, uy, uz] = [dx / size, dy / size, dz / size];
  let [best, least]: [T | null, number] = [null, Infinity];
  for (const one of list) {
    const lies = one.lies ?? null;
    const [ax, ay, az] = lies ? [lies.hx * LONG, 0, lies.hz * LONG] : [up.x * LONG, up.y * LONG, up.z * LONG];
    const [ox, oy, oz] = [one.x - from.x, one.y + (lies ? 0.15 : 0) - from.y, one.z - from.z];
    // The nearest that the line comes to the body, along both.
    const [b, d, e] = [ax * ux + ay * uy + az * uz, ox * ux + oy * uy + oz * uz, ax * ox + ay * oy + az * oz];
    const c = ax * ax + ay * ay + az * az;
    const along = Math.max(0, Math.min(1, (b * d - e) / Math.max(1e-9, c - b * b)));
    const far = d + b * along;
    if (far <= 0) continue;
    const off = Math.hypot(ox + ax * along - ux * far, oy + ay * along - uy * far, oz + az * along - uz * far);
    const beside = Math.max(0, off - HALF);
    if (beside > MISS + far * FAR_OFF) continue;
    const worth = beside * 8 + far;
    if (worth < least && !isHidden(one, far)) [best, least] = [one, worth];
  }
  return best;
}
