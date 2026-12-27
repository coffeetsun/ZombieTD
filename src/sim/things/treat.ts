import { BINDS, CLEANS, PILLS, REAL_BANDAGE, type Remedy, SEWS, SHALLOW, SPLINTS, WASHES } from '../../content/treating.ts';
import type { ThingId } from '../../content/things.ts';
import { WOUNDS } from '../../content/wounds.ts';
import { isSoaked, type Wound } from '../body/wounds.ts';
import { bare, type Stack } from './stack.ts';

/** What can be done about a wound, and which of the things at hand does it best. */
export type Treating = 'clean' | 'bind' | 'sew' | 'splint';

const TABLES: Readonly<Record<Treating, Readonly<Partial<Record<ThingId, Remedy>>>>> = { clean: CLEANS, bind: BINDS, sew: SEWS, splint: SPLINTS };

/** Whether a thing does anything for this wound, and how well. Null for nothing. */
export function remedyFor(does: Treating, id: ThingId, wound: Pick<Wound, 'kind' | 'deep'>): Remedy | null {
  const own = TABLES[does][id];
  if (!own) return null;
  const shallow = SHALLOW[id];
  if (shallow !== undefined && does === 'bind' && (wound.kind === 'deep' || wound.deep > shallow)) return null;
  return own;
}

/** The best of these for it, by their places in the list. The one that is worth least comes first among those that are as good. */
export function bestFor(does: Treating, wound: Pick<Wound, 'kind' | 'deep'>, list: readonly Stack[], hasWater: boolean): { at: number; remedy: Remedy } | null {
  let best: { at: number; remedy: Remedy } | null = null;
  for (const [at, { id }] of list.entries()) {
    const remedy = remedyFor(does, id, wound);
    if (!remedy || (WASHES.has(id) && !hasWater)) continue;
    if (!best || remedy.good > best.remedy.good + 1e-9) best = { at, remedy };
  }
  return best;
}

/** What is left of one of a thing after one more use. */
export function usedOnce(s: Stack, uses: number): Stack[] {
  const left = Math.round((s.q ?? 1000) - 1000 / uses);
  return left > 500 / uses ? [{ ...bare(s), n: 1, q: left }] : [];
}

export const isBandage = (good: number): boolean => good >= REAL_BANDAGE;

/** What would do a wound good just now, the most pressing first. */
export function wantsNow(w: Wound, minute: number): Treating[] {
  const { wants } = WOUNDS[w.kind];
  const out: Treating[] = [];
  const isDirty = w.clean === null || (w.festers !== null && w.clean < w.festers[0]);
  if (wants.includes('clean') && isDirty) out.push('clean');
  if (wants.includes('sew') && !w.sewn) out.push('sew');
  if (wants.includes('bind') && (w.bound === null || isSoaked(w, minute) || w.bound.with === 'rag')) out.push('bind');
  if (wants.includes('splint') && !w.sewn) out.push('splint');
  return out;
}

/** What a thing is taken against, or null for no pill that does anything yet. */
export const pillOf = (id: ThingId): (typeof PILLS)[ThingId] | null => PILLS[id] ?? null;
