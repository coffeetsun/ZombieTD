import { expect, test } from 'vitest';
import { attachOrbit, DEFAULT_ORBIT, type Orbit, orbitStep, placeCamera, rad } from '../../../src/render/orbit.ts';

test('starts close, looking down at the person', () => {
  expect(DEFAULT_ORBIT).toEqual({ yaw: 0.6, pitch: rad(50), distance: 14.5, target: { x: 0, z: 0 } });
});

test('limits hold', () => {
  let o = DEFAULT_ORBIT;
  for (let i = 0; i < 1000; i++) o = orbitStep(o, { turn: 0, tilt: 1, zoom: 1 });
  expect(o.pitch).toBeCloseTo(rad(85));
  expect(o.distance).toBe(1200);
  for (let i = 0; i < 1000; i++) o = orbitStep(o, { turn: 0, tilt: -1, zoom: -1 });
  expect(o.pitch).toBeCloseTo(rad(12));
  expect(o.distance).toBe(4);
});

test('yaw wraps and stays finite', () => {
  for (const turn of [1.7, -1.7, -1e-18]) {
    let o = DEFAULT_ORBIT;
    for (let i = 0; i < 10_000; i++) {
      o = orbitStep(o, { turn, tilt: 0, zoom: 0 });
      if (!(o.yaw >= 0 && o.yaw < Math.PI * 2)) throw new Error(`yaw ${o.yaw}`);
    }
  }
  expect(orbitStep({ ...DEFAULT_ORBIT, yaw: 0 }, { turn: -1e-18, tilt: 0, zoom: 0 }).yaw).toBeLessThan(Math.PI * 2);
});

test('zoom is proportional', () => {
  const ratio = (distance: number): number => orbitStep({ ...DEFAULT_ORBIT, distance }, { turn: 0, tilt: 0, zoom: 0.2 }).distance / distance;
  expect(ratio(10)).toBeCloseTo(ratio(500));
  expect(ratio(10)).toBeGreaterThan(1);
});

test('the camera sits at its distance from the target', () => {
  const o: Orbit = { ...DEFAULT_ORBIT, target: { x: 30, z: -20 } };
  const at = placeCamera(o);
  expect(Math.hypot(at.x - 30, at.y - at.lookY, at.z + 20)).toBeCloseTo(14.5);
  expect(at.y - at.lookY).toBeCloseTo(14.5 * Math.sin(rad(50)));
});

/** An element that is only what attachOrbit needs, so gestures run with no screen. */
function pad(skip?: (e: PointerEvent) => boolean): { fire(type: string, props?: object): Event; orbit(): Orbit; style: { touchAction?: string } } {
  const style: { touchAction?: string } = {};
  const el = Object.assign(new EventTarget(), { style, setPointerCapture: () => undefined });
  let orbit = DEFAULT_ORBIT;
  attachOrbit(el as unknown as HTMLElement, () => orbit, (o) => (orbit = o), skip);
  return {
    style,
    orbit: () => orbit,
    fire(type, props = {}) {
      const event = Object.assign(new Event(type, { cancelable: true }), props);
      el.dispatchEvent(event);
      return event;
    },
  };
}
const finger = (pointerId: number, clientX: number, clientY: number): object => ({ pointerId, clientX, clientY, pointerType: 'touch', button: 0, buttons: 1 });

test('one finger turns and does nothing else', () => {
  const p = pad();
  expect(p.style.touchAction).toBe('none');
  p.fire('pointerdown', finger(1, 100, 100));
  p.fire('pointermove', finger(1, 60, 140));
  expect(p.orbit().yaw).toBeGreaterThan(0.6);
  expect(p.orbit()).toMatchObject({ pitch: rad(50), distance: 14.5 });
});

test('a finger that is not down does nothing', () => {
  const p = pad();
  p.fire('pointerdown', finger(1, 100, 100));
  p.fire('pointerup', finger(1, 100, 100));
  p.fire('pointermove', finger(1, 0, 0));
  expect(p.orbit()).toEqual(DEFAULT_ORBIT);
});

test('a pinch keeps the scale under the fingers', () => {
  const p = pad();
  p.fire('pointerdown', finger(1, 100, 100));
  p.fire('pointerdown', finger(2, 200, 100));
  p.fire('pointermove', finger(1, 50, 100));
  p.fire('pointermove', finger(2, 250, 100));
  expect(p.orbit().distance).toBeCloseTo(14.5 / 2);
  expect(p.orbit().yaw).toBe(0.6);
  expect(p.orbit().pitch).toBeCloseTo(rad(50));
});

test('two fingers moving up and down tilt', () => {
  const p = pad();
  p.fire('pointerdown', finger(1, 100, 100));
  p.fire('pointerdown', finger(2, 200, 100));
  p.fire('pointermove', finger(1, 100, 140));
  p.fire('pointermove', finger(2, 200, 140));
  expect(p.orbit().pitch).toBeGreaterThan(rad(50));
  expect(p.orbit().distance).toBeCloseTo(14.5);
});

test('lifting one of two fingers does not make the view jump', () => {
  const p = pad();
  p.fire('pointerdown', finger(1, 100, 100));
  p.fire('pointerdown', finger(2, 300, 100));
  p.fire('pointercancel', finger(1, 100, 100));
  p.fire('pointermove', finger(2, 300, 100));
  expect(p.orbit()).toEqual(DEFAULT_ORBIT);
});

test('the right mouse button tilts, the wheel zooms', () => {
  const p = pad();
  const mouse = (clientX: number, clientY: number): object => ({ pointerId: 1, clientX, clientY, pointerType: 'mouse', button: 2, buttons: 2 });
  p.fire('pointerdown', mouse(100, 100));
  p.fire('pointermove', mouse(150, 130));
  expect(p.orbit().yaw).toBe(0.6);
  expect(p.orbit().pitch).toBeGreaterThan(rad(50));
  expect(p.fire('contextmenu').defaultPrevented).toBe(true);
  expect(p.fire('wheel', { deltaY: 100, deltaMode: 0, ctrlKey: false }).defaultPrevented).toBe(true);
  expect(p.orbit().distance).toBeGreaterThan(14.5);
});

test('a finger that belongs to something else leaves the camera alone, and the other one turns it', () => {
  const p = pad((e) => e.clientX < 200);
  p.fire('pointerdown', finger(1, 100, 600));
  p.fire('pointermove', finger(1, 150, 500));
  expect(p.orbit()).toEqual(DEFAULT_ORBIT);
  p.fire('pointerdown', finger(2, 700, 300));
  p.fire('pointermove', finger(2, 600, 380));
  expect(p.orbit().yaw).toBeGreaterThan(0.6);
  expect(p.orbit()).toMatchObject({ pitch: rad(50), distance: 14.5 });
});
