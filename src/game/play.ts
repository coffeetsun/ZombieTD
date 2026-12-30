import { Vector3 } from 'three';
import { S } from '../content/strings/zh.ts';
import { fill } from '../core/fill.ts';
import { contains } from '../core/poly.ts';
import { createRng } from '../core/rng.ts';
import { runAll } from '../core/steps.ts';
import { buildCity, type City } from '../render/city/build.ts';
import { followStep, INDOORS, zoomStep } from '../render/follow.ts';
import { InsideView } from '../render/inside/build.ts';
import type { FightPose } from '../art/person/fight.ts';
import type { Weapon } from '../content/weapons.ts';
import type { Orbit } from '../render/orbit.ts';
import { createPerson, dimmed, indoorLight, personLight, type PersonView } from '../render/person.ts';
import type { Quality } from '../render/quality.ts';
import { spread } from '../render/spread.ts';
import type { Stage } from '../render/stage.ts';
import { TurnedView } from '../render/turned.ts';
import { TrainsView } from '../render/trains.ts';
import { Litter } from '../render/litter.ts';
import { drivesLeft, regionOf } from '../content/regions.ts';
import { ClimbingView, type PaneShown } from '../render/climbing.ts';
import { LampSwitch, SWITCH_HIGH } from '../render/lampSwitch.ts';
import { createPathMark } from '../render/pathMark.ts';
import { Lying, type LyingOn } from '../render/lying.ts';
import { type DoorsRule, outsideOf } from '../sim/building/doors.ts';
import { type Core, isWell, serves } from '../sim/building/cores.ts';
import { footOf, headOf, heightIn, liftOn, offOf, outOfLift } from '../sim/building/house.ts';
import { freeIn } from '../sim/building/floorWalk.ts';
import { isInside } from '../sim/building/locks.ts';
import { toDoor, WITHIN } from '../sim/building/passing.ts';
import type { HungDoor } from '../sim/building/shutting.ts';
import { inLift, type Meant, pickAlong } from '../sim/building/pickInside.ts';
import type { Spot } from '../sim/city/levels.ts';
import type { Body, Someone } from '../sim/zombie/crowd.ts';
import { someoneAt } from '../sim/zombie/point.ts';
import { canHold } from '../sim/body/wounds.ts';
import type { Stack } from '../sim/things/stack.ts';
import { weaponOf } from '../sim/fight/blow.ts';
import { gunOf, isLoaded } from '../sim/fight/shot.ts';
import { Fight, type Told } from '../sim/fight/fight.ts';
import type { Cost } from '../content/gear.ts';
import { costOf, guardOf } from '../sim/things/guard.ts';
import { createFighting, type Fighting } from './fighting.ts';
import { doorFinder, type Path } from '../sim/city/path.ts';
import { doorFor, pick } from '../sim/city/pick.ts';
import { nearestFree } from '../sim/city/walk.ts';
import { propSteps } from '../sim/city/props.ts';
import { isOnPlatform } from '../sim/city/boarding.ts';
import type { Fallen } from '../sim/outbreak/dead.ts';
import { KnownHomes } from '../sim/outbreak/homes.ts';
import { packOutbreak, type Remembered, unpackOutbreak } from '../sim/outbreak/kept.ts';
import type { Death } from '../sim/body/body.ts';
import { diedFace, faceOfDead, shownFace } from '../sim/person/faceLook.ts';
import type { Look } from '../sim/person/look.ts';
import type { PlaceFile } from '../sim/place/shape.ts';
import type { Clock } from '../sim/world/clock.ts';
import { withoutPower } from '../sim/world/sun.ts';
import { hasPower, utilitiesOf } from '../sim/world/utilities.ts';
import { freshLiving, type Living as KeptLiving } from '../sim/save/living.ts';
import { waterBeside } from '../sim/world/ponds.ts';
import { floorName } from '../sim/building/stored.ts';
import { FLOOR } from '../sim/city/mesh.ts';
import { allOf, type Carry, startingCarry } from '../sim/things/carry.ts';
import { STREET } from '../sim/things/contents.ts';
import { ON_THE_DEAD } from '../sim/things/pockets.ts';
import { intoBox, throughWall } from '../sim/things/point.ts';
import type { Kept, Pile } from '../sim/things/stuff.ts';
import type { Save } from '../sim/save/shape.ts';
import type { Hold } from '../sim/save/store.ts';
import { actions } from '../ui/actions.ts';
import { showAreaMap } from '../ui/areaMap.ts';
import { HURRY, RATES, STRETCH } from '../content/time.ts';
import { LAMPS } from '../content/keeping.ts';
import { windowsOf } from '../sim/building/windows.ts';
import { hoursSince, remindNow } from '../sim/save/backup.ts';
import { toFile } from '../sim/save/file.ts';
import { morningOf } from '../sim/save/morning.ts';
import { backupNote } from '../ui/backupNote.ts';
import { button, h } from '../ui/dom.ts';
import { saveFile } from '../ui/handOver.ts';
import { notify } from '../ui/notice.ts';
import { makePerson } from '../ui/makePerson.ts';
import { liftPanel } from '../ui/liftPanel.ts';
import { lookPanel } from '../ui/lookPanel.ts';
import { qualityButton } from '../ui/quality.ts';
import { soundPanel, type SoundSetting } from '../ui/soundPanel.ts';
import type { SoundEngine } from '../render/sound/index.ts';
import { attachStick, steer, type Stick } from '../ui/stick.ts';
import { attachTaps } from '../ui/tap.ts';
import { searchRing } from '../ui/searchRing.ts';
import { inWords, type ThingsPanel, thingsPanel } from '../ui/thingsPanel.ts';
import { type BodyPanel, bodyPanel, breathShown, signs } from '../ui/bodyPanel.ts';
import { clockPanel } from '../ui/clockPanel.ts';
import { deathScreen, night } from '../ui/night.ts';
import { useMenu } from '../ui/useMenu.ts';
import { FEVER, type Place } from '../content/wounds.ts';
import { feltFever } from '../sim/body/wounds.ts';
import { heldSign, veil, woundSign } from '../ui/woundFigure.ts';
import { climbMenu, inSay, keyWords, knowsOf, lockMenu, menuOf, motorMenu, nearWord, newsText, pillsFor, woundLines } from './sayings.ts';
import { isFailing, tapAt } from '../sim/world/utilities.ts';
import { type Beside, isUnhung } from './doorways.ts';
import { createOutbreak, meanwhileOf, minutesOf, type Outbreak, outbreakSteps, wayTo } from './outbreak.ts';
import { createInsides, type Insides, type LiveFloor, type Visited } from './insides.ts';
import { type Calls, createCars, createRide, type Ride } from './lift.ts';
import { createPlayClock } from './playClock.ts';
import type { SaveStore } from './saves.ts';
import { createSqueezer } from './squeeze.ts';
import { createKeeper } from './keeper.ts';
import { type Climber, createClimber } from './climber.ts';
import { onClimb, onRoof } from '../sim/climb/climb.ts';
import { isOnRoof } from '../sim/climb/roofs.ts';
import { noRigs, type Rigs } from '../sim/climb/rigs.ts';
import { felt } from '../sim/things/carry.ts';
import { createLocksmith, type Locked, type Locksmith } from './locksmith.ts';
import type { LockKind } from '../content/locks.ts';
import { createLiving, type Living, type News, placeOn } from './living.ts';
import { createMishaps, type Mishaps } from './mishaps.ts';
import { createThings, DECK, type Parked, roofName, type Things } from './things.ts';
import type { Placed as Lies } from '../sim/building/furnish.ts';
import { createTrains, type Pointed, type Trains } from './trains.ts';
import { HEADLAMPS } from '../content/vehicles.ts';
import { createMotoring, type Motoring } from './motoring.ts';
import { createRails, type Rails } from './rails.ts';
import { Railway } from '../sim/vehicle/railway.ts';
import { Fleet, type KeptVehicles } from '../sim/vehicle/fleet.ts';
import { wheelSteps } from '../sim/vehicle/wheels.ts';
import { type Hands, NO_HANDS } from '../sim/vehicle/drive.ts';
import { storyOf } from '../sim/outbreak/story.ts';
import { shardsAt } from '../sim/outbreak/aftermath.ts';
import { VehiclesView } from '../render/vehicles.ts';
import { createChase } from '../render/chase.ts';
import { driving, handsOf } from '../ui/driving.ts';
import { createWalk, LONGEST, PERSON, type Walk } from './walker.ts';
import { createWorldSound, type WorldSoundState } from './sound.ts';
import { createWorldTime, type WorldTime } from './worldTime.ts';

/** The camera as the rest of the game holds it. */
export interface View {
  orbit(): Orbit;
  setOrbit(orbit: Orbit): void;
}

/** The share of their pace that somebody keeps who crouches. */
const CROUCHES = 0.5;
/** Seconds between two sounds of somebody who looks through a cupboard. */
const RUMMAGES = 1.2;
/** Below this share of their pace somebody hangs their head. */
const WORN = 0.86;
/** Metres along their way within which a shut door stops whoever goes at one of the turned: before a hand would push it open. */
const SHUT_AHEAD = 1.9;
/** Metres within which the key goes at the nearest. */
const NEAREST = 12;
/** Metres within which they stand on their guard before the one that they fight. */
const GUARDS = 4;
/** Metres over the ground at which the end of a rope hangs that no car goes under. */
const LOW_FOOT = 1.8;
/** Metres that the camera looks ahead for each metre a second. */
const AHEAD = 0.32;
/** Metres to a wall that somebody with a ladder means by a tap on it. */
const LADDER_AWAY = 40;
/** Somebody this near to a door goes in when its building is tapped. */
const AT_DOOR = 2.5;
/** So many cars are looked at in a frame for whether they are dented: all of a place in a second or two. */
const CARS_SEEN = 6;

/** A place standing in 3D with the person in it. */
export interface World {
  city: City;
  walk: Walk;
  time: WorldTime;
  insides: Insides;
  /** What became of the place, and those who turned near the person. */
  outbreak(): Outbreak;
  /** Begins it at another minute, counted from the first midnight, as if it had always been so: for looking around by hand. */
  beginAt(minute: number): void;
  /** So many hours later at once, as if they had gone by with nobody near: for looking around by hand. */
  later(hours: number): void;
  /** Who of them is on the screen, and how many figures are ready. */
  drawnOf(): ReturnType<TurnedView['stats']>;
  /** Whether the person crouches, and changing it. */
  crouched(): boolean;
  crouch(on: boolean): void;
  setQuality(quality: Quality): void;
  /** Whom they fight, and what they are doing about it. */
  fighting: Fighting;
  /** Sends them at one of the turned, or at nobody. */
  fight(target: Body | null, run?: boolean): void;
  /** Puts rounds into the gun in their hand, one after the other. */
  loadGun(): void;
  /** Sends them at the nearest that they can see, or lets go of the one that they fight. */
  fightNearest(): void;
  /** How many hold them just now, and how nearly they are free, from 0 to 1. Null for none. */
  held(): { by: number; share: number } | null;
  /** The days of the person: body, sleep, hurried time, lamps and taps. */
  living: Living;
  /** What they could use without going anywhere: something beside them, or water of the open country at their feet. Null for nothing. */
  usable(): { does: 'sleep' | 'sit' | 'water' | 'cook' } | null;
  /** Uses it. */
  useIt(): void;
  /** What can be climbed around them, and what is set for it. */
  climber: Climber;
  /** What is locked before them and what can be done about it, and locking the door beside them. */
  smith: Locksmith;
  /** With what kind of lock something is locked just now. */
  lockedBy(l: Locked): LockKind | null;
  canLock(): 'bolt' | 'key' | null;
  lockDoor(): void;
  /** The door that they can shut or open from where they stand, and doing so. */
  door(): Beside | null;
  turnDoor(): void;
  things: Things;
  /** What they ride and drive. */
  motoring: Motoring;
  /** Trains that somebody drives. */
  rails: Rails;
  /** The trains that stand at platforms. */
  trains: Trains;
  /** What lies around where somebody points: from -1 to 1 across the screen, and from the bottom up. */
  liesAt(right: number, up: number): readonly Pile[];
  /** Right over their head. */
  over(): { x: number; y: number; z: number };
  /** Goes to the nearest thing that can be searched or picked up. */
  reach(): void;
  /** Where on the screen a spot is, from -1 to 1, or null behind the camera. */
  onScreen(at: { x: number; y: number; z: number }): { right: number; up: number } | null;
  /** Puts the person into a building at once, near a spot of a floor or in the middle of it. False when there is no such floor. */
  enter(building: number, floor: number, near?: { x: number; z: number }): boolean;
  /** The lift that the person stands in, with the floors it goes to. Null elsewhere, while they walk and while it goes. */
  lift(): { floors: number[]; floor: number; /** Which of them is a platform out of doors. */ platform?: number } | null;
  /** Whether they stand in a lift that does not go for want of power. */
  stuckLift(): boolean;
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
  /** Whether one of the turned is at that place on the screen. */
  isFoeAt(right: number, up: number): boolean;
  /** The person looks like this from now on. */
  setLook(look: Look): void;
  /** One frame: the clock goes on, the person walks, the camera follows, the city keeps up. */
  /** With `sure` all insides that are needed are made at once, for pictures that must not depend on the machine. */
  /** Whoever rides or drives has `hands` at the wheel, and does not walk. */
  frame(dt: number, way: { dx: number; dz: number }, sure?: boolean, hands?: Hands): void;
  dispose(): void;
}

export async function openWorld(
  stage: Stage,
  view: View,
  { place, look, start, quality, seed, clock, visited, doorsRule, carry, kept, outbreak: own = {}, unlocked = [], vehicles, plain = false, living: days = freshLiving(), climbing: rigged = noRigs(), audio, onNews = () => undefined, onSafe = () => undefined, onDied = () => undefined, onShort = () => undefined, onPicked = () => undefined, onOpened = () => undefined, onLooks = () => undefined }: { place: PlaceFile; carry?: Carry; kept?: Kept; doorsRule?: DoorsRule; outbreak?: { began?: number; kept?: Remembered } | null; look: Look; start: Spot; visited?: Visited; quality: Quality; seed: number; clock: Clock; /** Buildings in which nothing is locked. */ unlocked?: readonly string[]; /** What the save has of what is ridden and driven. */ vehicles?: KeptVehicles; /** A still that shows nothing which only somebody who plays needs. */ plain?: boolean; living?: KeptLiving; climbing?: Rigs; audio?: SoundEngine; onNews?: (news: News) => void; onSafe?: () => void; onDied?: (of: Death) => void; onShort?: () => void; onPicked?: (pile: Pile, taken: number) => void; onOpened?: (found: ReturnType<Things['open']>) => void; onLooks?: (look: Look) => void },
  onProgress: (share: number) => void,
): Promise<World> {
  const { props, map: ground, doors, cars: bays, under } = await spread(propSteps(place, seed, doorsRule), (done, total) => onProgress((0.42 * done) / Math.max(1, total)));
  let counts = own && (await spread(outbreakSteps(place, seed, clock, own.kept?.began ?? own.began, own.kept?.rule), (done, total) => onProgress(0.42 + (0.08 * done) / Math.max(1, total))));
  let homes = new KnownHomes(own?.kept?.homes);
  const wheels = await spread(wheelSteps(place, seed, ground, doors), () => undefined);
  const fleet = new Fleet({
    place, seed, map: ground, props, under, wheels, kept: vehicles,
    story: (building) => (counts && building !== null ? storyOf(counts, building) : 'none'),
    days: () => (counts ? Math.max(0, minutesOf(time.clock()) - counts.began) / 1440 : 0),
  });
  /** The walk map of this game: that of the place, with every car where it stands now. */
  const { map } = fleet.ground;
  const railway = new Railway(place, fleet.ground, vehicles?.trains, () => fleet.all.filter((v) => v.at !== v.home).map((v) => v.at));
  const time = createWorldTime(clock, seed);
  /** Asked before anybody lives there: doors that slide are hung with the floors. */
  const powered = (): boolean => hasPower(utilitiesOf(seed), minutesOf(time.clock()));
  const noLocks: ReadonlySet<string> = new Set(unlocked);
  const insides = createInsides(place, map, doors, seed, visited, undefined, meanwhileOf(() => counts, { homes: () => homes, power: powered, minute: () => minutesOf(time.clock()), unlocked: () => noLocks }), () => railway.trains);
  if (start.inside) insides.settle(start);
  const worldSound = createWorldSound({ audio, place, map, insides, seed, glass: (at) => outbreak.isOnGlass(at), inTrain: (at) => trains.holds(at) });
  let crouched = false;
  /** Where they want to go just now: whoever stands there holds them up. */
  let toward = { x: 0, z: 1 };
  const walk: Walk = createWalk(map, sound(start, insides), undefined, insides, () => {
    // What they carry slows them, those who press around them do, and so do going low, hunger and panes that nothing moves.
    const [slows, carried, able] = [outbreak.slows(toward.x, toward.z), things.burden(), living.effect()];
    return { share: (mishaps.isDown() ? 0 : 1) * carried.share * slows * able.pace * outbreak.doorways.slows() * (crouched ? CROUCHES : 1), runs: carried.runs && able.runs && !crouched && slows > 0.5 };
    // Escalators run as long as there is power, and are stairs after that.
  }, (at) => (at.inside?.stair && powered() ? (insides.house(at.inside.building)?.carries(at) ?? null) : null), (from, to) => {
    const door = outbreak.doorways.stops(from, to);
    if (door) barred(door);
    return door ? 'shut' : counts !== null && isUnhung(insides, from, to) ? 'wait' : null;
  }, (climb, up) => climber.pace(climb, up));
  // Whoever was in a train that stands between two platforms is there still, though no way leads there.
  const aboard = start.inside || start.air || start.level !== 1 ? null : railway.within(start);
  if (aboard) walk.put(aboard);
  /** They stand before a door that does not open. Another time they take another one, where there is one. */
  const barred = (door: HungDoor): void => {
    const at = walk.at();
    if (door.outer !== null) {
      insides.tried.add(door.name);
      // The step before it belongs to the street and to the floor behind it. While it is shut they are in the street, and see nothing of the rooms.
      if (at.inside && !isInside(door, at)) walk.put({ x: at.x, z: at.z, level: 0 });
    }
    smith.face({ door });
  };
  const startOutbreak = (kept?: Remembered): Outbreak => createOutbreak({ spread: counts, homes, insides, outside: map, props, seed, kept, air: () => ({ night: city.night(), rain: time.shown().sky.rain }), look: () => things.moves.look, power: powered, platform: (at) => trains.near(at), trainDoors: () => trains.all(), inTrain: (at) => trains.holds(at), trainNow: (id) => railway.train(id), sills: (building) => climber.sills(building), locked: (d) => barred(d), opened: (d) => void insides.tried.delete(d.name), onDoor: (door, open, at) => worldSound.onDoor(door, open, at) });
  const city = await buildCity(stage.scene, place, quality, (done, total) => onProgress(0.5 + (0.5 * done) / total), { seed, props, doors, cars: bays });
  /** What is drawn in their hand. */
  const inHand = (): Weapon | null => {
    const id = things.moves.carry.held?.id;
    return id ? weaponOf(id) : null;
  };
  let holds: Weapon | null = carry?.held ? weaponOf(carry.held.id) : null;
  let person: PersonView = createPerson(stage.scene, look, holds);
  let level = quality;
  const trains: Trains = createTrains({ place, insides, spread: () => counts, isOpen: (d) => outbreak.doors.isOpen(d), railway });
  const carriages = new TrainsView(stage.scene, place.radius, city.light, city.without, regionOf(place.centre), quality);
  let turned = new TurnedView(stage.scene, level, seed);
  const vehiclesView = new VehiclesView(stage.scene, place.radius, city.light, quality);
  /** How bright they were drawn last: whoever is drawn anew is not bright for one frame in the dark. */
  let lit: Parameters<PersonView['setLight']> | null = null;
  const redraw = (next: Look): void => {
    person.dispose();
    holds = inHand();
    person = createPerson(stage.scene, next, holds);
    if (lit) person.setLight(...lit);
  };
  const lying = new Lying(stage.scene);
  const mark = createPathMark(stage.scene);
  const climbView = new ClimbingView(stage.scene);
  const rooms = new InsideView(stage.scene, city);
  let litter = new Litter(stage.scene, city, level);
  /** What is under the dead on the floor that is looked at. */
  let pools = new Litter(stage.scene, city, level);
  /** Bags and cases left behind in standing trains, and in the one that goes. */
  let trainLitter = new Litter(stage.scene, city, level);
  let goingLitter = new Litter(stage.scene, city, level);
  const doorAt = doorFinder(place, doors);
  /** How the doors of a floor stand, by their places in its plan. */
  const standOf = ({ doors: hung }: LiveFloor) => (door: number) => {
    const d = hung.find((o) => o.door === door);
    return d === undefined ? null : outbreak.doors.isBroken(d) ? 'broken' : outbreak.doors.isOpen(d) ? 'open' : outbreak.struck(d.name) ? 'struck' : 'shut';
  };
  const height = (s: Spot): number => heightIn(insides, s);
  const standing = (): { x: number; z: number; y: number } => ({ x: walk.at().x, z: walk.at().z, y: height(walk.at()) });
  /** Under a block that stands open somebody is still outdoors, as far as the camera goes. */
  const isIndoors = ({ x, z, inside, air }: Spot): boolean => !air && inside != null && !(inside.floor === 0 && !inside.stair && insides.under(x, z) === inside.building);
  /** The floor that is looked at from a spot, or null outside, and high up on a stair that leads out onto a platform. */
  const floorOf = (s: Spot): number | null => {
    const house = s.inside && insides.house(s.inside.building);
    return !s.inside || house?.leadsOut(s) ? null : (house?.looksAt(s) ?? s.inside.floor);
  };
  /** The cars out of doors, for whoever looks for something to search. */
  let cars_: readonly Parked[] = [];
  const things: Things = createThings({
    place, seed, outside: map, props, insides, walk: () => walk, floorOf,
    parked: () => cars_,
    beside: () => motoring.door(),
    start: { carry: carry ?? startingCarry(look), look, kept },
    hindered: () => living.hindered(),
    dead: () => outbreak.crowd?.dead.lying ?? [],
    isLocked: (found) => smith.lockOn(found) !== null,
    ages: () => living.ages(),
    on: {
      used: (found) => living.use(found),
      locked: (found) => smith.face({ box: found }),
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
      const roof = at.air?.roof ?? at.air?.climb?.ends[1]?.air?.roof;
      if (roof) add(roofName(roof, place), () => roof.y + FLOOR);
    }
    lying.setLight(light);
    lying.update(on, name, at);
  };
  /** The number of the wall that an opening is in, on a floor that is there. */
  const wallNumbers = new WeakMap<LiveFloor, Map<string, number>>();
  const wallOf = (live: LiveFloor, o: { x: number; z: number }): number => {
    const own = wallNumbers.get(live) ?? new Map<string, number>();
    wallNumbers.set(live, own);
    const name = `${o.x} ${o.z}`;
    let nth = own.get(name);
    if (nth === undefined) {
      nth = live.mesh.walls.findIndex((w) => {
        const long = Math.hypot(w.bx - w.ax, w.bz - w.az) || 1;
        const [ux, uz] = [(w.bx - w.ax) / long, (w.bz - w.az) / long];
        const along = (o.x - w.ax) * ux + (o.z - w.az) * uz;
        return Math.min(...w.rooms) < 0 && along > -0.1 && along < long + 0.1 && Math.abs((o.x - w.ax) * uz - (o.z - w.az) * ux) < 0.15;
      });
      own.set(name, nth);
    }
    return nth;
  };
  /** Panes that somebody opened or broke, also when their floor is not there any more. */
  const touched = new Map<string, LiveFloor['panes'][number]>();
  const panesShown = (floor: number | null): PaneShown[] => {
    const own = walk.at().inside?.building;
    const out: PaneShown[] = [];
    for (const live of insides.floors()) {
      const isHere = live.building === own && live.floor === floor;
      const shown = isHere ? rooms.shownOn(live.building, live.floor) : null;
      for (const pane of live.panes) {
        const isOpen = outbreak.doors.isOpen(pane);
        if (isOpen) touched.set(pane.name, pane);
        else touched.delete(pane.name);
        if (!isOpen && !pane.barred) continue;
        const is = !isOpen ? 'barred' : outbreak.doors.isBroken(pane) ? 'broken' : 'open';
        if (isHere) {
          // What is cut down for the camera is cut with its panes.
          if ((shown?.wall(wallOf(live, pane)) ?? Infinity) > pane.sill + 0.4) out.push({ pane, is, padded: climber.isPadded(pane.name), within: true });
        } else if (is === 'barred' && live.floor === 0 && city.topOf(live.building) > pane.head) out.push({ pane, is, padded: false, within: false });
      }
    }
    for (const pane of touched.values()) {
      if (pane.building === own && floor !== null && pane.floor >= floor) continue;
      if (city.topOf(pane.building) > pane.head) out.push({ pane, is: outbreak.doors.isBroken(pane) ? 'broken' : 'open', padded: climber.isPadded(pane.name), within: false });
    }
    return out;
  };
  view.setOrbit({ ...view.orbit(), target: standing() });
  let outbreak = startOutbreak(own?.kept);
  const someone = (): Someone => ({ at: walk.at(), speed: walk.speed(), crouched: crouched || (motoring.aboard() !== null && living.sleeping() !== null), hx: walk.heading().x, hz: walk.heading().z, cabin: motoring.cabin() });
  const living: Living = createLiving({
    seed, start: days, clock: time.clock, walk: () => walk, things: () => things, insides, floorOf,
    night: () => city.night(),
    lit: () => time.shown().sky.windowsLit,
    isHunted: () => outbreak.isHunted(),
    wakes: () => outbreak.wakes(),
    isOpen: (d) => outbreak.doors.isOpen(d),
    isLocked: (d) => outbreak.doors.isLocked(d),
    wears: () => wears(),
    rides: () => motoring?.rides() ?? rails?.rides() ?? null,
    fights: () => fighting.isBusy(),
    heldBy: () => outbreak.crowd?.holding.length ?? 0,
    on: {
      news: onNews,
      safe: onSafe,
      died: onDied,
      // Panes that nobody touched stand shut from now on, also on the floors that are there already.
      power: (on) => outbreak.doors.slides(insides.floors().flatMap((f) => f.doors), on),
      clicked: (on) => worldSound.onHand('switch-click', on ? 1.08 : 0.93),
    },
  });
  const smith: Locksmith = createLocksmith({
    seed, doors: () => outbreak.doors, at: () => walk.at(), moves: () => things.moves, living: () => living,
    hasLocks: (where) => counts !== null && !noLocks.has(where.slice(0, where.lastIndexOf(':'))),
    isOpened: (found) => found.containers.every((c) => things.stuff.isOpen(c)),
    noise: (kind, at) => outbreak.noise(kind, at),
    shakes: (door) => outbreak.strikes(door.name),
    guard: (where) => guards(where),
    isFree: (door) => outbreak.doorways.isFree(door, walk.at()),
    on: {
      tell: (one) => onNews(one),
      hurt(wound, by) {
        living.wound(wound);
        onNews({ say: 'hurt', kind: wound.kind, place: wound.place, turned: false, by });
      },
      opened(found) {
        // It is known as open from now on, and they look into it.
        for (const c of found.containers) things.stuff.open(c);
        things.go(found, false);
      },
      sounds: (id, pitch) => worldSound.onHand(id, pitch),
      through(door) {
        insides.tried.delete(door.name);
        if (!outbreak.doors.isBroken(door) && outbreak.doors.isOpen(door)) worldSound.onDoor(door, true, walk.at());
      },
    },
  });
  const climber: Climber = createClimber({
    place, seed, insides, outside: map, props, start: rigged,
    doors: () => outbreak.doors, walk: () => walk, moves: () => things.moves, body: () => living.body,
    load: () => felt(things.moves.carry),
    breath: () => living.effect().breath,
    minute: () => living.minute(),
    stuck: () => riding !== null || motoring.aboard() !== null || living.sleeping() !== null || mishaps.isDown() || (outbreak.crowd?.holding.length ?? 0) > 0,
    guard: (where) => guards(where),
    begins() {
      fighting.send(null);
      things.stop();
    },
    work: (what, seconds, done) => living.work(what, seconds * living.hindered(), done),
    noise: (kind, at) => outbreak.noise(kind, at),
    lays: (at) => things.stuff.lay(STREET, at, { id: 'ladder', n: 1 }),
    locked: (pane) => smith.face({ door: pane }),
    on: {
      tell: (one) => onNews(one),
      spends: (by) => living.spends(by),
      hurt(wound, by) {
        living.wound(wound);
        worldSound.onHand('wound-hit');
        onNews({ say: 'hurt', kind: wound.kind, place: wound.place, turned: false, by });
      },
      fell(takes) {
        things.stop();
        living.startled();
        living.hurts(takes);
        living.spends(0.15);
        mishaps.lies();
        worldSound.onHand('body-fall');
      },
      sounds: (id, pitch) => worldSound.onHand(id, pitch),
    },
  });
  /** Whether the next two steps of their way go through a door that is shut. */
  const isShutAhead = (): boolean => {
    const at = walk.at();
    const around = !at.inside && at.level === 1 ? trains.near(at) : insides.floors().filter((f) => (at.inside ? f.building === at.inside.building && f.floor === at.inside.floor : f.floor === 0)).flatMap((f) => f.doors);
    const shut = around.filter((d) => !outbreak.doors.isOpen(d) && Math.hypot(d.x - at.x, d.z - at.z) < d.width / 2 + SHUT_AHEAD);
    if (shut.length === 0) return false;
    let left = SHUT_AHEAD;
    let from: { x: number; z: number } = at;
    for (const to of walk.path()?.points.slice(1) ?? []) {
      const far = Math.hypot(to.x - from.x, to.z - from.z);
      for (const d of shut) {
        const [a, b] = [(from.x - d.x) * d.nx + (from.z - d.z) * d.nz, (to.x - d.x) * d.nx + (to.z - d.z) * d.nz];
        if (a * b > 0 || a === b) continue;
        const t = a / (a - b);
        const [x, z] = [from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t];
        if (t * far <= left && Math.abs((z - d.z) * d.nx - (x - d.x) * d.nz) < d.width / 2 + 0.1) return true;
      }
      left -= far;
      if (left <= 0) return false;
      from = to;
    }
    return false;
  };
  /** What a fight does to them, to what they hold, and to who hears it. */
  const suffers = (one: Told): void => {
    const w = weaponOf(gripped()?.id ?? null);
    worldSound.onFight(one, w.skill, w.loud);
    if (one.what === 'fires') things.moves.turn({ from: 'held', at: 0 }, 1, [one.held]);
    else if (one.what === 'empty') onNews({ say: 'empty' });
    else if (one.what === 'breath') living.spends(one.by * living.effect().breath);
    else if (one.what === 'hurt') living.hurts(one.by);
    else if (one.what === 'learns') living.learn(one.skill, one.finishes);
    else if (one.what === 'noise') outbreak.noise(one.kind, walk.at());
    else if (one.what === 'wound') {
      living.wound(one.wound);
      onNews({ say: 'hurt', kind: one.wound.kind, place: one.wound.place, turned: one.turned, ...(typeof one.by === 'string' ? { by: one.by } : {}) });
    } else if (one.what === 'swings' || one.what === 'held') {
      // Whoever sat, searched or ate is on their feet.
      things.stop();
      living.startled();
      if (one.what === 'held') onNews({ say: 'held' });
    } else if (one.what === 'freed') {
      onNews({ say: 'freed' });
      mishaps.freed();
    }
    else if (one.what === 'worn') {
      const was = things.moves.carry.held;
      if (!was) return;
      things.moves.turn({ from: 'held', at: 0 }, 1, one.held ? [one.held] : []);
      if (!one.held) onNews({ say: 'broke', id: was.id });
      else if (one.held.q === 0 && was.q !== 0) onNews({ say: 'dull', id: was.id });
    }
  };
  let guard: { look: Look | null; worn: Carry['worn'] | null; of: ReturnType<typeof guardOf> } = { look: null, worn: null, of: () => 0 };
  let costs: { look: Look | null; worn: Carry['worn'] | null; is: Cost } = { look: null, worn: null, is: { pace: 1, breath: 1, hands: 1 } };
  /** What the clothes that they wear cost them, worked out again only when they change. */
  function wears(): Cost {
    const { look: own, carry: has } = things.moves;
    if (costs.look !== own || costs.worn !== has.worn) costs = { look: own, worn: has.worn, is: costOf(own, has.worn) };
    return costs.is;
  }
  const guards = (place_: Place): number => {
    const { look: own, carry: has } = things.moves;
    if (guard.look !== own || guard.worn !== has.worn) guard = { look: own, worn: has.worn, of: guardOf(own, has.worn) };
    return guard.of(place_);
  };
  /** What is in their hand, if it can still hold it. */
  const gripped = (): Stack | null => {
    const { held } = things.moves.carry;
    return held && canHold(living.body, weaponOf(held.id)) ? held : null;
  };
  /** Round after round into the gun in their hand, until it is full, none is left, or something comes between. */
  const loadGun = (going = false): void => {
    const [has, held] = [things.moves.rounds(), gripped()];
    const gun = held && gunOf(held.id);
    if (!has || !gun || has.in >= has.holds) return;
    // Whoever aims or strikes has no hand free for it.
    if (fighting.isBusy()) return;
    if (has.more === 0) return void (going || onNews({ say: 'no-rounds' }));
    if (!going && (riding || living.sleeping() || living.doing())) return;
    if (!going && walk.busy()) walk.put(walk.at());
    living.work('load', (gun.loads + (going ? 0 : gun.opens)) * living.hindered(), () => {
      if (!things.moves.load()) return;
      worldSound.onHand('gun-load');
      loadGun(true);
    }, [has.in / has.holds, (has.in + 1) / has.holds]);
  };
  let gripless = false;
  /** Whoever cannot hold any more what they have in their hand is told so, once. */
  const feelsGrip = (): void => {
    const now = things.moves.carry.held !== null && gripped() === null;
    if (now && !gripless) onNews({ say: 'cannot-hold' });
    gripless = now;
  };
  const mishaps: Mishaps = createMishaps({
    seed: createRng(seed).fork('mishaps', Math.round(minutesOf(clock))).int(0, 0xffffffff),
    ways: insides, walk: () => walk, body: () => living.body, crouched: () => crouched,
    carried: () => riding !== null || motoring.aboard() !== null || rails.pace() !== null || living.sleeping() !== null || (outbreak.crowd?.holding.length ?? 0) > 0,
    outbreak: { isOnGlass: (at) => outbreak.isOnGlass(at), paneAt: (at) => outbreak.paneAt(at) },
    guard: (place_) => guards(place_),
    on: {
      wound(one, by) {
        living.wound(one);
        if (by !== 'stairs') worldSound.onHand('wound-hit');
        onNews({ say: 'hurt', kind: one.kind, place: one.place, turned: false, by });
      },
      fell(breath) {
        walk.put(walk.at());
        things.stop();
        living.startled();
        living.spends(breath);
        outbreak.noise('fall', walk.at());
        worldSound.onHand('body-fall');
      },
    },
  });
  /** At one of them. Whoever has something in a hand that does not hold it any more is told so: they fight without it. */
  const goFor = (target: Body | null, run = false): void => {
    if (target && gripless) onNews({ say: 'cannot-hold' });
    fighting.send(target, run);
  };
  const fighting: Fighting = createFighting({
    crowd: () => (outbreak.begun() ? outbreak.crowd : null),
    // Another fight than the last time that this game was opened, and the same for the same moves.
    seed: createRng(seed).fork('fights', Math.round(minutesOf(clock))).int(0, 0xffffffff),
    walk: () => walk,
    striker() {
      const { carry: has } = things.moves;
      return { held: gripped(), blows: living.effect().blows, stamina: living.body.stamina, winded: living.body.winded, skills: living.skills, handFull: has.hand !== null };
    },
    guard: guards,
    // Whoever is held through a broken window struggles where they sit.
    free: () => !riding && !walk.at().air?.climb && !living.sleeping() && !mishaps.isDown() && (motoring.aboard() === null || (outbreak.crowd?.holding.length ?? 0) > 0),
    isShutAhead,
    on: { told: suffers, stopped: (why) => onNews({ say: why === 'door' ? 'behind-door' : 'no-way' }) },
  });
  type Drawn = { body: Body; fallen?: Fallen | undefined; x: number; y: number; z: number; lies: { hx: number; hz: number } | null };
  /** Glass of windows that broke, for as long as this game is open. */
  const shards: Lies[] = [];
  let strewn: { of: readonly Lies[]; n: number; list: readonly Lies[] } = { of: [], n: 0, list: [] };
  /** What lies in the street, with that glass: the same list for as long as it is the same. */
  const withShards = (of: readonly Lies[]): readonly Lies[] => {
    if (shards.length === 0) return of;
    if (strewn.of !== of || strewn.n !== shards.length) strewn = { of, n: shards.length, list: [...of, ...shards] };
    return strewn.list;
  };
  const motoring: Motoring = createMotoring({
    seed, place, fleet, insides, walk: () => walk, things: () => things, living: () => living,
    crowd: () => (outbreak.begun() ? outbreak.crowd : null),
    guard: (place_) => guards(place_),
    feet: () => climber.rigs().flatMap(({ foot: [x, y, z] }) => (y < LOW_FOOT ? [{ x, z }] : [])),
    aboard: vehicles?.aboard ?? null,
    noise: (kind, at) => outbreak.noise(kind, at),
    on: {
      tell: (text) => onNews({ say: 'words', text }),
      hurt(wounds, health) {
        if (health > 0) living.hurts(health);
        for (const one of wounds) {
          living.wound(one);
          onNews({ say: 'hurt', kind: one.kind, place: one.place, turned: false });
        }
        if (wounds.length > 0) worldSound.onHand('wound-hit');
      },
      thrown(seconds) {
        mishaps.thrown(seconds);
        living.startled();
        worldSound.onHand('body-fall');
      },
      sounds: (id, pitch, gain) => worldSound.onHand(id, pitch, gain),
      shards: ({ x, z, turn }) => void shards.push(...shardsAt({ x, z, nx: -Math.sin(turn), nz: Math.cos(turn), width: 1.1, name: `car ${x} ${z}` } as HungDoor, 1)),
      mounts() {
        fighting.send(null);
        outbreak.doorways.want(null);
        crouched = false;
        if (!motoring.aboard()) view.setOrbit(chase.over(view.orbit()));
      },
    },
  });
  const rails: Rails = createRails({
    railway, trains, insides, walk: () => walk, things: () => things, living: () => living, floorOf,
    crowd: () => (outbreak.begun() ? outbreak.crowd : null),
    doors: { shut: (d) => void outbreak.doors.set(d, false) },
    noise: (kind, at) => outbreak.noise(kind, at),
    wheels: motoring,
    on: { tell: (text) => onNews({ say: 'words', text }), sounds: (id, pitch, gain) => worldSound.onHand(id, pitch, gain) },
  });
  const chase = createChase();
  /** Which of the turned a finger points at, or with `dead` which of those who were put down. */
  const drawnAt = (line: { from: { x: number; y: number; z: number }; to: Vector3 }, dead: boolean): Drawn | null => {
    const { crowd } = outbreak;
    if (!crowd || !outbreak.begun()) return null;
    const here = walk.at();
    const floor = floorOf(here);
    const list: Drawn[] = outbreak.placed(here, floor, city.topOf).filter((p) => (p.dead ?? false) === dead && !p.hidden).map(({ body, fallen, x, y, z, down }) => ({ body: body as Body, fallen, x, y, z, lies: down && down.by > 0.5 ? { hx: down.hx, hz: down.hz } : null }));
    if (list.length === 0) return null;
    const house = here.inside && insides.house(here.inside.building);
    const live = house && insides.floors().find((f) => f.building === house.frame.building && f.floor === floor);
    const shown = house && floor !== null ? rooms.shownOn(house.frame.building, floor) : null;
    const size = Math.hypot(line.to.x - line.from.x, line.to.y - line.from.y, line.to.z - line.from.z);
    const roof = here.inside ? null : pick(place, map, line, city.topOf, insides.isOpen);
    const far = roof && roof.building !== null ? Math.hypot(roof.x - line.from.x, roof.z - line.from.z) / Math.max(1e-6, Math.hypot(line.to.x - line.from.x, line.to.z - line.from.z)) : Infinity;
    const up = new Vector3().setFromMatrixColumn(stage.camera.matrixWorld, 1);
    const found = someoneAt(line, up, list, (_, at) => {
      if (at / size > far + 0.8 / size) return true;
      return (live?.mesh.walls ?? []).some((w, i) => {
        const hit = throughWall(line, w, Math.min(w.top, shown?.wall(i) ?? Infinity));
        return hit !== null && hit * size < at - 0.4;
      });
    });
    return found;
  };
  const foeAt = (line: Parameters<typeof drawnAt>[0]): Body | null => drawnAt(line, false)?.body ?? null;
  /** Water that they stand beside out of doors, looked for now and then. */
  let [wet, looked]: [ReturnType<typeof waterBeside>, { x: number; z: number }] = [null, { x: Infinity, z: Infinity }];
  const waterHere = (): ReturnType<typeof waterBeside> => {
    const { x, z, inside, level: on } = walk.at();
    if (inside || on !== 0 || walk.at().air) return null;
    if (Math.hypot(x - looked.x, z - looked.z) > 0.25) [wet, looked] = [waterBeside(place, props, x, z), { x, z }];
    return wet;
  };
  /** What can be used from where they stand, by where that is. */
  let beside: { name: string; does: 'sleep' | 'sit' | 'water' | 'cook' | null } = { name: '', does: null };
  /** They were sent to the switch: it is turned once they are there. */
  let toSwitch = false;
  const plate = new LampSwitch(stage.scene);
  /** Seconds until those outside may see the light again. */
  let shining = 0;
  /** A lamp in the hand, or one behind the window of the room that they are in, is seen from the street at night. */
  const shine = (dt: number): void => {
    shining -= dt;
    if (shining > 0 || city.night() < 0.5) return;
    shining = 0.5;
    const at = walk.at();
    const drives = motoring.aboard();
    if (drives) return void (!at.inside && motoring.runs() && drives.facts.is !== 'bicycle' && outbreak.light(at, HEADLAMPS.seen));
    const torch = living.torch()?.on ?? false;
    if (!at.inside) return void (torch && outbreak.light(at));
    if (!torch && !living.here().lamp) return;
    const live = insides.floors().find((f) => f.building === at.inside?.building && f.floor === floorOf(at));
    const room = live?.mesh.plan.rooms.find((r) => contains([r.ring, ...r.holes], at.x, at.z))?.id;
    if (!live || live.floor > 3) return;
    // Out of the nearest of its windows.
    const panes = windowsOf(live.frame, live.mesh.plan).filter((g) => g.room === room && g.own >= 0).map((g) => ({ g, x: (g.ax + g.bx) / 2, z: (g.az + g.bz) / 2 })).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z));
    const [pane] = panes;
    if (!pane) return;
    const long = Math.hypot(pane.g.bx - pane.g.ax, pane.g.bz - pane.g.az) || 1;
    const [nx, nz] = [(pane.g.bz - pane.g.az) / long, -(pane.g.bx - pane.g.ax) / long];
    const side = (pane.x - at.x) * nx + (pane.z - at.z) * nz < 0 ? -1 : 1;
    outbreak.light({ x: pane.x + nx * side * 0.9, z: pane.z + nz * side * 0.9 });
  };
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
  let riding: (Ride & { building: number; core: Core }) | null = null;
  const cars = createCars(seed);
  /** The lifts whose doors somebody is near: their cars come. */
  const calling = ({ x, z, inside }: Spot): Calls | null => {
    const house = inside && !inside.stair && living.power() ? insides.house(inside.building) : undefined;
    if (!house || !inside) return null;
    const calls = house.frame.cores.filter((c) => {
      const [lx, lz] = inLift(c);
      return c.lift !== 0 && serves(c, inside.floor) && Math.hypot(lx - x, lz - z) < CALLED;
    });
    return { building: inside.building, floor: inside.floor, calls: calls.map((c) => ({ core: c.id, from: c.from, to: c.to })) };
  };
  const carAt = (building: number, core: number) => {
    const c = insides.house(building)?.frame.cores.find((o) => o.id === core);
    return cars.at(building, core, c?.from ?? 0, c?.to ?? 0);
  };
  /** Over the hall of a station a lift comes out on the platform, which is no floor of it. */
  const isOutside = (core: Core, floor: number): boolean => isWell(core) && floor === core.to;
  const go = (ride: Ride & { building: number; core: Core }, dt: number): void => {
    const { x, z, inside, level: on } = walk.at();
    if (!inside && on !== 1) return void (riding = null);
    if (!living.power()) ride.halt();
    const isOut = isOutside(ride.core, ride.to);
    if (ride.step(dt)) {
      walk.put(isOut ? outOfLift(insides, ride.core, { x, z }, PERSON) : { x, z, level: 0, inside: { building: ride.building, floor: ride.to, stair: null } });
      worldSound.onLift('arrive', walk.at());
    }
    // The doors stay shut until there is something behind them.
    else if (ride.done() && (isOut || insides.floors().some((f) => f.building === ride.building && f.floor === ride.to))) riding = null;
  };
  const liftHere = () => liftOn(insides, walk.at());
  /** Seconds until the next sound of a search. */
  let rummage = 0;
  /** What goes on with the clock of the game: the hour, those who turned, the body. So many seconds of play at once, never more than a tenth where time is hurried. */
  let steering = false;
  const passes = (dt: number): void => {
    outbreak.step(Math.min(dt, LONGEST), time.clock(), someone(), walk.heading(), walk.busy());
    fighting.step(Math.min(dt, LONGEST), steering);
    feelsGrip();
    living.pass(Math.min(dt, 0.5));
    // What gave under others is a way in as well.
    if (insides.tried.size > 0 && outbreak.happened().some((h) => h.what === 'gave')) insides.tried.clear();
  };
  /** What is told to whoever makes the sounds: one thing for all frames, so that none is made in each. */
  const heard: WorldSoundState = { spot: walk.at(), speed: 0, crouched: false, yaw: 0, still: false, seated: false, riding: false };
  const frame = (real: number, asked: { dx: number; dz: number }, settle = false, sure = settle, hands = NO_HANDS): void => {
    const rides = motoring.aboard();
    // Whoever sits in something steers that.
    const wanted = rides ? { dx: 0, dz: 0 } : asked;
    // Whoever fell down for want of sleep is steered by nobody.
    const way = living.sleeping()?.fell ? { dx: 0, dz: 0 } : wanted;
    const steers = way.dx !== 0 || way.dz !== 0;
    steering = steers;
    if (steers && !outbreak.crowd?.holding.length) fighting.send(null);
    const speed = living.speed();
    const dt = speed === 0 ? 0 : real;
    /** Seconds of play that went by at once. */
    let hurried = 0;
    if (speed > 1) {
      // Hurried time goes by in many small stretches, each like one of a slow frame, and stops within one of them when something comes.
      const until = performance.now() + (living.sleeping() ? HURRY.asleep : HURRY.awake);
      for (let left = Math.min(real, LONGEST) * speed; left > 1e-6 && living.speed() > 1; left -= STRETCH) {
        time.step(Math.min(left, STRETCH));
        passes(Math.min(left, STRETCH));
        hurried += Math.min(left, STRETCH);
        if (!sure && performance.now() > until) break;
      }
    } else time.step(dt);
    const { minute, sky } = time.shown();
    const glow = living.glow();
    city.setPower(glow);
    city.setSky(withoutPower(sky, city.night(), glow), minute);
    const night = city.night();
    const { dark } = living.here();
    const torch = living.torch();
    const isLit = torch?.on ?? false;
    /** How dark it is where they are: in the street the lamps of the town shine as long as there is power. */
    const gloom = walk.at().inside ? dark : (1 - glow) * night;
    const [open, room] = [personLight(sky), indoorLight(personLight(sky), night)];
    const [outside, within] = [dimmed(open, (1 - glow) * night, false), dimmed(room, dark, false)];
    lit = [dimmed(walk.at().inside ? room : open, gloom, isLit), walk.at().inside ? 0 : night];
    person.setLight(...lit);
    const hand = standing();
    const lamp = torch && LAMPS[torch.id];
    const own = rides ? motoring.motion() : null;
    // The lamps of what they drive shine further than any that is carried.
    const beam = own && rides && motoring.runs() && gloom > 0.05 && rides.facts.is !== 'bicycle' ? { x: own.at.x + Math.cos(own.at.turn) * (rides.facts.long / 2), y: own.high + 0.7, z: own.at.z + Math.sin(own.at.turn) * (rides.facts.long / 2), wx: Math.cos(own.at.turn), wz: Math.sin(own.at.turn), reach: HEADLAMPS.reach, bright: HEADLAMPS.bright * Math.min(0.85, gloom), ahead: HEADLAMPS.ahead } : isLit && lamp && gloom > 0.05 ? { x: hand.x, y: hand.y + 1.15, z: hand.z, wx: walk.heading().x, wz: walk.heading().z, reach: lamp.reach, bright: lamp.bright * Math.min(0.85, gloom), ahead: lamp.ahead } : null;
    city.setTorch(beam);
    turned.setLight(outside, within, night, beam);
    climbView.setLight(outside, within);
    litter.setLight(outside, city.night());
    pools.setLight(within, dark);
    // The lamps of trains shine as long as there is power.
    const unlit = walk.at().inside ? dark : (1 - glow) * night;
    trainLitter.setLight(dimmed(room, unlit, false), unlit);
    goingLitter.setLight(dimmed(room, unlit, false), unlit);
    toward = way.dx !== 0 || way.dz !== 0 ? { x: way.dx, z: way.dz } : walk.heading();
    if (riding) go(riding, dt);
    else if (!rides) walk.step(dt, way);
    // Whoever falls asleep up there loses their hold.
    if (living.sleeping() && walk.at().air?.climb) climber.falls();
    climber.step(dt);
    // What rolls goes on at its own pace also when somebody falls asleep in it.
    motoring.step(dt, hands, hurried);
    const taken = rails.step(Math.min(dt, LONGEST));
    if (taken) {
      // What looks at them goes along too.
      const { target, ...orbit } = view.orbit();
      view.setOrbit({ ...orbit, target: { x: target.x + taken.dx, y: (target.y ?? 0) + taken.dy, z: target.z + taken.dz } });
    }
    fleet.ground.settles(1.5, () => performance.now());
    cars_ = parkedNow();
    mishaps.step(dt);
    // Before anything is used at the end of a way: whoever still walked in this frame has let go of what they were at.
    living.step(dt, steers);
    smith.step();
    if (steers) toSwitch = false;
    if (toSwitch && !walk.busy()) {
      toSwitch = false;
      if (living.lampSwitch()?.near) living.turnLamp();
    }
    things.step(dt);
    // Whoever looks through cupboards is heard.
    rummage = things.search() ? rummage - dt : 0;
    if (things.search() && rummage <= 0) {
      rummage = RUMMAGES;
      outbreak.noise('search', walk.at());
      worldSound.onHand('hand-rummage');
    }
    // Whoever steers has changed their mind.
    if (way.dx !== 0 || way.dz !== 0) outbreak.doorways.want(null);
    cars.step(settle ? 1e6 : Math.min(dt, LONGEST), calling(walk.at()), riding ? { building: riding.building, core: riding.core.id, at: riding.at() } : null);
    if (sure) insides.settle(walk.at());
    else insides.update(walk.at());
    if (settle) outbreak.settle(time.clock(), someone());
    else if (speed === 1) {
      passes(dt);
      worldSound.onHappened(outbreak.happened(), walk.at());
    }
    shine(dt);
    if (!rides) zoom(Math.min(dt, LONGEST));
    const [spot, at, floor] = [walk.at(), standing(), floorOf(walk.at())];
    const goes = motoring.motion();
    if (goes && motoring.aboard()) {
      // What goes fast is looked at further ahead, and from further back.
      const pace = Math.min(1, Math.abs(goes.speed) / 20);
      const [hx, hz] = [Math.cos(goes.at.turn), Math.sin(goes.at.turn)];
      const ahead = goes.speed * AHEAD;
      const cam = followStep(view.orbit(), { x: at.x + hx * ahead, z: at.z + hz * ahead, y: at.y }, Math.min(dt, LONGEST));
      view.setOrbit(settle ? cam : chase.step(cam, { x: hx * (goes.speed < -0.5 ? -1 : 1), z: hz * (goes.speed < -0.5 ? -1 : 1) }, goes.speed < -0.5 ? 0 : pace, Math.min(dt, LONGEST)));
    } else view.setOrbit(followStep(view.orbit(), at, Math.min(dt, LONGEST)));
    const posture = living.posture();
    const on = posture && placeOn(posture, at, walk.heading());
    person.setWorn(living.effect().pace < WORN);
    person.setWounds(living.body.wounds);
    // Whoever sits in a car is seen through its panes, and is drawn there.
    const sits = motoring.onWheels();
    const inCar = motoring.aboard() !== null && sits === null;
    const chair = rails.seated();
    person.setVisible(!inCar);
    vehiclesView.setSeat(inCar ? person.seated(walk.heading(), view.orbit()) : null, lit[0], drivesLeft(place.centre));
    if (inCar) void 0;
    else if (sits) person.ride(sits.at, sits.heading, sits, view.orbit());
    else if (chair) person.sit(chair.at, chair.heading, view.orbit());
    else if (posture?.how === 'lie' && on) person.lay(on);
    else if (on) person.place(on, { x: on.wx, z: on.wz }, 0, dt, view.orbit(), true);
    else {
      if (inHand() !== holds) redraw(things.moves.look);
      const { climb, gone = 0 } = spot.air?.climb ? spot.air : {};
      // Over a sill and a fence they have a knee up; on a ladder and a rope one hand goes over the other.
      const isUp = climb !== undefined && (climb.kind === 'ladder' || climb.kind === 'rope') && !spot.inside;
      person.place(at, walk.heading(), walk.speed(), dt, view.orbit(), crouched || mishaps.isDown(), fightPose(), isUp ? gone : climb !== undefined ? 'over' : null);
    }
    const plateAt = plain ? null : living.lampSwitch();
    plate.update(plateAt, hand.y, dimmed(room, dark, isLit), living.power());
    const path = walk.path();
    // Only as far as it can be seen: the rest is on other floors.
    const atStreet = (p: Spot, on: number | null): boolean => !p.inside || (on === 0 && !isIndoors(p));
    const hidden = path?.points.findIndex((p) => floorOf(p) !== floor && !((floor === 0 || floor === null) && atStreet(p, floorOf(p)))) ?? -1;
    mark.show(path ? (hidden < 0 ? path.points : path.points.slice(0, hidden)) : null, path?.reached ?? true, height);
    mark.update(dt, view.orbit().distance);
    rooms.update(insides.seenFrom(spot), stage.camera.position, { ...at, inside: spot.inside && floor !== null ? { building: spot.inside.building, floor } : null }, settle ? Infinity : dt, { car: living.power() ? carAt : () => ({ at: walk.at().inside?.floor ?? 0, way: 0 }), riding: riding?.core.id ?? null }, standOf, (f) => ({ power: living.power(), lit: sky.windowsLit, night, switched: living.switchedOn(f) }));
    climbView.update((floor ?? 0) < 0 ? [] : climber.rigs(), panesShown(floor));
    city.setOnPlatform(!spot.inside && spot.level === 1 && isOnPlatform(place, spot.x, spot.z));
    fleet.notices(at, isIndoors(spot), settle ? Infinity : CARS_SEEN);
    city.setAway(fleet.apart, fleet.apartAt);
    const wall = spot.inside ? undefined : (spot.air?.roof?.building ?? spot.air?.climb?.ends.flatMap((e) => e?.inside?.building ?? e?.air?.roof?.building ?? [])[0]);
    city.hold(wall ?? null, spot.air?.roof ? Infinity : at.y - 0.1);
    city.update(stage.camera, at, settle ? Infinity : dt);
    vehiclesView.setLight(night, within);
    vehiclesView.update(motoring.seen(spot, floor), at, stage.camera);
    carriages.update(trains.seen(spot, floor), at, stage.camera, trains.isOpen, settle ? Infinity : dt, chair);
    litter.update((floor ?? 0) < 0 ? null : withShards(outbreak.lying(at, litter.within)), at);
    trainLitter.update(outbreak.begun() ? trains.left(spot, floor, seed) : null, at);
    goingLitter.update(outbreak.begun() ? trains.leftGoing(spot, seed) : null, at);
    const looked = floor === null || !spot.inside ? null : insides.floors().find((f) => f.building === spot.inside?.building && f.floor === floor);
    pools.update(looked ? outbreak.pools(looked.building, looked.floor, looked.base + FLOOR) : null, at);
    turned.update(outbreak.placed(spot, floor, city.topOf), at, stage.camera, view.orbit(), dt, settle || sure);
    showLying(floor, (spot.inside ? within : outside) as readonly [number, number, number]);
    if (audio && !settle) {
      const [using, doing] = [living.using(), speed === 1 ? living.doing() : null];
      heard.spot = spot;
      // Hands and feet on rungs are heard by themselves.
      heard.speed = spot.air?.climb ? 0 : walk.speed();
      heard.crouched = crouched;
      heard.yaw = view.orbit().yaw;
      heard.still = speed === 0;
      heard.seated = posture !== null;
      heard.riding = riding !== null || motoring.aboard() !== null;
      [heard.motor, heard.wheels] = motorNow(speed);
      heard.bodies = speed === 1 && outbreak.begun() ? outbreak.crowd?.bodies : undefined;
      heard.doing = doing?.what ?? null;
      heard.stamina = living.body.stamina;
      heard.winded = living.body.winded;
      heard.health = living.body.health;
      heard.held = (outbreak.crowd?.holding.length ?? 0) > 0;
      heard.asleep = living.sleeping() !== null;
      heard.rain = sky.rain;
      heard.indoors = isIndoors(spot);
      heard.power = living.power();
      heard.glow = glow;
      heard.tapRunning = using?.kind === 'water' && (using.source.is === 'clean' || using.source.is === 'brown') && doing !== null;
      worldSound.step(dt, heard);
    }
  };
  /** What an engine and wheels sound like just now. */
  const motorNow = (rate: number): [WorldSoundState['motor'], WorldSoundState['wheels']] => {
    const [v, m] = [motoring.aboard(), motoring.motion()];
    const rolls = rate === 1 ? rails.pace() : null;
    if (rolls !== null) return [{ pace: rolls, hz: 96, gain: 0.06 + rolls * 0.1 }, { gain: 0.05 + rolls * 0.28, hz: 210 + rolls * 260 }];
    if (!v || !m || rate !== 1) return [null, null];
    const pace = Math.min(1, Math.abs(m.speed) / v.facts.top);
    const deep = v.facts.is === 'car' ? (v.facts.weighs > 1600 ? 44 : 52) : v.kind === 'scooter' ? 92 : 66;
    return [motoring.runs() ? { pace, hz: deep, gain: 0.12 + pace * 0.16 } : null, Math.abs(m.speed) > 0.3 ? { gain: v.facts.is === 'bicycle' ? 0.05 + pace * 0.06 : pace * 0.2, hz: v.facts.is === 'bicycle' ? 2300 : 340 + pace * 700 } : null];
  };
  const parkedNow = (): readonly Parked[] => {
    if (parkedAt === fleet.version) return cars_;
    parkedAt = fleet.version;
    return fleet.all.filter((v) => v.facts.is === 'car' && !v.at.inside && v.at.level === 0 && v !== motoring.aboard()).map((v) => ({ id: v.id, x: v.at.x, z: v.at.z, turn: v.at.turn, variant: v.variant, home: v.home, seats: v.facts.seats }));
  };
  let parkedAt = -1;
  /** What they are at in a fight, as it is drawn: on their guard while the one that they fight is near. */
  const fightPose = (): FightPose | null => {
    const doing = fighting.doing();
    if (doing) return doing;
    if (living.doing()?.what === 'load') return { is: 'load', share: 0 };
    const { x, z } = walk.at();
    const foe = fighting.target();
    if (!foe || walk.speed() >= 0.1) return null;
    const far = Math.hypot(foe.at.x - x, foe.at.z - z);
    return isLoaded(gripped()) && far < Fight.reachOf(gripped()) ? { is: 'aims', share: 0 } : far < GUARDS ? { is: 'ready', share: 0 } : null;
  };
  const lineAt = (right: number, up: number) => ({ from: { ...stage.camera.position }, to: new Vector3(right, up, 0.5).unproject(stage.camera) });
  const found = ({ reached }: Path): void => {
    if (!reached) onShort();
  };
  /** To a door between two rooms, to open or shut it: at once from beside it. */
  const goToDoor = (door: number, building: number, floor: number, run: boolean): void => {
    const [here, live] = [walk.at(), insides.floors().find((f) => f.building === building && f.floor === floor)];
    const d = live?.doors.find((o) => o.door === door);
    if (!d) return;
    if (toDoor(d, here.x, here.z) <= WITHIN) return void outbreak.doorways.toggle(d, here);
    // On their side of it, a step before it.
    const side = (here.x - d.x) * d.nx + (here.z - d.z) * d.nz < 0 ? -1 : 1;
    walk.send({ x: d.x + d.nx * side * 0.8, z: d.z + d.nz * side * 0.8, level: 0, inside: { building, floor, stair: null } }, { run, found });
    outbreak.doorways.want(d);
  };
  /** Into a train by the door that was pointed at, or out of it: one that is shut is pushed open first. */
  const throughCarriage = ({ door, within, before }: Pointed, here: Spot, run: boolean): void => {
    const isIn = (here.x - door.x) * door.nx + (here.z - door.z) * door.nz < 0;
    if (outbreak.doors.isOpen(door)) return walk.send(isIn ? before : within, { run, found });
    if (toDoor(door, here.x, here.z) <= WITHIN) return void outbreak.doorways.toggle(door, here);
    walk.send(isIn ? within : before, { run, found });
    outbreak.doorways.want(door);
  };
  /** The way to what somebody inside pointed at. */
  const goTo = (meant: Meant, building: number, floor: number, run: boolean): void => {
    if (meant.kind === 'leaf') return goToDoor(meant.door, building, floor, run);
    const on = (f: number, [x, z]: readonly [number, number]): Spot => ({ x, z, level: 0, inside: { building, floor: f, stair: null } });
    if (meant.kind === 'door') return walk.send({ ...outsideOf(meant.door), level: 0 }, { run, found });
    if (meant.kind === 'stair' && isWell(meant.core)) {
      const [x, z] = offOf(meant.core, true);
      return walk.send({ x, z, level: 1 }, { run, found });
    }
    const target = meant.kind === 'floor' ? on(floor, [meant.x, meant.z]) : meant.kind === 'lift' ? on(floor, inLift(meant.core)) : meant.up ? on(floor + 1, headOf(meant.core)) : on(floor - 1, footOf(meant.core));
    walk.send(target, { run, found });
  };
  /** Whoever carries a ladder and points at a wall over the ground floor goes there with it. */
  const goesToWall = (line: ReturnType<typeof lineAt>, hit: ReturnType<typeof pick>, run: boolean): boolean => {
    if (!allOf(things.moves.carry).some((s) => s.id === 'ladder')) return false;
    const y = line.from.y + ((line.to.y - line.from.y) * Math.hypot(hit.x - line.from.x, hit.z - line.from.z)) / (Math.hypot(line.to.x - line.from.x, line.to.z - line.from.z) || 1e-9);
    if (y < 2.4 || Math.hypot(hit.x - walk.at().x, hit.z - walk.at().z) > LADDER_AWAY) return false;
    const spot = nearestFree(map, hit.x - (hit.x - line.from.x) * 0.02, hit.z - (hit.z - line.from.z) * 0.02, PERSON);
    walk.send(spot, { run, found });
    return true;
  };
  frame(0, { dx: 0, dz: 0 }, true);
  return {
    city,
    walk,
    time,
    insides,
    outbreak: () => outbreak,
    beginAt(minute) {
      counts = runAll(outbreakSteps(place, seed, time.clock(), minute, counts?.rule));
      homes = new KnownHomes();
      outbreak = startOutbreak();
      insides.forget();
      frame(0, { dx: 0, dz: 0 }, true);
    },
    later(hours) {
      const minute = minutesOf(time.clock()) + hours * 60;
      time.set({ day: 1 + Math.floor(minute / 1440), minute: minute % 1440 });
      living.pass(0);
      if (counts) counts = runAll(outbreakSteps(place, seed, time.clock(), counts.began, counts.rule));
      const { doors: _, ...rest } = outbreak.kept();
      outbreak = startOutbreak({ ...rest, doors: outbreak.doors.kept() });
      insides.forget();
      frame(0, { dx: 0, dz: 0 }, true);
    },
    drawnOf: () => turned.stats(),
    crouched: () => crouched,
    crouch: (on) => void (crouched = on),
    setQuality(next) {
      city.setQuality(next);
      if (next === level) return;
      level = next;
      carriages.setQuality(level);
      vehiclesView.setQuality(level);
      turned.dispose();
      turned = new TurnedView(stage.scene, level, seed);
      litter.dispose();
      litter = new Litter(stage.scene, city, level);
      pools.dispose();
      pools = new Litter(stage.scene, city, level);
      trainLitter.dispose();
      trainLitter = new Litter(stage.scene, city, level);
      goingLitter.dispose();
      goingLitter = new Litter(stage.scene, city, level);
    },
    door: () => (riding || motoring.aboard() ? null : outbreak.doorways.beside(walk.at())),
    turnDoor() {
      const beside = riding || motoring.aboard() ? null : outbreak.doorways.beside(walk.at());
      if (beside) outbreak.doorways.toggle(beside.door, walk.at());
    },
    smith,
    climber,
    lockedBy: (l) => ('door' in l ? (outbreak.doors.isLocked(l.door) ? (l.door.lock ?? null) : null) : smith.lockOn(l.box)),
    canLock() {
      const own = riding || motoring.aboard() ? null : outbreak.doorways.beside(walk.at());
      return own && smith.locks(own.door);
    },
    lockDoor() {
      const own = riding ? null : outbreak.doorways.beside(walk.at());
      if (own) smith.lock(own.door);
    },
    things,
    motoring,
    rails,
    trains,
    living,
    fighting,
    fight(target, run = false) {
      if (riding || motoring.aboard()) return;
      things.stop();
      outbreak.doorways.want(null);
      if (walk.busy()) walk.put(walk.at());
      goFor(target, run);
    },
    fightNearest() {
      if (riding || motoring.aboard() || !outbreak.crowd || !outbreak.begun()) return;
      if (fighting.target()) return fighting.send(null);
      const { crowd } = outbreak;
      const near = crowd.bodies.filter((b) => crowd.isAtHand(b, isLoaded(gripped()) ? Math.max(NEAREST, Fight.reachOf(gripped())) : NEAREST)).sort((a, b) => Math.hypot(a.at.x - walk.at().x, a.at.z - walk.at().z) - Math.hypot(b.at.x - walk.at().x, b.at.z - walk.at().z))[0];
      if (near) goFor(near);
    },
    loadGun: () => loadGun(),
    held() {
      const doing = fighting.doing();
      return doing?.is === 'held' ? { by: outbreak.crowd?.holding.length ?? 0, share: doing.share } : null;
    },
    usable() {
      if (riding || motoring.aboard() || walk.busy() || living.posture() || living.using() || fighting.isBusy() || walk.at().air?.climb) return null;
      // Asked in every frame, and worked out again only after a step.
      const here = walk.at();
      const { x, z, level: onLevel, inside } = here;
      const name = `${x.toFixed(1)} ${z.toFixed(1)} ${onLevel} ${inside?.building} ${inside?.floor} ${inside ? insides.house(inside.building)?.things(inside.floor).length : 0}`;
      if (name !== beside.name) {
        const seat = () => trains.seatNear(here, floorOf(here));
        beside = { name, does: waterHere() ? 'water' : (things.nearestUse(1.7)?.use?.use.does ?? seat()?.use?.use.does ?? null) };
      }
      return beside.does ? { does: beside.does } : null;
    },
    useIt() {
      if (riding || motoring.aboard() || walk.busy()) return;
      smith.leave();
      if (waterHere()) return living.usePond();
      const found = things.nearestUse(1.7);
      if (found) return things.go(found, false);
      const seat = trains.seatNear(walk.at(), floorOf(walk.at()));
      if (seat) living.use(seat);
    },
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
    over() {
      const { x, y, z } = standing();
      return { x, y: y + 2, z };
    },
    reach() {
      if (riding || motoring.aboard()) return;
      smith.leave();
      fighting.send(null);
      // At arm's length what is ridden or driven comes before what lies further off.
      const machine = motoring.nearest(0.9);
      if (machine) return motoring.go(machine, false);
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
      const { core } = (riding || walk.busy() || !living.power() ? null : liftHere()) ?? {};
      return core ? { floors: Array.from({ length: core.to - core.from + 1 }, (_, i) => core.from + i), floor: walk.at().inside?.floor ?? core.to, ...(isWell(core) ? { platform: core.to } : {}) } : null;
    },
    stuckLift: () => !living.power() && !walk.busy() && liftHere() !== null,
    rides: () => (riding ? carAt(riding.building, riding.core.id) : null),
    ride(floor) {
      const [here, at] = [liftHere(), walk.at()];
      if (riding || !living.power() || !here || outbreak.crowd?.holding.length) return;
      const { building, core } = here;
      const now = at.inside?.floor ?? core.to;
      if (floor === now || floor < core.from || floor > core.to) return;
      // Whomever they fought stays behind.
      fighting.send(null);
      walk.put(at);
      riding = Object.assign(createRide(now, floor), { building, core });
      worldSound.onLift('start', at);
    },
    sendInto(building, floor, x, z) {
      if (motoring.aboard()) return;
      fighting.send(null);
      things.stop();
      outbreak.doorways.want(null);
      walk.send({ x, z, level: 0, inside: { building, floor, stair: null } }, { found });
    },
    sendTo(x, z, level = 0, run = false) {
      if (motoring.aboard()) return;
      fighting.send(null);
      things.stop();
      outbreak.doorways.want(null);
      walk.send({ x, z, level }, { doorAt, found, run });
    },
    isFoeAt: (right, up) => foeAt(lineAt(right, up)) !== null,
    sendToSeen(right, up, run) {
      if (riding || motoring.aboard()) return;
      motoring.leave();
      things.stop();
      outbreak.doorways.want(null);
      // They let go of the lock that they stood before.
      smith.leave();
      climber.face(null);
      const line = lineAt(right, up);
      const here = walk.at();
      toSwitch = false;
      // One of the turned comes before all else, and a tap on anything else breaks off.
      const foe = foeAt(line);
      if (foe) {
        if (walk.busy()) walk.put(here);
        return goFor(foe, run);
      }
      fighting.send(null);
      const fallen = drawnAt(line, true)?.fallen;
      const body = fallen && things.onDead(fallen);
      if (body) return things.go(body, run);
      const wall = living.lampSwitch();
      if (wall && intoBox(line, { x: wall.x, z: wall.z, turn: Math.atan2(wall.nz, wall.nx), halfDeep: 0.1, halfWide: 0.17, foot: standing().y + SWITCH_HIGH - 0.19, top: standing().y + SWITCH_HIGH + 0.19 }) !== null) {
        if (wall.near) return living.turnLamp();
        toSwitch = true;
        return walk.send({ ...here, x: wall.x + wall.nx * 0.55, z: wall.z + wall.nz * 0.55 }, { run, face: { x: -wall.nx, z: -wall.nz } });
      }
      const [house, floor] = [here.inside && insides.house(here.inside.building), floorOf(here)];
      const live = house && insides.floors().find((f) => f.building === house.frame.building && f.floor === floor);
      const shown = house && floor !== null ? rooms.shownOn(house.frame.building, floor) : null;
      const along = house && floor !== null ? pickAlong(house, floor, line, shown ? (c) => shown.stair(c.id) : undefined, live ? rooms.leavesOn(live, standOf(live)) : []) : null;
      const far = Math.hypot(line.to.x - line.from.x, line.to.z - line.from.z) || 1e-9;
      const hit = pick(place, map, line, city.topOf, insides.isOpen);
      // A house before a train hides its doors.
      const carriage = trains.pointed(line, here, floor, hit.building === null ? Infinity : Math.hypot(hit.x - line.from.x, hit.z - line.from.z) / far);
      if (carriage) return throughCarriage(carriage, here, run);
      const thing = things.pointed(line, shown, floor, along);
      const opening = climber.pointed(line, floor, (o) => {
        const nth = live ? wallOf(live, o) : -1;
        return nth >= 0 && shown ? shown.wall(nth) : Infinity;
      });
      // What is nearer to the eye than the wall comes first, and a house before a ladder hides it.
      const behind = opening && !here.inside && hit.building !== null && Math.hypot(hit.x - line.from.x, hit.z - line.from.z) / far < opening.t - 0.9 / far;
      if (opening && !behind && !(thing && 'containers' in thing) && (!along || along.meant.kind === 'floor' || opening.t < along.t)) return climber.go(opening.what, run);
      if (thing) return things.go(thing, run);
      const machine = motoring.pointed(line, Math.min(along?.t ?? Infinity, here.inside && !isIndoors(here) ? Infinity : Math.hypot(hit.x - line.from.x, hit.z - line.from.z) / far), floor);
      if (machine && !here.air) return motoring.go(machine, run);
      if (house && floor !== null && along) return goTo(along.meant, house.frame.building, floor, run);
      // Up on a roof a tap on it is a spot of it.
      const top = here.air?.roof;
      if (top && (hit.building === null || hit.building === top.building)) {
        const t = (top.y - line.from.y) / (line.to.y - line.from.y);
        const [x, z] = [line.from.x + (line.to.x - line.from.x) * t, line.from.z + (line.to.z - line.from.z) * t];
        const on = insides.roof?.(top);
        if (t > 0 && on && isOnRoof(on, x, z)) return walk.send(onRoof(top, x, z), { run, found });
      }
      // With a ladder a tap on the upper half of a house means its wall.
      if (!here.inside && !here.air && hit.building !== null && goesToWall(line, hit, run)) return;
      const pile = here.inside || hit.building !== null ? null : things.pileOutside(hit);
      if (pile) return things.go(pile, run);
      const door = hit.building === null ? null : doorFor(doors, hit.building, hit, here);
      if (!door) return walk.send(hit, { run, found });
      // Whoever points at a door means that one, also when they found it locked before.
      insides.tried.delete(`${place.buildings[door.building]?.id}:out:${doors.filter((d) => d.building === door.building).indexOf(door)}`);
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
    frame: (dt, way, sure, hands) => frame(dt, way, false, sure, hands),
    dispose() {
      mark.dispose();
      plate.dispose();
      climbView.dispose();
      turned.dispose();
      carriages.dispose();
      vehiclesView.dispose();
      litter.dispose();
      pools.dispose();
      trainLitter.dispose();
      goingLitter.dispose();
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
  /** Shared sound engine and device sound settings. */
  sound?: SoundEngine;
  setSound?(next: SoundSetting): void;
  /** Tells the camera which touches are not its own. */
  setStick(stick: Stick | null): void;
  /** Tells tests and the curious what is there. */
  setWorld(world: World | null): void;
  /** Plays on from another state of the same game: the morning that it goes back to. The tab keeps its hold on the save. */
  again(save: Save): void;
  /** Back to the title, which says why when there is a reason. Everything of this game is gone by then. */
  leave(note?: string): void;
}

/** The same spot, or right outside when there is no such floor or stair in that building. */
function sound(start: Spot, insides: Insides): Spot {
  const { x, z, inside, air } = start;
  // On a wall they are where the save says, whatever is there.
  if (air || !inside) return start;
  const house = insides.house(inside.building);
  const there = house?.storey(inside.floor) && (!inside.stair || house.frame.cores[inside.stair.core]);
  if (!there) return { x, z, level: 0 };
  // Something may stand there that was not there when the game was saved.
  const [plan, map] = inside.stair ? [undefined, null] : [house?.known(inside.floor), house?.mapOf(inside) ?? null];
  return plan && map ? { ...start, ...freeIn(plan, map, start) } : start;
}

/** Where the save says that the person is. One in a building that is not there any more is right outside. */
export function startOf({ player, climbing }: Pick<Save, 'player' | 'climbing'>, place: PlaceFile): Spot {
  const { x, z, floor, stair } = player;
  if (climbing.air) return climbing.air.climb ? onClimb(climbing.air.climb, climbing.air.gone) : onRoof(climbing.air.roof, x, z);
  // Outside, floor 1 is the deck of a bridge.
  if (player.building === null) return { x, z, level: floor === 1 ? 1 : 0 };
  const building = place.buildings.findIndex((b) => b.id === player.building);
  return building < 0 ? { x, z, level: 0 } : { x, z, level: 0, inside: { building, floor, stair } };
}

/** What is kept of things, but for the pockets of those who are only a stain by now. */
function withoutGone({ things, outbreak }: World): ReturnType<Things['kept']> {
  const kept = things.kept();
  const { [ON_THE_DEAD]: pockets, ...opened } = kept.opened;
  if (!pockets) return kept;
  const there = new Set(outbreak().crowd?.dead.lying.map((f) => f.who.id) ?? []);
  const left = Object.fromEntries(Object.entries(pockets).filter(([id]) => there.has(id)));
  return { ...kept, opened: Object.keys(left).length > 0 ? { ...opened, [ON_THE_DEAD]: left } : opened };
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
  let { face } = save;
  /** What lies before them and what they carry, while it is on the screen. */
  let panel: ThingsPanel | null = null;
  /** The save of the last sleep, as this tab knows it, and when that is. */
  let kept: Save | null = null;
  const morning = await store.morningAt(save.id);
  let keptAt: Clock | null = morning.ok ? morning.value : null;
  /** They died: nothing is written any more but the morning that the game goes back to. */
  let ended: Save | null = null;
  let { backup } = save;
  if (place) {
    const line = h('p', '');
    const tell = (share: number): void => void (line.textContent = fill(S.building, { percent: Math.floor(share * 100) }));
    tell(0);
    // Nothing is drawn meanwhile: all the time goes to the work.
    stage.stop();
    ui.replaceChildren(h('div', 'building', line));
    try {
      world = await openWorld(stage, view, { place, look, start: startOf(save, place), doorsRule: save.doorsRule, visited: { floors: save.floors, stairs: save.stairs }, quality: deps.quality, seed: save.seed, clock: save.clock, living: save.living, climbing: save.climbing, ...(deps.sound ? { audio: deps.sound } : {}), onNews: (news) => tellNews(news), onSafe: () => keepMorning(), onDied: (of) => void dies(of), carry: save.carry, kept: { opened: save.opened, lying: save.lying }, outbreak: { kept: unpackOutbreak(save.outbreak, save.doors) }, unlocked: save.unlocked, vehicles: save.vehicles, onShort: () => notify(S.cannotReach),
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
    const outbreak = world?.outbreak().kept();
    return { ...save, ...world?.insides.visited(), ...(world ? withoutGone(world) : {}), ...(outbreak ? { outbreak: packOutbreak(outbreak), doors: outbreak.doors } : {}), ...(world ? { living: world.living.kept(), climbing: world.climber.kept(at?.air), vehicles: world.motoring.kept(world.rails.railway.kept()) } : {}), person: look, face, backup, player, clock: world ? { ...world.time.clock() } : save.clock, playedSeconds: clock.seconds(performance.now()) };
  };
  /** The next write is also the morning that the game goes back to. */
  let morningDue = false;
  const write = async (): Promise<void> => {
    if (left) return;
    const isMorning = morningDue;
    morningDue = false;
    const written = await store.write(ended ?? asItIs(), Date.now(), isMorning && !ended);
    // Without storage the title already says that nothing is kept.
    // By the time a slow write comes back there may be another game.
    if (written.ok || !store.usable || left) return;
    morningDue ||= isMorning;
    if (written.error === 'changed-elsewhere') lost();
    else notify(S.notSaved);
  };
  /** Floors that are new and cupboards that were changed: both are worth keeping soon. */
  const steppedOn = (): number => (world?.insides.steppedOn() ?? 0) + (world?.things.stuff.changes ?? 0);
  const { keep, tick } = createKeeper(write, clock.seconds(performance.now()), steppedOn());
  /** From here on the game goes back to this moment when they die. */
  function keepMorning(): void {
    const now = asItIs();
    // Floors that are visited later are no part of it.
    kept = { ...now, floors: { ...now.floors }, stairs: { ...now.stairs } };
    keptAt = now.clock;
    morningDue = true;
    void keep();
  }
  function tellNews(news: News): void {
    if (news.say === 'held') shutThings();
    if (news.say === 'hurt' && !news.turned) edge.struck();
    if (news.say === 'woke') deps.sound?.playNow('ui-wake');
    else if (news.say === 'broke') deps.sound?.playNow('weapon-break');
    else if (news.say === 'winded') deps.sound?.playNow('breath-pant');
    else if (news.say === 'power-off' || news.say === 'power-cut') deps.sound?.playNow('power-down');
    else if (news.say === 'power-back') deps.sound?.playNow('power-up');
    const text = newsText(news);
    if (text) notify(text);
  }
  async function dies(of: Death): Promise<void> {
    deps.sound?.silenceBeds();
    deps.sound?.playNow('ui-death');
    shutThings();
    shutBody();
    const at = asItIs();
    const read = kept ? null : await store.loadMorning(save.id);
    const back = kept ?? (read?.ok ? read.value : null) ?? save;
    // What was played is played, and a file that was taken out was taken out.
    ended = { ...back, place, playedSeconds: at.playedSeconds, backup };
    // Whoever closes the game now opens it on that morning.
    await keep();
    if (left) return;
    const last = diedFace(shownFace(face, { look, worn: at.carry.worn, wounds: at.living.body.wounds }), of, createRng(save.seed).fork('died', at.clock.day));
    ui.append(deathScreen({ of, clock: at.clock, back: ended.clock, face: last }, () => {
      const next = ended as Save;
      halt();
      left = true;
      deps.setWorld(null);
      world?.dispose();
      deps.again(next);
    }, inSay));
  }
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
    const found = world.things.open();
    const { living } = world;
    const who = found?.fallen?.who;
    panel = thingsPanel(moves, { face, wounds: () => living.body.wounds, dead: who ? faceOfDead(save.seed, who, { look, face }) : null, close: shutThings, say: notify, knows: knowsOf(world.living, moves, found, shutThings, () => panel?.refresh(), (k) => (place && world ? keyWords(k, place, world.walk.at()) : ''), () => world?.loadGun(), world.motoring) });
    ui.append(panel.element);
  }
  function shutPanel(): void {
    panel?.stop();
    panel?.element.remove();
    panel = null;
  }
  /** The body in full, while it is on the screen. */
  let bodily: BodyPanel | null = null;
  function shutBody(): void {
    bodily?.stop();
    bodily?.element.remove();
    bodily = null;
  }
  const edge = veil();
  const toggleBody = (): void => {
    if (!world || bodily) return shutBody();
    shutThings();
    bodily = bodyPanel(face, { look, worn: world.things.moves.carry.worn }, shutBody);
    ui.append(bodily.element);
  };
  function shutThings(): void {
    shutPanel();
    world?.things.stop();
  }
  /** Play stops, and the game stands still. */
  const halt = (): void => {
    deps.sound?.silenceBeds();
    shutThings();
    shutBody();
    window.removeEventListener('keydown', onKey);
    over?.();
    back.disabled = true;
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onPageHide);
    stage.onFrame(null);
    stick?.remove();
    noTaps?.();
    wheel?.stop();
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
      deps.sound?.silenceBeds();
      const closed = (): void => {
        over = null;
        stage.start();
      };
      over = showAreaMap(ui, place, world?.walk.at() ?? save.player, { close: closed, walk: (x, z) => world?.sendTo(x, z) });
    });
  const level =
    world &&
    qualityButton(deps.quality, (quality) => {
      world?.setQuality(quality);
      deps.setQuality(quality);
    });
  // Until there are mirrors and wardrobes. The person stands behind the screen, and the picture rests.
  const openMaker =
    world &&
    button(S.appearance, () => {
      stage.stop();
      deps.sound?.silenceBeds();
      const shut = (): void => {
        over = null;
        maker.stop();
        maker.element.remove();
        stage.start();
      };
      const maker = makePerson({ look, face }, createRng(clock.seconds(performance.now()) * 1000).fork('person', save.seed), {
        note: S.personInPlay,
        clothes: false,
        worn: world.things.moves.carry.worn,
        wounds: world.living.body.wounds,
        back: shut,
        done(next) {
          world?.setLook(next.look);
          look = world?.things.moves.look ?? next.look;
          face = next.face;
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
    if (world?.walk.at().air?.climb) return notify(S.holdsOn);
    const was = panel !== null;
    deps.sound?.playNow('bag-zip', 1, was ? 0.92 : 1.06);
    shutThings();
    if (was) return;
    // One stands still to look into a bag: whoever was on their way anywhere stops.
    if (world?.walk.busy()) world.walk.put(world.walk.at());
    showThings();
  };
  const openBag = world && button(S.bag, toggleBag);
  const useClimb = (): void => {
    if (!world || world.motoring.aboard()) return;
    shutThings();
    world.climber.before() ? world.climber.face(null) : world.climber.use();
  };
  const crouch = (): void => world?.crouch(!world.crouched());
  /** On a PC: E searches what is nearest, B or I opens the bag, Escape closes it; F shuts or opens the door beside them, G locks it, V climbs what is near or says what can be done about it, X loads the gun in their hand, C crouches and gets up again, Q goes at the nearest of the turned or lets go of it. */
  const onKey = (e: KeyboardEvent): void => {
    if (over || !world || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const { living } = world;
    if (ended) return;
    if (e.code === 'Escape' && panel) shutThings();
    else if (e.code === 'Escape' && (living.using() || living.posture() || bodily)) (living.stop(), shutBody());
    else if (e.code === 'Space') (e.preventDefault(), living.pause(!living.isPaused()));
    else if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3' || e.code === 'Digit4') living.hurry(RATES[Number(e.code.slice(5)) - 1] as number);
    else if (world.motoring.aboard() && e.code === 'KeyE') world.motoring.getOut();
    else if (world.motoring.aboard() && e.code === 'KeyX') world.motoring.engine();
    else if (world.motoring.aboard() && e.code === 'KeyH') world.motoring.horn();
    else if (e.code === 'KeyR') world.useIt();
    else if (e.code === 'KeyL') living.lampSwitch()?.near && living.turnLamp();
    else if (e.code === 'KeyT') living.torch() && living.turnTorch();
    else if (e.code === 'KeyH') toggleBody();
    else if (e.code === 'KeyB' || e.code === 'KeyI') toggleBag();
    else if (e.code === 'KeyE') panel ? shutThings() : world.reach();
    else if (e.code === 'KeyF') world.turnDoor();
    else if (e.code === 'KeyG') world.lockDoor();
    else if (e.code === 'KeyV') useClimb();
    else if (e.code === 'KeyX') world.loadGun();
    else if (e.code === 'KeyQ') world.fightNearest();
    else if (e.code === 'KeyC') crouch();
  };
  window.addEventListener('keydown', onKey);
  const time = world?.time;
  const sky = time && lookPanel(time.override(), () => time.shown().minute / 60, (choice) => time.show(choice));
  const audioUi = deps.sound && soundPanel({ muted: deps.sound.isMuted(), volume: deps.sound.volume() }, (next) => {
    deps.sound?.setMuted(next.muted);
    deps.sound?.setVolume(next.volume);
    deps.setSound?.(next);
  });
  if (sky && audioUi) {
    sky.toggle.addEventListener('click', () => {
      if (!sky.panel.hidden) {
        audioUi.panel.hidden = true;
        audioUi.toggle.ariaExpanded = 'false';
      }
    });
    audioUi.toggle.addEventListener('click', () => {
      if (!audioUi.panel.hidden) {
        sky.panel.hidden = true;
        sky.toggle.ariaExpanded = 'false';
      }
    });
  }
  ui.replaceChildren(h('div', 'hud', back, openMap, openBag, level, audioUi?.toggle ?? null, sky?.toggle ?? null, openMaker));
  if (sky) ui.append(sky.panel);
  if (audioUi) ui.append(audioUi.panel);
  /** How long was played when the file was made that the player may take. */
  let madeAt = 0;
  const note =
    place &&
    backupNote({
      // Of the game itself, not of what is stored: a file matters most when the device keeps nothing any more.
      async file() {
        const now = asItIs();
        madeAt = now.playedSeconds;
        const morning = kept ?? (await store.loadMorning(save.id).then((r) => (r.ok ? r.value : null)));
        return saveFile(await toFile(now, createSqueezer(), morning && morningOf(morning)), { name: now.name, day: now.clock.day });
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
  const thumb = world && actions({ door: () => world?.turnDoor(), lock: () => world?.lockDoor(), load: () => world?.loadGun(), climb: useClimb, crouch, use: () => world?.useIt(), lamp: () => world?.living.turnLamp(), torch: () => world?.living.turnTorch() });
  if (thumb) ui.append(thumb.element);
  /** What can be done in a car, while its engine is on: asked for by its button. */
  let more = false;
  const wheel = world && driving({ engine: () => world?.motoring.engine(), out: () => world?.motoring.getOut(), horn: () => world?.motoring.horn(), more: () => void (more = !more) });
  if (wheel) ui.append(wheel.element);
  const days = world?.living ?? null;
  const hours = days && clockPanel({ pause: () => days.pause(!days.isPaused()), rate: (r) => days.hurry(r), body: toggleBody });
  const told_ = days && signs(toggleBody);
  const marks = days && woundSign(toggleBody);
  const grip = days && heldSign();
  const menu = days && useMenu(() => {
    world?.smith.leave();
    more = false;
    if (!world?.motoring.aboard()) world?.motoring.leave();
    world?.climber.face(null);
    days.stop();
  });
  const dark = days && night(() => days.stop());
  if (hours && told_ && marks && grip && menu && dark) {
    ui.prepend(edge.element);
    ui.append(h('div', 'days', hours.element, h('div', 'state', told_.element, marks.element)), grip.element, menu.element, dark.element);
  }
  /** What they were doing in the last frame: when it is done the screen of things shows what is left. */
  let busyWith = false;
  let stuck = false;
  /** Whether they know that it has begun. */
  let told = world?.outbreak().begun() ?? true;

  const stick = world && attachStick(canvas, ui);
  const across = (x: number): number => (x / canvas.clientWidth) * 2 - 1;
  const upward = (y: number): number => 1 - (y / canvas.clientHeight) * 2;
  const ring = searchRing();
  ui.append(ring.element);
  const noTaps = world && attachTaps(canvas, (x, y, double) => world?.sendToSeen(across(x), upward(y), double), true, (x, y) => {
    // A hold says what lies there.
    const piles = world?.liesAt(across(x), upward(y)) ?? [];
    if (piles.length > 0) notify(piles.map(inWords).join('、'));
  }, (x, y) => {
    // The thumb has its corner, but one of the turned may stand there on the screen too.
    if (world?.isFoeAt(across(x), upward(y))) world.sendToSeen(across(x), upward(y), false);
  });
  deps.setStick(stick);
  deps.setWorld(world);
  if (world && stick) {
    const { frame } = world;
    stage.onFrame((dt) => {
      const aboard = world?.motoring.aboard() ?? null;
      frame(dt, steer(stick.read(), view.orbit().yaw), undefined, aboard ? handsOf(stick.read(), wheel?.pedal() ?? 0) : undefined);
      const board = ended || days?.sleeping() ? null : (world?.motoring.dash() ?? null);
      if (!board) more = false;
      wheel?.show(board && { ...board, more });
      if (thumb) thumb.element.hidden = board !== null;
      const cabin = world?.lift() ?? null;
      lift?.show(cabin, world?.rides() ?? null);
      const door = world?.door() ?? null;
      const outbreak = world?.outbreak();
      // The buttons of a lift stand where more than two of these would cover them.
      const usable = panel || cabin ? null : (world?.usable() ?? null);
      const torch = cabin ? null : (days?.torch() ?? null);
      const { dark: gloom } = days?.here() ?? { dark: 0 };
      const wall = days?.power() && !panel && !cabin ? days.lampSwitch() : null;
      const lamp = wall?.near ? wall : null;
      thumb?.show({ door: door && { open: door.open, free: door.free, locked: door.locked }, lock: door !== null && !panel && !cabin && world?.canLock() != null, gun: panel || cabin ? null : (world?.things.moves.rounds() ?? null), crouched: world?.crouched() ?? false, loud: outbreak?.loud() ?? 0, use: usable ? S[`use_${usable.does}`] : null, climb: panel || cabin || !world || aboard || world.climber.before() || days?.posture() || days?.sleeping() ? null : nearWord(world.climber.near()), lamp: lamp ? lamp.on : null, torch: torch && (torch.on || gloom > 0.3) ? torch.on : null, breath: days ? breathShown(days.body) : null });
      const isStuck = world?.stuckLift() ?? false;
      if (isStuck && !stuck) notify(S.liftDead);
      stuck = isStuck;
      if (days && world) {
        const asleep = days.sleeping() !== null;
        const now = world.time.clock();
        hours?.show({ clock: now, paused: days.isPaused(), rate: days.rate(), hidden: asleep || ended !== null });
        told_?.show(days.body, days.minute(), asleep || ended !== null);
        marks?.show(days.body.wounds, days.minute(), asleep || ended !== null);
        grip?.show(ended ? null : world.held());
        edge.show(asleep || ended ? 0 : feltFever(days.body, days.minute()) * FEVER.dims);
        dark?.show(asleep ? now : null, !days.sleeping()?.fell);
        const stands = world.walk.speed() < 0.05 && !world.walk.busy();
        menu?.show(asleep || panel ? null : ((stands ? lockMenu(world.smith, days, (l) => world?.lockedBy(l) ?? null) : null) ?? (stands ? climbMenu(world.climber, days, world.outbreak().doors, world.walk.at().air != null) : null) ?? menuOf(days) ?? (stands ? motorMenu(world.motoring, world.rails, days, more) : null)));
        const minute = days.minute();
        bodily?.show({ body: days.body, minute, effect: days.effect(), power: !days.power() ? 'off' : isFailing(days.utilities, minute) ? 'failing' : 'on', tap: tapAt(days.utilities, minute), kept: keptAt, wounds: bodily ? woundLines(days) : [], pills: bodily ? pillsFor(days, world.things.moves) : [] });
        const doing = days.doing() !== null;
        if (busyWith && !doing) panel?.refresh();
        busyWith = doing;
        // Batteries go into the torch, and a lamp runs empty, while the bag is open.
        panel?.sync();
      }
      if (outbreak && !told && outbreak.begun()) {
        told = true;
        const way = wayTo(outbreak.spread, world?.walk.at() ?? { x: 0, z: 0 });
        if (way !== null) notify(fill(S.itBegins, { way: S.ways.split(' ')[way] as string }));
      }
      // Whoever walks on has closed their bag.
      if (panel && Math.max(world?.walk.speed() ?? 0, Math.abs(world?.motoring.motion()?.speed ?? 0)) > 0.1) shutThings();
      const searched = world?.things.search() ?? null;
      const doing = days?.doing() ?? null;
      const own = doing && world ? world.over() : null;
      const share = searched?.share ?? doing?.share ?? 0;
      const seen = searched ? world?.onScreen(searched.top) : own && world?.onScreen(own);
      ring.show((searched || doing) && seen ? { share, x: ((seen.right + 1) / 2) * canvas.clientWidth, y: ((1 - seen.up) / 2) * canvas.clientHeight } : null);
      const seconds = clock.seconds(performance.now());
      tick(seconds, steppedOn());
      if (remindNow(backup, lastSeen, seconds)) note?.show(hoursSince(backup, seconds));
      lastSeen = seconds;
    });
  }
  // One that has none yet gets it now: a new game, and a save from before there were any.
  // Storage that does not answer just now may well have one, which is not to be lost.
  if (world && morning.ok && !keptAt) keepMorning();
  stage.start();
  hold.onAsked(keep);
  hold.onLost(lost);
}
