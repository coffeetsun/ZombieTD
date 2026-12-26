import { MAKES, type Makes, STORES, type Stores } from '../../content/works.ts';
import { createRng } from '../../core/rng.ts';
import type { Frame } from './frame.ts';

/** What is stored in a warehouse and made in a factory: from who rents a part of it, else from the seed. */
export interface Works {
  stores: Stores;
  makes: Makes;
  /** Whether a farm keeps animals or grows plants under glass. */
  farm: 'barn' | 'glasshouse';
  /** What a depot sends out. */
  drives: 'lorry' | 'bus';
}

export function worksOf(frame: Pick<Frame, 'id' | 'tenants'>, seed: number): Works {
  const luck = createRng(seed).fork('works', frame.id);
  return { stores: luck.pick(STORES), makes: luck.pick(MAKES), farm: luck.next() < 0.5 ? 'barn' : 'glasshouse', drives: luck.next() < 0.7 ? 'lorry' : 'bus' };
}
