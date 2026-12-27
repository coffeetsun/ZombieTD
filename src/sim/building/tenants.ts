import { SHOPS_TO } from '../../content/mall.ts';
import { TRADE_FACTS, type Trade } from '../../content/trades.ts';
import { createRng } from '../../core/rng.ts';
import type { Building, PlaceFile } from '../place/shape.ts';
import { tradeOf, tradeOfKind } from '../place/trade.ts';
import type { Door } from './doors.ts';
import type { Storey } from './storeys.ts';

/** Somebody who rents a part of a building. */
export interface Tenant {
  /** Index into the place's points. Null for one that the map does not know. */
  point: number | null;
  trade: Trade;
}

/** Who is where in a building: worked out once for all of it, so nobody is on two floors. */
export interface Tenants {
  /** By the place of a door in the frame's doors: who is behind it on the ground floor. */
  doors: Map<number, Tenant>;
  /** By floor, from the first up. A floor that nobody rents has no entry. */
  floors: Map<number, Tenant[]>;
  /** Points that found no floor. */
  left: number[];
}

/** So many tenants share a floor of this many square metres. */
const ON_FLOOR = [[150, 4], [80, 3], [45, 2], [0, 1]] as const;
/** The same in a mall, whose concourses take a good part of it. */
const EACH_IN_MALL = 190;
/** Square metres of the floor over a station's hall from which on it is a mall. */
export const MALL_FROM = 900;
/** Square metres of a station's hall for each shop along it, and how many there are at most. */
const [EACH_IN_HALL, IN_HALL] = [240, 22];
/** Buildings that let all their floors. In others only the ground floor's units are let. */
const LETS: ReadonlySet<Building['kind']> = new Set<Building['kind']>(['shop', 'food', 'supermarket']);
export const lets = (kind: Building['kind']): boolean => LETS.has(kind);

/** `doors` are those of this building alone, as the frame has them. */
export function tenantsOf(place: PlaceFile, building: number, seed: number, doors: readonly Door[], storeys: readonly Storey[]): Tenants {
  const b = place.buildings[building] as Building;
  const luck = createRng(seed).fork('tenants', b.id);
  const out: Tenants = { doors: new Map(), floors: new Map(), left: [] };
  const waiting = new Set(b.shops);
  const tenant = (point: number): Tenant => ({ point, trade: tradeOf(place.points[point] as PlaceFile['points'][number], seed, b) });
  doors.forEach((d, i) => {
    if (d.kind !== 'shop' || d.shop === null) return;
    out.doors.set(i, tenant(d.shop));
    waiting.delete(d.shop);
  });
  // Shops and food first: they want to be where people pass.
  const order = [...waiting].map(tenant).map((t) => ({ t, up: TRADE_FACTS[t.trade].up + luck.fork(t.point ?? 0).next() * 0.9 })).sort((p, q) => p.up - q.up || (p.t.point as number) - (q.t.point as number)).map((o) => o.t);
  if (b.kind === 'office') {
    // A doctor or a salon has a door on some floor. The offices are firms of the building's own.
    const above = storeys.filter((s) => s.floor > 0);
    const some = order.filter((t) => t.trade !== 'office');
    const each = Math.max(1, Math.ceil(some.length / Math.max(1, above.length)));
    for (const s of above) {
      const own = some.splice(0, Math.min(each, 1 + Math.floor(s.area / 200)));
      if (own.length > 0) out.floors.set(s.floor, own);
    }
    out.left.push(...[...some, ...order.filter((t) => t.trade === 'office')].map((t) => t.point as number));
    return out;
  }
  const upstairs = storeys.filter((s) => s.floor > 0);
  if (b.kind === 'station') {
    // Whoever has no door of their own is along the hall, or upstairs: as many on a floor as its rule has room for.
    const list = order.filter((t) => t.trade !== 'office');
    const hall = storeys.find((s) => s.floor === 0);
    if (hall && out.doors.size === 0) {
      const own = list.splice(0, Math.min(IN_HALL, Math.floor(hall.area / EACH_IN_HALL)));
      if (own.length > 0) out.floors.set(0, own);
    }
    for (const s of upstairs) {
      const own = list.splice(0, s.floor === 1 && s.area > MALL_FROM ? Math.floor(s.area / EACH_IN_MALL) : 1 + Math.floor(s.area / 200));
      if (own.length > 0) out.floors.set(s.floor, own);
    }
    // And at last in the passages below it.
    const below = storeys.find((s) => s.floor === -1 && s.area > MALL_FROM);
    if (below && list.length > 0) out.floors.set(-1, list.splice(0, Math.floor(below.area / EACH_IN_MALL)));
    out.left.push(...[...list, ...order.filter((t) => t.trade === 'office')].map((t) => t.point as number));
    return out;
  }
  if (b.kind === 'mall') {
    // Over all its floors of shops, as many on each as it has room for beside those with doors of their own; offices over them.
    const works = (t: Tenant): boolean => TRADE_FACTS[t.trade].does === 'works';
    const shops = storeys.filter((s) => s.floor <= SHOPS_TO).map((s) => ({ s, room: Math.max(0, Math.floor(s.area / EACH_IN_MALL) - (s.floor === 0 ? out.doors.size : 0)) }));
    const tower = storeys.filter((s) => s.floor > SHOPS_TO);
    const above = tower.length > 0 ? order.filter(works) : [];
    const list = tower.length > 0 ? order.filter((t) => !works(t)) : order;
    const room = shops.reduce((n, o) => n + o.room, 0);
    let [seen, given] = [0, 0];
    for (const { s, room: own } of shops) {
      seen += own;
      const to = Math.min(list.length, Math.round((Math.min(list.length, room) * seen) / Math.max(1, room)));
      if (to > given) out.floors.set(s.floor, list.slice(given, to));
      given = to;
    }
    tower.forEach((s, i) => {
      const own = above.filter((_, k) => k % tower.length === i).slice(0, 3);
      if (own.length > 0) out.floors.set(s.floor, own);
    });
    const housed = new Set([...out.floors.values()].flat());
    out.left.push(...order.filter((t) => !housed.has(t)).map((t) => t.point as number));
    return out;
  }
  if (!LETS.has(b.kind)) {
    out.left.push(...order.map((t) => t.point as number));
    return out;
  }
  // With no shop door of its own, the main door is that of a shop.
  if (out.doors.size === 0) {
    const main = doors.findIndex((d) => d.kind === 'main');
    const at = b.kind === 'supermarket' ? order.findIndex((t) => t.trade === 'grocery') : 0;
    const [first] = at >= 0 ? order.splice(at, 1) : [];
    if (main >= 0) out.doors.set(main, first ?? { point: null, trade: tradeOfKind(b, seed) });
  } else if (b.kind === 'supermarket') {
    const main = doors.findIndex((d) => d.kind === 'main');
    const at = order.findIndex((t) => t.trade === 'grocery');
    const [own] = at >= 0 ? order.splice(at, 1) : [];
    if (main >= 0) out.doors.set(main, own ?? { point: null, trade: 'grocery' });
  }
  const above = storeys.filter((s) => s.floor > 0);
  const room = above.map((s) => ON_FLOOR.find(([from]) => s.area >= from)?.[1] ?? 1);
  // One on each floor before anybody has to share, and then two, from the bottom up.
  const count = above.map(() => 0);
  let more = order.length;
  for (let round = 1; round <= 4 && more > 0; round++) {
    for (let i = 0; i < above.length && more > 0; i++) if ((room[i] as number) >= round) [count[i], more] = [round, more - 1];
  }
  above.forEach((s, i) => {
    const list = order.splice(0, count[i] as number);
    if (list.length > 0) out.floors.set(s.floor, list);
  });
  out.left.push(...order.map((t) => t.point as number));
  return out;
}
