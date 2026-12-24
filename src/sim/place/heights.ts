import { KIND_TABLE, type Kind } from '../../content/kinds.ts';
import type { Rng } from '../../core/rng.ts';
import { type Draft, ENOUGH_NEIGHBOURS, NEIGHBOURHOOD } from './draft.ts';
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

/** What the map says about height, turned into floors. Null when it says nothing. */
function known(d: Draft, kind: Kind): Standing | null {
  const { storey } = KIND_TABLE[kind];
  const ground = groundOf(d, kind);
  if (d.realHeight !== undefined) {
    const count = d.realFloors ?? floorsIn(d.realHeight, kind, ground);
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

/** Heights and floors for every building, in order. Every draft must have its kind. */
export function standAll(drafts: readonly Draft[], rng: Rng): Standing[] {
  const near = createNear<Neighbour & { kind: Kind }>(NEIGHBOURHOOD);
  const kindOf = (d: Draft): Kind => d.kind ?? 'misc';
  const first = drafts.map((d) => {
    const standing = known(d, kindOf(d));
    if (standing) near.add({ area: d.area, height: standing.height, kind: kindOf(d) }, d.x, d.z);
    return standing;
  });
  return drafts.map((d, i) => {
    const standing = first[i];
    if (standing) return standing;
    const kind = kindOf(d);
    const { storey, defaultHeight, tallRoom } = KIND_TABLE[kind];
    const alike = near.within(d.x, d.z, NEIGHBOURHOOD).filter((n) => n.kind === kind);
    const wanted = (fromNeighbours(d.area, alike) ?? defaultHeight) * (0.85 + 0.3 * rng.fork('height', d.id).next());
    const ground = groundOf(d, kind);
    const count = floorsIn(wanted, kind, ground);
    const height = cents(tallRoom ? Math.max(storey / 1.5, Math.round(wanted * 2) / 2) : heightOf(count, storey, ground)) / 100;
    return { height, heightFrom: 'guessed', floors: split(height, count, ground) };
  });
}
