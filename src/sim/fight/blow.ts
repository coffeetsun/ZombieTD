import type { ThingId } from '../../content/things.ts';
import { BLOWS, HITS, type HitPart, KICK, PRACTICE, SHOVE, SKILLS, type Weapon, WEAPONS_BY_ID } from '../../content/weapons.ts';
import type { Rng } from '../../core/rng.ts';
import type { Stack } from '../things/stack.ts';

/**
 * One blow of somebody alive: how long it takes, how sure it is, and what it does to whoever it lands on. By the numbers
 * in `src/content/weapons.ts`, from the luck that it is given, and with nothing of where anybody stands.
 */

/** How practised somebody is, from 0 to 1, with each kind of weapon, at treating wounds and at picking locks. */
export type Skill = (typeof SKILLS)[number] | 'treat' | 'pick' | 'wire';
export type Skills = Readonly<Record<Skill, number>>;
export const freshSkills = (): Skills => ({ hands: 0, blunt: 0, blade: 0, long: 0, gun: 0, treat: 0, pick: 0, wire: 0 });

/** What a blow depends on of the one who strikes. */
export interface Striker {
  /** What is in their hand to fight with, or null for bare hands. */
  held: Stack | null;
  /** What wounds and needs leave of their arms, from 0 to 1 (`Effect.blows`). */
  blows: number;
  stamina: number;
  winded: boolean;
  skills: Skills;
  /** How many others are in reach of them. */
  beside: number;
  /** A bag in one hand. */
  handFull: boolean;
}

export const weaponOf = (id: ThingId | null): Weapon => (id === null ? SHOVE : (WEAPONS_BY_ID[id] ?? SHOVE));
export const isWeapon = (id: ThingId): boolean => WEAPONS_BY_ID[id] !== undefined;

export type How = 'blow' | 'shove' | 'kick' | 'shoot';
/** How the one stands who is struck. */
export interface Stands {
  /** They look another way. */
  away: boolean;
  lies: boolean;
}
export interface Blow {
  how: How;
  weapon: Weapon;
  /** Seconds that it takes, and after how many of them it lands. */
  takes: number;
  lands: number;
  /** Usual harm, before where it goes and the luck of it. */
  harm: number;
  /** Share of all breath. */
  tires: number;
  sureOn(at: Stands): number;
}
export interface Hit {
  where: HitPart;
  harm: number;
  does: 'nothing' | 'staggers' | 'falls';
}

const between = (from: number, to: number, share: number): number => from + (to - from) * share;

/** From 0 for somebody with breath enough to 1 for somebody with none. */
export const tiredness = ({ stamina, winded }: Pick<Striker, 'stamina' | 'winded'>): number => (winded ? 1 : Math.max(0, Math.min(1, 1 - stamina / BLOWS.tired.from)));

/** How much of what it was a worn weapon still does. */
const edge = (weapon: Weapon, q: number): number => (weapon.dulls === undefined ? 1 : between(weapon.dulls, 1, q / 1000));

export function blowOf(how: How, { held, blows, stamina, winded, skills, beside, handFull }: Striker): Blow {
  const weapon = how === 'shove' ? SHOVE : how === 'kick' ? KICK : weaponOf(held?.id ?? null);
  const skill = skills[weapon.skill];
  const tired = tiredness({ stamina, winded });
  const { sure } = BLOWS;
  const steady = sure[weapon.rank] * between(1, BLOWS.tired.sure, tired) * between(BLOWS.hurt.sure, 1, blows) * (weapon.both && handFull ? BLOWS.handFull : 1) + PRACTICE.sure * skill - BLOWS.beside.sure * beside;
  const takes = (weapon.takes * between(1, BLOWS.tired.takes, tired) * (1 + BLOWS.beside.takes * beside) * (1 - PRACTICE.takes * skill)) / Math.max(BLOWS.hurt.pace, blows);
  return {
    how, weapon, takes,
    lands: takes * BLOWS.lands,
    harm: weapon.harm * between(1, BLOWS.tired.harm, tired) * between(BLOWS.hurt.harm, 1, blows) * (1 + PRACTICE.harm * skill) * edge(weapon, held?.q ?? 1000),
    tires: weapon.tires * (1 - PRACTICE.tires * skill),
    sureOn: ({ away, lies }) => Math.max(BLOWS.least, Math.min(BLOWS.most, lies || away ? Math.max(steady, BLOWS[lies ? 'lying' : 'unseen'].sure * between(1, BLOWS.tired.sure, tired * 0.5)) : steady)),
  };
}

/** Whether it lands, where, and what that does. Null when it misses. The same draws whatever comes of them, so one luck gives one fight. */
export function lands(blow: Blow, at: Stands, luck: Rng): Hit | null {
  const [hits, goes, hard, stops] = [luck.next(), luck.next(), luck.next(), luck.next()];
  if (hits >= blow.sureOn(at)) return null;
  let left = goes;
  const part = HITS.find((h) => (left -= h.often) < 0) ?? HITS[1];
  const { weapon } = blow;
  const harm = blow.harm * part.harm * (1 + BLOWS.spread * (hard * 2 - 1)) * (at.lies ? BLOWS.lying.harm : at.away ? BLOWS.unseen.harm : 1);
  if (at.lies) return { where: part.where, harm, does: 'nothing' };
  const falls = weapon.falls * part.falls;
  return { where: part.where, harm, does: stops < falls ? 'falls' : stops < falls + weapon.staggers * part.staggers || weapon.staggers >= 1 ? 'staggers' : 'nothing' };
}

/** The weapon after one more blow that landed: a little more worn, or null when it broke. */
export function worn(held: Stack): Stack | null {
  const { lasts, dulls } = weaponOf(held.id);
  if (lasts === Infinity) return held;
  const left = (held.q ?? 1000) - 1000 / lasts;
  if (left > 0.5) return { ...held, q: Math.round(left) };
  return dulls === undefined ? null : { ...held, q: 0 };
}

/** More practised by one blow that landed. */
export const practised = (skills: Skills, skill: Skill, finishes: boolean): Skills => ({ ...skills, [skill]: Math.min(1, skills[skill] + (1 - skills[skill]) * PRACTICE[skill === 'gun' ? 'shot' : 'each'] * (finishes ? PRACTICE.finish : 1)) });
