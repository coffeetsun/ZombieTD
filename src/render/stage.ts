import * as THREE from 'three';
import { err, ok, type Result } from '../core/result.ts';
import { type Orbit, placeCamera } from './orbit.ts';
import { pixelRatio, type Quality } from './quality.ts';

export type { Quality } from './quality.ts';

export interface Stage {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  setQuality(quality: Quality): void;
  /** Fits the picture to the canvas's size on the page. */
  resize(): void;
  /** Draws one frame, `dt` seconds after the last. */
  frame(dt: number): void;
  start(): void;
  stop(): void;
  /** Runs before each frame while the stage is going, `dt` seconds after the last. One at a time; null for none. */
  onFrame(act: ((dt: number) => void) | null): void;
  /** `script` is the milliseconds a frame takes to work out and hand over, not to paint. `geometries` and `textures` are those that the graphics card holds now: what is let go of has to go from there too. */
  stats(): { fps: number; script: number; calls: number; triangles: number; geometries: number; textures: number };
}

/** With this lens a 1.75 m person, drawn facing the camera, fills about a sixth of the screen's height at the default orbit. */
export const LENS = 40;
const FAR = 3000;

export function createStage(canvas: HTMLCanvasElement, quality: Quality): Result<Stage, 'no-webgl2'> {
  let renderer: THREE.WebGLRenderer;
  try {
    const context = canvas.getContext('webgl2', { antialias: true, alpha: false, stencil: true, powerPreference: 'high-performance' });
    if (context === null) return err('no-webgl2');
    renderer = new THREE.WebGLRenderer({ canvas, context, stencil: true });
  } catch {
    return err('no-webgl2');
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(LENS, 1, 1, FAR);
  let current = quality;
  let loop: number | null = null;
  let last = 0;
  let fps = 0;
  let script = 0;
  let act: ((dt: number) => void) | null = null;

  const frame = (dt: number): void => {
    if (dt > 0) fps = fps === 0 ? 1 / dt : fps + (1 / dt - fps) * 0.05;
    renderer.render(scene, camera);
  };

  const resize = (): void => {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(pixelRatio(current, window.devicePixelRatio));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    // A new size wipes the canvas, so fill it at once rather than flash.
    frame(0);
  };

  const tick = (now: number): void => {
    loop = requestAnimationFrame(tick);
    const began = performance.now();
    const dt = Math.max(0, now - last) / 1000;
    last = now;
    act?.(dt);
    frame(dt);
    script += (performance.now() - began - script) * 0.05;
  };

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    // The time spent in the background is not a slow frame.
    last = performance.now();
    resize();
  });
  resize();

  return ok({
    scene,
    camera,
    setQuality(q) {
      current = q;
      resize();
    },
    resize,
    frame,
    start() {
      if (loop !== null) return;
      last = performance.now();
      loop = requestAnimationFrame(tick);
    },
    stop() {
      if (loop !== null) cancelAnimationFrame(loop);
      loop = null;
    },
    onFrame(next) {
      act = next;
    },
    stats: () => ({ fps, script, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }),
  });
}

/** Puts the camera where the orbit says. */
export function aimCamera(camera: THREE.PerspectiveCamera, orbit: Orbit): void {
  const at = placeCamera(orbit);
  camera.position.set(at.x, at.y, at.z);
  camera.lookAt(orbit.target.x, at.lookY, orbit.target.z);
  // Seen from far away, a far near-plane keeps depth exact.
  camera.near = Math.max(0.5, orbit.distance * 0.04);
  camera.updateProjectionMatrix();
}
