import { CRASH, RUNS_DOWN, THROWN, type VehicleFacts, WINDOWS } from '../../content/vehicles.ts';
import type { Place } from '../../content/wounds.ts';
import { TAKES_SO_MUCH } from '../../content/zombies.ts';
import { hash32, type Rng } from '../../core/rng.ts';
import type { GivenWound } from '../body/wounds.ts';
import type { Condition } from './found.ts';

/** What a crash costs a machine and whoever sits in it, and what one does to those who stand in the way. By the numbers in `src/content/vehicles.ts`, from the luck that it is given. */

/** What is left of a machine that ran into something from so many metres a second, with its front (1), its side (0) or its back (-1). */
export function battered(facts: VehicleFacts, was: Condition, speed: number, ahead: number, luck: Rng): Condition {
  if (speed < CRASH.from) return was;
  const over = Math.max(0, speed - facts.soft);
  const front = CRASH.aside + (1 - CRASH.aside) * Math.max(0, ahead);
  const [pane, tyre, side] = [luck.next(), luck.next(), luck.next()];
  // A bicycle has nothing in it that breaks but its tyres.
  const engine = facts.is === 'bicycle' ? was.engine : Math.max(0, was.engine - ((over / CRASH.ruins) ** CRASH.steep) * front);
  const glass = facts.is === 'car' && pane < CRASH.glass * over ? was.glass | (ahead > 0.5 || side < 0.4 ? 1 : 2) : was.glass;
  const flat = tyre < CRASH.tyre * over ? Math.min(facts.is === 'car' ? 4 : 2, was.flat + 1) : was.flat;
  return { ...was, engine: engine < 0.02 ? 0 : Math.round(engine * 1000) / 1000, glass, flat };
}

/** Whether a tyre gives as it goes over a kerb. */
export const burstsAt = (speed: number, luck: number): boolean => luck < CRASH.kerb.each * Math.max(0, speed - CRASH.kerb.from);

/** How a car looks after what it went through: whole, with a corner pushed in, with its front crushed, or a wreck. */
export type Dents = 0 | 1 | 2 | 3;
/** What of an engine is gone when each of them shows. */
const SHOWS = [0.05, 0.3, 0.75] as const;
export const dentsOf = ({ engine }: Pick<Condition, 'engine'>): Dents => SHOWS.filter((least) => 1 - engine >= least - 1e-9).length as Dents;
/** Whether one looks another than it did: dented, or with a pane gone. */
export const isMarred = (state: Pick<Condition, 'engine' | 'glass'>): boolean => state.glass > 0 || dentsOf(state) > 0;
/** On which side of its front it was hit: nobody keeps that, so it follows from its name. */
export const isHitLeft = (id: string): boolean => (hash32('dents', id) & 1) === 1;

/** Whoever is in it when it stops from so many metres a second: the wounds, the health that it takes at once, and whether they are thrown off. */
export function thrown(facts: Pick<VehicleFacts, 'is'>, speed: number, luck: Rng, guard: (place: Place) => number = () => 0): { wounds: GivenWound[]; health: number; off: boolean } {
  const rides = facts.is !== 'car';
  const from = rides ? THROWN.rider : luck.next() < THROWN.belt ? THROWN.belted : THROWN.loose;
  const over = speed - from;
  if (over <= 0) return { wounds: [], health: 0, off: false };
  const list = rides ? THROWN.slides : THROWN.comes;
  const one = (hard: number): GivenWound | null => {
    // Luck moves it one up or down the list from what so hard a blow brings.
    const at = Math.max(0, Math.min(list.length - 1, Math.round(hard * (list.length - 1) + (luck.next() - 0.5) * 2)));
    const [kind, places] = list[at] as (typeof list)[number];
    const place = luck.pick(places);
    const [turned, deep, a, b] = [luck.next(), luck.next(), luck.next(), luck.next()];
    // What is worn takes the skin off nobody. It does not keep a bone whole.
    if (kind !== 'break' && kind !== 'sprain' && turned < guard(place)) return null;
    return { kind, place, deep: Math.min(1, 0.25 * deep + 0.75 * hard), luck: [a, b] };
  };
  const hard = Math.min(1, over / THROWN.worst);
  const wounds = [one(hard), over > THROWN.twice ? one(hard * 0.8) : null].filter((w) => w !== null);
  return { wounds, health: over * THROWN.health + Math.max(0, over - THROWN.kills) * THROWN.dies, off: rides };
}

/** One of the turned before something that comes at so many metres a second: the harm that it takes, whether it falls, and the share of its pace that the machine keeps. */
export function runsInto(facts: VehicleFacts, speed: number): { harm: number; does: 'nothing' | 'staggers' | 'falls'; keeps: number } {
  const pace = Math.abs(speed);
  if (pace < RUNS_DOWN.pushes) return { harm: 0, does: 'nothing', keeps: 0 };
  const weight = Math.max(RUNS_DOWN.light, Math.min(1.3, facts.weighs / RUNS_DOWN.weighs));
  const [heavy, light] = RUNS_DOWN.slows;
  const keeps = 1 - (light + (heavy - light) * Math.min(1, facts.weighs / RUNS_DOWN.weighs));
  return { harm: pace < RUNS_DOWN.falls ? 0 : (pace - RUNS_DOWN.pushes) * RUNS_DOWN.harm * weight, does: pace < RUNS_DOWN.falls ? 'staggers' : 'falls', keeps };
}
/** Metres a second from which on something so heavy puts all of them down, the toughest too. */
export const killsFrom = (facts: VehicleFacts): number => RUNS_DOWN.pushes + TAKES_SO_MUCH[1] / (RUNS_DOWN.harm * Math.max(RUNS_DOWN.light, Math.min(1.3, facts.weighs / RUNS_DOWN.weighs)));

/** What one of them costs the machine. */
export function dented(facts: VehicleFacts, was: Condition, speed: number, luck: Rng): Condition {
  const pace = Math.abs(speed);
  if (pace < RUNS_DOWN.falls) return was;
  const [pane, bends] = [luck.next(), luck.next()];
  const engine = facts.is === 'bicycle' ? was.engine : Math.max(0, was.engine - RUNS_DOWN.engine * pace * (0.5 + bends));
  return { ...was, engine: engine < 0.02 ? 0 : Math.round(engine * 1000) / 1000, glass: facts.is === 'car' && pane < RUNS_DOWN.glass * pace ? was.glass | 1 : was.glass };
}
/** Whether whoever rides two wheels goes down when they hit one. */
export const topples = (facts: Pick<VehicleFacts, 'is'>, speed: number): boolean => facts.is !== 'car' && Math.abs(speed) > RUNS_DOWN.topples;

/** The share of a pane that each blow on it takes. */
export const WINDOW_GIVES = 1 / WINDOWS.blows;
