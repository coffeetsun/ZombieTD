import { BOTTOMS, CLOTH_COLOURS, SHOES, TOPS } from '../../content/looks.ts';
import { type ThingId, THINGS } from '../../content/things.ts';

/** Some things of one kind that lie together. */
export interface Stack {
  id: ThingId;
  n: number;
  /** What tells it from others of its kind: the cut and the colour of a garment, or how many people a picture shows. */
  v?: number | undefined;
  /** What is in it, for a bag. */
  in?: Stack[] | undefined;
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

/** Grams, with what is in it. */
export const weightOf = ({ id, n, in: held }: Stack): number => n * THINGS[id].weight + (held ? weightOfAll(held) : 0);
export const weightOfAll = (list: readonly Stack[]): number => list.reduce((s, o) => s + weightOf(o), 0);

/** Things with the same key lie on one pile. A bag with something in it is like no other. */
export const keyOf = ({ id, v }: Pick<Stack, 'id' | 'v'>): string => (v === undefined ? id : `${id}~${v}`);
export const isPlain = (s: Stack): boolean => !s.in || s.in.length === 0;
/** Whether two lie on one pile. */
export const same = (a: Stack, b: Stack): boolean => a.id === b.id && a.v === b.v && isPlain(a) && isPlain(b);

/** A list with some more in it, on the pile that is there or behind all others. */
export function added(list: readonly Stack[], more: Stack): Stack[] {
  if (more.n <= 0) return [...list];
  const at = list.findIndex((s) => same(s, more));
  return at < 0 ? [...list, more] : list.map((s, i) => (i === at ? { ...s, n: s.n + more.n } : s));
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
