import { Vector3 } from 'three';
import { S } from '../content/strings/zh.ts';
import { fill } from '../core/fill.ts';
import { createRng } from '../core/rng.ts';
import { buildCity, type City } from '../render/city/build.ts';
import { followStep } from '../render/follow.ts';
import type { Orbit } from '../render/orbit.ts';
import { createPerson, personLight, type PersonView } from '../render/person.ts';
import type { Quality } from '../render/quality.ts';
import { spread } from '../render/spread.ts';
import type { Stage } from '../render/stage.ts';
import { createPathMark } from '../render/pathMark.ts';
import { heightAt, type Spot } from '../sim/city/levels.ts';
import { doorFinder, type Path } from '../sim/city/path.ts';
import { doorFor, pick } from '../sim/city/pick.ts';
import { propSteps } from '../sim/city/props.ts';
import type { Look } from '../sim/person/look.ts';
import type { PlaceFile } from '../sim/place/shape.ts';
import type { Clock } from '../sim/world/clock.ts';
import type { Save } from '../sim/save/shape.ts';
import { showAreaMap } from '../ui/areaMap.ts';
import { button, h } from '../ui/dom.ts';
import { notify } from '../ui/notice.ts';
import { makePerson } from '../ui/makePerson.ts';
import { lookPanel } from '../ui/lookPanel.ts';
import { qualityButton } from '../ui/quality.ts';
import { attachStick, steer, type Stick } from '../ui/stick.ts';
import { attachTaps } from '../ui/tap.ts';
import { createPlayClock } from './playClock.ts';
import type { SaveStore } from './saves.ts';
import { createWalk, LONGEST, type Walk } from './walker.ts';
import { createWorldTime, type WorldTime } from './worldTime.ts';

/** The camera as the rest of the game holds it. */
export interface View {
  orbit(): Orbit;
  setOrbit(orbit: Orbit): void;
}

/** A place standing in 3D with the person in it. */
export interface World {
  city: City;
  walk: Walk;
  time: WorldTime;
  /** Sends the person to a spot, or to the main door of the building there. */
  sendTo(x: number, z: number, level?: 0 | 1): void;
  /** Sends them to what is seen at a place on the screen: from -1 to 1 across it, and from the bottom up. */
  sendToSeen(right: number, up: number, run: boolean): void;
  /** The person looks like this from now on. */
  setLook(look: Look): void;
  /** One frame: the clock goes on, the person walks, the camera follows, the city keeps up. */
  frame(dt: number, way: { dx: number; dz: number }): void;
  dispose(): void;
}

export async function openWorld(
  stage: Stage,
  view: View,
  { place, look, start, quality, seed, clock, onShort = () => undefined }: { place: PlaceFile; look: Look; start: Spot; quality: Quality; seed: number; clock: Clock; onShort?: () => void },
  onProgress: (share: number) => void,
): Promise<World> {
  const { props, map, doors } = await spread(propSteps(place, seed), (done, total) => onProgress((0.5 * done) / Math.max(1, total)));
  const walk = createWalk(map, start);
  const city = await buildCity(stage.scene, place, quality, (done, total) => onProgress(0.5 + (0.5 * done) / total), { seed, props, doors });
  let person: PersonView = createPerson(stage.scene, look);
  const mark = createPathMark(stage.scene);
  const doorAt = doorFinder(place, doors);
  const height = (s: Spot): number => heightAt(map, s);
  const standing = (): { x: number; z: number; y: number } => ({ x: walk.at().x, z: walk.at().z, y: height(walk.at()) });
  view.setOrbit({ ...view.orbit(), target: standing() });
  const time = createWorldTime(clock, seed);
  const frame = (dt: number, way: { dx: number; dz: number }, settle = false): void => {
    time.step(dt);
    const { minute, sky } = time.shown();
    city.setSky(sky, minute);
    person.setLight(personLight(sky), city.night());
    walk.step(dt, way);
    const at = standing();
    view.setOrbit(followStep(view.orbit(), at, Math.min(dt, LONGEST)));
    person.place(at, walk.heading(), walk.speed(), dt, view.orbit());
    const path = walk.path();
    mark.show(path?.points ?? null, path?.reached ?? true, height);
    mark.update(dt, view.orbit().distance);
    city.update(stage.camera, at, settle ? Infinity : dt);
  };
  const found = ({ reached }: Path): void => {
    if (!reached) onShort();
  };
  frame(0, { dx: 0, dz: 0 }, true);
  return {
    city,
    walk,
    time,
    sendTo: (x, z, level = 0) => walk.send({ x, z, level }, { doorAt, found }),
    sendToSeen(right, up, run) {
      const { position } = stage.camera;
      const to = new Vector3(right, up, 0.5).unproject(stage.camera);
      const hit = pick(place, map, { from: position, to }, city.topOf);
      const door = hit.building === null ? null : doorFor(doors, hit.building, hit, walk.at());
      walk.send(hit, { run, door, found });
    },
    setLook(next) {
      person.dispose();
      person = createPerson(stage.scene, next);
      frame(0, { dx: 0, dz: 0 });
    },
    frame: (dt, way) => frame(dt, way),
    dispose() {
      mark.dispose();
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
  quality: Quality;
  /** The player chose another level. */
  setQuality(quality: Quality): void;
  /** Tells the camera which touches are not its own. */
  setStick(stick: Stick | null): void;
  /** Tells tests and the curious what is there. */
  setWorld(world: World | null): void;
  /** Back to the title. Everything of this game is gone by then. */
  leave(): void;
}

/** The game itself: the player's own place, or the grey scene for saves from before there were places. */
export async function startPlay(deps: PlayDeps): Promise<void> {
  const { stage, view, canvas, ui, store, save } = deps;
  const { place } = save;
  let world: World | null = null;
  let look: Look = save.person;
  if (place) {
    const line = h('p', '');
    const tell = (share: number): void => void (line.textContent = fill(S.building, { percent: Math.floor(share * 100) }));
    tell(0);
    // Nothing is drawn meanwhile: all the time goes to the work.
    stage.stop();
    ui.replaceChildren(h('div', 'building', line));
    try {
      world = await openWorld(stage, view, { place, look, start: { ...save.player, level: save.player.building === null && save.player.floor === 1 ? 1 : 0 }, quality: deps.quality, seed: save.seed, clock: save.clock, onShort: () => notify(S.cannotReach) }, tell);
    } catch {
      notify(S.buildFailed);
      deps.leave();
      return;
    }
  }

  const clock = createPlayClock(save.playedSeconds, performance.now());
  const keep = async (): Promise<void> => {
    const at = world?.walk.at();
    // Outside, floor 1 is the deck of a bridge.
    const player = at ? { ...save.player, x: at.x, z: at.z, floor: at.level } : save.player;
    const kept = await store.write({ ...save, person: look, player, clock: world ? { ...world.time.clock() } : save.clock, playedSeconds: clock.seconds(performance.now()) }, Date.now());
    // Without storage the title already says that nothing is kept.
    if (!kept.ok && store.usable) notify(S.notSaved);
  };
  const onVisibility = (): void => {
    if (document.visibilityState === 'visible') return clock.resume(performance.now());
    clock.pause(performance.now());
    void keep();
  };
  document.addEventListener('visibilitychange', onVisibility);

  const back = button(S.backToTitle, () => {
    back.disabled = true;
    document.removeEventListener('visibilitychange', onVisibility);
    stage.onFrame(null);
    stick?.remove();
    noTaps?.();
    deps.setStick(null);
    void keep().then(() => {
      deps.setWorld(null);
      world?.dispose();
      deps.leave();
    });
  });
  // The map covers the whole screen, so the 3D picture behind it rests.
  const openMap =
    place &&
    button(S.areaMap, () => {
      stage.stop();
      showAreaMap(ui, place, world?.walk.at() ?? save.player, { close: () => stage.start(), walk: (x, z) => world?.sendTo(x, z) });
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
        maker.stop();
        maker.element.remove();
        stage.start();
      };
      const maker = makePerson(look, createRng(clock.seconds(performance.now()) * 1000).fork('person', save.seed), {
        note: S.personNote,
        back: shut,
        done(next) {
          look = next;
          world?.setLook(next);
          shut();
          void keep();
        },
      });
      maker.element.classList.add('over');
      ui.append(maker.element);
      maker.start();
    });
  const time = world?.time;
  const sky = time && lookPanel(time.override(), () => time.shown().minute / 60, (choice) => time.show(choice));
  ui.replaceChildren(h('div', 'hud', back, openMap, level, sky?.toggle ?? null, openMaker));
  if (sky) ui.append(sky.panel);

  const stick = world && attachStick(canvas, ui);
  const noTaps = world && attachTaps(canvas, (x, y, double) => world?.sendToSeen((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2, double));
  deps.setStick(stick);
  deps.setWorld(world);
  if (world && stick) {
    const { frame } = world;
    stage.onFrame((dt) => frame(dt, steer(stick.read(), view.orbit().yaw)));
  }
  stage.start();
}
