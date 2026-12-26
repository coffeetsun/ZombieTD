import type { Kind } from '../../content/kinds.ts';
import { buildingHint } from '../../content/overtureKinds.ts';
import { type Draft, ENOUGH_NEIGHBOURS, NEIGHBOURHOOD } from './draft.ts';
import { fromNeighbours, type Neighbour } from './heights.ts';
import type { Guess } from './guess.ts';
import { createNear } from './near.ts';
import type { Placed } from './placed.ts';

/** Metres to a floor when the kind is not known yet. */
const ANY_STOREY = 3.3;
const LOW = 3;
const MALL_AREA = 2000;
const MALL_SHOPS = 8;

/** Kinds that spread down a street. A hospital next door says nothing about this building. */
const SPREADS: ReadonlySet<Kind> = new Set(['flats', 'house', 'shop', 'office', 'industrial']);

/** From the shops and services inside, or null when they are too few to speak for the whole building. */
function fromShops(d: Draft, floors: number | null): Kind | null {
  const all = d.shops.length;
  if (all === 0) return null;
  const count = (test: (kind: Kind, cls: string) => boolean): number => d.shops.filter((s) => test(s.facts.kind, s.facts.cls)).length;
  const shops = count((_, cls) => cls === 'shop');
  if (d.area > MALL_AREA && shops >= MALL_SHOPS) return 'mall';
  const low = floors === null || floors <= LOW;
  // One café under twenty floors does not make them all a café.
  if (!low && all < (floors ?? 0) / 2) return null;
  if (low && count((kind) => kind === 'supermarket') > 0) return 'supermarket';
  if (count((kind) => kind === 'food') === all) return 'food';
  for (const kind of ['hospital', 'school', 'police_fire', 'hotel', 'station', 'public', 'office', 'industrial'] as const) {
    if (count((k) => k === kind) > all / 2) return kind;
  }
  return shops > 0 || count((kind) => kind === 'shop') > 0 ? 'shop' : null;
}

/** The map has no word for a police station: it only says that the building is public, and its points tell the rest. */
const VAGUE: ReadonlySet<string> = new Set(['', 'civic', 'public', 'government']);
const isStation = (d: Draft): boolean => VAGUE.has(d.cls ?? '') && d.subtype !== 'religious' && d.shops.filter((s) => s.facts.kind === 'police_fire').length > d.shops.length / 2;

function fromSize(area: number, floors: number | null): Kind {
  if (area < 20) return 'misc';
  if (floors !== null && floors > LOW) return 'flats';
  if (area < 250) return 'house';
  if (area > 3000 && (floors === null || floors < LOW)) return 'industrial';
  return floors === null || floors === LOW ? 'flats' : 'office';
}

/** Whether a building of this size could be of the kind its neighbours are. */
function fits(kind: Kind, area: number, floors: number | null): boolean {
  if (area < 20) return false;
  const low = floors === null || floors <= LOW;
  if (kind === 'house') return low && area < 400;
  if (kind === 'shop') return low && area < 2000;
  if (kind === 'industrial') return low && area >= 300;
  return area >= 80 && (floors === null || floors >= 2);
}

/**
 * Gives every draft its kind: from the map, else from the shops inside, else from its size and neighbours. With `guess`
 * what none of these say goes by how close buildings stand there. `placed` says what the land around tells, and is asked
 * before size and neighbours are.
 */
export function settleKinds(drafts: readonly Draft[], guess?: Guess, placed?: (d: Draft, floors: number | null) => Placed | null): void {
  const heights = createNear<Neighbour>(NEIGHBOURHOOD);
  for (const d of drafts) {
    const height = d.realHeight ?? (d.realFloors === undefined ? undefined : d.realFloors * ANY_STOREY);
    if (height !== undefined) heights.add({ area: d.area, height }, d.x, d.z);
  }
  /** Floors as far as they can be told before the kind is known. */
  const floorsOf = (d: Draft): number | null => {
    if (d.realFloors !== undefined) return d.realFloors;
    const height = d.realHeight ?? fromNeighbours(d.area, heights.within(d.x, d.z, NEIGHBOURHOOD));
    if (height === null) return guess ? guess.floors(d) : null;
    return Math.max(1, Math.round(height / ANY_STOREY));
  };
  /** Whether that comes from the map at all, of this building or of those around it. */
  const told = (d: Draft): boolean => d.realFloors !== undefined || d.realHeight !== undefined || fromNeighbours(d.area, heights.within(d.x, d.z, NEIGHBOURHOOD)) !== null;

  const settled = createNear<Kind>(NEIGHBOURHOOD);
  const open: { d: Draft; floors: number | null }[] = [];
  for (const d of drafts) {
    const hint = buildingHint(d.subtype, d.cls);
    const floors = floorsOf(d);
    if (hint === 'public' && isStation(d)) {
      d.kind = 'police_fire';
      d.kindFrom = 'shops';
    } else if (hint !== null && hint !== 'home' && hint !== 'trade') {
      d.kind = hint;
      d.kindFrom = 'data';
    } else if (hint === 'home') {
      d.kind = d.area < 250 && (floors === null || floors <= LOW) ? 'house' : 'flats';
      d.kindFrom = 'data';
    } else {
      const shops = fromShops(d, floors);
      if (shops !== null) {
        d.kind = shops;
        d.kindFrom = 'shops';
      } else if (hint === 'trade') {
        d.kind = d.cls !== 'retail' && floors !== null && floors > LOW ? 'office' : 'shop';
        d.kindFrom = 'data';
      } else {
        const by = placed?.(d, floors);
        if (!by) {
          open.push({ d, floors });
          continue;
        }
        d.kind = by.kind;
        d.kindFrom = 'guessed';
        if (by.sort) d.sort = by.sort;
        if (by.low) d.low = true;
        // A hut says nothing of its neighbours.
        if (by.kind === 'misc') continue;
      }
    }
    if (d.kind !== null) settled.add(d.kind, d.x, d.z);
  }

  for (const { d, floors } of open) {
    const around = settled.within(d.x, d.z, NEIGHBOURHOOD).filter((kind) => SPREADS.has(kind));
    const tally = new Map<Kind, number>();
    for (const kind of around) tally.set(kind, (tally.get(kind) ?? 0) + 1);
    const [common, times] = [...tally].reduce((a, b) => (b[1] > a[1] ? b : a), ['misc', 0] as [Kind, number]);
    const nudged = times >= ENOUGH_NEIGHBOURS && times * 2 >= around.length && fits(common, d.area, floors);
    d.kind = nudged ? common : guess && !told(d) ? guess.kind(d, floors) : fromSize(d.area, floors);
    d.kindFrom = 'guessed';
  }
}
