import type { Trade } from '../../content/trades.ts';
import { area } from '../../core/poly.ts';
import { createRng } from '../../core/rng.ts';
import type { Building, PlaceFile, PlacePoint } from './shape.ts';

/** What a shop of an old save may be, by how often such shops are met. */
const SHOPS: readonly Trade[] = ['clothes', 'clothes', 'clothes', 'clothes', 'salon', 'salon', 'salon', 'beauty', 'beauty', 'gifts', 'gifts', 'homeware', 'homeware', 'electronics', 'electronics', 'books', 'books', 'hobby', 'sports', 'second_hand', 'second_hand', 'pet'];
const SERVICES: readonly Trade[] = ['salon', 'salon', 'salon', 'laundry', 'bank', 'bank', 'gym', 'post'];
const EATING: readonly Trade[] = ['restaurant', 'restaurant', 'restaurant', 'restaurant', 'cafe', 'cafe', 'noodles', 'noodles', 'bar', 'bar', 'bar', 'fast_food', 'bakery'];
/** What a building of kind `shop` is that the map says nothing more about. */
const ANY: readonly Trade[] = ['convenience', 'convenience', 'grocery', 'pharmacy', 'hardware', ...SHOPS, 'laundry'];

// The last words of each are the Chinese and the Japanese ones.
const FIRE = /fire|pompier|feuerwehr|bomber|\u6d88\u9632/i;
const POLICE = /police|constab|\u8b66|\u516c\u5b89|\u4ea4\u756a/i;

/**
 * What is at a point. Whoever wants to know asks this and never the field: points in saves from before there were
 * trades have none, and theirs is worked out from what is known of them, the same each time.
 */
export function tradeOf(point: PlacePoint, seed: number, building: Pick<Building, 'kind'> | undefined): Trade {
  if (point.trade) return point.trade;
  const luck = createRng(seed).fork('trade', Math.round(point.x * 100), Math.round(point.z * 100), point.name ?? '');
  if (point.gives === 'tools') return 'hardware';
  if (point.kind === 'hospital') return building?.kind === 'hospital' ? 'hospital' : 'clinic';
  if (point.gives === 'medicine') return 'pharmacy';
  if (point.kind === 'supermarket') return 'grocery';
  if (point.kind === 'food') return luck.pick(EATING);
  if (point.kind === 'shop') return point.gives === 'food' ? luck.pick(['convenience', 'convenience', 'grocery'] as const) : luck.pick(point.cls === 'service' ? SERVICES : SHOPS);
  if (point.kind === 'mall') return luck.pick(['clothes', 'homeware', 'beauty', 'gifts'] as const);
  if (point.kind === 'police_fire') return FIRE.test(point.name ?? '') ? 'fire' : POLICE.test(point.name ?? '') || luck.next() < 0.6 ? 'police' : 'fire';
  return 'office';
}

/** Square metres from which on a shop is one of those that fill a hall. */
const HALL = 900;
const LARGE: readonly Trade[] = ['homeware', 'homeware', 'clothes', 'hardware', 'hardware', 'electronics', 'grocery', 'sports', 'second_hand'];
/** What a shop or an eating place is that nobody has a point for: a trade from the seed. */
export function tradeOfKind(b: Pick<Building, 'id' | 'kind' | 'kindFrom' | 'rings'>, seed: number): Trade {
  const luck = createRng(seed).fork('trade', b.id);
  if (b.kind === 'supermarket') return 'grocery';
  if (b.kind === 'hospital') return 'hospital';
  if (b.kind === 'food') return luck.pick(EATING);
  // One that was made a shop because the place had no medicine is its pharmacy.
  if (b.kind === 'shop') return b.kindFrom === 'essential' ? 'pharmacy' : luck.pick(b.rings[0] && Math.abs(area(b.rings[0])) > HALL ? LARGE : ANY);
  return 'office';
}

/** Whether a building of kind `police_fire` is one or the other: by who is in it, else by its name, else by the seed. */
export function stationOf(place: Pick<PlaceFile, 'buildings' | 'points'>, building: number, seed: number): 'police' | 'fire' {
  const b = place.buildings[building] as Building;
  for (const s of b.shops) {
    const p = place.points[s];
    const trade = p && tradeOf(p, seed, b);
    if (trade === 'police' || trade === 'fire') return trade;
  }
  if (FIRE.test(b.name ?? '')) return 'fire';
  if (POLICE.test(b.name ?? '')) return 'police';
  return createRng(seed).fork('station', b.id).next() < 0.6 ? 'police' : 'fire';
}
