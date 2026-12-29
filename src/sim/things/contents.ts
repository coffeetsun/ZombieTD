import { pieceOf } from '../../content/furniture.ts';
import type { Goods } from '../../content/goods.ts';
import { CAR_FILLS, type CarPart, fillOf, KEPT_AT_HOME, STOCK } from '../../content/loot/fills.ts';
import type { Fill, Lot } from '../../content/loot/kit.ts';
import { type PoolId, POOLS } from '../../content/loot/pools.ts';
import { BOOTS, GLOVEBOX, litresOf } from '../../content/loot/room.ts';
import { CAR_BODIES } from '../../content/props.ts';
import { type Region, regionOf } from '../../content/regions.ts';
import { TRADE_FACTS, type Trade } from '../../content/trades.ts';
import { type ThingId, THINGS } from '../../content/things.ts';
import { createRng, type Rng } from '../../core/rng.ts';
import type { Placed } from '../building/fit.ts';
import type { Frame } from '../building/frame.ts';
import type { FloorPlan } from '../building/plan.ts';
import { floorName } from '../building/stored.ts';
import type { PlaceFile } from '../place/shape.ts';
import { buildingKey, homeKey, unitKey } from './keys.ts';
import { added, coloursOf, cut, type Stack, stylesOf } from './stack.ts';
import { type Whose, whoseOn } from './whose.ts';

/**
 * Which version of the rule for contents a save has. What the player took is kept as the difference from what the rule
 * gives, so tables that saves have seen may not change: a change means a new version beside the old one.
 */
export const THINGS_RULE = 1;

/** What things of the street are kept under, where floors have their names. */
export const STREET = 'street';

/** Something that can be searched: a piece of furniture, or a part of a parked car. */
export interface Container {
  /** The floor it is on, by name, or `STREET`. */
  place: string;
  /** What it is known by there. It says what and where it is, and never changes with who came by first. */
  key: string;
  piece: string;
  goods: Goods;
  litres: number;
  fill: Fill<PoolId | 'stock'> | null;
  whose: Whose | null;
  region: Region;
  /** What the keys in it are for, as `keys.ts` writes it. Empty where nobody knows. */
  keys?: string;
}

/** Where a thing stands, in centimetres. */
export const spotOf = ({ x, z }: { x: number; z: number }): string => `${Math.round(x * 100)},${Math.round(z * 100)}`;

/** What was found or taken from people, and post: whose keys those are nobody can say. */
const FOUND: ReadonlySet<string> = new Set(['shelf-lost', 'shelf-evidence', 'letter-boxes', 'lockers-coin']);

/** Whether somebody can search a piece. A bed holds nothing, for now. */
export function searchable(piece: Placed['piece']): boolean {
  const { holds, goods } = pieceOf(piece);
  return holds && goods !== 'none';
}

export function containerOf(p: Placed, plan: FloorPlan, frame: Frame, seed: number): Container | null {
  if (!searchable(p.piece)) return null;
  const piece = pieceOf(p.piece);
  const whose = whoseOn(plan, frame, seed).get(p.room) ?? null;
  const [house, floor] = [frame.rule === 'house', plan.floor];
  const keys = whose?.home != null ? homeKey(frame.id, house ? 0 : floor, house ? 0 : whose.home) : whose?.unit !== undefined ? unitKey(frame.id, floor, whose.unit) : FOUND.has(p.piece) ? '' : buildingKey(frame.id);
  return { place: floorName(frame.id, plan.floor), key: `${p.piece}@${spotOf(p)}`, piece: p.piece, goods: piece.goods, litres: litresOf(p.piece, piece), fill: fillOf(p.piece, piece.goods, whose?.role ?? null, whose?.trade != null && TRADE_FACTS[whose.trade as Trade]?.does === 'sells'), whose, region: frame.region, keys };
}

export const containersIn = (plan: FloorPlan, frame: Frame, seed: number, placed: readonly Placed[]): Container[] => placed.flatMap((p) => containerOf(p, plan, frame, seed) ?? []);

/** The boot and the glovebox of a parked car. */
export function carContainers(car: { x: number; z: number; variant?: number; /** What it is called among the vehicles: a key in its glovebox is for itself. */ id?: string }, { centre }: Pick<PlaceFile, 'centre'>): Container[] {
  const body = CAR_BODIES[(car.variant ?? 0) % CAR_BODIES.length] ?? CAR_BODIES[0];
  const region = regionOf(centre);
  const part = (name: CarPart, litres: number): Container => ({ place: STREET, key: `${name}@${spotOf(car)}`, piece: name, goods: 'tools', litres, fill: CAR_FILLS[name], whose: null, region, ...(car.id && name === 'glove' ? { keys: `c/${car.id}` } : {}) });
  return [part('boot', BOOTS[body.name] ?? 300), part('glove', GLOVEBOX)];
}

/** The seats of a car and the room before them, for what somebody loads. Nothing is there before that, and no rule says so: this came with driving. */
export const seatsOf = (car: { x: number; z: number }, litres: number, { centre }: Pick<PlaceFile, 'centre'>): Container => ({ place: STREET, key: `seats@${spotOf(car)}`, piece: 'seats', goods: 'tools', litres, fill: null, whose: null, region: regionOf(centre) });

/** More people have more in their fridge. */
const HEADS = [1, 0.75, 1, 1.25, 1.5, 1.7] as const;
/** What the police keep they have in every country. */
const OFFICIAL: ReadonlySet<PoolId> = new Set<PoolId>(['guns', 'rounds', 'police']);
/** What only shows somebody's own people. */
const OF_HOMES: ReadonlySet<ThingId> = new Set<ThingId>(['family-photo', 'diary', 'wedding-ring']);
/** The rich have twice as much that is worth something, and the poor half. */
const WORTH = [0.5, 1, 2] as const;

const poolFor = (from: PoolId | 'stock', whose: Whose | null): PoolId => (from !== 'stock' ? from : whose?.trade ? (STOCK[whose.trade] ?? 'parcels') : whose?.home != null ? ((whose.role && KEPT_AT_HOME[whose.role]) ?? 'junk') : 'cleaners');

/** What there is in a container before anybody has been there, from the seed and what it is alone. */
export function contentsOf(c: Container, seed: number): Stack[] {
  const { fill, whose, region } = c;
  if (!fill) return [];
  const luck = createRng(seed).fork('things', c.place, c.key);
  if (luck.next() < (fill.empty ?? 0)) return [];
  let [out, left]: [Stack[], number] = [[], c.litres];
  const home = whose?.home != null;
  const wealth = home ? (WORTH[whose?.people?.wealth ?? 1] as number) : 1;
  const often = (id: ThingId, official = false): number => {
    const { where, tags } = THINGS[id];
    const here = where?.[region] ?? 1;
    return (official ? Math.max(1, here) : here) * (tags.includes('trade') && THINGS[id].goods === 'money' ? wealth : 1);
  };
  const put = (id: ThingId, n: number, rng: Rng): void => {
    const each = THINGS[id].bulk;
    const fits = Math.min(n, Math.floor(left / each + 1e-9));
    if (fits < 1) return;
    left -= fits * each;
    // Garments of one kind are mostly not alike: each has its own colour.
    if (THINGS[id].garment) for (let i = 0; i < fits; i++) out = added(out, { id, n: 1, v: colourFor(id, rng) });
    else out = added(out, { id, n: fits, ...marked(id, whose, rng) });
  };
  for (const [nth, { pool, from, to, heads }] of fill.draws.entries()) {
    const own = luck.fork('pool', nth);
    const name = poolFor(pool, whose);
    const lots: readonly Lot[] = POOLS[name];
    const many = Math.round(own.int(from, to) * (heads && home ? (HEADS[Math.min(5, whose?.heads ?? 2)] as number) : 1)) + (home && whose?.people?.tidy === 0 && own.next() < 0.35 ? 1 : 0);
    const weights = lots.map((l) => (l.who && l.who !== whose?.people?.who ? 0 : l.often * often(l.id, OFFICIAL.has(name))));
    for (let i = 0; i < many; i++) {
      let at = own.next() * weights.reduce((a, b) => a + b, 0);
      const k = weights.findIndex((w) => (at -= w) < 0);
      const lot = lots[k];
      if (!lot) break;
      weights[k] = 0;
      put(lot.id, own.int(lot.from, lot.to) * (fill.times ?? 1), own);
    }
  }
  for (const [id, share] of fill.rare ?? []) {
    const own = luck.fork('rare', id);
    if (own.next() >= share * often(id) || (OF_HOMES.has(id) && !home) || (id === 'child-drawing' && home && whose?.people?.who !== 'family')) continue;
    put(id, 1, own);
  }
  return out;
}

function colourFor(id: ThingId, rng: Rng): number {
  const styles = stylesOf(id);
  // The first cut is the usual one.
  const style = !styles ? 0 : (styles[rng.next() < 0.62 ? 0 : rng.int(0, styles.length - 1)] as number);
  return cut(style, rng.pick(coloursOf(id)));
}

/** What tells one of its kind from another: a photo has as many people on it as live there. */
function marked(id: ThingId, whose: Whose | null, rng: Rng): Pick<Stack, 'v'> {
  if (id !== 'family-photo' && id !== 'child-drawing') return {};
  return { v: whose?.home != null ? Math.max(2, whose.heads) : rng.int(2, 5) };
}
