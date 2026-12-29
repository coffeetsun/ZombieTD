import { type Left, LEFT_AT_HOME, LEFT_IN, LEFT_IN_CAR, LEFT_IN_STREET, MOST_ON_FLOOR } from '../../content/aftermath.ts';
import { pieceOf } from '../../content/furniture.ts';
import { holdOf } from '../../content/holds.ts';
import type { Story } from '../../content/outbreak.ts';
import { CAR } from '../../content/trains.ts';
import { GLASS } from '../../content/wounds.ts';
import { contains } from '../../core/poly.ts';
import { createRng, hash32, type Rng } from '../../core/rng.ts';
import type { Frame } from '../building/frame.ts';
import type { Placed } from '../building/furnish.ts';
import { homesOf } from '../building/home.ts';
import { hasHomes } from '../building/household.ts';
import type { FloorPlan, Room } from '../building/plan.ts';
import type { DoorStates, HungDoor, Stories } from '../building/shutting.ts';
import { inCar, type Train } from '../city/trains.ts';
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

/** The doors among these whose panes were beaten in. */
export const brokenPanes = (doors: readonly HungDoor[], states: Pick<DoorStates, 'isBroken'>): HungDoor[] => doors.filter((d) => holdOf(d.kind).glass === true && states.isBroken(d));

/** Metres that glass lies before a door that gave, and that one heap of it is wide. */
const [BEFORE, HEAP] = [0.5, 0.95];
/** What lies on one side of a door whose pane gave: all along it. Side 1 is the one that its normal points to. */
export const shardsAt = (d: HungDoor, side: 1 | -1, y = 0): Placed[] =>
  Array.from({ length: Math.max(1, Math.round(d.width / HEAP)) }, (_, k, count = Math.max(1, Math.round(d.width / HEAP))) => {
    const along = ((k + 0.5) / count - 0.5) * d.width;
    const luck = hash32(d.name, k, side);
    return { piece: 'glass-strewn', x: d.x + d.nx * BEFORE * side - d.nz * along, z: d.z + d.nz * BEFORE * side + d.nx * along, y, turn: ((luck % 628) / 100), room: 0, finish: luck % pieceOf('glass-strewn').finishes.length };
  });

/** Whether glass lies where somebody stands. */
export const isOnGlass = (list: readonly Placed[], { x, z }: { x: number; z: number }): boolean => list.some((p) => p.piece === 'glass-strewn' && Math.hypot(p.x - x, p.z - z) < GLASS.lies);

/** Bags, cases and small things in the cars of a train, by what happened there: the same story that its doors have. Scenery, never kept, and on no walk map. */
export function leftInTrain(train: Train, seed: number, story: Story): Placed[] {
  const table = LEFT_IN_CAR[story];
  if (!table) return [];
  const luck = createRng(seed).fork('left in train', train.id);
  return train.cars.flatMap((car, nth) => {
    const own = luck.fork(nth);
    return Array.from({ length: own.int(table.few, table.many) }, (_, n): Placed => {
      const one = own.fork(n);
      const piece = one.pick(table.of);
      const along = (one.next() * 2 - 1) * (CAR.cab - 1.1);
      // Beside the benches: the middle of the aisle is for whoever walks through.
      const across = (one.next() < 0.5 ? -1 : 1) * (0.28 + one.next() * (CAR.within - CAR.seat - 0.4));
      const [x, z] = inCar(car, along, across);
      return { piece, x, z, y: car.y + along * car.rise, turn: one.next() * Math.PI * 2, room: 0, finish: one.int(0, pieceOf(piece).finishes.length - 1) };
    });
  });
}
