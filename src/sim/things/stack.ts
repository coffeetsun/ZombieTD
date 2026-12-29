import { BOTTOMS, CLOTH_COLOURS, SHOES, TOPS } from '../../content/looks.ts';
import { VESSELS } from '../../content/keeping.ts';
import { type ThingId, THINGS } from '../../content/things.ts';

/** Some things of one kind that lie together. */
export interface Stack {
  id: ThingId;
  n: number;
  /** What tells it from others of its kind: the cut and the colour of a garment, or how many people a picture shows. */
  v?: number | undefined;
  /** What is in it, for a bag. */
  in?: Stack[] | undefined;
  /** When its age began, in minutes on the clock of where it lies. Without it: on the first morning. See `ageing.ts`. */
  b?: number | undefined;
  /** How much of it is left, in thousandths: of an open jar, of the water in a bottle, of what a torch has in it. */
  q?: number | undefined;
  /** It is cooked. */
  c?: 1 | undefined;
  /** The water in it is not safe. */
  w?: 1 | undefined;
  /** Which lock a key is for, once somebody has taken it from where it was: see `keys.ts`. */
  k?: string | undefined;
}

export const isBag = (id: ThingId): boolean => THINGS[id].bag !== undefined;

/** The share of an empty bag's own size that it adds to what is in it. */
const SKIN = 0.3;
/** Litres that it all takes up. A bag with things in it is as large as they are and a little more, and never smaller than when it is empty. */
export function bulkOf({ id, n, in: held }: Stack): number {
  const own = n * THINGS[id].bulk;
  return held && held.length > 0 ? Math.max(own, bulkOfAll(held) + own * SKIN) : own;
}
export const bulkOfAll = (list: readonly Stack[]): number => list.reduce((s, o) => s + bulkOf(o), 0);

/** What a pack or a tin weighs of the whole, when nothing is left in it. */
const TARE = 0.12;
/** Grams, with what is in it. */
export function weightOf({ id, n, in: held, q }: Stack): number {
  const { weight, tags } = THINGS[id];
  const vessel = q === undefined ? undefined : VESSELS[id];
  const one = vessel ? vessel.tare + (vessel.ml * (q as number)) / 1000 : q !== undefined && (tags.includes('eat') || tags.includes('drink') || tags.includes('cook')) ? weight * (TARE + ((1 - TARE) * q) / 1000) : weight;
  return n * one + (held ? weightOfAll(held) : 0);
}
export const weightOfAll = (list: readonly Stack[]): number => list.reduce((s, o) => s + weightOf(o), 0);

/** Things with the same key lie on one pile. A bag with something in it is like no other. */
export const keyOf = ({ id, v }: Pick<Stack, 'id' | 'v'>): string => (v === undefined ? id : `${id}~${v}`);
export const isPlain = (s: Stack): boolean => isEmpty(s) && s.b === undefined && s.q === undefined && !s.c && !s.w && s.k === undefined;
const isEmpty = (s: Stack): boolean => !s.in || s.in.length === 0;
/** Minutes of age by which two may differ that lie on one pile: they are as old as they are together then. */
const TOGETHER = 360;
/** Whether two lie on one pile. */
export const same = (a: Stack, b: Stack): boolean =>
  a.id === b.id && a.v === b.v && a.q === b.q && a.c === b.c && a.w === b.w && a.k === b.k && isEmpty(a) && isEmpty(b) && (a.b === b.b || (a.b !== undefined && b.b !== undefined && Math.abs(a.b - b.b) <= TOGETHER));
/** One pile of two that are the same. */
export const joined = (a: Stack, b: Stack): Stack => ({ ...a, n: a.n + b.n, ...(a.b === undefined || b.b === undefined ? {} : { b: Math.round((a.b * a.n + b.b * b.n) / (a.n + b.n)) }) });
/** Only what a thing is, without where it lies. */
export const bare = ({ id, n, v, in: held, b, q, c, w, k }: Stack): Stack => ({ id, n, ...(v !== undefined ? { v } : {}), ...(held ? { in: held } : {}), ...(b !== undefined ? { b } : {}), ...(q !== undefined ? { q } : {}), ...(c ? { c } : {}), ...(w ? { w } : {}), ...(k !== undefined ? { k } : {}) });

/** A list with some more in it, on the pile that is there or behind all others. */
export function added(list: readonly Stack[], more: Stack): Stack[] {
  if (more.n <= 0) return [...list];
  const at = list.findIndex((s) => same(s, more));
  return at < 0 ? [...list, more] : list.map((s, i) => (i === at ? joined(s, more) : s));
}

/** The list with something else at a place, so that nothing behind it moves. Null when there is a pile that it would lie on. */
export function swapped(list: readonly Stack[], at: number, s: Stack): Stack[] | null {
  return list.some((o, i) => i !== at && same(o, s)) ? null : list.map((o, i) => (i === at ? s : o));
}

/** The list without so many of what lies at a place of it. */
export function without(list: readonly Stack[], at: number, n: number): Stack[] {
  return list.flatMap((s, i) => (i !== at ? [s] : s.n > n ? [{ ...s, n: s.n - n }] : []));
}

/** A garment's `v`: which cut, as a place in the list of its slot, and which colour. */
export const cutOf = (v: number): { style: number; colour: number } => ({ style: Math.floor(v / 100), colour: v % 100 });
export const cut = (style: number, colour: number): number => style * 100 + colour;
const CUTS: Readonly<Record<string, readonly string[]>> = { top: TOPS, bottom: BOTTOMS, shoes: SHOES };
/** The places in the list of its slot that a garment may have. Null for what has no cut: a cap, glasses. */
export function stylesOf(id: ThingId): number[] | null {
  const { garment } = THINGS[id];
  const list = garment && CUTS[garment.slot];
  return garment && list ? garment.styles.map((s) => list.indexOf(s)) : null;
}
/** The colours it comes in. Shoes and what sits on a face have none of their own. */
export const coloursOf = (id: ThingId): readonly number[] => {
  const { garment } = THINGS[id];
  return !garment || (garment.slot !== 'top' && garment.slot !== 'bottom') ? [0] : (garment.colours ?? CLOTH_COLOURS.map((_, i) => i));
};

/** So many of a thing as they come from nowhere: a garment in its usual cut and its first colour. */
export const someOf = (id: ThingId, n: number): Stack => ({ id, n, ...(THINGS[id].garment ? { v: cut(stylesOf(id)?.[0] ?? 0, coloursOf(id)[0] ?? 0) } : {}) });
