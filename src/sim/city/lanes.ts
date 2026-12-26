import { drivesLeft } from '../../content/regions.ts';
import type { PlaceFile, Street } from '../place/shape.ts';

/**
 * The lanes of a road and the way that cars go in each. Nobody drives yet: the lines are painted by this, whoever is
 * parked at a kerb looks the right way, and cars that move will ask here.
 */
export interface Lane {
  /** Metres from the middle of the road, to the right of how its line goes. */
  off: number;
  /** With its line, or against it. */
  way: 1 | -1;
  wide: number;
}

/** Metres that a lane has at least, and what of the road's width may be missing from the last one. */
const [NARROW, SPARE] = [3.3, 0.4];
/** No road has more to one side than this: what is wider is a square, or two roads drawn as one. */
const MOST = 4;

const fits = (width: number): number => Math.min(MOST, Math.max(1, Math.floor((width + SPARE) / NARROW)));
/** How many lanes go each way. */
export const lanesEach = (s: Pick<Street, 'width' | 'oneWay'>): number => fits(s.oneWay === 0 ? s.width / 2 : s.width);

export function lanesOf(place: Pick<PlaceFile, 'centre'>, s: Pick<Street, 'width' | 'oneWay'>): Lane[] {
  const each = lanesEach(s);
  if (s.oneWay !== 0) {
    const [way, wide] = [s.oneWay, s.width / each];
    return Array.from({ length: each }, (_, i) => ({ off: (i + 0.5) * wide - s.width / 2, way, wide }));
  }
  const wide = s.width / 2 / each;
  const right = drivesLeft(place.centre) ? -1 : 1;
  return ([1, -1] as const).flatMap((way) => Array.from({ length: each }, (_, i): Lane => ({ off: (i + 0.5) * wide * right * way, way, wide })));
}

/** The way that cars go at a kerb: 1 with the line of the road, where the side is 1 to the right of it and -1 to the left. */
export function wayAt(place: Pick<PlaceFile, 'centre'>, s: Pick<Street, 'oneWay'>, side: 1 | -1): 1 | -1 {
  if (s.oneWay !== 0) return s.oneWay;
  return drivesLeft(place.centre) === (side === -1) ? 1 : -1;
}
