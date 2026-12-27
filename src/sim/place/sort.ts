import { isSorted, type Sort, sortFits, type SortOf } from '../../content/sorts.ts';
import { area } from '../../core/poly.ts';
import { createRng } from '../../core/rng.ts';
import type { Building, PlaceFile } from './shape.ts';

/** What a name says, the first that fits: words in English and other European tongues, in Chinese and in Japanese. */
type Named<S extends Sort> = readonly (readonly [S, RegExp])[];
const FAITHS: Named<SortOf<'public'>> = [
  ['mosque', /mosque|masjid|islam|\u6e05\u771f|\u30e2\u30b9\u30af/i],
  ['synagogue', /synagog|jewish|chabad|\u72b9\u592a/i],
  ['shrine', /shrine|jinja|jingu|\u795e\u793e|\u795e[\u5bae\u5bab]|\u5929\u6e80[\u5bae\u5bab]|\u7a32\u8377/i],
  ['church', /church|chapel|cathedral|parish|abbey|minster|christian|catholic|^st\.? |\bof st\.? |saint |kirche|\u00e9glise|\u6559\u4f1a|\u6559\u5802|\u793c\u62dc\u5802|\u57fa\u7763/i],
  ['temple', /temple|pagoda|buddh|hindu|\u5bfa|\u5e99|\u5edf|\u4f5b|\u7985/i],
];
/** A court of law, and none for basketball or for eating. */
const LAW = /court ?house|(county|crown|district|supreme|high|law|city|magistrates.?|state|federal|municipal|family) courts?\b|courts? of |\u6cd5\u9662|\u88c1\u5224\u6240/i;
const PUBLIC: Named<SortOf<'public'>> = [
  ['library', /librar|biblioth|\u56fe\u4e66\u9986|\u56f3\u66f8\u9928|\u5716\u66f8\u9928/i],
  ['civic', LAW],
  ['civic', /city hall|town hall|municipal|council|police|registry|government|\u5e02\u5f79\u6240|\u533a\u5f79\u6240|\u653f\u5e9c|\u8b66|\u516c\u5b89|\u4ea4\u756a/i],
  ['museum', /museum|gallery|\u535a\u7269|\u7f8e\u8853\u9928|\u7f8e\u672f\u9986|\u5c55\u89a7/i],
  ['theatre', /theat(re|er)|cinema|opera|concert|playhouse|\u5267\u9662|\u5287\u5834|\u5267\u573a|\u5f71\u57ce|\u6620\u753b/i],
  ['sports', /sport|stadium|arena|gymnas|swimming|baths|leisure cent|\u4f53\u80b2|\u4f53\u80b2\u9986|\u904b\u52d5|\u30d7\u30fc\u30eb/i],
  ...FAITHS,
  ['hall', /community|\bhall\b|\u516c\u6c11\u9928|\u6587\u5316|\u4f1a\u9928|\u793e\u533a/i],
];
const INDUSTRIAL: Named<SortOf<'industrial'>> = [
  ['workshop', /motor|garage|\bcars?\b|cars4|autos?\b|vehicle|tyre|jaguar|mechanic|\u6c7d\u4fee|\u4fee\u8f66|\u81ea\u52d5\u8eca|\u6574\u5099/i],
  ['depot', /\bbus|coach|truck|lorr|depot|haulage|chauff|\u8f66\u573a|\u8eca\u5eab|\u904b\u9001|\u904b\u8f38/i],
  ['warehouse', /warehouse|storage|logisti|distribut|\u4ed3|\u5009|\u7269\u6d41/i],
  ['farm', /farm|barn|stable|greenhouse|\u519c|\u8fb2|\u6e29\u5ba4/i],
  ['factory', /works\b|factory|\bmill|foundry|brewery|engineering|galvani|plating|manufactur|printing|\u5de5\u5834|\u5de5\u5382|\u5382/i],
];
const STATION: Named<SortOf<'station'>> = [
  ['bus', /\bbus|coach|\u30d0\u30b9|\u5df4\u58eb|\u516c\u4ea4|\u5ba2\u8fd0|\u5ba2\u904b/i],
  ['ferry', /ferry|\bpier\b|cruise|\u7801\u5934|\u78bc\u982d|\u8f6e\u6e21|\u30d5\u30a7\u30ea\u30fc/i],
];
const METRO = /metro|subway|underground|\bmrt\b|\u5730\u94c1|\u5730\u4e0b\u9244|\u5730\u9435/i;
const MISC: Named<SortOf<'misc'>> = [
  ['kiosk', /kiosk|information|visitor|\u4ead/i],
  ['toilets', /toilet|restroom|\bwc\b|\u5395|\u6d17\u624b/i],
  ['boathouse', /boat|\u8239/i],
];
const read = <S extends Sort>(list: Named<S>, name: string | null): S | null => (name === null ? null : (list.find(([, words]) => words.test(name))?.[0] ?? null));

/** What a civic building's name says that it is more exactly. */
export function namedAs(name: string | null): 'court' | 'police' | null {
  if (name === null) return null;
  return LAW.test(name) ? 'court' : /police|\u8b66|\u4ea4\u756a|\u516c\u5b89/i.test(name) ? 'police' : null;
}

/** Square metres: a station up to this size only leads down to a train. */
const METRO_TO = 600;
/** Metres around a small building within which houses say what it is for. */
const YARD = 45;

const sizeOf = (b: Building): number => Math.abs(area(b.rings[0] ?? []));

/** So many of each, and one of them by luck. */
type Lot<S extends Sort> = readonly (readonly [S, number])[];
function drawn<S extends Sort>(lot: Lot<S>, luck: number): S {
  let left = luck * lot.reduce((s, [, n]) => s + n, 0);
  for (const [sort, n] of lot) if ((left -= n) < 0) return sort;
  return (lot[0] as Lot<S>[number])[0];
}

/** How many houses stand around a building. */
function housesBy(place: Pick<PlaceFile, 'buildings'>, b: Building): number {
  const [x, z] = b.rings[0] as [number, number, ...number[]];
  let n = 0;
  for (const o of place.buildings) {
    if (o.kind !== 'house') continue;
    const [ox, oz] = o.rings[0] as [number, number, ...number[]];
    if (Math.abs(ox - x) < YARD && Math.abs(oz - z) < YARD) n++;
  }
  return n;
}

/**
 * What a building of a broad kind really is, and null for all others. The map's own word goes first, then the
 * building's name, then who is in it, and at last its size, its neighbours and the seed. Always the same, also in old
 * saves, whose buildings have no word: ask this and never the field.
 */
export function sortOf(place: Pick<PlaceFile, 'buildings' | 'points'>, building: number, seed: number): Sort | null {
  const b = place.buildings[building] as Building;
  if (!isSorted(b.kind)) return null;
  const word = b.sort !== null && sortFits(b.sort, b.kind) ? b.sort : null;
  if (word && word !== 'worship') return word;
  const inside = b.shops.flatMap((i) => place.points[i] ?? []);
  const size = sizeOf(b);
  // A bus stop or a way down to a metro at a great station, or at one with a name of its own, does not make it one of those.
  const own = b.kind === 'station' && (b.name !== null || size > METRO_TO);
  const names = [b.name, ...(own ? [] : inside.filter((p) => p.kind === b.kind).map((p) => p.name))];
  const by = <S extends Sort>(list: Named<S>): S | null => names.reduce<S | null>((had, name) => had ?? read(list, name), null);
  const luck = createRng(seed).fork('sort', b.id).next();
  switch (b.kind) {
    case 'parking':
      return 'decks';
    case 'public':
      if (word) return by(FAITHS) ?? word;
      return by(PUBLIC) ?? (inside.some((p) => p.trade === 'police') ? 'civic' : size < 60 ? 'hall' : drawn<Sort>([['hall', 6], ['civic', 1], ['museum', size > 300 ? 1 : 0], ['sports', size > 500 ? 1 : 0]], luck));
    case 'station':
      return by(STATION) ?? (size <= METRO_TO || names.some((n) => n !== null && METRO.test(n)) ? 'metro' : 'rail');
    case 'industrial': {
      const said = by(INDUSTRIAL);
      if (said) return said;
      // Of industry the map marks only who mends cars.
      if (inside.some((p) => p.kind === 'industrial')) return 'workshop';
      const floors = b.floors.length;
      return drawn<Sort>(size < 260 && floors < 3 ? [['workshop', 5], ['warehouse', 3], ['factory', 2]] : size < 1000 ? [['factory', 5], ['warehouse', 4], ['workshop', floors < 3 ? 2 : 0]] : [['warehouse', 5], ['factory', 5], ['depot', floors < 2 && size < 6000 ? 1 : 0]], luck);
    }
    case 'misc': {
      const said = by(MISC);
      if (said) return said;
      if (inside.length > 0) return size > 90 ? 'shelter' : 'kiosk';
      if (size > 220) return 'shelter';
      if (housesBy(place, b) >= 3) return size < 11 ? 'shed' : drawn<Sort>([['garage', size > 13 ? 5 : 0], ['shed', 4]], luck);
      return size > 60 ? drawn<Sort>([['shelter', 3], ['garage', 3], ['plant', 2], ['shed', 2]], luck) : drawn<Sort>([['shed', 3], ['kiosk', 2], ['guard', 2], ['toilets', size > 9 ? 2 : 0], ['plant', 2], ['shelter', 1], ['garage', size > 14 ? 3 : 0]], luck);
    }
  }
}

/** Whether a building is a station of trains: not of buses or ships. No luck is asked for that. */
export function isRailway(place: Pick<PlaceFile, 'buildings' | 'points'>, building: number): boolean {
  if (place.buildings[building]?.kind !== 'station') return false;
  const sort = sortOf(place, building, 0);
  return sort !== 'bus' && sort !== 'ferry';
}
