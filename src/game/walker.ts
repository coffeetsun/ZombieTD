import type { Steps } from '../core/steps.ts';
import { type Door, outsideOf } from '../sim/building/doors.ts';
import type { Spot } from '../sim/city/levels.ts';
import { type DoorAt, findPath, type Path } from '../sim/city/path.ts';
import { RAMP_FLOOR } from '../sim/building/ramp.ts';
import { behindDoor, moveAbout, type Ways } from '../sim/building/house.ts';
import { findRoute, overLow, underBlocks } from '../sim/building/route.ts';
import { CLIMBING } from '../content/climbing.ts';
import { alongClimb, type Climb, longOf, onClimb, wayAlong } from '../sim/climb/climb.ts';
import { isFree, move, nearestFree, type WalkMap } from '../sim/city/walk.ts';

/** Metres from the person's middle to their side. */
export const PERSON = 0.3;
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

/** Metres: half of somebody who squeezes past, and how near they come to what is in their way before they stand and look. */
const [CLOSE, STOPS] = [0.15, 0.8];

type Way = { x: number; z: number };

export interface SendOptions {
  run?: boolean;
  /** The door that is meant. They stop on its threshold and face it. */
  door?: Door | null;
  /** Finds the door when the target is a building. */
  doorAt?: DoorAt;
  /** They go in by that door instead: to the target when it is inside, else a few steps behind the door. */
  enter?: boolean;
  /** What they turn to once they are there. */
  face?: Way;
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
  /** Puts them somewhere at once. */
  put(spot: Spot): void;
  /** They are taken along by what they ride: there, looking that way, with their own feet still. */
  ride(spot: Spot, heading: Way): void;
  /** What they stand in goes along: `by` says where a spot of it is now, and how far that turned. While it `goes` a tap leads them in a straight line, or nowhere. */
  carry(by: (at: Way) => { x: number; z: number; turn: number } | null, goes: boolean): void;
  /** Steps onto a climb that begins right here, and goes along it to its other end. */
  climb(climb: Climb, up: boolean): void;
  /** The way they face, one metre long. */
  heading(): Way;
  /** Turns to look that way while they stand. */
  face(way: Way): void;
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

/** How far behind its door somebody stops who only goes in. */
const INDOORS = 1.5;

/** A way to a spot, wherever the two ends are. `door` is the one to stop at, or to go in by. */
function* search(map: WalkMap, ways: Ways | undefined, from: Spot, target: Spot, { door, doorAt, enter }: SendOptions): Steps<Path> {
  if (ways && door && enter && !target.inside) {
    const inside = { building: door.building, floor: door.kind === 'ramp' ? RAMP_FLOOR : 0, stair: null };
    const route = yield* findRoute(ways, from, { ...behindDoor(door, INDOORS), level: 0, inside });
    if (route.reached) return route;
    // A shop may be hardly deeper than its door.
    return yield* findRoute(ways, from, { ...behindDoor(door, INDOORS / 2), level: 0, inside });
  }
  // From inside, a spot in another building means its door, as it does from the street.
  const there = !door && from.inside && !target.inside && target.level === 0 && !isFree(map, target.x, target.z, 0) ? (doorAt?.(target.x, target.z) ?? null) : door;
  const to: Spot = there && !enter ? { ...outsideOf(there), level: 0 } : target;
  if (ways && (from.inside || to.inside || from.air || to.air)) return yield* findRoute(ways, from, to);
  const path = yield* findPath(map, from, to, doorAt ? { doorAt } : {});
  // Onto a platform and away from it the way may lead through a station.
  if (ways && !path.reached && (from.level === 1 || to.level === 1)) return yield* findRoute(ways, from, to);
  return ways ? yield* overLow(ways, from, to, yield* underBlocks(ways, path)) : path;
}

/** How what they carry slows them: the share of their usual pace that is left, and whether they can run. */
export interface Burden {
  share: number;
  runs: boolean;
}
const FREE: Burden = { share: 1, runs: true };
/** What a step runs into: a door that does not open, which ends their way, or something that is about to be there. */
export type Stop = 'shut' | 'wait' | null;

/** The person on their feet, with no screen. They start at the free ground nearest to `start`, or right there in a building. */
export function createWalk(map: WalkMap, start: Spot, now: () => number = () => performance.now(), ways?: Ways, burden: () => Burden = () => FREE, carried: (at: Spot) => { dx: number; dz: number } | null = () => null, stops: (from: Spot, to: Spot) => Stop = () => null, paceOn: (climb: Climb, up: boolean) => number = ({ kind }, up) => CLIMBING[kind][up ? 'up' : 'down']): Walk {
  let at = start.inside || start.air ? start : nearestFree(map, start.x, start.z, PERSON, start.level);
  let heading: Way = start.air?.climb ? { x: -start.air.climb.nx, z: -start.air.climb.nz } : { x: 0, z: 1 };
  let speed = 0;
  let looking: { steps: Steps<Path>; opts: SendOptions } | null = null;
  let rolls = false;
  let path: Path | null = null;
  /** The next of the path's points, and how fast they go to it. */
  let next = 0;
  let pace = WALK;
  /** Where to look once they are there. */
  let face: Way | null = null;
  /** What they were told, for finding another way when a large floor is furnished while they cross it. */
  let told: { target: Spot; opts: SendOptions } | null = null;
  /** The map of where they are, and which state of it their way was last held against. */
  let seen: { map: WalkMap; version: number } | null = null;

  const drop = (): void => {
    [looking, path, face, told] = [null, null, null, null];
  };

  const look = (budget: number): void => {
    const began = now();
    while (looking) {
      const step = looking.steps.next();
      if (step.done) {
        const { opts } = looking;
        looking = null;
        path = opts.door && !opts.enter && step.value.reached ? { ...step.value, door: opts.door } : step.value;
        next = 1;
        pace = opts.run || path.length > FAR ? RUN : WALK;
        face = opts.face ?? (path.door ? { x: -path.door.nx, z: -path.door.nz } : null);
        opts.found?.(path);
      } else if (now() - began > budget) return;
    }
  };

  /** Metres along their way to the first thing that stands in it on this floor. */
  const clearFor = (own: WalkMap): number => {
    let gone = 0;
    let from = at;
    for (const to of path?.points.slice(next) ?? []) {
      if (to.inside?.floor !== at.inside?.floor || (to.inside?.stair ?? null) !== null || to.air) break;
      const far = Math.hypot(to.x - from.x, to.z - from.z);
      for (let t = 0; t < far; t += 0.2) if (!isFree(own, from.x + ((to.x - from.x) * t) / far, from.z + ((to.z - from.z) * t) / far, CLOSE)) return gone + t;
      gone += far;
      from = to;
    }
    return Infinity;
  };
  /** Whether they can go on this frame. When something was put in their way since the last one, they look for another way around it. */
  const goesOn = (): boolean => {
    const own = at.inside && !at.inside.stair ? ways?.house(at.inside.building)?.mapOf(at.inside) : null;
    if (!own || !path || !told || at.air) return true;
    if (seen?.map === own && seen.version === own.version && !looking) return true;
    seen = { map: own, version: own.version };
    const far = clearFor(own);
    if (far === Infinity) return true;
    looking ??= { steps: search(map, ways, at, told.target, told.opts), opts: { ...told.opts, found: () => undefined } };
    return far > STOPS;
  };

  /** Which way they go on a climb while nobody says: over a sill or a fence nobody stays, and on a ladder or a rope they hold on. */
  let climbs: 1 | 0 | -1 = 0;
  /** So many seconds along the climb that they are on, up or down. Gives back the seconds that are left once they are off it. */
  const goAlong = (up: boolean, time: number): number => {
    const own = at.air?.climb;
    if (!own || !at.air?.climb) return time;
    const [pace, long, { gone }] = [Math.max(0, paceOn(own, up)), longOf(own), at.air];
    const left = up ? long - gone : gone;
    const by = Math.min(left, pace * time);
    // Something holds them up there: they are on no way any more.
    if (pace === 0) [path, face] = [null, null];
    const was = at;
    at = onClimb(own, up ? gone + by : gone - by);
    climbs = own.kind === 'sill' || own.kind === 'over' ? (up ? 1 : -1) : 0;
    speed = time > 0 ? by / time : 0;
    // Whoever climbs looks at the wall, and over a sill or a fence they look where they go.
    const [mx, mz] = [at.x - was.x, at.z - was.z];
    const moved = Math.hypot(mx, mz);
    heading = own.kind === 'ladder' || own.kind === 'rope' ? { x: -own.nx, z: -own.nz } : moved > 1e-6 ? { x: mx / moved, z: mz / moved } : heading;
    if (by < left - 1e-9) return 0;
    const end = own.ends[up ? 1 : 0];
    if (!end) return 0;
    [at, climbs] = [end, 0];
    return pace > 0 ? time - by / pace : 0;
  };

  const follow = (time: number): void => {
    if (!path || !goesOn()) return;
    const { share, runs } = burden();
    const fast = (runs ? pace : Math.min(pace, WALK)) * share;
    let left = fast * time;
    while (left > 0 && next < path.points.length) {
      const to = path.points[next] as Spot;
      if (to.air?.climb && at.air?.climb?.name !== to.air.climb.name) {
        // They step onto it.
        at = to;
        next++;
        continue;
      }
      if (at.air?.climb) {
        // To the next point of it, or off it at the end that is meant.
        const up = to.air?.climb ? to.air.gone >= at.air.gone : at.air.gone > longOf(at.air.climb) / 2;
        const was = at.air.climb.name;
        left = goAlong(up, left / fast) * fast;
        if (!path) return;
        if (at.air?.climb?.name !== was) {
          while (next < path.points.length && path.points[next]?.air?.climb?.name === was) next++;
        } else if (to.air?.climb && Math.abs((at.air?.climb ? at.air.gone : 0) - to.air.gone) < 1e-6) next++;
        if (left <= 0) {
          if (next >= path.points.length) path = null;
          return;
        }
        continue;
      }
      const [dx, dz] = [to.x - at.x, to.z - at.z];
      const far = Math.hypot(dx, dz);
      const met = stops(at, far > left ? { ...to, x: at.x + (dx / far) * left, z: at.z + (dz / far) * left } : to);
      if (met !== null) {
        // They stand before it and look at it.
        speed = (fast * time - left) / time;
        if (met === 'shut') {
          const look = { x: dx / (far || 1), z: dz / (far || 1) };
          drop();
          face = far > 1e-6 ? look : null;
        }
        return;
      }
      if (far > 1e-9) heading = turned(heading, { x: dx / far, z: dz / far }, (TURN * time * Math.min(left, far)) / (fast * time));
      if (far > left) {
        at = { x: at.x + (dx / far) * left, z: at.z + (dz / far) * left, level: to.level, ...(to.inside ? { inside: to.inside } : {}), ...(to.air ? { air: to.air } : {}) };
        left = 0;
      } else {
        at = to;
        left -= far;
        next++;
      }
    }
    speed = (fast * time - left) / time;
    if (next >= path.points.length) path = null;
  };

  return {
    step(dt, way) {
      const time = Math.min(LONGEST, Math.max(0, dt));
      // An escalator takes them along, whether they stand or walk.
      const by = ways && carried(at);
      if (by) at = moveAbout(ways, at, by.dx * time, by.dz * time, PERSON);
      const { share, runs } = burden();
      const asked = Math.hypot(way.dx, way.dz);
      const slowed = (runs || asked <= WALK ? 1 : WALK / asked) * share;
      const [dx, dz] = [way.dx * slowed * time, way.dz * slowed * time];
      const wanted = Math.hypot(dx, dz);
      speed = 0;
      if (at.air?.climb && (wanted > 0 || (!path && !looking))) {
        if (wanted > 0) drop();
        const asked_ = wanted > 0 ? wayAlong(at.air.climb, dx, dz) : 0;
        const go = asked_ !== 0 ? asked_ : climbs;
        if (go !== 0 && time > 0) goAlong(go > 0, time);
        return;
      }
      if (wanted > 0) {
        drop();
        const go = (x: number, z: number): Spot => (ways ? moveAbout(ways, at, x, z, PERSON) : move(map, at, x, z, PERSON));
        let to = go(dx, dz);
        // Along a door that does not open one still goes, to its left or right: whichever part of the step is free.
        if (stops(at, to) !== null) to = [go(dx, 0), go(0, dz)].filter((s) => stops(at, s) === null).sort((a, b) => Math.hypot(b.x - at.x, b.z - at.z) - Math.hypot(a.x - at.x, a.z - at.z))[0] ?? at;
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
      climbs = at.air?.climb && (at.air.climb.kind === 'sill' || at.air.climb.kind === 'over') ? climbs : 0;
      told = { target, opts };
      if (rolls) {
        // What hangs together is not worked out for a floor that is somewhere else in the next moment.
        const long = Math.hypot(target.x - at.x, target.z - at.z);
        const n = Math.ceil(long / 0.1);
        for (let i = 1; i <= n; i++) if (!isFree(map, at.x + ((target.x - at.x) * i) / n, at.z + ((target.z - at.z) * i) / n, PERSON, at.level)) return void (told = null);
        [path, next, pace, face] = [{ points: [at, { ...at, x: target.x, z: target.z }], reached: true, length: long, door: null }, 1, WALK, opts.face ?? null];
        return;
      }
      looking = { steps: search(map, ways, at, target, opts), opts };
    },
    put(spot) {
      drop();
      climbs = 0;
      at = spot;
      if (spot.air?.climb) heading = { x: -spot.air.climb.nx, z: -spot.air.climb.nz };
    },
    climb(climb, up) {
      const from = at;
      drop();
      const start = climb.ends[up ? 0 : 1];
      const on = from.air?.climb?.name === climb.name && from.air.climb ? alongClimb(climb, up, from.air.gone).slice(1) : [...(start ? [start] : []), ...alongClimb(climb, up)];
      [path, next, pace] = [{ points: [from, ...on], reached: true, length: 0, door: null }, 1, WALK];
    },
    ride(spot, way) {
      drop();
      [at, heading, speed] = [spot, way, 0];
    },
    carry(by, goes) {
      rolls = goes;
      const own = by(at);
      if (!own) return;
      const [c, s] = [Math.cos(own.turn), Math.sin(own.turn)];
      const round = (w: Way): Way => ({ x: w.x * c - w.z * s, z: w.x * s + w.z * c });
      const along = (p: Spot): Spot => {
        const to = by(p);
        return to ? { ...p, x: to.x, z: to.z } : p;
      };
      looking = null;
      at = { ...at, x: own.x, z: own.z };
      heading = round(heading);
      if (face) face = round(face);
      if (path) path = { ...path, points: path.points.map(along) };
    },
    find: () => look(Infinity),
    at: () => at,
    heading: () => heading,
    face(way) {
      const long = Math.hypot(way.x, way.z);
      if (path === null && looking === null && long > 1e-6) face = { x: way.x / long, z: way.z / long };
    },
    speed: () => speed,
    path: () => path && { ...path, points: [at, ...path.points.slice(next)] },
    busy: () => path !== null || looking !== null,
  };
}
