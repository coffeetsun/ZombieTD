import { z } from 'zod';
import { BLEEDS, DEEP, DEEPER, FESTER, FEVER, GRIP, HEALING, type Healing, HEALS, INFECTION, MOST_WOUNDS, OPEN_HEALS, PAIN, partOf, type Place, PLACES, SOAKED, TAKES_FROM, WOUND_KINDS, type WoundKind, WOUNDS } from '../../content/wounds.ts';
import { CLEAN, SEWN } from '../../content/treating.ts';
import type { Effect } from '../../content/body.ts';
import type { Body } from './body.ts';

/**
 * Wounds, from the moment that one is given until it is healed: what each takes, how it bleeds, heals and festers, what
 * treating it does, and the fever that a bite may bring. Whatever is left to luck is drawn when a wound is given and
 * kept with it, so going back to a morning changes nothing. By the numbers in `src/content/wounds.ts`. Nothing here
 * changes what it is given.
 */
export interface Wound {
  kind: WoundKind;
  place: Place;
  /** From 0 to 1. */
  deep: number;
  /** The minute at which it was given. */
  at: number;
  /** How much of it is still to heal, and how much of its bleeding is left, from 1 to 0. */
  left: number;
  blood: number;
  /** When it was cleaned last, or null. */
  clean: number | null;
  /** What it is bound with, and since when. */
  bound: { with: 'bandage' | 'rag'; at: number } | null;
  /** It was sewn, or is held still by a splint. */
  sewn: boolean;
  /** Luck for infection and for festering, from 0 to 1: the lower, the worse. Nobody is told. */
  luck: readonly [number, number];
  /** Whether a fever may still come of it, or festering. */
  taint: boolean;
  dirt: boolean;
  /** Between which minutes it festers, or null. */
  festers: readonly [number, number] | null;
}

export const WoundSchema: z.ZodType<Wound> = z.object({
  kind: z.enum(WOUND_KINDS),
  place: z.enum(PLACES),
  deep: z.number().min(0).max(1),
  at: z.number(),
  left: z.number().min(0).max(1),
  blood: z.number().min(0).max(1),
  clean: z.number().nullable(),
  bound: z.object({ with: z.enum(['bandage', 'rag']), at: z.number() }).nullable(),
  sewn: z.boolean(),
  luck: z.tuple([z.number(), z.number()]),
  taint: z.boolean(),
  dirt: z.boolean(),
  festers: z.tuple([z.number(), z.number()]).nullable(),
});

/** What makes somebody weak, from one minute to another. One of each kind at most. */
export const ILLS = ['stomach', 'fever', 'fester'] as const;
export interface Ill {
  kind: (typeof ILLS)[number];
  from: number;
  until: number;
}
/** The minutes until which pills ease pain and fever, and at which the right medicine was taken last. */
export interface Pills {
  pain: number;
  fever: number;
  medicine: number | null;
}
export const NO_PILLS: Pills = { pain: 0, fever: 0, medicine: null };

const HOUR = 60;
const DAY = 1440;
const within = (v: number, least: number, most: number): number => Math.max(least, Math.min(most, v));
const between = ([from, to]: readonly [number, number], share: number): number => from + (to - from) * share;
/** Another number from the same luck, for when something comes and not whether. */
const other = (luck: number): number => (luck * 7919) % 1;

/** A wound as it is given. What may come of it is drawn at once, and is not told. */
export interface GivenWound {
  kind: WoundKind;
  place: Place;
  /** From 0 to 1. */
  deep: number;
  /** Luck for whether it infects, and whether it festers. */
  luck: readonly [number, number];
}

type Wounded = Pick<Body, 'wounds' | 'ill' | 'pills'>;

/** Somebody gets a wound. With more than there is room for it makes the nearest one worse. */
export function wounded(body: Body, { kind, place, deep, luck }: Pick<Wound, 'kind' | 'place' | 'deep' | 'luck'>, minute: number): Body {
  const { hurts, bleeds, festers } = WOUNDS[kind];
  const health = within(body.health - between(hurts, deep), 0, 1);
  const one: Wound = { kind, place, deep, at: minute, left: 1, blood: bleeds > 0 ? 1 : 0, clean: null, bound: null, sewn: false, luck: [luck[0], luck[1]], taint: kind === 'bite', dirt: festers > 0, festers: null };
  if (body.wounds.length < MOST_WOUNDS) return { ...body, health, wounds: [...body.wounds, one] };
  // The same place first, then the same limb, then whichever is least.
  const off = (w: Wound): number => (w.place === place ? 0 : LIMB[w.place] === LIMB[place] ? 1 : partOf(w.place) === partOf(place) ? 2 : 3) + w.left * 0.1;
  const nearest = body.wounds.reduce((a, b) => (off(b) < off(a) ? b : a));
  const worse: Wound = {
    ...nearest,
    kind: WOUNDS[kind].weighs > WOUNDS[nearest.kind].weighs ? kind : nearest.kind,
    deep: Math.min(1, Math.max(nearest.deep, deep) + DEEPER),
    at: minute,
    left: 1,
    blood: Math.max(nearest.blood, one.blood),
    clean: null,
    bound: null,
    luck: kind === 'bite' && nearest.kind !== 'bite' ? one.luck : [Math.min(nearest.luck[0], luck[0]), Math.min(nearest.luck[1], luck[1])],
    taint: nearest.taint || one.taint,
    dirt: nearest.dirt || one.dirt,
  };
  return { ...body, health, wounds: body.wounds.map((w) => (w === nearest ? worse : w)) };
}
/** Which places hang together. */
const LIMB: Readonly<Record<Place, string>> = { head: 'head', chest: 'body', belly: 'body', 'arm-left': 'left arm', 'hand-left': 'left arm', 'arm-right': 'right arm', 'hand-right': 'right arm', 'leg-left': 'left leg', 'foot-left': 'left leg', 'leg-right': 'right leg', 'foot-right': 'right leg' };

export const stageOf = ({ left }: Pick<Wound, 'left'>): Healing => (HEALING.findLast((h) => left < h.below) ?? HEALING[0]).stage;
/** What it is bound with does nothing more. */
export const isSoaked = ({ bound }: Pick<Wound, 'bound'>, minute: number): boolean => bound !== null && minute - bound.at > SOAKED * DAY;

/** How much of what a part of the body loses at most a wound takes just now. */
export function weightOf(w: Wound): number {
  const stage = HEALING.findLast((h) => w.left < h.below) ?? HEALING[0];
  return Math.min(DEEP.most, WOUNDS[w.kind].weighs * between([DEEP.weighs, 1], w.deep) * stage.takes * (w.festers ? FESTER.worse : 1));
}
/** What it takes from somebody. */
export function effectOf(w: Wound, eased = 1): Effect {
  const t = TAKES_FROM[partOf(w.place)];
  const weight = weightOf(w) * eased;
  return { pace: Math.max(0.2, 1 - (1 - t.pace) * weight), runs: weight < t.noRun, breath: 1 + (t.breath - 1) * weight, hands: 1 + (t.hands - 1) * weight, blows: Math.max(0.2, 1 - (1 - t.blows) * weight) };
}
/** What all of them take, for `effectsOf`. */
export const effectsOfWounds = ({ wounds, pills }: Wounded, minute: number): Effect[] => wounds.map((w) => effectOf(w, minute < pills.pain ? PAIN.eased : 1));

/** Whether both hands can hold one thing together, and whether either can hold anything to fight with. */
export function gripOf({ wounds }: Pick<Body, 'wounds'>): { both: boolean; any: boolean } {
  const worst = (hand: Place): number => Math.max(0, ...wounds.filter((w) => w.place === hand).map(weightOf));
  const hands = [worst('hand-left'), worst('hand-right')] as const;
  return { both: Math.max(...hands) < GRIP.both, any: Math.min(...hands) < GRIP.any };
}

/** Whether hands that are hurt so still hold a thing to fight with, which may want both of them. */
export function canHold(body: Pick<Body, 'wounds'>, { both = false }: { both?: boolean }): boolean {
  const grip = gripOf(body);
  return grip.any && (grip.both || !both);
}

/** How much it hurts, from 0 to 1. */
export const painOf = ({ wounds, pills }: Wounded, minute: number): number => Math.min(1, Math.max(0, ...wounds.map(weightOf)) * (minute < pills.pain ? PAIN.eased : 1));

/** Health that a wound takes in an hour just now. */
export function bleedsOf(w: Wound, minute: number): number {
  const rate = WOUNDS[w.kind].bleeds * between([DEEP.bleeds, 1], w.deep) * w.blood;
  if (rate === 0) return 0;
  const bound = w.bound && !isSoaked(w, minute) ? w.bound.with : null;
  return rate * (w.sewn ? BLEEDS.sewn : 1) * (bound ? BLEEDS[bound] : 1);
}
export const bleeding = ({ wounds }: Pick<Body, 'wounds'>, minute = 0): number => {
  const all = wounds.reduce((s, w) => s + bleedsOf(w, minute), 0);
  return all < BLEEDS.least ? 0 : all;
};

/** How far a fever is on, from 0 for none to 1. */
export function feverOf({ ill }: Pick<Body, 'ill'>, minute: number): number {
  const own = ill.find((i) => i.kind === 'fever');
  if (!own || minute <= own.from || minute >= own.until) return 0;
  return Math.min(1, (minute - own.from) / (FEVER.rises * HOUR), (own.until - minute) / (FEVER.falls * HOUR));
}
/** The same as it is felt, with pills against it. */
export const feltFever = (body: Pick<Body, 'ill' | 'pills'>, minute: number): number => feverOf(body, minute) * (minute < body.pills.fever ? FEVER.eased : 1);

/** What wounds do in a stretch of time to health, and how they are afterwards. */
export interface Passing {
  hours: number;
  minute: number;
  asleep: boolean;
  exerts: boolean;
  /** Hunger, thirst or want of sleep that is bad. */
  needy: boolean;
}
export function woundsPassed(body: Wounded, { hours, minute, asleep, exerts, needy }: Passing): Wounded & { lost: number; mends: number } {
  const { wounds, ill, pills } = body;
  if (wounds.length === 0) return { wounds, ill: ill.length === 0 ? ill : ill.filter((i) => i.kind !== 'fester' && minute < i.until), pills, lost: 0, mends: 1 };
  let lost = 0;
  let illness = ill;
  const now = minute + hours * HOUR;
  const next = wounds.flatMap((w): Wound[] => {
    const facts = WOUNDS[w.kind];
    const bound = w.bound && !isSoaked(w, minute) ? w.bound.with : null;
    lost += bleedsOf(w, minute) * hours;
    let one = w;
    if (w.blood > 0) one = { ...one, blood: Math.max(0, w.blood - (hours / facts.stops) * (bound ? BLEEDS.sooner.bound : 1) * (w.sewn ? BLEEDS.sooner.sewn : 1)) };
    // A bite that is due.
    if (w.taint) {
      const due = w.at + between(INFECTION.after, other(w.luck[0])) * HOUR;
      if (now >= due) {
        one = { ...one, taint: false };
        const { cleaned } = INFECTION;
        const after = w.clean === null ? Infinity : (w.clean - w.at) / HOUR;
        const chance = between(INFECTION.often, w.deep) * (after <= cleaned.within ? cleaned.soon : after <= cleaned.until ? cleaned.later : 1);
        if (w.luck[0] < chance) illness = withIll(illness, { kind: 'fever', from: due, until: due + between(INFECTION.lasts, other(w.luck[0] + 0.37)) * HOUR });
      }
    }
    if (w.dirt) {
      const due = w.at + between(FESTER.after, other(w.luck[1])) * HOUR;
      if (now >= due) {
        const chance = facts.festers * (w.clean === null ? 1 : FESTER.cleaned) * (w.bound ? FESTER.bound : 1) * between(DEEP.festers, w.deep);
        one = { ...one, dirt: false, ...(w.luck[1] < chance ? { festers: [due, due + between(FESTER.lasts, other(w.luck[1] + 0.37)) * HOUR] as const } : {}) };
      }
    }
    if (one.festers) {
      lost += FESTER.takes * hours;
      return [now >= one.festers[1] ? { ...one, festers: null } : one];
    }
    const heals = (bound ? HEALS[bound] : 1) * (w.sewn ? (w.kind === 'sprain' || w.kind === 'break' ? HEALS.splint : HEALS.sewn) : 1) * (asleep ? HEALS.asleep : 1) * (needy ? HEALS.needy : 1) * (exerts ? HEALS.exerts : 1);
    const left = one.left - (hours / 24 / between(facts.days, w.deep)) * heals;
    // What bleeds or may still turn bad is no scar yet.
    return left > 0 ? [{ ...one, left }] : one.taint ? [{ ...one, left: 0.001 }] : [];
  });
  const open = next.some((w) => w.festers !== null || bleedsOf(w, now) > BLEEDS.least);
  const wide = next.some((w) => stageOf(w) === 'fresh' && WOUNDS[w.kind].bleeds > 0 && !w.bound);
  return { wounds: next, ill: festering(illness.filter((i) => minute < i.until), next), pills, lost, mends: open ? 0 : wide ? OPEN_HEALS : 1 };
}
const withIll = (ill: readonly Ill[], one: Ill): Ill[] => {
  const had = ill.find((i) => i.kind === one.kind);
  return had ? ill.map((i) => (i === had ? { ...had, from: Math.min(had.from, one.from), until: Math.max(had.until, one.until) } : i)) : [...ill, one];
};
/** What festers is one illness, for as long as any wound does. */
function festering(ill: Ill[], wounds: readonly Wound[]): Ill[] {
  const all = wounds.flatMap((w) => (w.festers ? [w.festers] : []));
  const rest = ill.filter((i) => i.kind !== 'fester');
  return all.length === 0 ? rest : [...rest, { kind: 'fester', from: Math.min(...all.map(([from]) => from)), until: Math.max(...all.map(([, until]) => until)) }];
}
export { withIll };

// Treating.

const change = (body: Body, nth: number, by: (w: Wound) => Wound): Body => {
  const w = body.wounds[nth];
  if (!w) return body;
  const next = by(w);
  if (next === w) return body;
  const wounds = body.wounds.map((o) => (o === w ? next : o));
  return { ...body, wounds, ill: festering([...body.ill], wounds) };
};
const wants = (w: Wound, need: (typeof WOUNDS)[WoundKind]['wants'][number]): boolean => WOUNDS[w.kind].wants.includes(need);
/** One that festers is on the mend once it is clean and bound. */
const treated = (w: Wound, minute: number): Wound =>
  w.festers && w.bound && w.clean !== null && w.clean >= w.festers[0] ? { ...w, festers: [w.festers[0], Math.min(w.festers[1], minute + FESTER.treated * HOUR)] } : w;

/** Cleans it. `good` is how well, from 0 to 1: water alone does less. Whatever it was bound with comes off. */
export function clean(body: Body, nth: number, good: number, minute: number): Body {
  return change(body, nth, (w) => {
    if (!wants(w, 'clean')) return w;
    // Half clean is as if it had been done later.
    const at = good >= CLEAN ? minute : Math.max(minute, w.at + INFECTION.cleaned.within * HOUR + 1);
    return treated({ ...w, clean: w.clean === null || w.festers ? at : Math.min(w.clean, at), bound: null }, minute);
  });
}
export const bind = (body: Body, nth: number, by: 'bandage' | 'rag', minute: number): Body => change(body, nth, (w) => (wants(w, 'bind') ? treated({ ...w, bound: { with: by, at: minute } }, minute) : w));
/** Sews it. One that goes wrong makes it worse. */
export function sew(body: Body, nth: number, good: boolean, _minute: number): Body {
  if (good) return change(body, nth, (w) => (wants(w, 'sew') ? { ...w, sewn: true, blood: w.blood * BLEEDS.sews } : w));
  const next = change(body, nth, (w) => (wants(w, 'sew') ? { ...w, deep: Math.min(1, w.deep + SEWN.wrong.deeper) } : w));
  return next === body ? body : { ...next, health: within(body.health - SEWN.wrong.hurts, 0, 1) };
}
export const splint = (body: Body, nth: number, _minute: number): Body => change(body, nth, (w) => (wants(w, 'splint') ? { ...w, sewn: true } : w));

/** Takes the medicine against infection: no fever comes of a bite of the last day, one that came of it is over within hours, an older one ends sooner, and so does what festers. */
export function medicate(body: Body, minute: number): Body {
  const wounds = body.wounds.map((w) => ({
    ...w,
    taint: w.taint && minute - w.at > INFECTION.medicine * HOUR,
    ...(w.festers ? { festers: [w.festers[0], Math.min(w.festers[1], minute + FESTER.medicine * HOUR)] as const } : {}),
  }));
  /** It came of a bite that is not older than that. */
  const isNew = (i: Ill): boolean => body.wounds.some((w) => w.kind === 'bite' && w.at <= i.from && minute - w.at <= INFECTION.medicine * HOUR);
  const ends = (i: Ill): number => (isNew(i) ? Math.min(i.until, minute + INFECTION.stops * HOUR) : Math.max(i.from, minute) + (i.until - Math.max(i.from, minute)) * INFECTION.shortens);
  const ill = body.ill.map((i) => (i.kind === 'fever' && minute < i.until ? { ...i, until: Math.round(ends(i)) } : i));
  return { ...body, wounds, ill: festering(ill, wounds), pills: { ...body.pills, medicine: minute } };
}
/** Takes something against pain or fever, or both. */
export const ease = (body: Body, against: { pain: boolean; fever: boolean }, minute: number): Body => {
  const until = minute + PAIN.hours * HOUR;
  return { ...body, pills: { ...body.pills, pain: against.pain ? until : body.pills.pain, fever: against.fever ? until : body.pills.fever } };
};
