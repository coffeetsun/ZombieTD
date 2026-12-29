import { type Breaks, CUTS, HEAVES, type LockKind, lockFacts, PICKING, PICKS, PRIES, SHOVES } from '../../content/locks.ts';
import type { ThingId } from '../../content/things.ts';
import type { NoiseKind } from '../../content/zombies.ts';
import type { Rng } from '../../core/rng.ts';
import { weaponOf } from '../fight/blow.ts';
import { turns } from './keys.ts';
import type { Stack } from './stack.ts';

/**
 * Getting through a lock: with its key, with something thin and time, or by breaking what it holds. By the numbers in
 * `src/content/locks.ts`, from the luck that it is given, for doors and for whatever else is locked.
 */

/** What of the things at hand turns a lock, by its place in the list. A card wants power. -1 for nothing. */
export const keyFor = (list: readonly Stack[], lock: LockKind, owner: string | undefined, isShared: boolean, power: boolean): number => {
  const { key } = lockFacts(lock);
  return key === 'card' && !power ? -1 : list.findIndex((s) => turns(s, key, owner, isShared));
};

/** What goes into a lock best, by its place in the list. -1 where a coin does it, null for nothing. */
export function pickFrom(list: readonly Stack[], lock: LockKind): { at: number; good: number; breaks: number } | null {
  const { pick } = lockFacts(lock);
  if (!pick) return null;
  if (pick.bare) return { at: -1, good: 1, breaks: 0 };
  let best: { at: number; good: number; breaks: number } | null = null;
  for (const [at, { id }] of list.entries()) {
    const own = PICKS[id];
    if (own && (!best || own.good > best.good)) best = { at, ...own };
  }
  return best;
}
/** How often one try opens it. `failed` tries at this lock have told something about it. */
export function pickChance(lock: LockKind, good: number, skill: number, failed = 0): number {
  const { pick } = lockFacts(lock);
  if (!pick) return 0;
  if (pick.bare) return 1;
  const sure = pick.sure * good;
  return Math.min(0.96, sure + (0.96 - sure) * PICKING.gives * skill * (0.4 + 0.6 * good) + failed * PICKING.patience * good);
}
export const pickSeconds = (lock: LockKind, skill: number): number => (lockFacts(lock).pick?.seconds ?? 0) * (1 - PICKING.faster * skill);
/** One try: whether it opens, and whether what was in it broke. */
export function tryPick(lock: LockKind, tool: { good: number; breaks: number }, skill: number, failed: number, luck: Rng): { opens: boolean; breaks: boolean } {
  const [does, gives] = [luck.next(), luck.next()];
  const opens = does < pickChance(lock, tool.good, skill, failed);
  return { opens, breaks: !opens && gives < tool.breaks };
}
export const pickPractice = (skill: number, opens: boolean): number => Math.min(1, skill + (1 - skill) * (opens ? PICKING.opens : PICKING.each));

/** The ways to break something: with a shoulder, by blows of what is held, by a lever, or by cutting its padlock. */
export type Force = 'body' | 'blow' | 'pry' | 'cut';
export interface Go {
  how: Force;
  /** The share of all that it takes which one go does. */
  does: number;
  seconds: number;
  /** Of all breath. */
  breath: number;
  loud: NoiseKind;
  /** Which thing is used, by its place in the list, or -1 for none. */
  at: number;
  /** How many goes it lasts, for what wears. */
  lasts: number;
}
/** A blow of this harm is one blow of the table. */
const BLOW = 31;

/** Every way there is to break it with what somebody has, the best of each kind. `arms` is what wounds leave of their blows. */
export function goesAt(breaks: Breaks, lock: LockKind, list: readonly Stack[], held: number, arms: number): Go[] {
  const out: Go[] = [];
  const strong = 0.35 + 0.65 * arms;
  if (lockFacts(lock).key === 'small') {
    let best: Go | null = null;
    for (const [at, { id }] of list.entries()) {
      const seconds = CUTS[id];
      if (seconds !== undefined && (!best || seconds < best.seconds)) best = { how: 'cut', does: 1, seconds, breath: 0.02, loud: 'search', at, lasts: 300 };
    }
    if (best) out.push(best);
  }
  if (breaks.pry !== null) {
    let best: { at: number; good: number; lasts: number } | null = null;
    for (const [at, { id }] of list.entries()) {
      const own = PRIES[id];
      if (own && (!best || own.good > best.good)) best = { at, ...own };
    }
    if (best) out.push({ how: 'pry', does: (best.good * strong) / breaks.pry, seconds: HEAVES.seconds, breath: HEAVES.breath, loud: 'clang', at: best.at, lasts: best.lasts });
  }
  const own = list[held];
  if (breaks.blow !== null && own) {
    const weapon = weaponOf(own.id);
    if (weapon.rank !== 'hands' && weapon.skill !== 'gun' && weapon.harm >= 8) out.push({ how: 'blow', does: ((weapon.harm / BLOW) * strong) / breaks.blow, seconds: weapon.takes * 1.1, breath: weapon.tires, loud: breaks.glass ? 'clang' : 'force', at: held, lasts: weapon.lasts });
  }
  if (breaks.body !== null) out.push({ how: 'body', does: strong / breaks.body, seconds: SHOVES.seconds, breath: SHOVES.breath, loud: breaks.glass ? 'blow' : 'force', at: -1, lasts: Infinity });
  return out;
}
/** Seconds that it all takes with these, without a pause for breath. */
export const secondsFor = ({ does, seconds }: Pick<Go, 'does' | 'seconds'>): number => Math.ceil(1 / does - 1e-6) * seconds;
/** The thing after one more go: a little more worn, or null when it broke. */
export function wornBy(s: Stack, lasts: number): Stack | null {
  if (lasts === Infinity) return s;
  const left = (s.q ?? 1000) - 1000 / lasts;
  return left > 0.5 ? { ...s, q: Math.round(left) } : null;
}
export const isPick = (id: ThingId): boolean => PICKS[id] !== undefined;
