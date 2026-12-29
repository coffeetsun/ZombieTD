import { BREAKS, CLIMBING, type ClimbKind, FALL_HURTS, FALLS_FROM, HURT_ARMS, LADEN, SLIPS } from '../../content/climbing.ts';
import { LOADS } from '../../content/carry.ts';
import { partOf, type Place, type WoundKind } from '../../content/wounds.ts';
import type { Rng } from '../../core/rng.ts';
import { type GivenWound, weightOf, type Wound } from '../body/wounds.ts';

/** Somebody who climbs, as far as it matters to that. */
export interface Climber {
  /** Grams as they are felt. */
  load: number;
  /** How badly their arms and hands are hurt, from 0 to 1. */
  arms: number;
  /** Their breath from 0 to 1, and whether they are out of it. */
  stamina: number;
  winded: boolean;
}

/** How badly the worst of their arms and hands is hurt. */
export const armsOf = (wounds: readonly Wound[]): number => Math.min(1, wounds.reduce((most, w) => (['arm', 'hand'].includes(partOf(w.place)) ? Math.max(most, weightOf(w)) : most), 0));

const between = (list: readonly (readonly [number, ...number[]])[], at: number, nth: number): number => {
  const next = list.findIndex(([x]) => x > at);
  if (next === 0) return 0;
  const [a, b] = next < 0 ? [list.at(-1), list.at(-1)] : [list[next - 1], list[next]];
  const [x0, x1] = [a?.[0] as number, b?.[0] as number];
  const t = x1 === x0 ? 0 : (at - x0) / (x1 - x0);
  return (a?.[nth] as number) + ((b?.[nth] as number) - (a?.[nth] as number)) * t;
};

/** Metres a second along it, and what a metre costs of all breath. Arms are for ladders and ropes: a sill is climbed with a hurt one as well, more slowly. */
export function costOf(kind: ClimbKind, up: boolean, { load, arms }: Pick<Climber, 'load' | 'arms'>): { pace: number; takes: number } {
  const own = CLIMBING[kind];
  const laden = 1 + (LADEN - 1) * (load / LOADS.easy) ** 1.5;
  const held = kind === 'rope' ? arms : arms * 0.6;
  return {
    pace: ((up ? own.up : own.down) * (1 - (1 - HURT_ARMS.pace) * held)) / Math.sqrt(laden),
    takes: (up ? own.upTakes : own.downTakes) * laden * (1 + (HURT_ARMS.takes - 1) * held),
  };
}

/** How often they slip, for each metre. Nobody does over a sill or a fence. */
export function slipsOf(kind: ClimbKind, { stamina, winded, arms }: Climber): number {
  if (kind !== 'rope' && kind !== 'ladder') return 0;
  const { spent, tired, below, arms: hurt } = SLIPS[kind];
  return (winded ? spent : stamina < below ? tired : 0) + hurt * arms ** 2;
}

/** What becomes of somebody who falls so many metres. Wounds by luck, and what else it takes of their health. */
export function fallFrom(metres: number, luck: Rng): { takes: number; wounds: GivenWound[] } {
  const takes = between(FALLS_FROM, metres, 1) * (0.85 + 0.3 * luck.next());
  const mean = between(FALLS_FROM, metres, 2);
  const many = Math.floor(mean) + (luck.next() < mean % 1 ? 1 : 0);
  const breaks = between(BREAKS, metres, 1);
  const wounds: GivenWound[] = [];
  const hard = Math.min(1, metres / 7);
  let left = [...FALL_HURTS];
  for (let n = 0; n < many && left.length > 0; n++) {
    let at = luck.next() * left.reduce((s, [, , often]) => s + often, 0);
    const [kind, place] = left.find(([, , often]) => (at -= often) < 0) ?? (left[0] as (typeof FALL_HURTS)[number]);
    left = left.filter(([, p]) => p !== place);
    const isBroken = kind === 'sprain' && luck.next() < breaks;
    wounds.push({ kind: (isBroken ? 'break' : kind) as WoundKind, place: place as Place, deep: Math.min(1, luck.next() * (0.4 + 0.6 * hard) + 0.3 * hard), luck: [luck.next(), luck.next()] });
  }
  return { takes, wounds };
}
