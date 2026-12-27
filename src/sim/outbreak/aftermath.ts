import { type Left, LEFT_AT_HOME, LEFT_IN, LEFT_IN_STREET, MOST_ON_FLOOR } from '../../content/aftermath.ts';
import { pieceOf } from '../../content/furniture.ts';
import { contains } from '../../core/poly.ts';
import { createRng, type Rng } from '../../core/rng.ts';
import type { Frame } from '../building/frame.ts';
import type { Placed } from '../building/furnish.ts';
import { homesOf } from '../building/home.ts';
import { hasHomes } from '../building/household.ts';
import type { FloorPlan, Room } from '../building/plan.ts';
import type { Stories } from '../building/shutting.ts';
import { CAR } from '../../content/trains.ts';
import type { PieceId } from '../../content/furniture.ts';
import type { Train } from '../city/trains.ts';
import { isFree, type WalkMap } from '../city/walk.ts';
import { stretchName } from './gather.ts';
import type { Spread } from './spread.ts';

/**
 * What lies about since it began: dark stains, chairs that fell, what somebody dropped. It follows from what happened
 * there and the seed, is never kept, and grows with the numbers: what lies there once stays where it is. Nothing of it
 * is in anybody's way.
 */

/** Rooms that nobody was in, or that are all stairs. */
const NOBODYS: ReadonlySet<string> = new Set(['lift', 'stairs', 'stair', 'shaft', 'void']);
const TRIES = 9;
/** Metres of floor for each time that the most of a thing may lie in a room. */
const ROOMY = 60;

/** Lays one piece on free ground that `spot` finds. It asks for nothing else that lies there: or one more thing would move all others. */
function lay(piece: Left['piece'], room: number, luck: Rng, out: Placed[], spot: () => { x: number; z: number } | null): void {
  const { finishes } = pieceOf(piece);
  const [turn, finish] = [luck.next() * Math.PI * 2, luck.int(0, finishes.length - 1)];
  for (let n = 0; n < TRIES; n++) {
    const at = spot();
    if (!at) continue;
    out.push({ piece, x: at.x, z: at.z, y: 0, turn, room, finish });
    return;
  }
}

/** What lies on one floor. `map` is its walk map with what stands there. */
export function leftOn(plan: FloorPlan, frame: Frame, map: WalkMap, stories: Stories, seed: number): Placed[] {
  const out: Placed[] = [];
  const luck = createRng(seed).fork('left lying', frame.id, plan.floor);
  const homes = hasHomes(plan, frame) ? homesOf(plan, frame) : [];
  const homeOf = new Map(homes.flatMap((h) => h.rooms.map((r) => [r, h.id] as const)));
  const spotIn = (room: Room, rng: Rng, clear: number) => {
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < room.ring.length; i += 2) [x0, z0, x1, z1] = [Math.min(x0, room.ring[i] as number), Math.min(z0, room.ring[i + 1] as number), Math.max(x1, room.ring[i] as number), Math.max(z1, room.ring[i + 1] as number)];
    return () => {
      const [x, z] = [x0 + (x1 - x0) * rng.next(), z0 + (z1 - z0) * rng.next()];
      return isFree(map, x, z, clear) && contains([room.ring, ...room.holes], x, z) ? { x, z } : null;
    };
  };
  for (const room of plan.rooms) {
    if (NOBODYS.has(room.use)) continue;
    const home = homeOf.get(room.id);
    const story = home === undefined ? stories.building : stories.home(home);
    for (const { piece, each, most } of (home === undefined ? undefined : LEFT_AT_HOME[story]) ?? LEFT_IN[story]) {
      const own = luck.fork(room.id, piece);
      const count = Math.min(Math.round(most * Math.max(1, room.area / ROOMY)), Math.floor((room.area / 10) * each + own.next()));
      const { size: [w, d], flat } = pieceOf(piece);
      for (let n = 0; n < count && out.length < MOST_ON_FLOOR; n++) {
        const one = own.fork(n);
        // Flat things may lie half under a table, but not in a wall.
        lay(piece, room.id, one, out, spotIn(room, one, flat && piece !== 'chair-fallen' ? 0.12 + Math.min(w, d) * 0.2 : 0.4));
      }
    }
  }
  return out;
}

/** What lies on one stretch of street. */
export function leftInStreet(spread: Spread, stretch: number, map: WalkMap): Placed[] {
  const s = spread.streets.stretches[stretch];
  const out: Placed[] = [];
  if (!s || s.half.length === 0 || spread.minute <= spread.began) return out;
  const node = spread.place.buildings.length + stretch;
  // Only what never goes down again: what lies there stays.
  const [hurt, ran] = [(spread.died[node] as number) + (spread.hit[node] as number), spread.left[node] as number];
  if (hurt + ran === 0) return out;
  const luck = createRng(spread.seed).fork('left in street', stretchName(s));
  for (const kind of LEFT_IN_STREET) {
    const own = luck.fork(kind.piece);
    const count = Math.min(kind.most, Math.floor(hurt * kind.hurt + ran * kind.ran + own.next() * 0.8));
    for (let n = 0; n < count; n++) {
      const one = own.fork(n);
      lay(kind.piece, 0, one, out, () => {
        const k = one.int(0, s.half.length - 1);
        const [a, r] = [one.next() * Math.PI * 2, one.next() * 1.2 * (s.half[k] as number)];
        const [x, z] = [(s.spots[k * 2] as number) + Math.cos(a) * r, (s.spots[k * 2 + 1] as number) + Math.sin(a) * r];
        return isFree(map, x, z, 0.35) ? { x, z } : null;
      });
    }
  }
  return out;
}

/** What commuters left behind in a train car: bags, cases, papers, cups and small lost things. */
const LEFT_IN_TRAIN: readonly PieceId[] = ['bag-lost', 'suitcase', 'shopping-lost', 'bag-lost', 'suitcase', 'papers-strewn', 'coffee-spilt', 'shoe-lost', 'cap-lost', 'phone-lost'];

/** Bags, cases and small things left inside the cars of a train: scenery only, never kept and on no walk map. */
export function leftInTrain(train: Train, seed: number): Placed[] {
  const out: Placed[] = [];
  const luck = createRng(seed).fork('left in train', train.id);
  for (const [ci, car] of train.cars.entries()) {
    const own = luck.fork(ci);
    const count = 2 + own.int(0, 3);
    for (let n = 0; n < count; n++) {
      const one = own.fork(n);
      const piece = LEFT_IN_TRAIN[one.int(0, LEFT_IN_TRAIN.length - 1)] as PieceId;
      const { finishes } = pieceOf(piece);
      const along = (one.next() * 2 - 1) * (CAR.cab - 1.1);
      // Keep items near the benches or along the edges of the aisle so the middle stays open visually.
      const side = one.next() < 0.5 ? -1 : 1;
      const across = side * (0.28 + one.next() * (CAR.within - CAR.seat - 0.15));
      const x = car.x + car.dx * along - car.dz * across;
      const z = car.z + car.dz * along + car.dx * across;
      const y = car.y + along * car.rise;
      const turn = one.next() * Math.PI * 2;
      const finish = one.int(0, finishes.length - 1);
      out.push({ piece, x, z, y, turn, room: 0, finish });
    }
  }
  return out;
}
