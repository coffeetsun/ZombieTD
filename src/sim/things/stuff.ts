import { z } from 'zod';
import { THINGS } from '../../content/things.ts';
import { type Change, changed, changeOf, ChangeSchema, StackSchema } from './changes.ts';
import { type Container, contentsOf } from './contents.ts';
import { bare, joined, same, type Stack } from './stack.ts';

/** Some things that lie on a floor. They block nobody. */
export type Pile = Stack & { x: number; z: number };

/** What a save keeps of the things in the world: containers that were opened, by floor (or the street) and by what they are known by there, and what was put down. */
export const OpenedSchema = z.record(z.string(), z.record(z.string(), ChangeSchema));
export const LyingSchema = z.record(z.string(), z.array(z.intersection(StackSchema, z.object({ x: z.number(), z: z.number() }))));
export interface Kept {
  opened: Record<string, Record<string, Change>>;
  lying: Record<string, Pile[]>;
}

/** The things of a game: what is in what, and what lies where. Only what differs from the rule is remembered. */
export interface Stuff {
  /** What is in a container now. Whoever asks has opened it. */
  open(c: Container): Stack[];
  isOpen(c: Container): boolean;
  /** This is in it from now on. */
  set(c: Container, list: readonly Stack[]): void;
  lying(place: string): readonly Pile[];
  /** Puts things down around a spot, on a pile of their kind or beside what lies there. `free` says where somebody could stand. */
  lay(place: string, at: { x: number; z: number }, s: Stack, free?: (x: number, z: number) => boolean): void;
  /** What lies in something that goes is taken along: `over` says where a spot of it is now, or null for what is not in it. */
  carry(place: string, over: (at: { x: number; z: number }) => { x: number; z: number } | null): void;
  /** Takes so many of a pile. Null when it is not there any more. */
  lift(place: string, pile: Pile, n: number): Stack | null;
  /** Goes up with every change of what lies somewhere. */
  readonly version: number;
  /** Goes up with every change at all. */
  readonly changes: number;
  kept(): Kept;
}

/** Metres between piles, and how far around the feet of somebody a thing may join a pile. */
const [APART, NEAR] = [0.32, 1.4];
const RINGS = 24;
/** Spots around the one that is meant, the nearest first. */
const AROUND: readonly (readonly [number, number])[] = Array.from({ length: RINGS * 2 + 1 }, (_, i) => i - RINGS)
  .flatMap((i) => Array.from({ length: RINGS * 2 + 1 }, (_, k) => [(i + ((k + RINGS) % 2) / 2) * APART, (k - RINGS) * APART * 0.9] as const))
  .sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
const cm = (v: number): number => Math.round(v * 100) / 100;

export function createStuff(seed: number, before: Kept = { opened: {}, lying: {} }): Stuff {
  const opened: Kept['opened'] = Object.fromEntries(Object.entries(before.opened).map(([place, of]) => [place, { ...of }]));
  const lying: Kept['lying'] = { ...before.lying };
  let [version, changes] = [0, 0];
  const changeAt = (c: Container): Change | undefined => opened[c.place]?.[c.key];
  const write = (c: Container, change: Change): void => {
    (opened[c.place] ??= {})[c.key] = change;
    changes++;
  };
  const setPiles = (place: string, piles: Pile[]): void => {
    if (piles.length > 0) lying[place] = piles;
    else delete lying[place];
    version++;
    changes++;
  };
  return {
    get version() {
      return version;
    },
    get changes() {
      return changes;
    },
    open(c) {
      const change = changeAt(c);
      if (change === undefined) write(c, 0);
      return changed(contentsOf(c, seed), change ?? 0);
    },
    isOpen: (c) => changeAt(c) !== undefined,
    set: (c, list) => write(c, changeOf(contentsOf(c, seed), list)),
    lying: (place) => lying[place] ?? [],
    lay(place, at, s, free = () => true) {
      const piles = [...(lying[place] ?? [])];
      const most = s.in?.length ? 1 : THINGS[s.id].pile;
      let left = s.n;
      for (const [i, p] of piles.entries()) {
        const n = Math.min(left, most - p.n);
        // A pile behind a wall is somebody else's.
        if (n <= 0 || !same(p, s) || Math.hypot(p.x - at.x, p.z - at.z) > NEAR || !free(p.x, p.z)) continue;
        piles[i] = { ...p, ...joined(p, { ...s, n }) };
        left -= n;
      }
      let from = 0;
      while (left > 0) {
        const n = Math.min(left, most);
        const taken = (x: number, z: number): boolean => piles.some((p) => Math.abs(p.x - x) < APART * 0.8 && Math.abs(p.z - z) < APART * 0.8);
        // Beyond all of those they lie on top of each other, where they were put down.
        while (from < AROUND.length && (taken(at.x + (AROUND[from] as readonly [number, number])[0], at.z + (AROUND[from] as readonly [number, number])[1]) || !free(at.x + (AROUND[from] as readonly [number, number])[0], at.z + (AROUND[from] as readonly [number, number])[1]))) from++;
        const [dx, dz] = AROUND[from] ?? [0, 0];
        piles.push({ ...s, n, x: cm(at.x + dx), z: cm(at.z + dz) });
        left -= n;
      }
      setPiles(place, piles);
    },
    carry(place, over) {
      const piles = lying[place];
      if (!piles) return;
      const after = piles.map((p) => {
        const to = over(p);
        return to ? { ...p, x: to.x, z: to.z } : p;
      });
      if (after.some((p, i) => p !== piles[i])) setPiles(place, after);
    },
    lift(place, pile, n) {
      const piles = lying[place] ?? [];
      const at = piles.findIndex((p) => p.x === pile.x && p.z === pile.z && p.id === pile.id && p.v === pile.v && p.b === pile.b && p.q === pile.q);
      const found = piles[at];
      if (!found || n < 1) return null;
      const s = bare(found);
      const some = Math.min(n, found.n);
      setPiles(place, piles.flatMap((p, i) => (i !== at ? [p] : p.n > some ? [{ ...p, n: p.n - some }] : [])));
      return { ...s, n: some };
    },
    kept: () => ({ opened: Object.fromEntries(Object.entries(opened).map(([place, of]) => [place, { ...of }])), lying: { ...lying } }),
  };
}
