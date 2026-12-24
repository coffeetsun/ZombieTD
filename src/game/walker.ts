import type { Steps } from '../core/steps.ts';
import { type Door, outsideOf } from '../sim/building/doors.ts';
import type { Spot } from '../sim/city/levels.ts';
import { type DoorAt, findPath, type Path } from '../sim/city/path.ts';
import { move, nearestFree, type WalkMap } from '../sim/city/walk.ts';

/** Metres from the person's middle to their side. */
const PERSON = 0.3;
/** A frame longer than this, in seconds, was a stop and not a step. */
export const LONGEST = 0.1;
/** Metres a second. */
export const WALK = 1.4;
export const RUN = 3.6;
/** A way longer than this, in metres, is run. */
export const FAR = 40;
/** Radians a second that somebody turns when they are on their way. */
const TURN = 12;
/** Milliseconds of a frame that looking for a way may take. */
const LOOKING = 3;

type Way = { x: number; z: number };

export interface SendOptions {
  run?: boolean;
  /** The door that is meant. They stop on its threshold and face it. */
  door?: Door | null;
  /** Finds the door when the target is a building. */
  doorAt?: DoorAt;
  /** Told once when the way is known. */
  found?(path: Path): void;
}

export interface Walk {
  /** One frame of steering, in metres a second. With none they go on along their way. */
  step(dt: number, way: { dx: number; dz: number }): void;
  /** Goes there by the way a person would take, from where they are now. Steering or another target ends it. */
  send(target: Spot, opts?: SendOptions): void;
  /** Finishes looking for a way at once, however long that takes: for stills, which must not depend on the machine. */
  find(): void;
  at(): Spot;
  /** The way they face, one metre long. */
  heading(): Way;
  /** Metres a second they really went in the last frame. */
  speed(): number;
  /** What is left of their way, from where they are, or null when they are not on one. */
  path(): Path | null;
  /** Whether they are on their way, or looking for it. */
  busy(): boolean;
}

/** Turns one way toward another by no more than so many radians. */
function turned(from: Way, to: Way, most: number): Way {
  const off = Math.atan2(from.x * to.z - from.z * to.x, from.x * to.x + from.z * to.z);
  if (Math.abs(off) <= most) return to;
  const by = Math.sign(off) * most;
  const [c, s] = [Math.cos(by), Math.sin(by)];
  return { x: from.x * c - from.z * s, z: from.x * s + from.z * c };
}

/** The person on their feet, with no screen. They start at the free ground nearest to `start`. */
export function createWalk(map: WalkMap, start: Spot, now: () => number = () => performance.now()): Walk {
  let at = nearestFree(map, start.x, start.z, PERSON, start.level);
  let heading: Way = { x: 0, z: 1 };
  let speed = 0;
  let search: { steps: Steps<Path>; opts: SendOptions } | null = null;
  let path: Path | null = null;
  /** The next of the path's points, and how fast they go to it. */
  let next = 0;
  let pace = WALK;
  /** Where to look once they are there. */
  let face: Way | null = null;

  const drop = (): void => {
    [search, path, face] = [null, null, null];
  };

  const look = (budget: number): void => {
    const began = now();
    while (search) {
      const step = search.steps.next();
      if (step.done) {
        const { opts } = search;
        search = null;
        path = opts.door && step.value.reached ? { ...step.value, door: opts.door } : step.value;
        next = 1;
        pace = opts.run || path.length > FAR ? RUN : WALK;
        face = path.door ? { x: -path.door.nx, z: -path.door.nz } : null;
        opts.found?.(path);
      } else if (now() - began > budget) return;
    }
  };

  const follow = (time: number): void => {
    if (!path) return;
    let left = pace * time;
    while (left > 0 && next < path.points.length) {
      const to = path.points[next] as Spot;
      const [dx, dz] = [to.x - at.x, to.z - at.z];
      const far = Math.hypot(dx, dz);
      if (far > 1e-9) heading = turned(heading, { x: dx / far, z: dz / far }, (TURN * time * Math.min(left, far)) / (pace * time));
      if (far > left) {
        at = { x: at.x + (dx / far) * left, z: at.z + (dz / far) * left, level: to.level };
        left = 0;
      } else {
        at = to;
        left -= far;
        next++;
      }
    }
    speed = (pace * time - left) / time;
    if (next >= path.points.length) path = null;
  };

  return {
    step(dt, way) {
      const time = Math.min(LONGEST, Math.max(0, dt));
      const [dx, dz] = [way.dx * time, way.dz * time];
      const wanted = Math.hypot(dx, dz);
      speed = 0;
      if (wanted > 0) {
        drop();
        const to = move(map, at, dx, dz, PERSON);
        speed = Math.hypot(to.x - at.x, to.z - at.z) / time;
        heading = { x: dx / wanted, z: dz / wanted };
        at = to;
        return;
      }
      look(LOOKING);
      if (time === 0) return;
      if (path) follow(time);
      else if (face) heading = turned(heading, face, TURN * time);
    },
    send(target, opts = {}) {
      drop();
      const to: Spot = opts.door ? { ...outsideOf(opts.door), level: 0 } : target;
      search = { steps: findPath(map, at, to, opts.doorAt ? { doorAt: opts.doorAt } : {}), opts };
    },
    find: () => look(Infinity),
    at: () => at,
    heading: () => heading,
    speed: () => speed,
    path: () => path && { ...path, points: [at, ...path.points.slice(next)] },
    busy: () => path !== null || search !== null,
  };
}
