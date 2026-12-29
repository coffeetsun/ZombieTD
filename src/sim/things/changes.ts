import { z } from 'zod';
import { isThing, type ThingId } from '../../content/things.ts';
import { isPlain, keyOf, type Stack } from './stack.ts';

/** Things as a save has them. */
export const StackSchema: z.ZodType<Stack> = z.object({
  id: z.custom<ThingId>((v) => typeof v === 'string' && isThing(v)),
  n: z.number().int().min(1),
  v: z.number().int().min(0).optional(),
  b: z.number().int().optional(),
  q: z.number().int().min(0).max(1000).optional(),
  c: z.literal(1).optional(),
  w: z.literal(1).optional(),
  k: z.string().optional(),
  get in() {
    return z.array(StackSchema).optional();
  },
});

const Counts = z.record(z.string(), z.number().int());
/**
 * What is different in a container that was opened from what its rule gives: 0 for nothing, 1 when it was emptied, else what was
 * taken and added (`d`) or all that is in it (`all`), whichever is less to write, and whatever is not as it comes from the rule (`bags`): bags with things in them, food that was elsewhere, open jars.
 */
export const ChangeSchema = z.union([z.literal(0), z.literal(1), z.object({ d: Counts.optional(), all: Counts.optional(), bags: z.array(StackSchema).optional() }).strict()]);
export type Change = z.infer<typeof ChangeSchema>;

const counts = (list: readonly Stack[]): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const s of list) if (isPlain(s)) out[keyOf(s)] = (out[keyOf(s)] ?? 0) + s.n;
  return out;
};
const stackOf = (key: string, n: number): Stack[] => {
  const [id = '', v] = key.split('~');
  // A thing that this game does not know would have come from a newer one, and such saves are not read.
  return isThing(id) && n > 0 ? [{ id, n, ...(v === undefined ? {} : { v: Number(v) }) }] : [];
};

export function changeOf(rule: readonly Stack[], now: readonly Stack[]): Change {
  const [was, is] = [counts(rule), counts(now)];
  const bags = now.filter((s) => !isPlain(s));
  const d: Record<string, number> = {};
  for (const key of new Set([...Object.keys(was), ...Object.keys(is)])) {
    const by = (is[key] ?? 0) - (was[key] ?? 0);
    if (by !== 0) d[key] = by;
  }
  const none = Object.keys(d).length === 0;
  if (bags.length === 0 && none) return 0;
  if (now.length === 0) return 1;
  const whole = JSON.stringify(is).length < JSON.stringify(d).length;
  return { ...(none ? {} : whole ? { all: is } : { d }), ...(bags.length > 0 ? { bags } : {}) };
}

/** What is in a container: what its rule gives, with the change. */
export function changed(rule: readonly Stack[], change: Change): Stack[] {
  if (change === 0) return [...rule];
  if (change === 1) return [];
  const { d = {}, all, bags = [] } = change;
  if (all) return [...Object.entries(all).flatMap(([key, n]) => stackOf(key, n)), ...bags];
  const was = counts(rule);
  const kept = Object.entries(was).flatMap(([key, n]) => stackOf(key, n + (d[key] ?? 0)));
  return [...kept, ...Object.entries(d).flatMap(([key, n]) => (key in was ? [] : stackOf(key, n))), ...bags];
}
