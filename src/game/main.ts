import { S } from '../content/strings/zh.ts';
import { buildGreyScene } from '../render/greyScene.ts';
import { attachOrbit, clampOrbit, DEFAULT_ORBIT, type Orbit } from '../render/orbit.ts';
import { aimCamera, createStage, type Stage } from '../render/stage.ts';
import type { Save } from '../sim/save/shape.ts';
import { showAreaMap } from '../ui/areaMap.ts';
import { button, h } from '../ui/dom.ts';
import { showNewGame } from '../ui/newGame.ts';
import { fatal, notify } from '../ui/notice.ts';
import '../ui/style.css';
import { showTitle } from '../ui/title.ts';
import { installDebug } from './debug.ts';
import { createMapSource } from './fetch/source.ts';
import { createPlayClock } from './playClock.ts';
import { openSaves, type SaveStore } from './saves.ts';
import { parseShot } from './shotMode.ts';

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (el === null) throw new Error(`index.html has no #${id}`);
  return el as T;
}

/** The game itself. For now that is the grey scene and a way back. */
function play(stage: Stage, ui: HTMLElement, store: SaveStore, save: Save, leave: () => void): void {
  const clock = createPlayClock(save.playedSeconds, performance.now());
  const keep = async (): Promise<void> => {
    const kept = await store.write({ ...save, playedSeconds: clock.seconds(performance.now()) }, Date.now());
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
    void keep().then(leave);
  });
  const { place, player } = save;
  // The map covers the whole screen, so the 3D picture behind it rests.
  const map =
    place &&
    button(S.areaMap, () => {
      stage.stop();
      showAreaMap(ui, place, player, { close: () => stage.start() });
    });
  ui.replaceChildren(h('div', 'hud', back, map));
}

async function run(stage: Stage, canvas: HTMLCanvasElement, ui: HTMLElement): Promise<void> {
  const shot = parseShot(location.search);
  let orbit: Orbit = shot ? { ...DEFAULT_ORBIT, yaw: shot.yaw, pitch: shot.pitch, distance: shot.distance } : DEFAULT_ORBIT;
  const setOrbit = (next: Orbit): void => {
    orbit = clampOrbit(next);
    aimCamera(stage.camera, orbit);
  };
  buildGreyScene(stage.scene);
  setOrbit(orbit);
  installDebug(location.search, { stats: stage.stats, orbit: () => orbit, setOrbit });

  if (shot) {
    stage.setQuality(shot.quality);
  } else {
    attachOrbit(canvas, () => orbit, setOrbit);
    stage.start();
  }
  if (shot?.ui !== false) {
    const store = await openSaves();
    const seed = (): number => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
    /** Choosing a place covers the whole screen, so the 3D picture behind it rests. */
    const wake = (): void => (shot ? undefined : stage.start());
    const start = (save: Save): void => {
      wake();
      play(stage, ui, store, save, toTitle);
    };
    const cancel = (): void => {
      wake();
      toTitle();
    };
    const newGame = (): void => {
      stage.stop();
      showNewGame(ui, { map: createMapSource(), store, now: () => Date.now(), seed }, { start, cancel });
    };
    const toTitle = (): void => void showTitle(ui, store, { start, newGame }).catch(() => notify(S.actionFailed));
    await showTitle(ui, store, { start, newGame });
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
