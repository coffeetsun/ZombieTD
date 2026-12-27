import type { Use } from '../../content/uses.ts';
import { tapAt, type Utilities } from './utilities.ts';

/** What was taken out of cisterns, boilers and tanks once nothing ran into them any more: millilitres, by floor and by the piece. */
export type Drawn = Record<string, Record<string, number>>;
export interface Source {
  /** Millilitres that it gives, without end while the mains run. */
  ml: number;
  /** It is not safe to drink as it is. */
  bad: boolean;
  /** For the words: what one sees there. */
  is: 'clean' | 'brown' | 'tank' | 'dry' | 'pond';
}

export const POND: Source = { ml: Infinity, bad: true, is: 'pond' };

/** What a piece that has to do with water gives at a minute. */
export function sourceOf(use: Extract<Use, { does: 'water' }>, { place, key }: { place: string; key: string }, drawn: Drawn, utilities: Utilities, minute: number): Source {
  const tap = tapAt(utilities, minute);
  const runs = tap !== 'dry';
  if (runs) return { ml: Infinity, bad: use.dirty || tap === 'brown', is: use.dirty ? 'tank' : tap };
  const left = use.tank * 1000 - (drawn[place]?.[key] ?? 0);
  return left < 50 ? { ml: 0, bad: use.dirty, is: 'dry' } : { ml: left, bad: use.dirty, is: 'tank' };
}

/** The same after so much was taken. While the mains run a cistern fills again. */
export function drawnFrom(drawn: Drawn, { place, key }: { place: string; key: string }, ml: number, utilities: Utilities, minute: number): Drawn {
  if (tapAt(utilities, minute) !== 'dry' || !(ml > 0)) return drawn;
  return { ...drawn, [place]: { ...drawn[place], [key]: Math.round((drawn[place]?.[key] ?? 0) + ml) } };
}
