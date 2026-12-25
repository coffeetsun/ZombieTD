import { createRng } from '../../core/rng.ts';
import type { Frame } from './frame.ts';

export type HotelStyle = 'plain' | 'business' | 'grand';
export interface HotelKind {
  kind: 'guesthouse' | 'hotel';
  /** One for the whole house: all its rooms belong together, and two hotels differ. */
  style: HotelStyle;
}

/** Square metres of a floor and how many floors a guesthouse has at most. */
const [SMALL, FEW] = [250, 5];

export function hotelOf({ storeys, id }: Pick<Frame, 'storeys' | 'id'>, seed: number): HotelKind {
  const above = storeys.filter((s) => s.floor >= 0);
  const kind = above.length <= FEW && Math.max(...above.map((s) => s.area)) < SMALL ? 'guesthouse' : 'hotel';
  const luck = createRng(seed).fork('hotel', id).next();
  const style = kind === 'guesthouse' ? (luck < 0.75 ? 'plain' : 'business') : above.length >= 12 ? (luck < 0.5 ? 'grand' : 'business') : luck < 0.3 ? 'plain' : luck < 0.7 ? 'business' : 'grand';
  return { kind, style };
}

/** The floor of a tall hotel where nobody sleeps, and what it is for. Null for one without. */
export function leisureOf({ storeys, id }: Pick<Frame, 'storeys' | 'id'>, seed: number): { floor: number; use: 'pool' | 'training' | 'meetings' } | null {
  if (storeys.filter((s) => s.floor > 0).length < 7) return null;
  const luck = createRng(seed).fork('leisure', id);
  return { floor: luck.int(1, 2), use: luck.pick(['pool', 'training', 'meetings', 'pool'] as const) };
}
