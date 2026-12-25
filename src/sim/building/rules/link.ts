import type { Steps } from '../../../core/steps.ts';
import { at, type Box, type Core, corners, INNER, liftBox } from '../cores.ts';
import { coreUse } from '../cut.ts';
import type { Ground } from '../room.ts';
import { inBox } from './blocks.ts';

/** Ways to the stairs that no corridor goes past. */

const STOP = { done: 0, total: 1 };
/** Metres: the way to a stair, and as far as one goes. */
const [LINK, FAR] = [2.6, 110];
/** Metres of floor before a stair, and where there is no space for that. */
const LANDINGS = [2.4, 1.5] as const;

interface Link {
  boxes: [x: number, z: number][][];
  long: number;
}

/**
 * The floor from each of these stairs to what `isOpen` says is a way, the nearest first: one may lead on to the next.
 * With `floor` a stair that stands at one gets its floor before it as well.
 */
export function* linked(stairs: readonly Core[], g: Ground, cores: readonly Core[], isOpen: (x: number, z: number) => boolean, { floor = false } = {}): Steps<Link['boxes']> {
  const out: Link['boxes'] = [];
  const open = (x: number, z: number): boolean => isOpen(x, z) || out.some((b) => isIn(b, x, z));
  let left = stairs;
  while (left.length > 0) {
    let best: (Link & { c: Core }) | null = null;
    for (const c of left) {
      const link = LANDINGS.reduce<Link | null>((found, deep) => found ?? linkTo(c, g, cores, open, deep, floor), null);
      yield STOP;
      if (link && (best === null || link.long < best.long)) best = { c, ...link };
    }
    if (!best) break;
    const { c, boxes } = best;
    out.push(...boxes);
    left = left.filter((o) => o !== c);
  }
  return out;
}

/** From before a stair straight ahead or to one side, until a concourse is reached. Nothing at all where the stair stands at one. */
function linkTo(c: Core, g: Ground, cores: readonly Core[], isOpen: (x: number, z: number) => boolean, deep: number, floor: boolean): Link | null {
  const lift = liftBox(c);
  const [v0, v1] = [Math.min(-c.lane, lift?.[1] ?? 0) - INNER / 2, Math.max(c.lane, lift?.[3] ?? 0) + INNER / 2];
  const front = -INNER / 2;
  const before = corners(c, [-deep, v0, front, v1]);
  const clear = ([u0, w0, u1, w1]: Box): boolean => {
    for (let u = u0 + 0.05; u < u1; u += 0.3) for (let w = w0 + 0.05; w < w1; w += 0.3) {
      const [x, z] = at(c, u, w);
      if (!g.has(x, z) || coreUse(cores, x, z) !== null) return false;
    }
    return true;
  };
  const reached = (u: number, ...w: number[]): boolean => w.every((v) => isOpen(...at(c, u, v)));
  if (reached(front - 0.4, -c.lane * 0.6, c.lane * 0.6)) {
    // Where a corridor goes past, its edge may lie a hair off the stair's: a strip that has the stair's own corners joins them.
    return { boxes: [floor ? before : corners(c, [front - 0.45, -c.lane - INNER / 2, front, c.lane + INNER / 2])], long: 0 };
  }
  let best: Link | null = null;
  // Only what comes new with every step is looked at.
  const NEW = 0.35;
  const [w0, w1] = [Math.min(-LINK / 2, v0), Math.max(LINK / 2, v1)];
  for (let t = 0.3; t < FAR; t += 0.3) {
    if (!clear([-t, w0, Math.min(front, -t + NEW), w1]) && !(t < 1.2)) break;
    if (!reached(-t - 0.1, w0 + 0.3, w1 - 0.3)) continue;
    best = { boxes: [corners(c, [-t - 0.2, w0, front, w1])], long: t };
    break;
  }
  for (const side of [-1, 1]) for (let t = 0.3; t < FAR; t += 0.3) {
    const [a, b] = side < 0 ? [v0 - t, v0] : [v1, v1 + t];
    if (best && t + 1 >= best.long) break;
    if (!clear([-deep, side < 0 ? a : Math.max(a, b - NEW), front, side < 0 ? Math.min(b, a + NEW) : b])) break;
    if (!reached(-0.5, side < 0 ? a - 0.1 : b + 0.1) || !reached(-deep + 0.4, side < 0 ? a - 0.1 : b + 0.1)) continue;
    best = { boxes: [before, corners(c, [-deep, side < 0 ? a - 0.2 : a, front, side < 0 ? b : b + 0.2])], long: t + 1 };
    break;
  }
  // A stair with its back to the concourse: out before it, and back along its side.
  if (!best) for (const wide of [LINK, 1.6]) for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [v0 - wide, v0] : [v1, v1 + wide];
    if (best || !clear([-deep, a, front, b]) || !clear([-deep, v0, front, v1])) continue;
    for (let t = 0.3; t < FAR && clear([Math.max(-deep, t - NEW), a, t, b]); t += 0.3) {
      if (!reached(t + 0.1, a + 0.3, b - 0.3)) continue;
      best = { boxes: [before, corners(c, [-deep, a, t + 0.2, b])], long: t + deep + wide };
      break;
    }
  }
  return best;
}

/** The same as `inBox`, for boxes that are asked about by thousands of spots, most of which are nowhere near. */
const near = new WeakMap<readonly (readonly [number, number])[], [x: number, z: number, reach: number]>();
export function isIn(box: readonly (readonly [number, number])[], x: number, z: number): boolean {
  let at_ = near.get(box);
  if (!at_) {
    const [mx, mz] = [box.reduce((s, p) => s + p[0], 0) / box.length, box.reduce((s, p) => s + p[1], 0) / box.length];
    at_ = [mx, mz, Math.max(...box.map((p) => Math.hypot(p[0] - mx, p[1] - mz))) + 0.01];
    near.set(box, at_);
  }
  return Math.abs(x - at_[0]) <= at_[2] && Math.abs(z - at_[1]) <= at_[2] && inBox(box, x, z);
}
