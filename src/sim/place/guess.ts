import type { Kind } from '../../content/kinds.ts';
import type { PlaceFacts } from '../../content/overtureKinds.ts';
import type { Sort } from '../../content/sorts.ts';
import type { Trade } from '../../content/trades.ts';
import { contains } from '../../core/poly.ts';
import type { Rng } from '../../core/rng.ts';
import type { Draft } from './draft.ts';
import { createNear } from './near.ts';
import type { Ground, Street } from './shape.ts';

/**
 * What a place is like where the map says little. How close its buildings stand tells a village from a town and a town
 * from the middle of a city, and that says how high they are, how many of them sell something, and what else there is.
 * The second way of making a place asks this; the first knew only sizes and neighbours.
 */

/** Metres around a building whose footprints say how close things stand there. */
const AROUND = 100;
/** The share of the ground that is built on, up to which a place is country, a village or suburb, and a town. */
const [COUNTRY, SUBURB, TOWN] = [0.1, 0.2, 0.3];

export interface Guess {
  /** The share of the ground around a building that is built on. */
  cover(d: Draft): number;
  /** How many floors it has, when neither the map nor its neighbours say. */
  floors(d: Draft): number;
  /** What it is, when the map, its shops and its neighbours say nothing. Null for what is as good as the old guess. */
  kind(d: Draft, floors: number | null): Kind;
}

/** No guess is higher than so many times its width. */
const SLIM = 1.6;
/** Usual floors for each of these, by the houses of the recorded landmarks. */
const USUAL = [1.45, 2, 3.4, 4.7] as const;

export function guessFrom(drafts: readonly Draft[], rng: Rng): Guess {
  const near = createNear<number>(AROUND);
  for (const d of drafts) near.add(d.area, d.x, d.z);
  const known = new Map<Draft, number>();
  const cover = (d: Draft): number => {
    const had = known.get(d);
    if (had !== undefined) return had;
    const share = near.within(d.x, d.z, AROUND).reduce((sum, a) => sum + a, 0) / (Math.PI * AROUND * AROUND);
    known.set(d, share);
    return share;
  };
  const step = (c: number): 0 | 1 | 2 | 3 => (c < COUNTRY ? 0 : c < SUBURB ? 1 : c < TOWN ? 2 : 3);
  return {
    cover,
    floors(d) {
      const c = step(cover(d));
      const size = d.area < 60 ? 0.8 : d.area > 800 && c > 1 ? 1.2 : 1;
      const wanted = USUAL[c] * size * (0.62 + 0.76 * rng.fork('floors', d.id).next());
      // What stands on a few square metres is no tower.
      return Math.max(1, Math.min(Math.round(wanted), Math.floor((SLIM * Math.sqrt(d.area)) / 3.3)));
    },
    kind(d, floors) {
      const c = step(cover(d));
      const luck = rng.fork('kind', d.id).next();
      if (d.area < 20) return 'misc';
      // A hut beside a house is its shed.
      if (d.area < 36 && c < 2 && luck < 0.55) return 'misc';
      if (d.area < 250) return c < 2 && (floors ?? 1) <= 3 ? 'house' : 'flats';
      if (d.area < 800) return c === 0 ? (d.area < 420 && luck < 0.6 ? 'house' : 'industrial') : c === 1 && luck < 0.25 ? 'shop' : luck > 0.85 ? 'office' : 'flats';
      if (d.area < 3000) return c < 2 ? (luck < 0.6 ? 'industrial' : 'office') : luck < 0.5 ? 'flats' : luck < 0.88 ? 'office' : 'industrial';
      return c === 3 ? (luck < 0.3 ? 'mall' : luck < 0.8 ? 'office' : 'industrial') : 'industrial';
    },
  };
}

/** Square metres of a pavilion in a park that is more than a shelter, and of what is as large as a glasshouse. */
const [HALL_FROM, HALL_TO] = [110, 1400];
/** In a park a tower of the map stays one: metres, and storeys. What is as large as a glasshouse may be as high as one. */
const [TOWER, STOREYS, GLASSHOUSE] = [9, 2, 45];
const SMALL_IN_PARK: readonly Sort[] = ['shelter', 'shelter', 'toilets', 'kiosk', 'shed'];

/** Buildings in a park that nobody says anything about are what stands in parks: shelters, toilets and halls of one floor. */
export function settleParks(drafts: readonly Draft[], ground: readonly Ground[], rng: Rng): void {
  const parks = ground.filter((g) => g.cls === 'green');
  for (const d of drafts) {
    const large = d.area > HALL_TO;
    if (d.kindFrom !== 'guessed' || (d.realHeight ?? 0) > (large ? GLASSHOUSE : TOWER) || (d.realFloors ?? 0) > STOREYS || !parks.some((g) => contains(g.rings, d.x, d.z))) continue;
    d.kind = d.area < HALL_FROM ? 'misc' : 'public';
    d.sort = d.area < HALL_FROM ? rng.fork('park', d.id).pick(SMALL_IN_PARK) : 'hall';
    d.low = !large;
  }
}

/** The share of buildings that sell something, by how close they stand. */
const SELLS = [0.05, 0.08, 0.2, 0.34] as const;
/** When a place has less than this share of what it should, the map did not know its shops. */
const LACKS = 0.4;
/** No village is without so many. */
const FEWEST = 4;
/** Metres from the edge of a street within which a building stands on it. */
const FRONT = 14;
/** Square metres of a shop. */
const [SHOP_FROM, SHOP_TO] = [28, 900];

/** What there is first, and what comes after it by turns: everybody needs the first ones. */
const FIRST_TRADES: readonly Trade[] = ['convenience', 'noodles', 'hardware', 'pharmacy', 'grocery', 'restaurant'];
const VILLAGE_TRADES: readonly Trade[] = ['clothes', 'cafe', 'salon', 'second_hand', 'bar', 'bakery', 'laundry', 'post', 'gifts', 'convenience', 'restaurant', 'books'];
const TOWN_TRADES: readonly Trade[] = ['clothes', 'cafe', 'salon', 'restaurant', 'electronics', 'bar', 'clothes', 'gifts', 'noodles', 'books', 'laundry', 'convenience', 'homeware', 'beauty', 'bank', 'fast_food', 'hobby', 'bakery', 'second_hand', 'restaurant', 'sports', 'pet', 'salon', 'cafe', 'gym', 'post', 'pharmacy', 'grocery'];
const EATING: ReadonlySet<Trade> = new Set<Trade>(['noodles', 'restaurant', 'cafe', 'bar', 'bakery', 'fast_food']);
const SERVICES: ReadonlySet<Trade> = new Set<Trade>(['salon', 'laundry', 'bank', 'gym', 'post']);
const TRADED: ReadonlySet<Kind> = new Set<Kind>(['shop', 'food', 'supermarket', 'mall']);

/** A shop that is only guessed, in the building that it is in. */
export interface GuessedShop {
  draft: Draft;
  trade: Trade;
  facts: PlaceFacts;
}

const factsOf = (trade: Trade): PlaceFacts => ({
  cls: SERVICES.has(trade) ? 'service' : 'shop',
  kind: EATING.has(trade) ? 'food' : trade === 'grocery' ? 'supermarket' : 'shop',
  gives: trade === 'convenience' || trade === 'grocery' || EATING.has(trade) ? 'food' : trade === 'pharmacy' ? 'medicine' : trade === 'hardware' ? 'tools' : null,
  trades: [trade],
});

/** Looks for the street that a building stands on. */
function fronts(streets: readonly Street[]): (d: Draft) => number {
  const cell = 40;
  const near = createNear<{ s: Street; x: number; z: number }>(cell);
  for (const s of streets) {
    if (s.level !== 'ground' || s.cls === 'rail' || s.cls === 'steps') continue;
    for (let i = 0; i + 3 < s.pts.length; i += 2) {
      const [ax, az, bx, bz] = [s.pts[i], s.pts[i + 1], s.pts[i + 2], s.pts[i + 3]] as [number, number, number, number];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 8));
      for (let k = 0; k <= n; k++) {
        const [x, z] = [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n];
        near.add({ s, x, z }, x, z);
      }
    }
  }
  const worth = { main: 3, street: 2, lane: 1.1, footpath: 0.6, steps: 0, rail: 0 } as const;
  return (d) => {
    const half = Math.sqrt(d.area) / 2;
    let best = 0;
    for (const { s, x, z } of near.within(d.x, d.z, half + FRONT + 12)) if (Math.hypot(x - d.x, z - d.z) - half - s.width / 2 < FRONT) best = Math.max(best, worth[s.cls]);
    return best;
  };
}

/** Where the map knows next to no shops, some buildings along the streets have one: as many as such a place has. */
export function guessShops(drafts: readonly Draft[], streets: readonly Street[], guess: Guess, floorsOf: (d: Draft) => number, rng: Rng): GuessedShop[] {
  const sells = drafts.filter((d) => (d.kind !== null && TRADED.has(d.kind)) || d.shops.length > 0).length;
  const share = (d: Draft): number => SELLS[guess.cover(d) < COUNTRY ? 0 : guess.cover(d) < SUBURB ? 1 : guess.cover(d) < TOWN ? 2 : 3];
  const wanted = Math.max(Math.min(FEWEST, Math.floor(drafts.length / 6)), Math.round(drafts.reduce((sum, d) => sum + (d.area < 20 ? 0 : share(d)), 0)));
  if (sells >= wanted * LACKS && sells >= Math.min(FEWEST, wanted)) return [];
  const frontOf = fronts(streets);
  // Shops stand together: where the houses are closest.
  const heart = Math.max(...drafts.map((d) => guess.cover(d)), 0.01);
  const free = drafts.filter((d) => d.area >= SHOP_FROM && d.area <= SHOP_TO && (d.kind === 'house' || d.kind === 'flats' || d.kind === 'office' || d.kind === 'shop') && d.shops.length === 0);
  // What the map calls a home is one, unless there is nothing else.
  const ranked = free.map((d) => ({ d, worth: frontOf(d) + (guess.cover(d) / heart) * 1.6 + rng.fork('shop', d.id).next() * 1.5 - (d.kindFrom === 'data' ? 4 : 0) })).toSorted((a, b) => b.worth - a.worth || (a.d.id < b.d.id ? -1 : 1));
  const chosen = ranked.slice(0, wanted - sells).filter(({ d }, i) => d.kindFrom !== 'data' || i + sells < FEWEST);
  const town = drafts.length > 150 || drafts.some((d) => guess.cover(d) > TOWN);
  const turn = rng.fork('trades').int(0, 1000);
  const more = town ? TOWN_TRADES : VILLAGE_TRADES;
  return chosen.map(({ d }, i): GuessedShop => {
    const trade = i < FIRST_TRADES.length ? (FIRST_TRADES[i] as Trade) : (more[(turn + i) % more.length] as Trade);
    const facts = factsOf(trade);
    // Under flats it is a shop in the block. A low house is all shop.
    if (floorsOf(d) <= 3 && d.area < 450 && d.kindFrom !== 'data') {
      d.kind = facts.kind === 'supermarket' && d.area < 160 ? 'shop' : facts.kind;
      d.kindFrom = 'guessed';
    }
    return { draft: d, trade, facts };
  });
}

/** What else such a place has: one for so many buildings, of a size that suits it, when the map names none. */
const CIVIC: readonly { kind: Kind; from: number; size: readonly [number, number]; sorts?: readonly Sort[] }[] = [
  { kind: 'public', from: 25, size: [110, 1600], sorts: ['worship', 'hall', 'worship', 'library'] },
  { kind: 'school', from: 60, size: [300, 7000] },
  { kind: 'hospital', from: 240, size: [280, 6000] },
  { kind: 'police_fire', from: 200, size: [140, 1500] },
  { kind: 'public', from: 260, size: [160, 2500], sorts: ['civic', 'library', 'museum', 'theatre'] },
];
/** Where the map knows more than this share of the buildings, what it does not name is not there. */
const KNOWS = 0.35;

/** Gives a place that the map hardly knows its school, its hall and the like, among its larger outlines. */
export function guessCivic(drafts: readonly Draft[], rng: Rng): void {
  const known = drafts.filter((d) => d.kindFrom !== 'guessed').length / Math.max(1, drafts.length);
  if (known > KNOWS) return;
  for (const [n, { kind, from, size, sorts }] of CIVIC.entries()) {
    if (drafts.length < from || drafts.filter((d) => d.kind === kind && !d.low).length > (n > 3 ? 1 : 0)) continue;
    const free = drafts.filter((d) => d.kindFrom === 'guessed' && !d.low && d.shops.length === 0 && d.area >= size[0] && d.area <= size[1] && (d.realFloors ?? 1) <= 6 && (d.realHeight ?? 0) < 28 && (d.kind === 'flats' || d.kind === 'house' || d.kind === 'office' || d.kind === 'industrial'));
    // Among the larger ones, by luck.
    const [best] = free.toSorted((a, b) => b.area - a.area || (a.id < b.id ? -1 : 1)).slice(0, Math.max(1, Math.ceil(free.length * 0.3))).map((d) => ({ d, luck: rng.fork('civic', n, d.id).next() })).toSorted((a, b) => a.luck - b.luck);
    if (!best) continue;
    best.d.kind = kind;
    if (sorts) best.d.sort = rng.fork('civic', n).pick(sorts);
  }
}
