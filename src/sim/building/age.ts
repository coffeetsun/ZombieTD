import type { Kind } from '../../content/kinds.ts';
import type { StyleId } from '../../content/surfaces.ts';
import { centroid } from '../../core/poly.ts';
import { createRng } from '../../core/rng.ts';
import { styleOf } from '../city/facades.ts';
import type { Building, PlaceFile } from '../place/shape.ts';

/** How old a building is, as far as anybody can tell from its walls, its height and what stands around it. */
export interface Age {
  years: number;
  /** From 0 to 1: how far its walls are stained and its floors worn. New ones have none of it. */
  wear: number;
  era: 'old' | 'new';
}

/** Metres: what stands in one such square was mostly built in the same years. */
const QUARTER = 190;
/** Years that a wall adds or takes away. */
const WALLS: Partial<Record<StyleId, number>> = { 'flats-shophouse': 26, 'house-brick': 9, 'pencil-brick': 12, 'public-stone': 24, 'public-brick': 18, 'office-stone': 20, 'flats-slab': 6, 'office-glass': -16, 'mall-glass': -14, 'hotel-panel': -6, 'pencil-panel': -4 };
/** How much of its years a building shows: some are painted every spring, and some never were. */
const CARE: Record<Kind, number> = { flats: 1, house: 1, supermarket: 0.5, shop: 0.85, food: 0.85, mall: 0.35, hospital: 0.4, school: 0.75, office: 0.5, police_fire: 0.65, industrial: 1.15, hotel: 0.3, station: 0.75, public: 0.6, parking: 1.1, misc: 1.2 };
/** Until then nothing shows. */
const [FRESH, WORN_OUT, OLD] = [11, 70, 36];

export function ageOf(place: PlaceFile, building: number, seed: number): Age {
  const b = place.buildings[building] as Building;
  const { x, z } = centroid(b.rings[0] ?? []);
  const luck = createRng(seed);
  const quarter = luck.fork('quarter', Math.floor(x / QUARTER), Math.floor(z / QUARTER)).next();
  const own = luck.fork('age', b.id).next();
  // High ones are of our time.
  const tall = b.height > 90 ? -18 : b.height > 45 ? -8 : 0;
  const years = Math.max(1, Math.round(3 + 74 * (0.5 * quarter + 0.5 * own) ** 1.35 + (WALLS[styleOf(b, seed)] ?? 0) + tall));
  return { years, wear: years < FRESH ? 0 : Math.min(1, ((years - FRESH) / (WORN_OUT - FRESH)) * CARE[b.kind]), era: years >= OLD ? 'old' : 'new' };
}
