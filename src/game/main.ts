import { S } from '../content/strings/zh.ts';
import { buildGreyScene } from '../render/greyScene.ts';
import { attachOrbit, clampOrbit, DEFAULT_ORBIT, type Orbit } from '../render/orbit.ts';
import { aimCamera, createStage, type Stage } from '../render/stage.ts';
import { installDebug } from './debug.ts';
import { parseShot } from './shotMode.ts';

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (el === null) throw new Error(`index.html has no #${id}`);
  return el as T;
}

function run(stage: Stage, canvas: HTMLCanvasElement): void {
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
    stage.frame(0);
    document.body.dataset.ready = '1';
    return;
  }
  attachOrbit(canvas, () => orbit, setOrbit);
  stage.start();
}

document.title = S.title;
const canvas = byId<HTMLCanvasElement>('stage');
const stage = createStage(canvas, 'high');
if (stage.ok) run(stage.value, canvas);
else byId('ui').textContent = S.noWebgl;
