import type { ThingId } from '../../content/things.ts';
import { BLOWS, type Gun, GUNS, ROUNDS_IN, SHOTS } from '../../content/weapons.ts';
import type { Rng } from '../../core/rng.ts';
import type { Stack } from '../things/stack.ts';
import { type Blow, type Hit, type Striker, tiredness, weaponOf } from './blow.ts';

/**
 * One shot: how long somebody aims, how sure it is and what it does, by the numbers in `src/content/weapons.ts`; and how
 * many rounds are in a gun and in a box of them. Where anybody stands is not known here, only how far off.
 */

export const gunOf = (id: ThingId): Gun | null => GUNS[id] ?? null;

/** How many it has room for: a gun or a box of rounds. 0 for anything else. */
const room = (id: ThingId): number => GUNS[id]?.holds ?? ROUNDS_IN[id] ?? 0;
/** How many rounds are in a gun, or in one box of them. Nobody has touched one that does not say. */
export const roundsIn = ({ id, q }: Pick<Stack, 'id' | 'q'>): number => (q === undefined ? (GUNS[id]?.found ?? ROUNDS_IN[id] ?? 0) : Math.round((q * room(id)) / 1000));
/** The same gun or box with so many in it. */
export const withRounds = (s: Stack, n: number): Stack => ({ ...s, q: Math.round((1000 * Math.max(0, Math.min(room(s.id), n))) / room(s.id)) });
/** Whether it is a gun with something to shoot in it. */
export const isLoaded = (s: Stack | null): boolean => s !== null && gunOf(s.id) !== null && roundsIn(s) > 0;

/** The one who is aimed at. */
export interface Aimed {
  /** Metres. */
  far: number;
  walks: boolean;
  lies: boolean;
}
export interface Shot {
  gun: Gun;
  /** How often it hits, and how often a hit is one to the head. */
  sure: number;
  head: number;
  harm: number;
  /** Seconds until it goes off, and until the next can be aimed. */
  aims: number;
  takes: number;
}

const between = ([from, to]: readonly [number, number], share: number): number => from + (to - from) * share;

export function shotOf(held: Stack, { blows, stamina, winded, skills, beside, handFull }: Omit<Striker, 'held'>, { far, walks, lies }: Aimed): Shot {
  const gun = gunOf(held.id) as Gun;
  const { practice } = SHOTS;
  const off = Math.max(0, Math.min(1, (far - gun.near) / (gun.far - gun.near)));
  const tired = tiredness({ stamina, winded });
  const learned = (share: number, by: number): number => share + (1 - share) * by * skills.gun;
  const close = lies && far <= SHOTS.lying.within;
  const steady = between([1, SHOTS.tired], tired) * between([SHOTS.hurt, 1], blows) * (weaponOf(held.id).both && handFull ? SHOTS.handFull : 1);
  const eye = (close ? SHOTS.lying.sure : learned(between(gun.sure, off), practice.sure) * (walks ? SHOTS.moves : 1)) - SHOTS.beside * beside;
  const aims = (gun.aims * between([1, BLOWS.tired.takes], tired) * (1 - practice.aims * skills.gun)) / Math.max(BLOWS.hurt.pace, blows);
  return {
    gun, aims,
    sure: Math.max(SHOTS.least, Math.min(SHOTS.most, eye * steady)),
    head: close ? SHOTS.lying.head : learned(between(gun.head, off), practice.head),
    harm: between(gun.harm, off),
    takes: aims + gun.again * (1 - practice.aims * skills.gun),
  };
}

/** The same as a blow is told: for whoever only wants to know how long it takes. */
export const asBlow = (held: Stack, { gun, aims, takes, harm, sure }: Shot): Blow => ({ how: 'shoot', weapon: weaponOf(held.id), takes, lands: aims, harm, tires: gun.tires, sureOn: () => sure });

/** More than anybody takes. */
const DEADLY = 1000;
/** Whether it hits, where, and what that does. Null for a miss. The same draws whatever comes of them. */
export function hits({ gun, sure, head, harm }: Shot, luck: Rng): Hit | null {
  const [does, goes, hard, stops] = [luck.next(), luck.next(), luck.next(), luck.next()];
  if (does >= sure) return null;
  if (goes < head) return { where: 'head', harm: DEADLY, does: 'falls' };
  return { where: goes > 0.86 ? 'leg' : 'body', harm: harm * (1 + BLOWS.spread * (hard * 2 - 1)), does: stops < gun.falls ? 'falls' : 'staggers' };
}
