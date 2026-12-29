import { holdOf } from '../content/holds.ts';
import { BOX_BREAKS, LOCKS, type LockKind } from '../content/locks.ts';
import { isThing } from '../content/things.ts';
import { outsideOf } from '../sim/building/doors.ts';
import { isInside } from '../sim/building/locks.ts';
import type { HungDoor } from '../sim/building/shutting.ts';
import { someOf } from '../sim/things/stack.ts';
import type { World } from './play.ts';
import type { Shot } from './shotMode.ts';

/** Locks and clothes to look at: somebody before a door or a cupboard that is locked, at work on it, and what they have put on. */

const isLock = (name: string): name is LockKind => name in LOCKS && !(name in BOX_BREAKS);

/** So many seconds go by, and the camera comes after them. */
function goes(world: World, seconds: number): void {
  for (let i = 0; i < seconds * 30; i++) world.frame(1 / 30, { dx: 0, dz: 0 }, true);
}

/** Locks the nearest door with a leaf on the floor that they are on, or on the ground floor beside them, and stands them before it. */
export function lockNearest(world: World, lock: LockKind): HungDoor | null {
  if (!world.walk.at().inside) {
    // Nothing of a house is there until somebody is near its door.
    const { x, z } = world.walk.at();
    const [near] = [...world.insides.doorsNear(x, z, 30)].filter((d) => d.kind !== 'open' && d.kind !== 'ramp').sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    if (near) world.walk.put({ ...outsideOf(near), level: 0 });
    goes(world, 0.5);
  }
  const at = world.walk.at();
  const floors = world.insides.floors().filter((f) => (at.inside ? f.building === at.inside.building && f.floor === at.inside.floor : f.floor === 0));
  const [door] = floors.flatMap((f) => f.doors).filter((d) => holdOf(d.kind).blows > 0 && (at.inside ? d.outer === null : d.outer !== null)).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z));
  if (!door) return null;
  const own = { ...door, lock };
  const { doors } = world.outbreak();
  doors.set(own, false);
  doors.lock(own);
  // They stand on the side from which it does not open by hand: in the street, or before the room.
  const step = (way: 1 | -1) => ({ ...at, x: door.x + door.nx * way * 0.75, z: door.z + door.nz * way * 0.75 });
  const side = isInside(own, step(1)) ? -1 : 1;
  world.walk.put(step(side));
  world.walk.face({ x: -door.nx * side, z: -door.nz * side });
  world.smith.face({ door: own });
  return own;
}

/** Puts on what is named, out of nowhere. */
export function putOnAll(world: World, ids: readonly string[]): void {
  const { moves } = world.things;
  for (const id of ids) {
    if (!isThing(id)) continue;
    moves.receive(someOf(id, 1));
    for (const from of ['hands', 'pockets', 'back', 'shoulder', 'hand'] as const) {
      const { carry } = moves;
      const list = from === 'pockets' || from === 'hands' ? carry[from] : (carry[from]?.in ?? []);
      const at = list.findIndex((s) => s.id === id);
      if (at >= 0 && moves.putOn({ from, at })) break;
    }
  }
}

/** What the address of a still asks for of locks and clothes. */
export function showLocks(world: World, shot: Shot): void {
  if (shot.worn.length > 0) putOnAll(world, shot.worn);
  if (shot.lock === null) return void (shot.worn.length > 0 && world.frame(0, { dx: 0, dz: 0 }, true));
  if (isLock(shot.lock)) lockNearest(world, shot.lock);
  else {
    const box = world.things.settle(shot.lock, true);
    if (box) world.smith.face({ box });
  }
  goes(world, 2);
  if (shot.does === null) return;
  const [offer] = world.smith.offers().filter((o) => (shot.does === 'pick' ? o.how === 'pick' : shot.does === 'key' ? o.how === 'key' : o.how === 'pry' || o.how === 'blow' || o.how === 'body' || o.how === 'cut'));
  if (!offer) return;
  world.smith.does(offer.how);
  for (let i = 0; i < 900 && (world.living.doing()?.share ?? 1) < 0.55; i++) world.frame(1 / 30, { dx: 0, dz: 0 }, true);
}
