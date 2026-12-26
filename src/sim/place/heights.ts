import { KIND_TABLE, type Kind } from '../../content/kinds.ts';
import type { Rng } from '../../core/rng.ts';
import { type Draft, ENOUGH_NEIGHBOURS, NEIGHBOURHOOD } from './draft.ts';
import type { Guess } from './guess.ts';
import { createNear, median } from './near.ts';
import type { Building } from './shape.ts';

const SHOP_FLOOR = 4.5;
/** A floor is never squeezed below this to make room for a shop under it. */
const LOWEST_FLOOR = 2.4;
const SHOPS_BELOW: ReadonlySet<Kind> = new Set(['flats', 'office', 'hotel']);

const cents = (metres: number): number => Math.round(metres * 100);

/** Whole centimetres, so that the floors add up to the height. */
function split(height: number, count: number, ground: number | null): number[] {
  const whole = cents(height);
  if (ground !== null && count > 1 && (height - ground) / (count - 1) >= LOWEST_FLOOR) {
    return [ground, ...split((whole - cents(ground)) / 100, count - 1, null)];
  }
  const each = Math.floor(whole / count);
  const over = whole - each * count;
  return Array.from({ length: count }, (_, i) => (each + (i < over ? 1 : 0)) / 100);
}

export interface Standing {
  height: number;
  heightFrom: Building['heightFrom'];
  floors: number[];
}

/** The height of a shop floor at the bottom, for the kinds that have one under them. */
const groundOf = (d: Draft, kind: Kind): number | null =>
  SHOPS_BELOW.has(kind) && d.shops.some((s) => s.facts.cls === 'shop') ? SHOP_FLOOR : null;

const heightOf = (count: number, storey: number, ground: number | null): number => (ground ?? storey) + (count - 1) * storey;

/** How many floors of the kind come nearest to a height. */
function floorsIn(height: number, kind: Kind, ground: number | null): number {
  const { storey, tallRoom } = KIND_TABLE[kind];
  if (tallRoom) return 1;
  return ground === null ? Math.max(1, Math.round(height / storey)) : 1 + Math.max(0, Math.round((height - ground) / storey));
}

/** Metres that no floor is higher or lower than, whatever the map says: a tower with one floor was only never counted. */
const [LOFTY, LOW_FLOOR, HIGHEST_HALL] = [8.5, 2.2, 45];
/** Whether the map's floors and its height can both be true. */
const agree = (height: number, floors: number, tallRoom: boolean): boolean => height / floors <= (tallRoom ? HIGHEST_HALL : LOFTY) && height / floors >= LOW_FLOOR;

/** What the map says about height, turned into floors. Null when it says nothing. `careful` is the second way of making a place. */
function known(d: Draft, kind: Kind, careful: boolean): Standing | null {
  const { storey, tallRoom } = KIND_TABLE[kind];
  const ground = groundOf(d, kind);
  if (d.realHeight !== undefined) {
    const said = d.realFloors !== undefined && (!careful || agree(d.realHeight, d.realFloors, tallRoom)) ? d.realFloors : null;
    const count = said ?? (careful && d.realHeight > HIGHEST_HALL ? Math.max(1, Math.round(d.realHeight / storey)) : floorsIn(d.realHeight, kind, ground));
    return { height: cents(d.realHeight) / 100, heightFrom: 'real', floors: split(d.realHeight, count, ground) };
  }
  if (d.realFloors !== undefined) {
    const height = heightOf(d.realFloors, storey, ground);
    return { height: cents(height) / 100, heightFrom: 'floors', floors: split(height, d.realFloors, ground) };
  }
  return null;
}

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

export interface Neighbour {
  area: number;
  height: number;
}

/** A guess is never taller than this many times the building is wide. */
const SLENDEREST = 4;

/** The middle height of these neighbours, nudged by footprint: a large one in a tall district is tall. */
export function fromNeighbours(area: number, neighbours: readonly Neighbour[]): number | null {
  if (neighbours.length < ENOUGH_NEIGHBOURS) return null;
  const usual = median(neighbours.map((n) => n.area));
  const height = median(neighbours.map((n) => n.height)) * clamp(Math.sqrt(area / usual), 0.6, 1.8);
  return Math.min(height, SLENDEREST * Math.sqrt(area));
}

/** No guess gives these more floors: in the country, and in a dense town. */
const MOST_FLOORS: Readonly<Partial<Record<Kind, readonly [number, number]>>> = { house: [2, 3], shop: [2, 4], food: [2, 4], school: [2, 4], police_fire: [2, 3], hospital: [3, 6], mall: [3, 6], hotel: [3, 9], misc: [1, 1], office: [3, 9] };
/** The share of the ground that is built on from which a town is dense. */
const DENSE = 0.25;

/** Metres: what stands in a park, and how much floors differ from house to house. */
const [LOW_FROM, LOW_TO] = [2.8, 4.4];
const [LESS, MORE] = [0.93, 0.15];

/** Heights and floors for every building, in order. Every draft must have its kind. With `guess` what nobody knows goes by how close buildings stand. */
export function standAll(drafts: readonly Draft[], rng: Rng, guess?: Guess): Standing[] {
  const near = createNear<Neighbour & { kind: Kind }>(NEIGHBOURHOOD);
  const kindOf = (d: Draft): Kind => d.kind ?? 'misc';
  const first = drafts.map((d) => {
    const standing = known(d, kindOf(d), guess !== undefined);
    if (standing) near.add({ area: d.area, height: standing.height, kind: kindOf(d) }, d.x, d.z);
    return standing;
  });
  return drafts.map((d, i) => {
    const standing = first[i];
    if (standing) return standing;
    const kind = kindOf(d);
    const { storey, defaultHeight, tallRoom } = KIND_TABLE[kind];
    if (guess && d.low) {
      const height = cents(LOW_FROM + (LOW_TO - LOW_FROM) * rng.fork('height', d.id).next()) / 100;
      return { height, heightFrom: 'guessed', floors: [height] };
    }
    const alike = near.within(d.x, d.z, NEIGHBOURHOOD).filter((n) => n.kind === kind);
    if (guess && !tallRoom && fromNeighbours(d.area, alike) === null) {
      const each = cents(storey * (LESS + MORE * rng.fork('storey', d.id).next())) / 100;
      const ground = groundOf(d, kind);
      const count = Math.min(guess.floors(d), MOST_FLOORS[kind]?.[guess.cover(d) < DENSE ? 0 : 1] ?? 99);
      const height = cents(heightOf(count, each, ground)) / 100;
      return { height, heightFrom: 'guessed', floors: split(height, count, ground) };
    }
    const wanted = (fromNeighbours(d.area, alike) ?? defaultHeight) * (0.85 + 0.3 * rng.fork('height', d.id).next());
    const ground = groundOf(d, kind);
    const count = floorsIn(wanted, kind, ground);
    const height = cents(tallRoom ? Math.max(storey / 1.5, Math.round(wanted * 2) / 2) : heightOf(count, storey, ground)) / 100;
    return { height, heightFrom: 'guessed', floors: split(height, count, ground) };
  });
}
