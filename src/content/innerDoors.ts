/**
 * Doors between the rooms of a floor. Which rooms have one, how it looks and how often it is shut. Between living
 * rooms, kitchens and halls the way stands open.
 */
export const LEAF_LOOKS = ['wood', 'white', 'dark', 'glass', 'steel', 'swing', 'bars', 'strips', 'ward'] as const;
export type LeafLook = (typeof LEAF_LOOKS)[number];

export interface InnerDoorFacts {
  /** One of these: a home chooses once for all its rooms. */
  looks: readonly LeafLook[];
  /** How often it is shut, from 0 to 1. Otherwise it is ajar. */
  shut: number;
  /** Of two rooms the one with the higher rank says what is between them. */
  rank: number;
}
const door = (rank: number, shut: number, ...looks: LeafLook[]): InnerDoorFacts => ({ rank, shut, looks });
const HOME: readonly LeafLook[] = ['wood', 'white', 'dark', 'white', 'wood'];

export const INNER_DOORS: Readonly<Record<string, InnerDoorFacts>> = {
  // Homes.
  bath: door(9, 0.8, ...HOME),
  wc: door(9, 0.8, ...HOME),
  bedroom: door(8, 0.35, ...HOME),
  bedsit: door(8, 0.35, ...HOME),
  study: door(7, 0.3, ...HOME),
  utility: door(6, 0.55, ...HOME),
  closet: door(6, 0.75, ...HOME),
  // A block's own rooms.
  store: door(7, 0.9, 'steel'),
  plant: door(8, 1, 'steel'),
  refuse: door(8, 1, 'steel'),
  lockers: door(7, 0.8, 'steel'),
  cycles: door(7, 0.7, 'steel'),
  laundry: door(6, 0.4, 'glass'),
  residents: door(6, 0.3, 'glass'),
  // Until a kind has rooms of its own.
  room: door(3, 0.5, 'wood', 'white'),
};

/** What is between two rooms, by what they are for. Null for a way that stands open. */
export function doorOf(a: string, b: string): InnerDoorFacts | null {
  const [p, q] = [INNER_DOORS[a], INNER_DOORS[b]];
  if ([a, b].some((u) => u === 'core' || u === 'lift' || u === 'balcony')) return null;
  return p && q ? (q.rank > p.rank ? q : p) : (p ?? q ?? null);
}
