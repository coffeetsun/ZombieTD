import { Vector3 } from 'three';
import { holdOf } from '../content/holds.ts';
import { pieceOf } from '../content/furniture.ts';
import { S } from '../content/strings/zh.ts';
import { isThing, THINGS } from '../content/things.ts';
import { buildGreyScene } from '../render/greyScene.ts';
import { attachOrbit, clampOrbit, DEFAULT_ORBIT, type Orbit } from '../render/orbit.ts';
import { rowFor } from '../render/person.ts';
import { firstQuality, QUALITIES } from '../render/quality.ts';
import { aimCamera, createStage, type Stage } from '../render/stage.ts';
import type { Face } from '../sim/person/face.ts';
import { diedFace, faceOfDead, faceOfSave, shownFace } from '../sim/person/faceLook.ts';
import { defaultLook, type Look, randomLook } from '../sim/person/look.ts';
import { portraitsDone } from '../render/portraits.ts';
import { createRng } from '../core/rng.ts';
import { loadSheets } from '../art/things/sheets.ts';
import { inLift } from '../sim/building/pickInside.ts';
import { type PlaceFile, PlaceSchema } from '../sim/place/shape.ts';
import type { Clock } from '../sim/world/clock.ts';
import { FOOD, REST, type Stage as Bad, STAGES, WATER } from '../content/body.ts';
import { bodyPanel, signs } from '../ui/bodyPanel.ts';
import { clockPanel } from '../ui/clockPanel.ts';
import { h } from '../ui/dom.ts';
import { deathScreen, night } from '../ui/night.ts';
import { useMenu } from '../ui/useMenu.ts';
import { freshLiving, type Living } from '../sim/save/living.ts';
import { isFailing } from '../sim/world/utilities.ts';
import { FEVER } from '../content/wounds.ts';
import { feltFever } from '../sim/body/wounds.ts';
import { heldSign, veil, woundSign } from '../ui/woundFigure.ts';
import { searchRing } from '../ui/searchRing.ts';
import type { Offer } from './locksmith.ts';
import { putFoes, putInHand, putRounds, showFight } from './fightStill.ts';
import { putOnAll, showLocks } from './lockStill.ts';
import { inCab, boardHere, drives, driveScreen, nearestOf, showVehicles } from './driveStill.ts';
import { climbDoes, panesNear, setPane, showClimb } from './climbStill.ts';
import { actions } from '../ui/actions.ts';
import { climbMenu, inSay, knowsOf, lockMenu, menuOf, pillsFor, woundLines } from './sayings.ts';
import type { Save } from '../sim/save/shape.ts';
import type { Hold } from '../sim/save/store.ts';
import { showNewGame } from '../ui/newGame.ts';
import { fatal, notify } from '../ui/notice.ts';
import type { Stick } from '../ui/stick.ts';
import '../ui/style.css';
import { showTitle } from '../ui/title.ts';
import { installDebug } from './debug.ts';
import { createMapSource } from './fetch/source.ts';
import { createHolds } from './holds.ts';
import { minutesOf } from './outbreak.ts';
import { tapAt } from '../sim/world/utilities.ts';
import { openWorld, startPlay, type View, type World } from './play.ts';
import { createSoundEngine } from '../render/sound/index.ts';
import { SOUND_DEFAULTS } from '../content/sounds.ts';
import { openSaves } from './saves.ts';
import { parseShot, type Shot } from './shotMode.ts';
import { HOLDS, listIn } from '../sim/things/carry.ts';
import { someOf, type Stack } from '../sim/things/stack.ts';
import { thingsPanel } from '../ui/thingsPanel.ts';

const QUALITY_SETTING = 'quality';
const SOUND_SETTING = 'sound';
/** In still pictures it begins at nine. */
const BEGAN = 9 * 60;
const clockAt = (minute: number): Clock => ({ day: 1 + Math.floor(minute / 1440), minute: minute % 1440 });

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (el === null) throw new Error(`index.html has no #${id}`);
  return el as T;
}

/** A recorded landmark, which the development and preview servers answer with. It is not part of the game. */
async function recorded(name: string): Promise<PlaceFile> {
  const answer = await fetch(`/places/${name}.json`);
  return PlaceSchema.parse(await answer.json());
}

/** Whoever stands in a still, and the face that goes with them. */
const whoIn = ({ as }: Shot): Look => (as === null ? defaultLook() : randomLook(createRng(as).fork('still')));
const faceIn = (shot: Shot): Face => faceOfSave(whoIn(shot), shot.as ?? 1);

/** What a still shows of things: what they carry, what lies about, and the screen for it. */
function showThings(world: World, shot: Shot, ui: HTMLElement): void {
  const { things } = world;
  const { moves, stuff } = things;
  if (shot.open && shot.open !== 'bag' && shot.open !== 'dead') things.settle(shot.open);
  const some = (id: string, n: number): Stack | null => (isThing(id) ? someOf(id, n) : null);
  for (const [id, n] of shot.carry) {
    const s = some(id, n);
    if (!s) continue;
    moves.receive(s);
  }
  for (const [id, n] of shot.lay) {
    const [s, here] = [some(id, n), things.ground()];
    if (s) stuff.lay(here.place, here, s, here.free);
  }
  world.frame(0, { dx: 0, dz: 0 }, true);
  const { living } = world;
  if (shot.lamp !== null && living.here().lamp !== shot.lamp) living.turnLamp();
  if (shot.torch && !living.torch()?.on) living.turnTorch();
  const wanted = shot.pose === 'lie' ? 'sleep' : shot.pose === 'sit' ? 'sit' : shot.uses;
  const found = wanted ? things.nearestUse(30, wanted, true) : null;
  if (found) {
    world.walk.put(found.stand);
    living.use(found);
  }
  world.frame(0, { dx: 0, dz: 0 }, true);
  showVehicles(world, shot);
  showLocks(world, shot);
  showClimb(world, shot);
  showFight(world, shot);
  if (shot.hud === 'drive' || shot.hud === 'drive-more') ui.append(...driveScreen(world, shot.hud === 'drive-more'));
  else if (shot.hud) showDays(world, shot.hud, ui, faceIn(shot));
  if (!shot.open) return;
  if (shot.open === 'dead') {
    // The nearest of those who were put down, gone to and searched as in play.
    const { x, z } = world.walk.at();
    const [body] = [...(world.outbreak().crowd?.dead.lying ?? [])].sort((a, b) => Math.hypot(a.at.x - x, a.at.z - z) - Math.hypot(b.at.x - x, b.at.z - z));
    const on = body && things.onDead(body);
    if (on) things.go(on, false);
    for (let i = 0; i < 900 && on && !things.open(); i++) world.frame(1 / 30, { dx: 0, dz: 0 }, true);
  }
  const who = things.open()?.fallen?.who;
  const panel = thingsPanel(moves, { face: faceIn(shot), wounds: () => living.body.wounds, dead: who ? faceOfDead(1, who, { look: moves.look, face: faceIn(shot) }) : null, close: () => undefined, say: () => undefined, knows: knowsOf(living, moves, things.open(), () => undefined, () => undefined) });
  ui.append(panel.element);
  if (shot.choose !== null) panel.choose(shot.choose);
}

/** The screen of the days in a still, as it stands there in play. */
function showDays(world: World, hud: Exclude<Shot['hud'], null | 'drive' | 'drive-more'>, ui: HTMLElement, face: Face): void {
  const { living, time } = world;
  const nothing = (): void => undefined;
  const now = time.clock();
  const [hours, words, menu, dark, body] = [clockPanel({ pause: nothing, rate: nothing, body: nothing }), signs(nothing), useMenu(nothing), night(nothing), bodyPanel(face, { look: world.things.moves.look, worn: world.things.moves.carry.worn }, nothing)];
  const hidden = hud === 'asleep' || hud === 'dead';
  hours.show({ clock: now, paused: false, rate: 1, hidden });
  words.show(living.body, living.minute(), hidden);
  menu.show(hidden ? null : (lockMenu(world.smith, living, (l) => world.lockedBy(l)) ?? climbMenu(world.climber, living, world.outbreak().doors, false) ?? menuOf(living)));
  const thumb = actions({ door: nothing, crouch: nothing });
  const door = world.door();
  thumb.show({ door: door && { open: door.open, free: door.free, locked: door.locked }, lock: world.canLock() !== null, gun: world.things.moves.rounds(), crouched: false, loud: world.outbreak().loud() });
  if (!hidden && (world.things.moves.rounds() || world.smith.before())) ui.append(thumb.element);
  dark.show(hud === 'asleep' ? now : null);
  const [marks, grip, edge] = [woundSign(nothing), heldSign(), veil()];
  marks.show(living.body.wounds, living.minute(), hidden);
  grip.show(world.held());
  edge.show(hidden ? 0 : feltFever(living.body, living.minute()) * FEVER.dims);
  ui.prepend(edge.element);
  ui.append(h('div', 'days', hours.element, h('div', 'state', words.element, marks.element)), grip.element, menu.element, dark.element);
  const [doing, seen] = [living.doing(), world.onScreen(world.over())];
  if (doing && seen) {
    const ring = searchRing();
    ring.show({ share: doing.share, x: ((seen.right + 1) / 2) * innerWidth, y: ((1 - seen.up) / 2) * innerHeight });
    ui.append(ring.element);
  }
  if (hud === 'body') {
    const minute = living.minute();
    body.show({ body: living.body, minute, effect: living.effect(), power: !living.power() ? 'off' : isFailing(living.utilities, minute) ? 'failing' : 'on', tap: tapAt(living.utilities, minute), kept: { day: now.day, minute: 400 }, wounds: woundLines(living), pills: pillsFor(living, world.things.moves) });
    ui.append(body.element);
  }
  if (hud === 'dead') ui.append(deathScreen({ of: 'thirst', clock: now, back: { day: now.day - 1, minute: 430 }, face: diedFace(shownFace(face, { look: world.things.moves.look, worn: world.things.moves.carry.worn, wounds: living.body.wounds }), 'thirst', createRng(1)) }, nothing, inSay));
}

/** A body whose needs are all so far gone. */
const needing = (stage: Bad): Living => {
  const at = STAGES.indexOf(stage);
  const under = (below: readonly number[], fine: number): number => (at === 0 ? fine : (below[Math.min(at, below.length) - 1] as number) - 0.5);
  const { body, ...rest } = freshLiving();
  return { ...rest, body: { ...body, food: under(FOOD.below, body.food), water: under(WATER.below, body.water), rest: under(REST.below, body.rest), stamina: at > 1 ? 0.5 : 1, health: at > 3 ? 0.25 : at > 2 ? 0.55 : 1 } };
};

async function run(stage: Stage, canvas: HTMLCanvasElement, ui: HTMLElement): Promise<void> {
  const shot = parseShot(location.search);
  let orbit: Orbit = shot ? { ...DEFAULT_ORBIT, yaw: shot.yaw, pitch: shot.pitch, distance: shot.distance } : DEFAULT_ORBIT;
  const setOrbit = (next: Orbit): void => {
    orbit = clampOrbit(next);
    aimCamera(stage.camera, orbit);
  };
  const view: View = { orbit: () => orbit, setOrbit };
  const grey = buildGreyScene(stage.scene);
  setOrbit(orbit);
  let world: World | null = null;
  let stick: Stick | null = null;
  let place: PlaceFile | null = null;
  const audio = createSoundEngine();
  const indexOf = (building: number | string): number | null => {
    const found = typeof building === 'number' ? building : (place?.buildings.findIndex((b) => b.id === building) ?? -1);
    return found >= 0 ? found : null;
  };
  installDebug(location.search, {
    stats: stage.stats,
    orbit: () => orbit,
    setOrbit,
    person: () => world?.walk.at() ?? null,
    view: () => (world ? rowFor(world.walk.heading(), orbit.yaw) : null),
    walkTo: (x, z, level, run) => world?.sendTo(x, z, level, run),
    enter: (building, floor, near) => {
      const index = indexOf(building);
      return index !== null && (world?.enter(index, floor, near) ?? false);
    },
    walkInto: (building, floor, x, z) => world?.sendInto(indexOf(building) ?? -1, floor, x, z),
    tap: (right, up, double = false) => world?.sendToSeen(right, up, double),
    seenAt(x, y, z) {
      stage.camera.updateMatrixWorld();
      const at = new Vector3(x, y, z).project(stage.camera);
      return [at.x, at.y];
    },
    ride: (floor) => world?.ride(floor),
    liftSpot() {
      const at = world?.walk.at().inside;
      const core = at && world?.insides.house(at.building)?.frame.cores.find((c) => c.lift !== 0);
      const spot = core && inLift(core);
      return spot ? { x: spot[0], z: spot[1] } : null;
    },
    floor: () => world?.floor() ?? null,
    inside() {
      const at = world?.walk.at().inside;
      return at && world ? { building: at.building, floors: world.insides.floors().map((f) => f.floor), drawn: world.drawnFloors() } : null;
    },
    doors() {
      const at = world?.walk.at().inside;
      const floors = world?.insides.floors().filter((f) => (at ? f.building === at.building && f.floor === at.floor : f.floor === 0)) ?? [];
      return [...floors.flatMap((f) => f.doors), ...(world?.trains.near(world.walk.at()) ?? [])].map((d) => ({ name: d.name, kind: d.kind, x: d.x, z: d.z, open: world?.outbreak().doors.isOpen(d) ?? false, broken: world?.outbreak().doors.isBroken(d) ?? false, lock: d.lock ?? null, locked: world?.outbreak().doors.isLocked(d) ?? false }));
    },
    lock() {
      const own = world?.smith.before() ?? null;
      return { lock: own && (world?.lockedBy(own) ?? null), offers: world?.smith.offers().map((o) => ({ ...o })) ?? [] };
    },
    climb() {
      if (!world) return null;
      const { climber } = world;
      const { air } = world.walk.at();
      return { near: climber.near()?.is ?? null, before: climber.before()?.is ?? null, offers: climber.offers().map((o) => ({ ...o })), on: air?.climb ? { kind: air.climb.kind, gone: air.gone } : air?.roof ? { kind: 'roof', gone: 0 } : null, height: world.over().y - 2, rigs: climber.rigs().map((r) => ({ kind: r.kind, foot: r.foot, top: r.top })) };
    },
    climbUse: () => world?.climber.use(),
    climbDoes: (how, what) => world && climbDoes(world, how as Parameters<typeof climbDoes>[1], what),
    panes: () => (world ? panesNear(world).map((p) => ({ name: p.name, x: p.x, z: p.z, sill: p.sill, room: p.room, opens: p.opens, barred: p.barred, open: world?.outbreak().doors.isOpen(p) ?? false, broken: world?.outbreak().doors.isBroken(p) ?? false, locked: world?.outbreak().doors.isLocked(p) ?? false })) : []),
    setPane(name, to) {
      const pane = world?.insides.floors().flatMap((f) => [...f.panes]).find((p) => p.name === name);
      if (world && pane) setPane(world, pane, to);
    },
    goPane(name) {
      const pane = world?.insides.floors().flatMap((f) => [...f.panes]).find((p) => p.name === name);
      if (world && pane) world.climber.go({ is: 'pane', pane, within: world.walk.at().inside != null }, false);
      return !!pane;
    },
    atLock: (how) => world?.smith.does(how as Offer['how']),
    lockDoor: () => world?.lockDoor(),
    vehicles() {
      if (!world) return null;
      const { motoring } = world;
      const { fleet } = motoring;
      const { x, z } = world.walk.at();
      const own = motoring.aboard();
      return {
        aboard: own?.id ?? null, before: motoring.before()?.id ?? null, pushes: motoring.pushes()?.id ?? null, runs: motoring.runs(), speed: motoring.motion()?.speed ?? 0, high: motoring.motion()?.high ?? 0, state: own ? fleet.stateOf(own) : motoring.before() ? fleet.stateOf(motoring.before() as never) : null,
        offers: motoring.menu(true)?.ways.map((w) => w.key) ?? [], near: fleet.around(x, z, 60).slice(0, 12).map((v) => ({ id: v.id, kind: v.kind, x: v.at.x, z: v.at.z, turn: v.at.turn })), all: fleet.all.length,
      };
    },
    goTo(kind) {
      const v = world && (world.motoring.fleet.get(kind) ?? nearestOf(world, kind));
      if (v) world?.motoring.go(v, true);
      return v?.id ?? null;
    },
    train(starts = false) {
      if (!world) return null;
      if (starts && inCab(world)) world.rails.start();
      const menu = world.rails.menu();
      return { moving: world.rails.railway.moving(), lines: menu?.lines ?? [], offers: menu?.ways.map((w) => w.key) ?? [], kept: world.rails.railway.kept() };
    },
    atVehicle: (key) => world?.motoring.menu(true)?.ways.find((w) => w.key === key)?.does(),
    setVehicle(id, change) {
      const v = world?.motoring.fleet.get(id);
      if (v) world?.motoring.fleet.change(v, change);
    },
    boardHere(kind, turn = 0, runs = true) {
      const v = world && (world.motoring.fleet.get(kind) ?? nearestOf(world, kind));
      if (world && v) boardHere(world, v, turn, runs);
      return v?.id ?? null;
    },
    drive(wheel, pedal, seconds, paints = true) {
      if (world) drives(world, { wheel, pedal }, seconds);
      if (paints) stage.frame(0);
    },
    unlock(name, locked = false) {
      const states = world?.outbreak().doors;
      for (const d of world?.insides.floors().flatMap((f) => f.doors) ?? []) {
        if (name !== undefined && d.name !== name) continue;
        if (locked) (states?.set(d, false), states?.lock({ ...d, lock: d.lock ?? 'room' }));
        else states?.unlock(d);
      }
      world?.insides.tried.clear();
    },
    turnDoor: () => world?.turnDoor(),
    breakPanes(within = 6) {
      const at = world?.walk.at();
      const states = world?.outbreak().doors;
      if (!at || !world || !states) return;
      const near = [...world.insides.floors().filter((f) => (at.inside ? f.building === at.inside.building && f.floor === at.inside.floor : f.floor === 0)).flatMap((f) => f.doors), ...world.trains.near(at)].filter((d) => holdOf(d.kind).glass === true && Math.hypot(d.x - at.x, d.z - at.z) < within);
      for (const d of near) {
        states.set(d, false);
        states.hit(d, holdOf(d.kind).blows);
      }
    },
    outbreak() {
      const now = world?.outbreak();
      if (!world || !now?.spread || !now.crowd) return null;
      const near: Record<string, number> = {};
      for (const b of now.crowd.bodies) near[b.state] = (near[b.state] ?? 0) + 1;
      const { drawn, figures } = world.drawnOf();
      return { begins: now.spread.began, now: minutesOf(world.time.clock()), turned: now.spread.turned.reduce((a, b) => a + b, 0), near, reaching: now.crowd.pressing, loud: now.loud(), drawn, figures };
    },
    bodies: () => (world?.outbreak().crowd?.bodies ?? []).map(({ at, state }) => ({ x: at.x, z: at.z, floor: at.inside?.floor ?? null, building: at.inside?.building ?? null, state })),
    beginAt: (minute) => world?.beginAt(minute),
    noiseAt(kind, x, z) {
      const at = world?.walk.at();
      if (at) world?.outbreak().noise(kind, { ...at, x, z });
    },
    crouch: (on) => world?.crouch(on),
    path: () => world?.walk.path() ?? null,
    things() {
      if (!world) return null;
      const { things } = world;
      return { carry: things.moves.carry, look: things.moves.look, open: things.open()?.piece ?? null, piles: things.stuff.lying(things.ground().place), search: things.search()?.share ?? null };
    },
    reach: () => world?.reach(),
    lay(id, n, at) {
      const ground = world?.things.ground();
      if (world && ground && isThing(id)) world.things.stuff.lay(ground.place, at ?? ground, someOf(id, n), at ? undefined : ground.free);
    },
    give(id, n) {
      if (!world || !isThing(id)) return;
      world.things.moves.receive(someOf(id, n));
    },
    holders: () => world?.things.holders().map(({ piece, x, z }) => ({ piece, x, z })) ?? [],
    look(x, z) {
      const found = world?.things.holderAt(x, z);
      if (found) world?.things.go(found, false);
      return !!found;
    },
    take(goods) {
      const things = world?.things;
      let [taken, left] = [0, 0];
      // From the end, because what is taken whole leaves the list.
      for (let i = (things?.open() ? things.moves.inSource(0).length : 0) - 1; things && i >= 0; i--) {
        const s = things.moves.inSource(0)[i] as Stack;
        if (!goods.includes(THINGS[s.id].goods)) continue;
        const n = things.moves.take(0, i, s.n);
        [taken, left] = [taken + n, left + s.n - n];
      }
      return { taken, left };
    },
    unload() {
      const moves = world?.things.moves;
      if (!moves) return 0;
      world?.things.stop();
      let n = 0;
      for (const hold of HOLDS) while (listIn(moves.carry, hold).length > 0) {
        const went = moves.give(hold, 0, Infinity, 0);
        if (went === 0) break;
        n += went;
      }
      return n;
    },
    pieces(name) {
      const at = world?.walk.at().inside;
      const house = at && world?.insides.house(at.building);
      const storey = house?.storey(at?.floor ?? 0);
      return !house || !storey || !at ? [] : house.things(at.floor).filter((p) => p.piece === name).map((p) => ({ x: p.x, y: storey.base + p.y + pieceOf(p.piece).size[2] * 0.5, z: p.z, room: p.room }));
    },
    days() {
      if (!world) return null;
      const { living } = world;
      const minute = living.minute();
      return { body: living.body, minute, power: living.power(), tap: tapAt(living.utilities, minute), rate: living.rate(), paused: living.isPaused(), sleeping: living.sleeping() !== null, posture: living.posture()?.how ?? null, using: living.using()?.kind ?? null, doing: living.doing()?.what ?? null, torch: living.torch()?.on ?? false, closed: living.closed() };
    },
    sleep: (nap = false) => world?.living.sleep(nap),
    hurry: (rate) => world?.living.hurry(rate),
    setBody: (change) => world?.living.setBody(change),
    eat(id) {
      const { living, things } = world ?? {};
      if (!living || !things) return false;
      if (id === undefined) living.drinkHere();
      else for (const hold of HOLDS) {
        const at = listIn(things.moves.carry, hold).findIndex((s) => s.id === id);
        if (at < 0) continue;
        living.consume({ from: hold, at }, 1);
        break;
      }
      return living.doing() !== null;
    },
    fight() {
      if (!world) return null;
      const { fighting, living, things } = world;
      const [target, at] = [fighting.target(), world.walk.at()];
      const { crowd } = world.outbreak();
      const held = things.moves.carry.held;
      return { target: target && { far: Math.hypot(target.at.x - at.x, target.at.z - at.z), left: target.tough - target.taken, act: target.act?.is ?? null }, doing: fighting.doing()?.is ?? null, held: crowd?.holding.length ?? 0, dead: crowd?.dead.lying.length ?? 0, hand: held?.id ?? null, q: held?.q ?? null, rounds: things.moves.rounds(), skills: living.skills, wounds: living.body.wounds };
    },
    foes(count, far = 3) {
      if (world) putFoes(world, count, far);
    },
    attack(on = true) {
      if (world && (world.fighting.target() !== null) !== on) world.fightNearest();
    },
    hold(id) {
      if (world) putInHand(world, id ?? null);
    },
    rounds(n) {
      if (world) putRounds(world, n);
    },
    load: () => world?.loadGun(),
    wear: (...ids) => world && putOnAll(world, ids),
    wound: (kind, where, deep = 0.5) => world?.living.wound({ kind, place: where, deep, luck: [0.99, 0.99] }),
    treat: (nth, does) => world?.living.treat(nth, does),
    fightOut(seconds) {
      for (let i = 0; world && i < seconds * 30; i++) {
        world.frame(1 / 30, { dx: 0, dz: 0 }, true);
        if (!world.fighting.target() && !world.outbreak().crowd?.holding.length) break;
      }
      stage.frame(0);
    },
    later: (hours) => world?.later(hours),
    use(does) {
      const found = world?.things.nearestUse(60, does, true);
      if (found) world?.things.go(found, false);
      // The seats of a train are no pieces of a floor.
      else if (does === 'sit') world?.useIt();
      return !!found || (does === 'sit' && world?.living.posture()?.how === 'sit');
    },
    play(seconds) {
      world?.walk.find();
      for (let i = 0; i < seconds * 30; i++) world?.frame(1 / 30, { dx: 0, dz: 0 }, true);
      stage.frame(0);
    },
    walkOn(seconds) {
      let [sum, worst, stood] = [0, 0, 0];
      const frames = Math.round(seconds * 30);
      for (let i = 0; i < frames && world; i++) {
        const began = performance.now();
        world.frame(1 / 30, { dx: 0, dz: 0 });
        const took = performance.now() - began;
        [sum, worst] = [sum + took, Math.max(worst, took)];
        if (world.walk.busy() && world.walk.speed() < 0.1) stood += 1 / 30;
      }
      return { mean: sum / Math.max(1, frames), worst, stood };
    },
    driveOn(wheel, pedal, seconds) {
      const took: number[] = [];
      for (let i = 0; i < seconds * 60 && world; i++) {
        const began = performance.now();
        world.frame(1 / 60, { dx: 0, dz: 0 }, false, { wheel, pedal });
        took.push(performance.now() - began);
      }
      took.sort((a, b) => a - b);
      stage.frame(0);
      return { mean: took.reduce((a, b) => a + b, 0) / Math.max(1, took.length), late: took[Math.floor(took.length * 0.99)] ?? 0, worst: took.at(-1) ?? 0, speed: world?.motoring.motion()?.speed ?? 0 };
    },
    measure(frames) {
      const began = performance.now();
      for (let i = 0; i < frames; i++) {
        world?.frame(1 / 60, { dx: 1.4, dz: 0 });
        stage.frame(1 / 60);
      }
      return (performance.now() - began) / frames;
    },
    sounds: () => audio.sounds(),
    mute: (on) => audio.setMuted(on),
  });

  if (shot) {
    stage.setQuality(shot.quality);
    if (shot.place !== null) {
      grey.show(false);
      place = await recorded(shot.place);
      world = await openWorld(stage, view, { place, look: whoIn(shot), start: { x: shot.x, z: shot.z, level: shot.deck ? 1 : 0 }, doorsRule: shot.doors, quality: shot.quality, seed: 1, plain: shot.lamp === null, ...(shot.needs || shot.pose === 'worn' ? { living: needing(shot.needs ?? 'worst') } : {}), clock: shot.after === null ? { day: 1, minute: 720 } : clockAt(BEGAN + shot.after * 60), outbreak: shot.after === null ? null : { began: BEGAN } }, () => undefined);
      world.time.show({ hour: shot.hour, weather: shot.weather }, true);
      world.frame(0, { dx: 0, dz: 0 });
      if (shot.building !== null) world.enter(indexOf(shot.building) ?? -1, shot.floor, shot.at ? { x: shot.x, z: shot.z } : undefined);
      showThings(world, shot, ui);
      await Promise.all([world.pictures, loadSheets(), portraitsDone()]);
    }
  } else {
    attachOrbit(canvas, () => orbit, setOrbit, (e) => stick?.takes(e) ?? false);
    stage.start();
  }
  if (!shot) {
    audio.attach(window);
    ui.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement | null)?.closest?.('button');
      if (btn && !btn.disabled) audio.playNow('ui-tick');
    });
  }
  if (shot?.ui !== false && !shot?.place) {
    const store = await openSaves();
    const holds = createHolds();
    const chosen = await store.readSetting(QUALITY_SETTING);
    let quality = QUALITIES.find((q) => q === chosen) ?? firstQuality(navigator.hardwareConcurrency);
    const savedSound = await store.readSetting(SOUND_SETTING);
    let initialMuted: boolean = SOUND_DEFAULTS.muted;
    let initialVol: number = SOUND_DEFAULTS.volume;
    if (savedSound) {
      const [m, v] = savedSound.split(':');
      if (m === '1' || m === '0') initialMuted = m === '1';
      const parsedVol = Number(v);
      if (Number.isFinite(parsedVol)) initialVol = Math.max(0, Math.min(1, parsedVol));
    }
    audio.setMuted(initialMuted);
    audio.setVolume(initialVol);
    const seed = (): number => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
    /** Choosing a place covers the whole screen, so the 3D picture behind it rests. */
    const wake = (): void => (shot ? undefined : stage.start());
    const start = (save: Save, hold: Hold): void => {
      place = save.place;
      grey.show(save.place === null);
      setOrbit(DEFAULT_ORBIT);
      stage.setQuality(quality);
      void startPlay({
        stage,
        view,
        canvas,
        ui,
        store,
        save,
        hold,
        quality,
        setQuality(next) {
          quality = next;
          stage.setQuality(next);
          void store.writeSetting(QUALITY_SETTING, next);
        },
        sound: audio,
        setSound(next) {
          void store.writeSetting(SOUND_SETTING, `${next.muted ? '1' : '0'}:${next.volume}`);
        },
        setStick: (next) => (stick = next),
        setWorld: (next) => (world = next),
        again: (next) => start(next, hold),
        leave(note) {
          grey.show(true);
          setOrbit(DEFAULT_ORBIT);
          wake();
          toTitle(note);
        },
      });
    };
    const cancel = (): void => {
      wake();
      toTitle();
    };
    const newGame = (): void => {
      stage.stop();
      showNewGame(ui, { map: createMapSource(), store, now: () => Date.now(), seed }, { start: (save) => void holds.take(save.id).then((hold) => start(save, hold)), cancel });
    };
    const toTitle = (note?: string): void => void showTitle(ui, store, holds, { start, newGame }, note).catch(() => notify(S.actionFailed));
    await showTitle(ui, store, holds, { start, newGame });
  }
  if (shot) {
    stage.frame(0);
    document.body.dataset.ready = '1';
  }
}

document.title = S.title;
const canvas = byId<HTMLCanvasElement>('stage');
const stage = createStage(canvas, 'high');
if (stage.ok) void run(stage.value, canvas, byId('ui'));
else fatal(S.noWebgl);
