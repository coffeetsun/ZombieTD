import type { Kind } from './kinds.ts';

/**
 * What a building of a broad kind really is: a warehouse or a factory, a church or a library. Shops have trades for
 * that (`trades.ts`). Whoever wants to know asks `sortOf` in `src/sim/place/sort.ts`.
 */
export const SORTS_OF = {
  /** `tank` is a silo or a storage tank: a ladder and a hatch. */
  industrial: ['warehouse', 'factory', 'workshop', 'depot', 'farm', 'tank'],
  station: ['rail', 'metro', 'bus', 'ferry'],
  /** `worship` is a place of worship of which nobody knows the faith. */
  public: ['church', 'mosque', 'temple', 'shrine', 'synagogue', 'worship', 'library', 'museum', 'theatre', 'sports', 'civic', 'hall'],
  parking: ['decks'],
  misc: ['shed', 'garage', 'kiosk', 'toilets', 'guard', 'shelter', 'plant', 'boathouse', 'bunker'],
} as const satisfies Partial<Record<Kind, readonly string[]>>;

export type SortedKind = keyof typeof SORTS_OF;
export type Sort = (typeof SORTS_OF)[SortedKind][number];
export type SortOf<K extends SortedKind> = (typeof SORTS_OF)[K][number];
export const SORTS = Object.values(SORTS_OF).flat() as [Sort, ...Sort[]];

export const isSorted = (kind: Kind): kind is SortedKind => kind in SORTS_OF;
export const sortFits = (sort: Sort, kind: Kind): boolean => isSorted(kind) && (SORTS_OF[kind] as readonly Sort[]).includes(sort);

/** Those with a hall that looks one way. */
export const WORSHIP: ReadonlySet<Sort> = new Set<Sort>(['church', 'mosque', 'temple', 'shrine', 'synagogue', 'worship']);
