import { BOX_LOCKS, type BoxKind } from '../../content/locks.ts';
import { createRng } from '../../core/rng.ts';
import type { Container } from './contents.ts';

/**
 * Which cupboards, lockers and safes are locked when somebody comes to them first, from the seed and what the thing is.
 * Whoever has looked into one has it open from then on: a container that a save knows is not locked.
 */
export function boxLock(c: Pick<Container, 'place' | 'key' | 'piece'>, seed: number): BoxKind | null {
  const own = BOX_LOCKS.find(([is]) => is.test(c.piece));
  if (!own) return null;
  const [, kind, often] = own;
  return createRng(seed).fork('box lock', c.place, c.key).next() < often ? kind : null;
}
