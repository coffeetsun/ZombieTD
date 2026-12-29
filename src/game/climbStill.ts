import { longOf, onClimb } from '../sim/climb/climb.ts';
import type { Rig } from '../sim/climb/ways.ts';
import type { PaneDoor } from '../sim/climb/windows.ts';
import { someOf } from '../sim/things/stack.ts';
import type { Before, How } from './climber.ts';
import type { World } from './play.ts';
import type { Shot } from './shotMode.ts';

/** Climbing to look at: panes as they stand, somebody in one, on a ladder, on a rope, over a fence or up on a roof. */

function goes(world: World, seconds: number): void {
  for (let i = 0; i < seconds * 30; i++) world.frame(1 / 30, { dx: 0, dz: 0 }, true);
}

/** A pane as it was opened, broken, laid over or latched, out of nowhere. */
export function setPane(world: World, pane: PaneDoor, to: 'open' | 'broken' | 'padded' | 'shut' | 'latched'): void {
  const { doors } = world.outbreak();
  if (to === 'open') (doors.unlock(pane), doors.set(pane, true));
  else if (to === 'shut' || to === 'latched') {
    doors.unlock(pane);
    doors.set(pane, false);
    if (to === 'latched') doors.lock(pane);
  } else doors.force(pane, true);
  if (to === 'padded') world.climber.pad(pane.name);
}

/** The panes of the floor that they are on, or of the ground floors around, the nearest first. */
export function panesNear(world: World): PaneDoor[] {
  const at = world.walk.at();
  return world.insides.floors().filter((f) => (at.inside ? f.building === at.inside.building && f.floor === at.inside.floor : f.floor === 0)).flatMap((f) => [...f.panes]).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z));
}

/** Stands them before something, with its menu open. */
function before(world: World, what: Before): void {
  world.climber.go(what, false);
  world.walk.find();
  goes(world, 6);
  if (!world.climber.before()) world.climber.face(what);
}

/** Does one thing after another at once, as somebody would with time. */
export function climbDoes(world: World, how: How, what?: 'ladder' | 'rope'): void {
  world.climber.does({ how, ...(what ? { what } : {}) });
  for (let i = 0; i < 900 && world.living.doing(); i++) world.frame(1 / 30, { dx: 0, dz: 0 }, true);
}

const onRig = (world: World, rig: Rig, share: number): void => {
  world.climber.face(null);
  world.walk.put(onClimb(rig.climb, longOf(rig.climb) * share));
  goes(world, 0.2);
};

/** What the address of a still asks for of climbing. */
export function showClimb(world: World, shot: Shot): void {
  if (shot.glass !== null && !shot.climb) {
    for (const pane of panesNear(world).slice(0, 12)) if (pane.opens && !pane.barred) setPane(world, pane, shot.glass);
    return world.frame(0, { dx: 0, dz: 0 }, true);
  }
  if (!shot.climb) return;
  const { climber } = world;
  const at = world.walk.at();
  if (shot.climb === 'over') {
    goes(world, 0.2);
    const what = climber.near();
    if (what?.is === 'low') world.walk.put(onClimb(what.climb, longOf(what.climb) * shot.share));
    return goes(world, 0.1);
  }
  if (shot.climb === 'pane') {
    const pane = panesNear(world).find((p) => p.opens && !p.barred);
    if (!pane) return;
    if (shot.glass !== null) setPane(world, pane, shot.glass);
    before(world, { is: 'pane', pane, within: at.inside != null });
    if (shot.share <= 0) return;
    climbDoes(world, 'through');
    const { air } = world.walk.at();
    for (let i = 0; i < 400 && !world.walk.at().air?.climb; i++) world.frame(1 / 30, { dx: 0, dz: 0 }, true);
    const own = (air ?? world.walk.at().air)?.climb;
    if (own) world.walk.put(onClimb(own, longOf(own) * shot.share));
    return goes(world, 0.05);
  }
  if (shot.climb === 'ladder' || shot.climb === 'roof') {
    world.things.moves.receive(someOf('ladder', 1));
    goes(world, 3);
    const what = climber.near();
    if (what?.is !== 'wall') return;
    climber.face(what);
    if (shot.share < 0) return goes(world, 0.2);
    climbDoes(world, 'ladder');
    const [rig] = climber.rigs();
    if (!rig) return;
    const top = rig.climb.ends[1];
    if (shot.climb === 'roof' && top) {
      climber.face(null);
      world.walk.put(top);
      return goes(world, 0.5);
    }
    return void (shot.share > 0 && onRig(world, rig, shot.share));
  }
  for (let n = 0; n < 3; n++) world.things.moves.receive(someOf('rope', 1));
  const here = climber.near();
  if (here?.is === 'balcony') {
    climber.face(here);
    if (shot.share < 0) return;
    climbDoes(world, 'rope');
    const [rig] = climber.rigs();
    return void (rig && shot.share > 0 && onRig(world, rig, shot.share));
  }
  for (const pane of panesNear(world)) {
    if (!pane.opens || pane.barred) continue;
    setPane(world, pane, 'open');
    before(world, { is: 'pane', pane, within: true });
    if (!climber.offers().some((o) => o.how === 'rope' && !o.no)) continue;
    if (shot.share < 0) return;
    climbDoes(world, 'rope');
    const [rig] = climber.rigs();
    if (rig && shot.share > 0) onRig(world, rig, shot.share);
    return;
  }
}
