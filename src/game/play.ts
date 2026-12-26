import { Vector3 } from 'three';
import { S } from '../content/strings/zh.ts';
import { fill } from '../core/fill.ts';
import { contains } from '../core/poly.ts';
import { createRng } from '../core/rng.ts';
import { runAll } from '../core/steps.ts';
import { buildCity, type City } from '../render/city/build.ts';
import { followStep, INDOORS, zoomStep } from '../render/follow.ts';
import { InsideView } from '../render/inside/build.ts';
import type { Orbit } from '../render/orbit.ts';
import { createPerson, indoorLight, personLight, type PersonView } from '../render/person.ts';
import type { Quality } from '../render/quality.ts';
import { spread } from '../render/spread.ts';
import type { Stage } from '../render/stage.ts';
import { createPathMark } from '../render/pathMark.ts';
import { Lying, type LyingOn } from '../render/lying.ts';
import { type DoorsRule, outsideOf } from '../sim/building/doors.ts';
import { footOf, headOf, heightIn } from '../sim/building/house.ts';
import { freeIn } from '../sim/building/floorWalk.ts';
import { inLift, type Meant, pickAlong } from '../sim/building/pickInside.ts';
import type { Spot } from '../sim/city/levels.ts';
import { doorFinder, type Path } from '../sim/city/path.ts';
import { doorFor, pick } from '../sim/city/pick.ts';
import { propSteps } from '../sim/city/props.ts';
import type { Look } from '../sim/person/look.ts';
import type { PlaceFile } from '../sim/place/shape.ts';
import type { Clock } from '../sim/world/clock.ts';
import { floorName } from '../sim/building/stored.ts';
import { FLOOR } from '../sim/city/mesh.ts';
import { type Carry, startingCarry } from '../sim/things/carry.ts';
import { STREET } from '../sim/things/contents.ts';
import type { Kept, Pile } from '../sim/things/stuff.ts';
import type { Save } from '../sim/save/shape.ts';
import type { Hold } from '../sim/save/store.ts';
import { showAreaMap } from '../ui/areaMap.ts';
import { hoursSince, remindNow } from '../sim/save/backup.ts';
import { toFile } from '../sim/save/file.ts';
import { backupNote } from '../ui/backupNote.ts';
import { button, h } from '../ui/dom.ts';
import { saveFile } from '../ui/handOver.ts';
import { notify } from '../ui/notice.ts';
import { makePerson } from '../ui/makePerson.ts';
import { liftPanel } from '../ui/liftPanel.ts';
import { lookPanel } from '../ui/lookPanel.ts';
import { qualityButton } from '../ui/quality.ts';
import { attachStick, steer, type Stick } from '../ui/stick.ts';
import { attachTaps } from '../ui/tap.ts';
import { searchRing } from '../ui/searchRing.ts';
import { inWords, type ThingsPanel, thingsPanel } from '../ui/thingsPanel.ts';
import { createInsides, type Insides, type Visited } from './insides.ts';
import { type Calls, createCars, createRide, type Ride } from './lift.ts';
import { createPlayClock } from './playClock.ts';
import type { SaveStore } from './saves.ts';
import { createSqueezer } from './squeeze.ts';
import { createKeeper } from './keeper.ts';
import { createThings, DECK, type Things } from './things.ts';
import { createWalk, LONGEST, type Walk } from './walker.ts';
import { createWorldTime, type WorldTime } from './worldTime.ts';

/** The camera as the rest of the game holds it. */
export interface View {
  orbit(): Orbit;
  setOrbit(orbit: Orbit): void;
}

/** Somebody this near to a door goes in when its building is tapped. */
const AT_DOOR = 2.5;

/** A place standing in 3D with the person in it. */
export interface World {
  city: City;
  walk: Walk;
  time: WorldTime;
  insides: Insides;
  things: Things;
  /** What lies around where somebody points: from -1 to 1 across the screen, and from the bottom up. */
  liesAt(right: number, up: number): readonly Pile[];
  /** Goes to the nearest thing that can be searched or picked up. */
  reach(): void;
  /** Where on the screen a spot is, from -1 to 1, or null behind the camera. */
  onScreen(at: { x: number; y: number; z: number }): { right: number; up: number } | null;
  /** Puts the person into a building at once, near a spot of a floor or in the middle of it. False when there is no such floor. */
  enter(building: number, floor: number, near?: { x: number; z: number }): boolean;
  /** The lift that the person stands in, with the floors it goes to. Null elsewhere, while they walk and while it goes. */
  lift(): { floors: number[]; floor: number } | null;
  /** Where the car is that they ride in, and which way it goes. Null while nobody rides. */
  rides(): { at: number; way: -1 | 0 | 1 } | null;
  /** Rides the lift they are in to another floor of it. */
  ride(floor: number): void;
  /** Sends the person into a building, to a spot of one of its floors, by the way they would take. */
  sendInto(building: number, floor: number, x: number, z: number): void;
  /** The floor that is looked at, or null outside. */
  floor(): number | null;
  /** Floors that are on the screen or kept ready for it. */
  drawnFloors(): number;
  /** When the drawn pictures of things that lie about are there. */
  readonly pictures: Promise<void>;
  /** Sends the person to a spot, or to the main door of the building there. */
  sendTo(x: number, z: number, level?: 0 | 1, run?: boolean): void;
  /** Sends them to what is seen at a place on the screen: from -1 to 1 across it, and from the bottom up. */
  sendToSeen(right: number, up: number, run: boolean): void;
  /** The person looks like this from now on. */
  setLook(look: Look): void;
  /** One frame: the clock goes on, the person walks, the camera follows, the city keeps up. */
  /** With `sure` all insides that are needed are made at once, for pictures that must not depend on the machine. */
  frame(dt: number, way: { dx: number; dz: number }, sure?: boolean): void;
  dispose(): void;
}

export async function openWorld(
  stage: Stage,
  view: View,
  { place, look, start, quality, seed, clock, visited, doorsRule, carry, kept, onShort = () => undefined, onPicked = () => undefined, onOpened = () => undefined, onLooks = () => undefined }: { place: PlaceFile; carry?: Carry; kept?: Kept; doorsRule?: DoorsRule; look: Look; start: Spot; visited?: Visited; quality: Quality; seed: number; clock: Clock; onShort?: () => void; onPicked?: (pile: Pile, taken: number) => void; onOpened?: (found: ReturnType<Things['open']>) => void; onLooks?: (look: Look) => void },
  onProgress: (share: number) => void,
): Promise<World> {
  const { props, map, doors, cars: bays } = await spread(propSteps(place, seed, doorsRule), (done, total) => onProgress((0.5 * done) / Math.max(1, total)));
  const insides = createInsides(place, map, doors, seed, visited);
  if (start.inside) insides.settle(start);
  const walk: Walk = createWalk(map, sound(start, insides), undefined, insides, () => things.burden());
  const city = await buildCity(stage.scene, place, quality, (done, total) => onProgress(0.5 + (0.5 * done) / total), { seed, props, doors, cars: bays });
  let person: PersonView = createPerson(stage.scene, look);
  const redraw = (next: Look): void => {
    person.dispose();
    person = createPerson(stage.scene, next);
  };
  const lying = new Lying(stage.scene);
  const mark = createPathMark(stage.scene);
  const rooms = new InsideView(stage.scene, city);
  const doorAt = doorFinder(place, doors);
  const height = (s: Spot): number => heightIn(insides, s);
  const standing = (): { x: number; z: number; y: number } => ({ x: walk.at().x, z: walk.at().z, y: height(walk.at()) });
  /** Under a block that stands open somebody is still outdoors, as far as the camera goes. */
  const isIndoors = ({ x, z, inside }: Spot): boolean => inside != null && !(inside.floor === 0 && !inside.stair && insides.under(x, z) === inside.building);
  /** The floor that is looked at from a spot, or null outside. */
  const floorOf = (s: Spot): number | null => (s.inside ? (insides.house(s.inside.building)?.looksAt(s) ?? s.inside.floor) : null);
  const things: Things = createThings({
    place, seed, outside: map, props, insides, walk: () => walk, floorOf,
    start: { carry: carry ?? startingCarry(look), look, kept },
    on: {
      short: onShort,
      picked: onPicked,
      opened: onOpened,
      looks(next) {
        redraw(next);
        onLooks(next);
      },
    },
  });
  /** What lies on the floors that are seen just now. */
  const showLying = (floor: number | null, light: readonly [number, number, number]): void => {
    const at = walk.at();
    const on: LyingOn[] = [];
    let name = `${things.stuff.version}`;
    const add = (where: string, y: LyingOn['y']): void => {
      const piles = things.stuff.lying(where);
      if (piles.length === 0) return;
      on.push({ piles, y });
      name += ` ${where}`;
    };
    for (const f of insides.floors()) {
      const own = at.inside?.building === f.building;
      if (own ? f.floor !== floor : f.floor !== 0 || (at.inside && floor !== 0)) continue;
      const house = insides.house(f.building);
      if (house) add(floorName(house.frame.id, f.floor), () => f.base + FLOOR);
    }
    if (floor === null || floor === 0) {
      add(STREET, (p) => heightIn(insides, { x: p.x, z: p.z, level: 0 }));
      add(DECK, (p) => heightIn(insides, { x: p.x, z: p.z, level: 1 }));
    }
    lying.setLight(light);
    lying.update(on, name, at);
  };
  view.setOrbit({ ...view.orbit(), target: standing() });
  const time = createWorldTime(clock, seed);
  /** How far the camera was before they went in, and where it is on its way to. */
  let [outdoors, goal, wasIn] = [null as number | null, null as number | null, isIndoors(walk.at())];
  const zoom = (dt: number): void => {
    const isIn = isIndoors(walk.at());
    const { distance } = view.orbit();
    if (isIn !== wasIn && dt > 0) {
      if (isIn) [outdoors, goal] = distance > INDOORS ? [distance, INDOORS] : [null, null];
      // Back to where it was, unless the player chose another distance meanwhile.
      else [outdoors, goal] = [null, outdoors !== null && Math.abs(distance - INDOORS) < 0.5 ? outdoors : null];
    }
    wasIn = isIn;
    if (goal === null) return;
    const next = zoomStep(distance, goal, dt);
    goal = next.goal;
    view.setOrbit({ ...view.orbit(), distance: next.distance });
  };
  /** Metres from the middle of a lift at which its car is called. */
  const CALLED = 5.5;
  let riding: (Ride & { core: number }) | null = null;
  const cars = createCars(seed);
  /** The lifts whose doors somebody is near: their cars come. */
  const calling = ({ x, z, inside }: Spot): Calls | null => {
    const house = inside && !inside.stair ? insides.house(inside.building) : undefined;
    if (!house || !inside) return null;
    const calls = house.frame.cores.filter((c) => {
      const [lx, lz] = inLift(c);
      return c.lift !== 0 && c.from <= inside.floor && c.to >= inside.floor && Math.hypot(lx - x, lz - z) < CALLED;
    });
    return { building: inside.building, floor: inside.floor, calls: calls.map((c) => ({ core: c.id, from: c.from, to: c.to })) };
  };
  const carAt = (building: number, core: number) => {
    const c = insides.house(building)?.frame.cores.find((o) => o.id === core);
    return cars.at(building, core, c?.from ?? 0, c?.to ?? 0);
  };
  const go = (ride: Ride, dt: number): void => {
    const at = walk.at();
    if (!at.inside) return void (riding = null);
    if (ride.step(dt)) walk.put({ ...at, inside: { ...at.inside, floor: ride.to, stair: null } });
    // The doors stay shut until there is something behind them.
    else if (ride.done() && insides.floors().some((f) => f.building === at.inside?.building && f.floor === ride.to)) riding = null;
  };
  const liftHere = () => {
    const at = walk.at();
    return at.inside ? (insides.house(at.inside.building)?.liftAt(at) ?? null) : null;
  };
  const frame = (dt: number, way: { dx: number; dz: number }, settle = false, sure = settle): void => {
    time.step(dt);
    const { minute, sky } = time.shown();
    city.setSky(sky, minute);
    const light = walk.at().inside ? indoorLight(personLight(sky), city.night()) : personLight(sky);
    person.setLight(light, walk.at().inside ? 0 : city.night());
    if (riding) go(riding, dt);
    else walk.step(dt, way);
    things.step(dt);
    const rider = walk.at().inside;
    cars.step(settle ? 1e6 : Math.min(dt, LONGEST), calling(walk.at()), riding && rider ? { building: rider.building, core: riding.core, at: riding.at() } : null);
    if (sure) insides.settle(walk.at());
    else insides.update(walk.at());
    zoom(Math.min(dt, LONGEST));
    const [spot, at, floor] = [walk.at(), standing(), floorOf(walk.at())];
    view.setOrbit(followStep(view.orbit(), at, Math.min(dt, LONGEST)));
    person.place(at, walk.heading(), walk.speed(), dt, view.orbit());
    const path = walk.path();
    // Only as far as it can be seen: the rest is on other floors.
    const atStreet = (p: Spot, on: number | null): boolean => !p.inside || (on === 0 && !isIndoors(p));
    const hidden = path?.points.findIndex((p) => floorOf(p) !== floor && !((floor === 0 || floor === null) && atStreet(p, floorOf(p)))) ?? -1;
    mark.show(path ? (hidden < 0 ? path.points : path.points.slice(0, hidden)) : null, path?.reached ?? true, height);
    mark.update(dt, view.orbit().distance);
    rooms.update(insides.floors(), stage.camera.position, { ...at, inside: spot.inside && floor !== null ? { building: spot.inside.building, floor } : null }, settle ? Infinity : dt, { car: carAt, riding: riding?.core ?? null });
    city.update(stage.camera, at, settle ? Infinity : dt);
    showLying(floor, light as readonly [number, number, number]);
  };
  const lineAt = (right: number, up: number) => ({ from: { ...stage.camera.position }, to: new Vector3(right, up, 0.5).unproject(stage.camera) });
  const found = ({ reached }: Path): void => {
    if (!reached) onShort();
  };
  /** The way to what somebody inside pointed at. */
  const goTo = (meant: Meant, building: number, floor: number, run: boolean): void => {
    const on = (f: number, [x, z]: readonly [number, number]): Spot => ({ x, z, level: 0, inside: { building, floor: f, stair: null } });
    if (meant.kind === 'door') return walk.send({ ...outsideOf(meant.door), level: 0 }, { run, found });
    const target = meant.kind === 'floor' ? on(floor, [meant.x, meant.z]) : meant.kind === 'lift' ? on(floor, inLift(meant.core)) : meant.up ? on(floor + 1, headOf(meant.core)) : on(floor - 1, footOf(meant.core));
    walk.send(target, { run, found });
  };
  frame(0, { dx: 0, dz: 0 }, true);
  return {
    city,
    walk,
    time,
    insides,
    things,
    liesAt(right, up) {
      const line = lineAt(right, up);
      const here = walk.at();
      const [house, floor] = [here.inside && insides.house(here.inside.building), floorOf(here)];
      const shown = house && floor !== null ? rooms.shownOn(house.frame.building, floor) : null;
      const along = house && floor !== null ? pickAlong(house, floor, line, shown ? (c) => shown.stair(c.id) : undefined) : null;
      const spot = along?.meant.kind === 'floor' ? along.meant : here.inside ? null : pick(place, map, line, city.topOf, insides.isOpen);
      if (!spot) return [];
      const where = house && floor !== null ? floorName(house.frame.id, floor) : 'level' in spot && spot.level === 1 ? DECK : STREET;
      return things.stuff.lying(where).filter((p) => Math.hypot(p.x - spot.x, p.z - spot.z) < 0.6);
    },
    reach() {
      if (riding) return;
      const next = things.nearest();
      if (next) things.go(next, false);
    },
    onScreen({ x, y, z }) {
      const at = new Vector3(x, y, z).project(stage.camera);
      return at.z > 1 ? null : { right: at.x, up: at.y };
    },
    floor: () => floorOf(walk.at()),
    drawnFloors: () => rooms.stats().floors,
    pictures: lying.ready,
    enter(building, floor, near) {
      if (!place.buildings[building]) return false;
      const house = runAll(insides.houseSteps(building));
      const plan = house?.floor(floor);
      const walkable = house?.mapOf({ building, floor, stair: null });
      if (!house || !plan || !walkable) return false;
      const spot = freeIn(plan, walkable, near);
      walk.put({ ...spot, level: 0, inside: { building, floor, stair: null } });
      view.setOrbit({ ...view.orbit(), target: standing() });
      frame(0, { dx: 0, dz: 0 }, true);
      return true;
    },
    lift() {
      const core = riding || walk.busy() ? null : liftHere();
      return core && { floors: Array.from({ length: core.to - core.from + 1 }, (_, i) => core.from + i), floor: walk.at().inside?.floor ?? 0 };
    },
    rides: () => {
      const { inside } = walk.at();
      return riding && inside ? carAt(inside.building, riding.core) : null;
    },
    ride(floor) {
      const [core, at] = [liftHere(), walk.at()];
      if (riding || !core || !at.inside || floor === at.inside.floor || floor < core.from || floor > core.to) return;
      walk.put(at);
      riding = { ...createRide(at.inside.floor, floor), core: core.id };
    },
    sendInto(building, floor, x, z) {
      things.stop();
      walk.send({ x, z, level: 0, inside: { building, floor, stair: null } }, { found });
    },
    sendTo(x, z, level = 0, run = false) {
      things.stop();
      walk.send({ x, z, level }, { doorAt, found, run });
    },
    sendToSeen(right, up, run) {
      if (riding) return;
      things.stop();
      const line = lineAt(right, up);
      const here = walk.at();
      const [house, floor] = [here.inside && insides.house(here.inside.building), floorOf(here)];
      const shown = house && floor !== null ? rooms.shownOn(house.frame.building, floor) : null;
      const along = house && floor !== null ? pickAlong(house, floor, line, shown ? (c) => shown.stair(c.id) : undefined) : null;
      const thing = things.pointed(line, shown, floor, along);
      if (thing) return things.go(thing, run);
      if (house && floor !== null && along) return goTo(along.meant, house.frame.building, floor, run);
      const hit = pick(place, map, line, city.topOf, insides.isOpen);
      const far = Math.hypot(line.to.x - line.from.x, line.to.z - line.from.z) || 1e-9;
      const car = things.carAt(line, Math.hypot(hit.x - line.from.x, hit.z - line.from.z) / far);
      if (car) return things.go(car, run);
      const pile = here.inside || hit.building !== null ? null : things.pileOutside(hit);
      if (pile) return things.go(pile, run);
      const door = hit.building === null ? null : doorFor(doors, hit.building, hit, here);
      if (!door) return walk.send(hit, { run, found });
      const own = house?.frame.building === door.building;
      // Below the floor they are on there is the rest of the same building: nothing to walk to.
      if (own) return;
      const from = outsideOf(door);
      const going = walk.path()?.door;
      const enter = !here.inside && (Math.hypot(here.x - from.x, here.z - from.z) < AT_DOOR || (going?.building === door.building && !run));
      const plan = enter ? insides.house(door.building)?.known(0) : undefined;
      const room = city.topOf(door.building) < 3 && plan?.rooms.some((r) => contains([r.ring, ...r.holes], hit.x, hit.z));
      walk.send(room ? { x: hit.x, z: hit.z, level: 0, inside: { building: door.building, floor: 0, stair: null } } : hit, { run, door, enter, found });
    },
    setLook(next) {
      things.moves.setLook(next);
      redraw(things.moves.look);
      frame(0, { dx: 0, dz: 0 });
    },
    frame: (dt, way, sure) => frame(dt, way, false, sure),
    dispose() {
      mark.dispose();
      lying.dispose();
      rooms.dispose();
      person.dispose();
      city.dispose();
    },
  };
}

export interface PlayDeps {
  stage: Stage;
  view: View;
  canvas: HTMLElement;
  ui: HTMLElement;
  store: SaveStore;
  save: Save;
  /** This tab has the save to itself, until it is let go or another tab takes it. */
  hold: Hold;
  quality: Quality;
  /** The player chose another level. */
  setQuality(quality: Quality): void;
  /** Tells the camera which touches are not its own. */
  setStick(stick: Stick | null): void;
  /** Tells tests and the curious what is there. */
  setWorld(world: World | null): void;
  /** Back to the title, which says why when there is a reason. Everything of this game is gone by then. */
  leave(note?: string): void;
}

/** The same spot, or right outside when there is no such floor or stair in that building. */
function sound(start: Spot, insides: Insides): Spot {
  const { x, z, inside } = start;
  if (!inside) return start;
  const house = insides.house(inside.building);
  const there = house?.storey(inside.floor) && (!inside.stair || house.frame.cores[inside.stair.core]);
  if (!there) return { x, z, level: 0 };
  // Something may stand there that was not there when the game was saved.
  const [plan, map] = inside.stair ? [undefined, null] : [house?.known(inside.floor), house?.mapOf(inside) ?? null];
  return plan && map ? { ...start, ...freeIn(plan, map, start) } : start;
}

/** Where the save says that the person is. One in a building that is not there any more is right outside. */
export function startOf({ player }: Pick<Save, 'player'>, place: PlaceFile): Spot {
  const { x, z, floor, stair } = player;
  // Outside, floor 1 is the deck of a bridge.
  if (player.building === null) return { x, z, level: floor === 1 ? 1 : 0 };
  const building = place.buildings.findIndex((b) => b.id === player.building);
  return building < 0 ? { x, z, level: 0 } : { x, z, level: 0, inside: { building, floor, stair } };
}

/** The same the other way round. */
export const playerAt = ({ x, z, level, inside }: Spot, place: PlaceFile): Save['player'] =>
  inside ? { x, z, floor: inside.floor, building: place.buildings[inside.building]?.id ?? null, stair: inside.stair } : { x, z, floor: level, building: null, stair: null };

/** The game itself: the player's own place, or the grey scene for saves from before there were places. */
export async function startPlay(deps: PlayDeps): Promise<void> {
  const { stage, view, canvas, ui, store, save, hold } = deps;
  const { place } = save;
  let world: World | null = null;
  let look: Look = save.person;
  /** What lies before them and what they carry, while it is on the screen. */
  let panel: ThingsPanel | null = null;
  let { backup } = save;
  if (place) {
    const line = h('p', '');
    const tell = (share: number): void => void (line.textContent = fill(S.building, { percent: Math.floor(share * 100) }));
    tell(0);
    // Nothing is drawn meanwhile: all the time goes to the work.
    stage.stop();
    ui.replaceChildren(h('div', 'building', line));
    try {
      world = await openWorld(stage, view, { place, look, start: startOf(save, place), doorsRule: save.doorsRule, visited: { floors: save.floors, stairs: save.stairs }, quality: deps.quality, seed: save.seed, clock: save.clock, carry: save.carry, kept: { opened: save.opened, lying: save.lying }, onShort: () => notify(S.cannotReach),
        onPicked: (pile, taken) => notify(taken === 0 ? S.noRoom : taken < pile.n ? fill(S.someLeft, { n: taken }) : fill(S.picked, { what: inWords({ ...pile, n: taken }) })),
        onOpened: (found) => (found ? showThings() : shutThings()),
        onLooks: (next) => void (look = next) }, tell);
    } catch {
      notify(S.buildFailed);
      hold.release();
      deps.leave();
      return;
    }
  }

  const clock = createPlayClock(save.playedSeconds, performance.now());
  /** Once another tab has the save, or the game is left, nothing more is written. */
  let left = false;
  /** The game as it is at this moment. */
  const asItIs = (): Save => {
    const at = world?.walk.at();
    const player = at && place ? playerAt(at, place) : save.player;
    return { ...save, ...world?.insides.visited(), ...world?.things.kept(), person: look, backup, player, clock: world ? { ...world.time.clock() } : save.clock, playedSeconds: clock.seconds(performance.now()) };
  };
  const write = async (): Promise<void> => {
    if (left) return;
    const kept = await store.write(asItIs(), Date.now());
    // Without storage the title already says that nothing is kept.
    // By the time a slow write comes back there may be another game.
    if (kept.ok || !store.usable || left) return;
    if (kept.error === 'changed-elsewhere') lost();
    else notify(S.notSaved);
  };
  /** Floors that are new and cupboards that were changed: both are worth keeping soon. */
  const steppedOn = (): number => (world?.insides.steppedOn() ?? 0) + (world?.things.stuff.changes ?? 0);
  const { keep, tick } = createKeeper(write, clock.seconds(performance.now()), steppedOn());
  const onVisibility = (): void => {
    if (document.visibilityState === 'visible') return clock.resume(performance.now());
    clock.pause(performance.now());
    void keep();
  };
  // Not every way of closing the page hides it first.
  const onPageHide = (): void => void keep();
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onPageHide);

  /** Closes the screen that lies over the game, when there is one. */
  let over: (() => void) | null = null;
  /** The screen of things: with what was searched before them, or with only the floor. The world goes on behind it. */
  function showThings(): void {
    if (!world || left) return;
    shutPanel();
    const { moves } = world.things;
    panel = thingsPanel(moves, { close: shutThings, say: notify });
    ui.append(panel.element);
  }
  function shutPanel(): void {
    panel?.stop();
    panel?.element.remove();
    panel = null;
  }
  function shutThings(): void {
    shutPanel();
    world?.things.stop();
  }
  /** Play stops, and the game stands still. */
  const halt = (): void => {
    shutThings();
    window.removeEventListener('keydown', onKey);
    over?.();
    back.disabled = true;
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onPageHide);
    stage.onFrame(null);
    stick?.remove();
    noTaps?.();
    deps.setStick(null);
  };
  const leave = (note?: string): void => {
    if (left) return;
    left = true;
    deps.setWorld(null);
    world?.dispose();
    hold.release();
    deps.leave(note);
  };
  /** Another tab goes on with this save. */
  const lost = (): void => {
    if (left) return;
    halt();
    leave(S.takenOver);
  };
  const back = button(S.backToTitle, () => {
    halt();
    void keep().then(() => leave());
  });
  // The map covers the whole screen, so the 3D picture behind it rests.
  const openMap =
    place &&
    button(S.areaMap, () => {
      stage.stop();
      const closed = (): void => {
        over = null;
        stage.start();
      };
      over = showAreaMap(ui, place, world?.walk.at() ?? save.player, { close: closed, walk: (x, z) => world?.sendTo(x, z) });
    });
  const level =
    world &&
    qualityButton(deps.quality, (quality) => {
      world?.city.setQuality(quality);
      deps.setQuality(quality);
    });
  // Until there are mirrors and wardrobes. The person stands behind the screen, and the picture rests.
  const openMaker =
    world &&
    button(S.appearance, () => {
      stage.stop();
      const shut = (): void => {
        over = null;
        maker.stop();
        maker.element.remove();
        stage.start();
      };
      const maker = makePerson(look, createRng(clock.seconds(performance.now()) * 1000).fork('person', save.seed), {
        note: S.personInPlay,
        clothes: false,
        back: shut,
        done(next) {
          world?.setLook(next);
          look = world?.things.moves.look ?? next;
          shut();
          void keep();
        },
      });
      maker.element.classList.add('over');
      ui.append(maker.element);
      maker.start();
      over = shut;
    });
  /** Closes what is open, or shows what they carry. */
  const toggleBag = (): void => {
    const was = panel !== null;
    shutThings();
    if (was) return;
    // One stands still to look into a bag: whoever was on their way anywhere stops.
    if (world?.walk.busy()) world.walk.put(world.walk.at());
    showThings();
  };
  const openBag = world && button(S.bag, toggleBag);
  /** On a PC: E searches what is nearest, B or I opens the bag, Escape closes it. */
  const onKey = (e: KeyboardEvent): void => {
    if (over || !world || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' && panel) shutThings();
    else if (e.code === 'KeyB' || e.code === 'KeyI') toggleBag();
    else if (e.code === 'KeyE') panel ? shutThings() : world.reach();
  };
  window.addEventListener('keydown', onKey);
  const time = world?.time;
  const sky = time && lookPanel(time.override(), () => time.shown().minute / 60, (choice) => time.show(choice));
  ui.replaceChildren(h('div', 'hud', back, openMap, openBag, level, sky?.toggle ?? null, openMaker));
  if (sky) ui.append(sky.panel);
  /** How long was played when the file was made that the player may take. */
  let madeAt = 0;
  const note =
    place &&
    backupNote({
      // Of the game itself, not of what is stored: a file matters most when the device keeps nothing any more.
      async file() {
        const now = asItIs();
        madeAt = now.playedSeconds;
        return saveFile(await toFile(now, createSqueezer()), { name: now.name, day: now.clock.day });
      },
      given() {
        backup = { ...backup, at: madeAt };
        void keep();
      },
      never() {
        backup = { ...backup, remind: false };
        void keep();
      },
    });
  if (note) ui.append(note.element);
  let lastSeen = save.playedSeconds;
  const lift = world && liftPanel((floor) => world?.ride(floor));
  if (lift) ui.append(lift.element);

  const stick = world && attachStick(canvas, ui);
  const across = (x: number): number => (x / canvas.clientWidth) * 2 - 1;
  const upward = (y: number): number => 1 - (y / canvas.clientHeight) * 2;
  const ring = searchRing();
  ui.append(ring.element);
  const noTaps = world && attachTaps(canvas, (x, y, double) => world?.sendToSeen(across(x), upward(y), double), true, (x, y) => {
    // A hold says what lies there.
    const piles = world?.liesAt(across(x), upward(y)) ?? [];
    if (piles.length > 0) notify(piles.map(inWords).join('、'));
  });
  deps.setStick(stick);
  deps.setWorld(world);
  if (world && stick) {
    const { frame } = world;
    stage.onFrame((dt) => {
      frame(dt, steer(stick.read(), view.orbit().yaw));
      lift?.show(world?.lift() ?? null, world?.rides() ?? null);
      // Whoever walks on has closed their bag.
      if (panel && (world?.walk.speed() ?? 0) > 0.1) shutThings();
      const searched = world?.things.search() ?? null;
      const seen = searched && world?.onScreen(searched.top);
      ring.show(searched && seen ? { share: searched.share, x: ((seen.right + 1) / 2) * canvas.clientWidth, y: ((1 - seen.up) / 2) * canvas.clientHeight } : null);
      const seconds = clock.seconds(performance.now());
      tick(seconds, steppedOn());
      if (remindNow(backup, lastSeen, seconds)) note?.show(hoursSince(backup, seconds));
      lastSeen = seconds;
    });
  }
  stage.start();
  hold.onAsked(keep);
  hold.onLost(lost);
}
