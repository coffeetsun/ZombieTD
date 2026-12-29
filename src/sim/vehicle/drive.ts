import { CRASH, FAST, RIDER, type VehicleFacts } from '../../content/vehicles.ts';
import { heightAt, joins } from '../city/levels.ts';
import { indexAt, room, type WalkMap } from '../city/walk.ts';
import type { Condition } from './found.ts';
import type { Pose } from './fleet.ts';

/**
 * How a vehicle goes: a body with its real size and weight, that turns on a circle, gains and loses its pace, slides out
 * of a bend that it took too fast, and stops at whatever is in its way. Pure and in steps of one length, so that the same
 * hands give the same drive on every machine. All numbers are in `src/content/vehicles.ts`.
 */

/** Seconds of one step. */
export const STEP = 1 / 60;

/** What whoever drives does: the wheel from -1, left, to 1, right; and the pedals from -1, brake and then backwards, to 1. */
export interface Hands {
  wheel: number;
  pedal: number;
}
export const NO_HANDS: Hands = { wheel: 0, pedal: 0 };

/** A vehicle on its way. */
export interface Motion {
  at: Pose;
  /** Metres a second along it, less than 0 backwards, and to its side when it slides, to the right. */
  speed: number;
  slide: number;
  /** Where the front wheels stand, from -1 to 1. */
  wheel: number;
  /** Metres over the ground: that of the deck it is on, or less than 0 on a ramp down. */
  high: number;
  /** How much higher its front stands than its back, for each metre. */
  climbs: number;
}
export const standingAt = (at: Pose, high = 0): Motion => ({ at, speed: 0, slide: 0, wheel: 0, high, climbs: 0 });

/** What the ground is to it: how much room there is around a spot, seen from so high; how high it is there; and whether it is a road. */
export interface Ways {
  /** Metres to the nearest thing that is in the way, less than 0 inside it. */
  room(x: number, z: number, high: number): number;
  /** The height there for whoever comes from `high`, and which level or floor that is. */
  ground(x: number, z: number, high: number, at: Pose): { high: number; level: 0 | 1; inside?: Pose['inside'] };
  isRoad(x: number, z: number, at: Pose): boolean;
}

/** What happened in a step: it ran into something from so many metres a second, with which part, or went over a kerb. */
export interface Met {
  what: 'hits' | 'kerb';
  speed: number;
  /** From straight ahead, 1, over its side, 0, to straight behind, -1. */
  ahead: number;
}

const clamp = (v: number, least: number, most: number): number => Math.max(least, Math.min(most, v));
const toward = (v: number, to: number, by: number): number => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

/** What it can do in the state that it is in: its top, how it gains, and how it holds the road. */
export function able(facts: VehicleFacts, { engine, flat }: Pick<Condition, 'engine' | 'flat'>, runs: boolean): { top: number; gains: number; grip: number } {
  // An engine that is hurt pulls less, and on the rim nobody goes fast.
  const pulls = facts.is === 'bicycle' ? 1 : !runs || engine <= 0 ? 0 : engine >= CRASH.hurt ? 1 : 0.45 + (0.55 * engine) / CRASH.hurt;
  const rolls = flat === 0 ? 1 : facts.is === 'car' ? Math.max(0.3, 0.78 - 0.14 * flat) : 0.45;
  return { top: facts.top * pulls * rolls, gains: facts.gains * pulls, grip: facts.grip * (flat > 0 ? 0.7 : 1) };
}

/** The circles that it is made of for whatever stands in its way: metres along it from its middle, all as wide as it is. */
export function circlesOf({ long, wide }: Pick<VehicleFacts, 'long' | 'wide'>): { off: readonly number[]; radius: number } {
  const radius = wide / 2;
  const reach = Math.max(0, long / 2 - radius);
  const n = Math.max(1, Math.ceil(reach / (radius * 0.9)));
  return { off: Array.from({ length: n * 2 + 1 }, (_, i) => ((i - n) * reach) / n), radius };
}

/** Metres to both sides of a spot by which one tells where there is more room, and the most that it is pushed at once. */
const [LOOK, MOST] = [0.25, 0.4];

/** One step on its way. */
export function drive(m: Motion, hands: Hands, facts: VehicleFacts, can: ReturnType<typeof able>, ways: Ways, load = 0): { motion: Motion; met: Met | null } {
  const [wheel, pedal] = [clamp(hands.wheel, -1, 1), clamp(hands.pedal, -1, 1)];
  const { at } = m;
  const onRoad = ways.isRoad(at.x, at.z, at);
  const most = can.top * (onRoad ? 1 : facts.rough);
  const heavy = facts.weighs / (facts.weighs + load + (facts.is === 'car' ? 0 : RIDER * 0.3));
  let { speed } = m;
  if (pedal > 0) {
    if (speed < -0.05) speed = toward(speed, 0, facts.brakes * pedal * STEP);
    // It gains less the faster it is, and has its top at which it gains nothing any more.
    else if (speed < most) speed = Math.min(most, speed + can.gains * heavy * pedal * (1 - (speed / Math.max(0.1, most)) ** 2 * 0.85) * STEP);
  } else if (pedal < 0) {
    if (speed > 0.05) speed = toward(speed, 0, facts.brakes * -pedal * STEP);
    else if (can.gains > 0 || facts.is !== 'car') speed = Math.max(-facts.back, speed - Math.max(can.gains, 0.8) * 0.6 * -pedal * STEP);
  }
  // What rolls comes to rest, sooner beside the road; and what is too fast for the ground it is on slows down by itself.
  if (pedal === 0 || can.top === 0) speed = toward(speed, 0, (0.5 + Math.abs(speed) * 0.05) * (onRoad ? 1 : 1.8) * STEP);
  if (Math.abs(speed) > most && can.top > 0 && speed > 0) speed = toward(speed, most, (onRoad ? 1.5 : 5) * STEP);
  // Uphill and downhill.
  speed -= 9.8 * clamp(m.climbs, -0.2, 0.2) * 0.35 * STEP * (Math.abs(speed) > 0.05 || pedal !== 0 ? 1 : 0);

  // The wheels turn as fast as hands do, and less far the faster it goes.
  const pace = Math.abs(speed);
  const front = toward(m.wheel, wheel, (facts.is === 'car' ? 3.4 : 5) * STEP);
  const wants = (front * speed) / facts.circle;
  const limit = can.grip / Math.max(0.5, pace);
  const turns = clamp(wants, -limit, limit);
  const turn = at.turn + turns * STEP;
  // Whoever takes a bend too hard with the brake on slides outward.
  const pushes = pedal < 0 && pace > 7 && Math.abs(wants) > limit * 1.4 ? -Math.sign(turns) * can.grip * 0.5 : 0;
  const slide = toward(m.slide + pushes * STEP, 0, can.grip * 0.8 * STEP);

  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const [dx, dz] = [(c * speed - s * slide) * STEP, (s * speed + c * slide) * STEP];
  const to = settle({ x: at.x + dx, z: at.z + dz, turn }, m, facts, ways);
  if (!to) {
    // There is no room at all that way: it stands where it stood, thrown back a little.
    const hit = Math.hypot(speed, slide);
    return { motion: { ...m, speed: hit > 1 ? -Math.sign(speed) * Math.min(1.2, hit * 0.12) : 0, slide: 0, wheel: front }, met: hit > 0.3 ? { what: 'hits', speed: hit, ahead: Math.sign(speed) } : null };
  }
  const { x, z } = to;
  // What was lost of the way is what it ran into.
  const [nc, ns] = [Math.cos(to.turn), Math.sin(to.turn)];
  let met: Met | null = null;
  if (to.pushed > 1e-4) {
    const into = Math.max(0, -(dx * to.px + dz * to.pz)) / STEP;
    if (into > 0.3) met = { what: 'hits', speed: into, ahead: -(c * to.px + s * to.pz) };
    // Of what it goes on with, that along the wall is left, less what rubs.
    const [vx, vz] = [(dx / STEP + to.px * into) * (1 - Math.min(0.5, into * 0.03)), (dz / STEP + to.pz * into) * (1 - Math.min(0.5, into * 0.03))];
    speed = vx * nc + vz * ns;
    if (pedal > 0 && Math.abs(speed) < 0.25) speed = 0;
  }
  const isUp = onRoad && Math.abs(speed) > CRASH.kerb.from && !ways.isRoad(x + nc * 0.6 * Math.sign(speed), z + ns * 0.6 * Math.sign(speed), at);
  if (isUp && !met && ways.isRoad(at.x - dx * 2, at.z - dz * 2, at)) met = { what: 'kerb', speed: Math.abs(speed), ahead: Math.sign(speed) };
  const here = ways.ground(x, z, m.high, at);
  const reach = facts.long * 0.32;
  const [f, b] = [ways.ground(x + nc * reach, z + ns * reach, here.high, at).high, ways.ground(x - nc * reach, z - ns * reach, here.high, at).high];
  const climbs = m.climbs + (clamp((f - b) / (reach * 2), -0.35, 0.35) - m.climbs) * 0.2;
  return { motion: { at: { x, z, turn: to.turn, level: here.level, ...(here.inside ? { inside: here.inside } : {}) }, speed, slide: to.pushed > 1e-4 ? 0 : slide, wheel: front, high: here.high, climbs }, met };
}

/** Pushes it out of whatever it stands in by a little, turning as it is pushed. Null where that is not enough. */
function settle(to: { x: number; z: number; turn: number }, m: Motion, facts: VehicleFacts, ways: Ways): { x: number; z: number; turn: number; pushed: number; px: number; pz: number } | null {
  const { off, radius } = circlesOf(facts);
  let { x, z, turn } = to;
  let [px, pz] = [0, 0];
  // The end that goes ahead is looked at first.
  const order = m.speed < 0 ? off : off.toReversed();
  for (let tries = 0; tries < 8; tries++) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    let [u, short] = [0, 0];
    for (const o of order) {
      const lacks = radius - ways.room(x + c * o, z + s * o, m.high + clamp(m.climbs, -0.2, 0.2) * o);
      if (lacks > short + 1e-6) [u, short] = [o, lacks];
    }
    if (short <= 0) {
      const pushed = Math.hypot(px, pz);
      return { x, z, turn, pushed, px: pushed > 0 ? px / pushed : 0, pz: pushed > 0 ? pz / pushed : 0 };
    }
    // Which way there is more room.
    const [cx, cz, high] = [x + c * u, z + s * u, m.high + clamp(m.climbs, -0.2, 0.2) * u];
    const [gx, gz] = [ways.room(cx + LOOK, cz, high) - ways.room(cx - LOOK, cz, high), ways.room(cx, cz + LOOK, high) - ways.room(cx, cz - LOOK, high)];
    const steep = Math.hypot(gx, gz);
    if (steep < 1e-6) return null;
    const by = Math.min(short, MOST) + 0.002;
    const [wx, wz] = [(gx / steep) * by, (gz / steep) * by];
    [x, z, px, pz] = [x + wx, z + wz, px + wx, pz + wz];
    // Pushed at one end it turns.
    turn += ((c * wz - s * wx) * u) / (facts.long ** 2 / 4);
  }
  return null;
}

/** The ways of a walk map out of doors, for whoever is not in a building. */
export function outsideWays(map: WalkMap): Ways {
  /** How far a floor may be over or under a wheel that goes on along it. */
  const REACH = 0.75;
  const high = (x: number, z: number): number => {
    const i = indexAt(map, x, z);
    const h = map.decks?.high[i] ?? -1;
    return h < 0 ? -1 : heightAt(map, { x, z, level: 1 });
  };
  return {
    room(x, z, from) {
      const deck = map.decks ? high(x, z) : -1;
      return Math.max(-1, deck >= 0 && Math.abs(deck - from) < REACH ? room(map, x, z, 1) : -1, Math.abs(from) < REACH ? room(map, x, z, 0) : -1);
    },
    ground(x, z, from, at) {
      const deck = map.decks ? high(x, z) : -1;
      const i = map.decks ? indexAt(map, x, z) : -1;
      if (deck >= 0 && Math.abs(deck - from) < REACH) {
        const isOne = joins(map, i);
        // Where the two are one it stays on the one it was on.
        if (!isOne || at.level === 1) return { high: deck, level: isOne && deck < 0.02 ? 0 : 1 };
        return { high: deck, level: 0 };
      }
      return { high: 0, level: 0 };
    },
    isRoad(x, z, at) {
      const i = indexAt(map, x, z);
      const cost = at.level === 1 && (map.decks?.high[i] ?? -1) >= 0 ? map.decks?.cost[i] : map.cost[i];
      return cost !== undefined && cost > EASY;
    },
  };
}
/** What a metre of pavement costs on a walk map: everything else is a road, or a crossing over one. */
const EASY = 10;

/** Whether its engine is heard from far off. */
export const isFast = (speed: number): boolean => Math.abs(speed) >= FAST;
