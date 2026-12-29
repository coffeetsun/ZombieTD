import { CAR_BODIES } from '../../content/props.ts';

/** The inside of a car, as far as it is seen through its panes: metres along it, up from the road, and from its middle. */
export interface Cabin {
  /** Where the glass begins at the front and ends at the back, both at the height of `waist`. */
  front: number;
  back: number;
  waist: number;
  high: number;
  half: number;
  /** Where whoever drives sits: along the car, how far from its middle, and the top of their head. */
  seat: { x: number; aside: number; top: number };
}

/** Metres from the foot of the windscreen back to whoever drives, from their head to the roof, and from the sill to the top of their head where the roof is high. Then how far to a side they sit, as a share of half of its width. */
export const CABIN = { behind: 0.98, under: 0.09, overSill: 0.62, aside: 0.44 } as const;

export function cabinOf({ long, wide, high, waist, hood, boot }: (typeof CAR_BODIES)[number]): Cabin {
  const [front, half] = [long / 2 - hood, wide / 2];
  return { front, back: boot - long / 2, waist, high, half, seat: { x: front - CABIN.behind, aside: half * CABIN.aside, top: Math.min(high - CABIN.under, waist + CABIN.overSill) } };
}

/** The four numbers that a corner has room for: two centimetre counts fit into one, because neither has a fraction. */
export const packedCabin = ({ front, back, waist, high, half }: Cabin): readonly [number, number, number, number] => [front, back, half, Math.round(high * 100) * 1000 + Math.round(waist * 100)];
