import { S } from '../content/strings/zh.ts';
import { fill } from '../core/fill.ts';
import { buildCity, type City } from '../render/city/build.ts';
import { followStep } from '../render/follow.ts';
import type { Orbit } from '../render/orbit.ts';
import { createPerson, personLight, type PersonView } from '../render/person.ts';
import type { Quality } from '../render/quality.ts';
import { spread } from '../render/spread.ts';
import type { Stage } from '../render/stage.ts';
import { move, nearestFree, type Spot, type WalkMap } from '../sim/city/walk.ts';
import { propSteps } from '../sim/city/props.ts';
import type { Look } from '../sim/person/look.ts';
import type { PlaceFile } from '../sim/place/shape.ts';
import type { Clock } from '../sim/world/clock.ts';
import type { Save } from '../sim/save/shape.ts';
import { showAreaMap } from '../ui/areaMap.ts';
import { button, h } from '../ui/dom.ts';
import { notify } from '../ui/notice.ts';
import { lookPanel } from '../ui/lookPanel.ts';
import { qualityButton } from '../ui/quality.ts';
import { attachStick, steer, type Stick } from '../ui/stick.ts';
import { createPlayClock } from './playClock.ts';
import type { SaveStore } from './saves.ts';
import { createWorldTime, type WorldTime } from './worldTime.ts';

/** Metres from the person's middle to their side. */
const PERSON = 0.3;
/** A frame longer than this, in seconds, was a stop and not a step. */
const LONGEST = 0.1;
/** Metres a second, for a person who is sent somewhere. */
const SENT = 3.6;

export interface Walk {
  /** One frame of steering, in metres a second. */
  step(dt: number, way: { dx: number; dz: number }): void;
  /** Goes straight to a spot, sliding along what is in the way, until steered. */
  goTo(x: number, z: number): void;
  at(): Spot;
  /** The way they face, one metre long. */
  heading(): { x: number; z: number };
  /** Metres a second they really went in the last frame. */
  speed(): number;
}

/** The person on their feet, with no screen. They start at the free ground nearest to `start`. */
export function createWalk(map: WalkMap, start: Spot): Walk {
  let at = nearestFree(map, start.x, start.z, PERSON, start.level);
  let heading: { x: number; z: number } = { x: 0, z: 1 };
  let speed = 0;
  let goal: { x: number; z: number } | null = null;
  return {
    step(dt, way) {
      const time = Math.min(LONGEST, Math.max(0, dt));
      let [dx, dz] = [way.dx * time, way.dz * time];
      if (dx !== 0 || dz !== 0) goal = null;
      if (goal) {
        const [gx, gz] = [goal.x - at.x, goal.z - at.z];
        const far = Math.hypot(gx, gz);
        const share = far === 0 ? 0 : Math.min(1, (SENT * time) / far);
        [dx, dz] = [gx * share, gz * share];
        if (far < 0.02) goal = null;
      }
      const wanted = Math.hypot(dx, dz);
      if (wanted === 0 || time === 0) {
        speed = 0;
        return;
      }
      const next = move(map, at, dx, dz, PERSON);
      speed = Math.hypot(next.x - at.x, next.z - at.z) / time;
      heading = { x: dx / wanted, z: dz / wanted };
      at = next;
    },
    goTo(x, z) {
      goal = { x, z };
    },
    at: () => at,
    heading: () => heading,
    speed: () => speed,
  };
}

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
  /** One frame: the clock goes on, the person walks, the camera follows, the city keeps up. */
  frame(dt: number, way: { dx: number; dz: number }): void;
  dispose(): void;
}

export async function openWorld(
  stage: Stage,
  view: View,
  { place, look, start, quality, seed, clock }: { place: PlaceFile; look: Look; start: Spot; quality: Quality; seed: number; clock: Clock },
  onProgress: (share: number) => void,
): Promise<World> {
  const { props, map, doors } = await spread(propSteps(place, seed), (done, total) => onProgress((0.5 * done) / Math.max(1, total)));
  const walk = createWalk(map, start);
  const city = await buildCity(stage.scene, place, quality, (done, total) => onProgress(0.5 + (0.5 * done) / total), { seed, props, doors });
  const person: PersonView = createPerson(stage.scene, look);
  view.setOrbit({ ...view.orbit(), target: walk.at() });
  const time = createWorldTime(clock, seed);
  const frame = (dt: number, way: { dx: number; dz: number }, settle = false): void => {
    time.step(dt);
    const { minute, sky } = time.shown();
    city.setSky(sky, minute);
    person.setLight(personLight(sky), city.night());
    walk.step(dt, way);
    view.setOrbit(followStep(view.orbit(), walk.at(), Math.min(dt, LONGEST)));
    person.place(walk.at(), walk.heading(), walk.speed(), dt, view.orbit());
    city.update(stage.camera, walk.at(), settle ? Infinity : dt);
  };
  frame(0, { dx: 0, dz: 0 }, true);
  return {
    city,
    walk,
    time,
    frame: (dt, way) => frame(dt, way),
    dispose() {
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
  if (place) {
    const line = h('p', '');
    const tell = (share: number): void => void (line.textContent = fill(S.building, { percent: Math.floor(share * 100) }));
    tell(0);
    // Nothing is drawn meanwhile: all the time goes to the work.
    stage.stop();
    ui.replaceChildren(h('div', 'building', line));
    try {
      world = await openWorld(stage, view, { place, look: save.person, start: { ...save.player, level: save.player.building === null && save.player.floor === 1 ? 1 : 0 }, quality: deps.quality, seed: save.seed, clock: save.clock }, tell);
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
    const kept = await store.write({ ...save, player, clock: world ? { ...world.time.clock() } : save.clock, playedSeconds: clock.seconds(performance.now()) }, Date.now());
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
      showAreaMap(ui, place, world?.walk.at() ?? save.player, { close: () => stage.start() });
    });
  const level =
    world &&
    qualityButton(deps.quality, (quality) => {
      world?.city.setQuality(quality);
      deps.setQuality(quality);
    });
  const time = world?.time;
  const look = time && lookPanel(time.override(), () => time.shown().minute / 60, (choice) => time.show(choice));
  ui.replaceChildren(h('div', 'hud', back, openMap, level, look?.toggle ?? null));
  if (look) ui.append(look.panel);

  const stick = world && attachStick(canvas, ui);
  deps.setStick(stick);
  deps.setWorld(world);
  if (world && stick) {
    const { frame } = world;
    stage.onFrame((dt) => frame(dt, steer(stick.read(), view.orbit().yaw)));
  }
  stage.start();
}
