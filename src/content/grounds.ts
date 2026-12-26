import type { Region } from './regions.ts';

/**
 * What is at street level under a block of flats: a `deck` that is open on every side, `parking` between columns, a
 * `lobby` with the rooms that everybody shares, or `flats` as on every other floor. Shops of the map come before all of these.
 */
export type GroundUse = 'deck' | 'parking' | 'lobby' | 'flats';
type Shares = Readonly<Partial<Record<GroundUse, number>>>;

/** So many storeys make a block tall. */
export const TALL_FROM = 5;
/** Square metres on the ground that each needs, at least and at most. What does not fit is a lobby, or flats. */
export const GROUND_SIZE: Readonly<Record<GroundUse, readonly [least: number, most: number]>> = { deck: [230, 9000], parking: [260, 6000], lobby: [170, 6000], flats: [0, Infinity] };
/** With more shops of the map than one for so many square metres the ground floor is theirs. */
export const SHOP_EACH = 260;

/** The shares of each, by region, for tall blocks and for low ones. */
export const GROUNDS: Readonly<Record<Region, Readonly<{ tall: Shares; low: Shares }>>> = {
  // Public housing stands on its void decks, tall and low.
  singapore: { tall: { deck: 1 }, low: { deck: 0.6, flats: 0.4 } },
  malaysia: { tall: { deck: 0.7, parking: 0.2, lobby: 0.1 }, low: { flats: 1 } },
  hongkong: { tall: { lobby: 0.85, parking: 0.15 }, low: { lobby: 0.6, flats: 0.4 } },
  taiwan: { tall: { lobby: 0.65, parking: 0.35 }, low: { flats: 0.45, parking: 0.35, lobby: 0.2 } },
  china: { tall: { flats: 0.55, lobby: 0.45 }, low: { flats: 1 } },
  korea: { tall: { lobby: 0.4, flats: 0.35, parking: 0.25 }, low: { parking: 0.55, flats: 0.45 } },
  japan: { tall: { lobby: 0.7, parking: 0.15, flats: 0.15 }, low: { flats: 0.75, parking: 0.25 } },
  'southeast-asia': { tall: { lobby: 0.6, parking: 0.4 }, low: { flats: 1 } },
  'south-asia': { tall: { parking: 0.6, lobby: 0.4 }, low: { flats: 0.7, parking: 0.3 } },
  'middle-east': { tall: { lobby: 0.65, parking: 0.35 }, low: { flats: 0.8, parking: 0.2 } },
  africa: { tall: { lobby: 0.6, flats: 0.25, parking: 0.15 }, low: { flats: 1 } },
  europe: { tall: { lobby: 0.6, flats: 0.4 }, low: { flats: 0.9, lobby: 0.1 } },
  'north-america': { tall: { lobby: 0.85, parking: 0.15 }, low: { flats: 0.85, parking: 0.15 } },
  'latin-america': { tall: { lobby: 0.6, parking: 0.4 }, low: { flats: 0.9, parking: 0.1 } },
  oceania: { tall: { lobby: 0.7, parking: 0.3 }, low: { flats: 0.7, parking: 0.3 } },
  // Northern Asia, above all, whose blocks have flats at street level.
  elsewhere: { tall: { flats: 1 }, low: { flats: 1 } },
};
