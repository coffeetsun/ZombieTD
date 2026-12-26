import type { Who } from '../patterns/kit.ts';
import type { ThingId } from '../things.ts';

/** One line of a pool: how often it is drawn beside the others, how many there are then, and for whom only. */
export interface Lot {
  id: ThingId;
  often: number;
  from: number;
  to: number;
  who?: Who;
}

/** Writes a pool as `thing often from-to`, with commas in between. `@old` behind it: only where such people live. */
export function pool(text: string): readonly Lot[] {
  return text.split(',').map((line) => {
    const [id, often, many = '1', who] = line.trim().split(/\s+/) as [ThingId, string, string?, string?];
    const [from, to = from] = many.split('-').map(Number) as [number, number?];
    return { id, often: Number(often), from, to, ...(who ? { who: who.slice(1) as Who } : {}) };
  });
}

/** So many draws from a pool. */
export interface Draws<P extends string = string> {
  pool: P;
  from: number;
  to: number;
  /** More people have more of it. */
  heads?: boolean;
}

/** What a container is filled with. */
export interface Fill<P extends string = string> {
  draws: readonly Draws<P>[];
  /** What is there only now and then: the share of such containers that have one. */
  rare?: readonly (readonly [id: ThingId, share: number])[];
  /** The share of them that have nothing in them. */
  empty?: number;
  /** So many times as much of each as the pool says: racks to the roof. */
  times?: number;
}

/** `pantry 1-4 + dishes 1-2`: draws from several pools. A star at the end says that more people have more of it. */
export function draws<P extends string>(text: string): Draws<P>[] {
  return text.split('+').map((part) => {
    const [name, many = '1'] = part.trim().split(/\s+/) as [string, string?];
    const heads = many.endsWith('*');
    const [from, to = from] = many.replace('*', '').split('-').map(Number) as [number, number?];
    return { pool: name as P, from, to, ...(heads ? { heads } : {}) };
  });
}
