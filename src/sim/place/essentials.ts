import type { Kind } from '../../content/kinds.ts';
import type { Rng } from '../../core/rng.ts';
import type { Draft } from './draft.ts';
import { type Building, type Need, NEEDS } from './shape.ts';

/** What a building of this kind holds, apart from the shops in it. */
export function kindGives(kind: Kind | null, kindFrom: Building['kindFrom']): Need | null {
  if (kind === 'supermarket' || kind === 'food') return 'food';
  if (kind === 'hospital') return 'medicine';
  if (kind === 'industrial') return 'tools';
  // A building made a shop because the place had no medicine is its pharmacy.
  return kind === 'shop' && kindFrom === 'essential' ? 'medicine' : null;
}

const ROLES: Record<Need, { kind: Kind; size: readonly [number, number] }> = {
  food: { kind: 'supermarket', size: [100, 2000] },
  medicine: { kind: 'shop', size: [60, 600] },
  tools: { kind: 'industrial', size: [300, Number.POSITIVE_INFINITY] },
};

/** Buildings that are something already, and should stay it while there is any other. */
const KEEP: ReadonlySet<Kind> = new Set(['hospital', 'school', 'police_fire', 'station', 'hotel', 'public', 'mall', 'parking']);
const HOMES: ReadonlySet<Kind> = new Set(['flats', 'house']);
/** The seed chooses among this many of the nearest. */
const CHOICE = 3;

/** Turns real buildings into the sources the place lacks. `loose` is what stands outside any building. */
export function giveEssentials(drafts: readonly Draft[], loose: ReadonlySet<Need>, rng: Rng): void {
  const gives = (d: Draft): boolean => kindGives(d.kind, d.kindFrom) !== null || d.shops.some((s) => s.facts.gives !== null);
  const has = (need: Need): boolean =>
    loose.has(need) || drafts.some((d) => kindGives(d.kind, d.kindFrom) === need || d.shops.some((s) => s.facts.gives === need));

  for (const need of NEEDS) {
    if (has(need)) continue;
    const { kind, size } = ROLES[need];
    const [least, most] = size;
    const far = (d: Draft): number => Math.hypot(d.x, d.z);
    const right = (d: Draft): boolean => d.area >= least && d.area <= most;
    const low = (d: Draft): boolean => (d.realFloors ?? (d.realHeight ?? 0) / 4) <= 2;
    const free = drafts.filter((d) => !gives(d));
    const plain = free.filter((d) => d.kind !== null && !KEEP.has(d.kind));
    const wishes = [
      plain.filter((d) => right(d) && low(d) && d.kind !== null && !HOMES.has(d.kind)),
      plain.filter((d) => right(d) && d.kind !== null && !HOMES.has(d.kind)),
      plain.filter((d) => right(d) && low(d)),
      plain.filter(right),
    ];
    // With nothing of the right size, the one that comes nearest to it.
    const off = (d: Draft): number => (d.area < least ? least / d.area : d.area / most);
    const found =
      wishes.find((list) => list.length > 0)?.toSorted((a, b) => far(a) - far(b)) ??
      free.toSorted((a, b) => off(a) - off(b) || far(a) - far(b)).slice(0, 1);
    if (found.length === 0) continue;
    const chosen = rng.fork('essential', need).pick(found.slice(0, CHOICE));
    chosen.kind = kind;
    chosen.kindFrom = 'essential';
  }
}
