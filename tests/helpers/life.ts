import { HEADLAMPS } from '../../src/content/vehicles.ts';
import { weaponOf } from '../../src/sim/fight/blow.ts';
import { createRng } from '../../src/core/rng.ts';
import { runAll } from '../../src/core/steps.ts';
import { contains } from '../../src/core/poly.ts';
import { type Climber, createClimber } from '../../src/game/climber.ts';
import { createFighting, type Fighting } from '../../src/game/fighting.ts';
import { createInsides, type Insides, type LiveFloor, type Made } from '../../src/game/insides.ts';
import { createLiving, type Living, type News } from '../../src/game/living.ts';
import { createLocksmith, type Locksmith } from '../../src/game/locksmith.ts';
import { createMishaps, type Mishaps } from '../../src/game/mishaps.ts';
import { createMotoring, type Motoring } from '../../src/game/motoring.ts';
import { createOutbreak, meanwhileOf, minutesOf, type Outbreak, outbreakSteps } from '../../src/game/outbreak.ts';
import { createThings, type Parked, type Things } from '../../src/game/things.ts';
import { createTrains } from '../../src/game/trains.ts';
import { createWalk, LONGEST, type Walk } from '../../src/game/walker.ts';
import { createWorldTime, type WorldTime } from '../../src/game/worldTime.ts';
import { isInside } from '../../src/sim/building/locks.ts';
import { runsInto } from '../../src/sim/building/passing.ts';
import type { HungDoor } from '../../src/sim/building/shutting.ts';
import { windowsOf } from '../../src/sim/building/windows.ts';
import type { Death } from '../../src/sim/body/body.ts';
import { canHold } from '../../src/sim/body/wounds.ts';
import type { Spot } from '../../src/sim/city/levels.ts';
import type { Furnished } from '../../src/sim/city/props.ts';
import { propsAndMap } from '../../src/sim/city/props.ts';
import { noRigs } from '../../src/sim/climb/rigs.ts';
import type { Told } from '../../src/sim/fight/fight.ts';
import { gunOf } from '../../src/sim/fight/shot.ts';
import { KnownHomes } from '../../src/sim/outbreak/homes.ts';
import type { Spread } from '../../src/sim/outbreak/spread.ts';
import { storyOf } from '../../src/sim/outbreak/story.ts';
import { defaultLook, type Look } from '../../src/sim/person/look.ts';
import type { PlaceFile } from '../../src/sim/place/shape.ts';
import { freshLiving } from '../../src/sim/save/living.ts';
import { felt, startingCarry } from '../../src/sim/things/carry.ts';
import { STREET } from '../../src/sim/things/contents.ts';
import { costOf, guardOf } from '../../src/sim/things/guard.ts';
import type { Stack } from '../../src/sim/things/stack.ts';
import { type Hands, NO_HANDS } from '../../src/sim/vehicle/drive.ts';
import { Fleet } from '../../src/sim/vehicle/fleet.ts';
import { wheelSteps } from '../../src/sim/vehicle/wheels.ts';
import { hasPower, utilitiesOf } from '../../src/sim/world/utilities.ts';
import { sunAt } from '../../src/sim/world/sun.ts';
import type { Someone } from '../../src/sim/zombie/crowd.ts';
import { STRETCH } from '../../src/content/time.ts';

/**
 * The whole game with no screen: every part that `play.ts` puts together, in the order in which its frame asks them, and
 * nothing that draws. Nothing in it asks how fast the machine is, so the same seed is the same life everywhere.
 * `survivor.ts` plays it.
 */
export interface Life {
  place: PlaceFile;
  seed: number;
  spread: Spread;
  fleet: Fleet;
  time: WorldTime;
  insides: Insides;
  walk: Walk;
  things: Things;
  living: Living;
  outbreak: Outbreak;
  smith: Locksmith;
  climber: Climber;
  fighting: Fighting;
  mishaps: Mishaps;
  motoring: Motoring;
  /** Seconds that they played, and metres on foot and on wheels. */
  played: number;
  feet: number;
  wheels: number;
  /** What they were told since it was looked at last. */
  news: News[];
  /** What they died of, once they are dead. */
  died: Death | null;
  /** Mornings that the game could go back to. */
  safe: number;
  crouch(on: boolean): void;
  crouched(): boolean;
  minute(): number;
  someone(): Someone;
  floorHere(): LiveFloor | undefined;
  gripped(): Stack | null;
  /** The door beside them: shuts or opens it, and locks one that is shut. */
  turnDoor(): boolean;
  lockDoor(): void;
  load(): void;
  /** One frame of so many seconds. Hurried time goes by whole, however long that takes. */
  frame(dt: number, hands?: Hands): void;
}

const CROUCHES = 0.5;
const RUMMAGES = 1.2;
const SHUT_AHEAD = 1.9;

export interface LifeOf {
  place: PlaceFile;
  seed: number;
  look?: Look;
  start?: Spot;
}

/** The last city that was made, with its houses: the next life in it need not wait for them again. */
let last: { place: PlaceFile; seed: number; city: Furnished; made: Made } | null = null;

export function lifeIn({ place, seed, look = defaultLook(), start = { x: 0, z: 0, level: 0 } }: LifeOf): Life {
  if (last?.place !== place || last.seed !== seed) last = { place, seed, city: propsAndMap(place, seed), made: { houses: new Map(), parts: new WeakMap() } };
  const { city, made } = last;
  const clock = { day: 1, minute: 480 };
  const { props, map: ground, doors, under } = city;
  const counts = runAll(outbreakSteps(place, seed, clock));
  const homes = new KnownHomes();
  const time = createWorldTime(clock, seed);
  const fleet = new Fleet({
    place, seed, map: ground, props, under, wheels: runAll(wheelSteps(place, seed, ground, doors)),
    story: (building) => (building === null ? 'none' : storyOf(counts, building)),
    days: () => Math.max(0, minutesOf(time.clock()) - counts.began) / 1440,
  });
  const { map } = fleet.ground;
  const powered = (): boolean => hasPower(utilitiesOf(seed), minutesOf(time.clock()));
  // No time goes by while insides are made: they are there at once, whether they were made before or not.
  const insides = createInsides(place, map, doors, seed, undefined, () => 0, meanwhileOf(() => counts, { homes: () => homes, power: powered, minute: () => minutesOf(time.clock()), unlocked: () => new Set() }), undefined, made);
  const night = (): number => {
    const { elevation } = sunAt(Math.round(time.shown().minute * 2) / 2);
    return Math.max(0, Math.min(1, (0.2 - elevation) / 0.24));
  };
  let crouched = false;
  let toward = { x: 0, z: 1 };
  const isUnhung = (from: Spot, to: Spot): boolean =>
    !from.inside && insides.doorsNear(to.x, to.z, 1).some((d) => d.kind !== 'open' && d.kind !== 'ramp' && runsInto(d, from, to) && insides.house(d.building)?.known(0) !== undefined && !insides.floors().some((f) => f.building === d.building && f.floor === 0));
  const barred = (door: HungDoor): void => {
    const at = walk.at();
    if (door.outer !== null) {
      insides.tried.add(door.name);
      if (at.inside && !isInside(door, at)) walk.put({ x: at.x, z: at.z, level: 0 });
    }
    smith.face({ door });
  };
  const walk: Walk = createWalk(map, start, () => 0, insides, () => {
    const [slows, carried, able] = [outbreak.slows(toward.x, toward.z), things.burden(), living.effect()];
    return { share: (mishaps.isDown() ? 0 : 1) * carried.share * slows * able.pace * outbreak.doorways.slows() * (crouched ? CROUCHES : 1), runs: carried.runs && able.runs && !crouched && slows > 0.5 };
  }, (at) => (at.inside?.stair && powered() ? (insides.house(at.inside.building)?.carries(at) ?? null) : null), (from, to) => {
    const door = outbreak.doorways.stops(from, to);
    if (door) barred(door);
    return door ? 'shut' : isUnhung(from, to) ? 'wait' : null;
  }, (climb, up) => climber.pace(climb, up));
  const trains = createTrains({ place, insides, spread: () => counts, isOpen: (d) => outbreak.doors.isOpen(d) });
  const floorOf = (s: Spot): number | null => {
    const house = s.inside && insides.house(s.inside.building);
    return !s.inside || house?.leadsOut(s) ? null : (house?.looksAt(s) ?? s.inside.floor);
  };
  let [cars, parkedAt]: [readonly Parked[], number] = [[], -1];
  const parkedNow = (): readonly Parked[] => {
    if (parkedAt === fleet.version) return cars;
    parkedAt = fleet.version;
    return (cars = fleet.all.filter((v) => v.facts.is === 'car' && !v.at.inside && v.at.level === 0 && v !== motoring.aboard()).map((v) => ({ id: v.id, x: v.at.x, z: v.at.z, turn: v.at.turn, variant: v.variant, home: v.home, seats: v.facts.seats })));
  };
  const things: Things = createThings({
    place, seed, outside: map, props, insides, walk: () => walk, floorOf, parked: parkedNow, beside: () => motoring.door(),
    start: { carry: startingCarry(look), look },
    hindered: () => living.hindered(),
    dead: () => outbreak.crowd?.dead.lying ?? [],
    isLocked: (found) => smith.lockOn(found) !== null,
    ages: () => living.ages(),
    on: { used: (found) => living.use(found), locked: (found) => smith.face({ box: found }), short: () => undefined, picked: () => undefined, opened: () => undefined, looks: () => undefined },
  });
  const outbreak: Outbreak = createOutbreak({
    spread: counts, homes, insides, outside: map, props, seed, air: () => ({ night: night(), rain: time.shown().sky.rain }), look: () => things.moves.look, power: powered,
    platform: (at) => trains.near(at), trainDoors: () => trains.all(), inTrain: (at) => trains.holds(at), sills: (building) => climber.sills(building),
    locked: barred, opened: (d) => void insides.tried.delete(d.name), now: () => 0,
  });
  /** What their clothes cost and turn, worked out again only when they change. */
  let clothes: { look: Look | null; worn: unknown; cost: ReturnType<typeof costOf>; guard: ReturnType<typeof guardOf> } = { look: null, worn: null, cost: { pace: 1, breath: 1, hands: 1 }, guard: () => 0 };
  const dressed = (): typeof clothes => {
    const { look: own, carry: { worn } } = things.moves;
    if (clothes.look !== own || clothes.worn !== worn) clothes = { look: own, worn, cost: costOf(own, worn), guard: guardOf(own, worn) };
    return clothes;
  };
  const wears = (): ReturnType<typeof costOf> => dressed().cost;
  const guards = (where: Parameters<ReturnType<typeof guardOf>>[0]): number => dressed().guard(where);
  const holding = (): number => outbreak.crowd?.holding.length ?? 0;
  const gripped = (): Stack | null => {
    const { held } = things.moves.carry;
    return held && canHold(living.body, weaponOf(held.id)) ? held : null;
  };
  const tells = (news: News): void => void life.news.push(news);
  const living: Living = createLiving({
    seed, start: freshLiving(), clock: time.clock, walk: () => walk, things: () => things, insides, floorOf, night, lit: () => time.shown().sky.windowsLit,
    isHunted: () => outbreak.isHunted(), wakes: () => outbreak.wakes(), isOpen: (d) => outbreak.doors.isOpen(d), isLocked: (d) => outbreak.doors.isLocked(d),
    wears, rides: () => motoring.rides(), fights: () => fighting.isBusy(), heldBy: holding,
    on: {
      news: tells,
      safe: () => void life.safe++,
      died: (of) => void (life.died ??= of),
      power: (on) => outbreak.doors.slides(insides.floors().flatMap((f) => f.doors), on),
    },
  });
  const smith: Locksmith = createLocksmith({
    seed, doors: () => outbreak.doors, at: () => walk.at(), moves: () => things.moves, living: () => living, hasLocks: () => true,
    isOpened: (found) => found.containers.every((c) => things.stuff.isOpen(c)),
    noise: (kind, at) => outbreak.noise(kind, at), guard: guards, isFree: (door) => outbreak.doorways.isFree(door, walk.at()),
    on: {
      tell: tells,
      hurt: (wound) => living.wound(wound),
      opened(found) {
        for (const c of found.containers) things.stuff.open(c);
        things.go(found, false);
      },
      through: (door) => void insides.tried.delete(door.name),
    },
  });
  const climber: Climber = createClimber({
    place, seed, insides, outside: map, props, start: noRigs(), doors: () => outbreak.doors, walk: () => walk, moves: () => things.moves, body: () => living.body,
    load: () => felt(things.moves.carry), breath: () => living.effect().breath, minute: () => living.minute(),
    stuck: () => motoring.aboard() !== null || living.sleeping() !== null || mishaps.isDown() || holding() > 0,
    guard: guards,
    begins() {
      fighting.send(null);
      things.stop();
    },
    work: (what, seconds, done) => living.work(what, seconds * living.hindered(), done),
    noise: (kind, at) => outbreak.noise(kind, at), lays: (at) => things.stuff.lay(STREET, at, { id: 'ladder', n: 1 }), locked: (pane) => smith.face({ door: pane }),
    on: {
      tell: tells,
      spends: (by) => living.spends(by),
      hurt: (wound) => living.wound(wound),
      fell(takes) {
        things.stop();
        living.startled();
        living.hurts(takes);
        living.spends(0.15);
        mishaps.lies();
      },
      sounds: () => undefined,
    },
  });
  const mishaps: Mishaps = createMishaps({
    seed: createRng(seed).fork('mishaps', 480).int(0, 0xffffffff), ways: insides, walk: () => walk, body: () => living.body, crouched: () => crouched,
    carried: () => motoring.aboard() !== null || living.sleeping() !== null || holding() > 0,
    outbreak: { isOnGlass: (at) => outbreak.isOnGlass(at), paneAt: (at) => outbreak.paneAt(at) }, guard: guards,
    on: {
      wound(one, by) {
        living.wound(one);
        tells({ say: 'hurt', kind: one.kind, place: one.place, turned: false, by });
      },
      fell(breath) {
        walk.put(walk.at());
        things.stop();
        living.startled();
        living.spends(breath);
        outbreak.noise('fall', walk.at());
      },
    },
  });
  const suffers = (one: Told): void => {
    if (one.what === 'fires') things.moves.turn({ from: 'held', at: 0 }, 1, [one.held]);
    else if (one.what === 'breath') living.spends(one.by * living.effect().breath);
    else if (one.what === 'hurt') living.hurts(one.by);
    else if (one.what === 'learns') living.learn(one.skill, one.finishes);
    else if (one.what === 'noise') outbreak.noise(one.kind, walk.at());
    else if (one.what === 'wound') {
      living.wound(one.wound);
      tells({ say: 'hurt', kind: one.wound.kind, place: one.wound.place, turned: one.turned });
    } else if (one.what === 'swings' || one.what === 'held') {
      things.stop();
      living.startled();
      if (one.what === 'held') tells({ say: 'held' });
    } else if (one.what === 'freed') mishaps.freed();
    else if (one.what === 'worn') {
      const was = things.moves.carry.held;
      if (!was) return;
      things.moves.turn({ from: 'held', at: 0 }, 1, one.held ? [one.held] : []);
      if (!one.held) tells({ say: 'broke', id: was.id });
    }
  };
  /** Whether the next two steps of their way go through a door that is shut. */
  const isShutAhead = (): boolean => {
    const at = walk.at();
    const shut = insides.floors().filter((f) => (at.inside ? f.building === at.inside.building && f.floor === at.inside.floor : f.floor === 0)).flatMap((f) => f.doors)
      .filter((d) => !outbreak.doors.isOpen(d) && Math.hypot(d.x - at.x, d.z - at.z) < d.width / 2 + SHUT_AHEAD);
    let [left, from]: [number, { x: number; z: number }] = [SHUT_AHEAD, at];
    if (shut.length > 0) for (const to of walk.path()?.points.slice(1) ?? []) {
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
  const fighting: Fighting = createFighting({
    crowd: () => (outbreak.begun() ? outbreak.crowd : null), seed: createRng(seed).fork('fights', 480).int(0, 0xffffffff), walk: () => walk,
    striker: () => ({ held: gripped(), blows: living.effect().blows, stamina: living.body.stamina, winded: living.body.winded, skills: living.skills, handFull: things.moves.carry.hand !== null }),
    guard: guards, free: () => !walk.at().air?.climb && !living.sleeping() && !mishaps.isDown() && (motoring.aboard() === null || holding() > 0), isShutAhead,
    on: { told: suffers, stopped: (why) => tells({ say: why === 'door' ? 'behind-door' : 'no-way' }) },
  });
  const motoring: Motoring = createMotoring({
    seed, place, fleet, insides, walk: () => walk, things: () => things, living: () => living, crowd: () => (outbreak.begun() ? outbreak.crowd : null), guard: guards, noise: (kind, at) => outbreak.noise(kind, at),
    on: {
      tell: (text) => tells({ say: 'words', text }),
      hurt(wounds, health) {
        if (health > 0) living.hurts(health);
        for (const one of wounds) {
          living.wound(one);
          tells({ say: 'hurt', kind: one.kind, place: one.place, turned: false });
        }
      },
      thrown(seconds) {
        mishaps.thrown(seconds);
        living.startled();
      },
      sounds: () => undefined, shards: () => undefined,
      mounts() {
        fighting.send(null);
        outbreak.doorways.want(null);
        crouched = false;
      },
    },
  });
  /** A lamp in the hand, or one behind a window, is seen from the street at night. */
  let shining = 0;
  const shine = (dt: number): void => {
    shining -= dt;
    if (shining > 0 || night() < 0.5) return;
    shining = 0.5;
    const at = walk.at();
    const drives = motoring.aboard();
    if (drives) return void (!at.inside && motoring.runs() && drives.facts.is !== 'bicycle' && outbreak.light(at, HEADLAMPS.seen));
    const torch = living.torch()?.on ?? false;
    if (!at.inside) return void (torch && outbreak.light(at));
    if (!torch && !living.here().lamp) return;
    const live = life.floorHere();
    const room = live?.mesh.plan.rooms.find((r) => contains([r.ring, ...r.holes], at.x, at.z))?.id;
    if (!live || live.floor > 3) return;
    const [pane] = windowsOf(live.frame, live.mesh.plan).filter((g) => g.room === room && g.own >= 0).map((g) => ({ g, x: (g.ax + g.bx) / 2, z: (g.az + g.bz) / 2 })).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z));
    if (!pane) return;
    const long = Math.hypot(pane.g.bx - pane.g.ax, pane.g.bz - pane.g.az) || 1;
    const [nx, nz] = [(pane.g.bz - pane.g.az) / long, -(pane.g.bx - pane.g.ax) / long];
    const side = (pane.x - at.x) * nx + (pane.z - at.z) * nz < 0 ? -1 : 1;
    outbreak.light({ x: pane.x + nx * side * 0.9, z: pane.z + nz * side * 0.9 });
  };
  const passes = (dt: number): void => {
    outbreak.step(Math.min(dt, LONGEST), time.clock(), life.someone(), walk.heading(), walk.busy());
    fighting.step(Math.min(dt, LONGEST), false);
    living.pass(dt);
    life.played += dt;
    if (insides.tried.size > 0 && outbreak.happened().some((h) => h.what === 'gave')) insides.tried.clear();
  };
  const loadGun = (going = false): void => {
    const [has, held] = [things.moves.rounds(), gripped()];
    const gun = held && gunOf(held.id);
    if (!has || !gun || has.in >= has.holds || has.more === 0 || fighting.isBusy()) return;
    if (!going && (living.sleeping() || living.doing())) return;
    living.work('load', (gun.loads + (going ? 0 : gun.opens)) * living.hindered(), () => void (things.moves.load() && loadGun(true)));
  };
  let rummage = 0;
  const life: Life = {
    place, seed, spread: counts, fleet, time, insides, walk, things, living, outbreak, smith, climber, fighting, mishaps, motoring,
    played: 0, feet: 0, wheels: 0, news: [], died: null, safe: 0,
    crouch: (on) => void (crouched = on),
    crouched: () => crouched,
    minute: () => minutesOf(time.clock()),
    someone: () => ({ at: walk.at(), speed: walk.speed(), crouched: crouched || (motoring.aboard() !== null && living.sleeping() !== null), hx: walk.heading().x, hz: walk.heading().z, cabin: motoring.cabin() }),
    floorHere() {
      const at = walk.at();
      const floor = floorOf(at);
      return at.inside ? insides.floors().find((f) => f.building === at.inside?.building && f.floor === floor) : undefined;
    },
    gripped,
    turnDoor() {
      const beside = motoring.aboard() ? null : outbreak.doorways.beside(walk.at());
      return beside !== null && outbreak.doorways.toggle(beside.door, walk.at());
    },
    lockDoor() {
      const beside = outbreak.doorways.beside(walk.at());
      if (beside) smith.lock(beside.door);
    },
    load: () => loadGun(),
    frame(real, hands = NO_HANDS) {
      if (life.died) return;
      const speed = living.speed();
      const dt = speed === 0 ? 0 : real;
      let hurried = 0;
      if (speed > 1) {
        for (let left = Math.min(real, LONGEST) * speed; left > 1e-6 && living.speed() > 1; left -= STRETCH) {
          time.step(Math.min(left, STRETCH));
          passes(Math.min(left, STRETCH));
          hurried += Math.min(left, STRETCH);
        }
      } else time.step(dt);
      const rides = motoring.aboard();
      const was = walk.at();
      toward = walk.heading();
      if (!rides) walk.step(dt, { dx: 0, dz: 0 });
      if (living.sleeping() && walk.at().air?.climb) climber.falls();
      climber.step(dt);
      motoring.step(dt, hands, hurried);
      let steps = 0;
      fleet.ground.settles(1.5, () => (steps += 1));
      mishaps.step(dt);
      living.step(dt, false);
      smith.step();
      things.step(dt);
      rummage = things.search() ? rummage - dt : 0;
      if (things.search() && rummage <= 0) {
        rummage = RUMMAGES;
        outbreak.noise('search', walk.at());
      }
      insides.update(walk.at());
      if (speed === 1) passes(dt);
      shine(dt);
      const gone = Math.hypot(walk.at().x - was.x, walk.at().z - was.z);
      if (gone < 3) rides ? (life.wheels += gone) : (life.feet += gone);
    },
  };
  insides.settle(walk.at());
  outbreak.settle(time.clock(), life.someone());
  return life;
}
