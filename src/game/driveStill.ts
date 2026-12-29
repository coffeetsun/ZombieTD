import { CAR } from '../content/trains.ts';
import { type VehicleKind } from '../content/vehicles.ts';
import { driving } from '../ui/driving.ts';
import { useMenu } from '../ui/useMenu.ts';
import { inCar } from '../sim/city/trains.ts';
import { isFree } from '../sim/city/walk.ts';
import type { Vehicle } from '../sim/vehicle/fleet.ts';
import { isVehicleKind } from '../sim/vehicle/fleet.ts';
import type { World } from './play.ts';
import { motorMenu } from './sayings.ts';
import type { Shot } from './shotMode.ts';

/** What is ridden and driven, to look at: somebody before the nearest vehicle of a kind, in it, and on their way. */

/** The nearest vehicle of a kind to somebody, or of any kind of car for `car`. */
export function nearestOf(world: World, kind: string): Vehicle | null {
  const { x, z } = world.walk.at();
  const { fleet } = world.motoring;
  const fits = (v: Vehicle): boolean => (kind === 'car' ? v.facts.is === 'car' : kind === 'taxi' ? v.taxi : isVehicleKind(kind) && v.kind === (kind as VehicleKind));
  const [best] = fleet.all.filter((v) => fits(v) && !v.at.inside).map((v) => ({ v, far: Math.hypot(v.at.x - x, v.at.z - z) })).sort((a, b) => a.far - b.far);
  return best?.v ?? null;
}

/** So many seconds with these hands at the wheel. */
export function drives(world: World, hands: { wheel: number; pedal: number }, seconds: number): void {
  for (let i = 0; i < seconds * 60 && world.motoring.aboard(); i++) world.frame(1 / 60, { dx: 0, dz: 0 }, true, hands);
}

/** Puts a vehicle where somebody stands, looking so far round, and them in it. */
export function boardHere(world: World, v: Vehicle, turn: number, runs: boolean): void {
  const { x, z, level } = world.walk.at();
  const { fleet } = world.motoring;
  fleet.take(v);
  fleet.change(v, { locked: false, battery: true, flat: 0, fuel: Math.max(v.facts.tank * 0.6, fleet.stateOf(v).fuel) });
  fleet.moves(v, { x, z, turn, level });
  world.motoring.board(v, { runs });
}

/** Puts them at the controls of the nearest train that can go somewhere. False where there is none. */
export function inCab(world: World): boolean {
  const { railway } = world.rails;
  const at = world.walk.at();
  const cabs = railway.trains.flatMap((t) => ([1, -1] as const).flatMap((way) => {
    const car = way > 0 ? t.cars.at(-1) : t.cars[0];
    if (!car || !railway.ahead(t, way)) return [];
    const spots = [0.6, 0.4, 0.8, 0.2, 0].flatMap((u) => [0, 0.2, -0.2, 0.4, -0.4].map((v) => inCar(car, way * (CAR.cab + u), v)));
    const spot = spots.find(([x, z]) => isFree(world.motoring.fleet.ground.map, x, z, 0.3, 1));
    return spot ? [{ x: spot[0], z: spot[1], hx: car.dx * way, hz: car.dz * way, far: Math.hypot(spot[0] - at.x, spot[1] - at.z) }] : [];
  })).sort((a, b) => a.far - b.far);
  const [best] = cabs;
  if (!best) return false;
  world.walk.ride({ x: best.x, z: best.z, level: 1 }, { x: best.hx, z: best.hz });
  world.frame(0, { dx: 0, dz: 0 }, true);
  return true;
}

export function showVehicles(world: World, shot: Shot): void {
  const { vehicle } = shot;
  if (!vehicle) return;
  if (vehicle.kind === 'train') {
    if (!inCab(world)) return;
    if (vehicle.go > 0) world.rails.start();
    for (let i = 0; i < Math.max(1.5, vehicle.go) * 30; i++) world.frame(1 / 30, { dx: 0, dz: 0 }, true);
    return world.frame(0, { dx: 0, dz: 0 }, true);
  }
  const v = nearestOf(world, vehicle.kind);
  if (!v) return;
  const { motoring } = world;
  // As it was left after a crash.
  const { damage, panes } = vehicle;
  if (damage > 0 || panes > 0) motoring.fleet.change(v, { ...(damage > 0 ? { engine: 1 - damage } : {}), ...(panes > 0 ? { glass: panes } : {}) });
  if (vehicle.ride) {
    if (vehicle.turn !== null) boardHere(world, v, vehicle.turn, vehicle.runs);
    else motoring.board(v, { runs: vehicle.runs });
    if (vehicle.go > 0) drives(world, { wheel: vehicle.wheel, pedal: 1 }, vehicle.go);
  } else {
    // Before it, as after a tap on it.
    const stand = motoring.standFor(v, world.walk.at());
    if (stand) world.walk.put({ ...stand, level: v.at.level });
    motoring.go(v, false);
    for (let i = 0; i < 90 && (i < 45 || (!motoring.before() && !motoring.aboard())); i++) world.frame(1 / 30, { dx: 0, dz: 0 }, true);
  }
  world.frame(0, { dx: 0, dz: 0 }, true);
}

/** The board and the pedals in a still, and what can be done. */
export function driveScreen(world: World, all: boolean): HTMLElement[] {
  const nothing = (): void => undefined;
  const dash = world.motoring.dash();
  const board = driving({ engine: nothing, out: nothing, horn: nothing, more: nothing });
  board.show(dash && { ...dash, more: all });
  const menu = useMenu(nothing);
  menu.show(motorMenu(world.motoring, world.rails, world.living, all));
  return [board.element, menu.element];
}
