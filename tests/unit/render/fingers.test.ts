import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { attachOrbit, DEFAULT_ORBIT, type Orbit } from '../../../src/render/orbit.ts';
import { attachPanZoom, type View } from '../../../src/ui/flatMap.ts';
import { attachTaps } from '../../../src/ui/tap.ts';

let [page, sheet] = [new EventTarget(), new EventTarget()];
beforeEach(() => {
  [page, sheet] = [new EventTarget(), new EventTarget()];
  vi.stubGlobal('window', page);
  vi.stubGlobal('document', sheet);
});
afterEach(() => vi.unstubAllGlobals());

/** The canvas of the game, with taps and the camera on it, and the canvas of a flat map. */
function make() {
  const element = () => Object.assign(new EventTarget(), { style: {}, clientWidth: 1200, clientHeight: 800, setPointerCapture: () => undefined, getBoundingClientRect: () => ({ left: 0, top: 0 }) });
  const [stage, map] = [element(), element()];
  let orbit: Orbit = DEFAULT_ORBIT;
  let view: View = { cx: 0, cz: 0, metresPerPixel: 1 };
  let [taps, rests] = [0, 0];
  attachOrbit(stage as unknown as HTMLElement, () => orbit, (o) => (orbit = o));
  const off = [
    attachTaps(stage as unknown as HTMLElement, () => taps++, false),
    attachPanZoom(map as unknown as HTMLCanvasElement, () => view, (v) => (view = v), { rest: () => rests++ }),
  ];
  let time = 0;
  const down = new Set<number>();
  const fire = (type: string, pointerId: number, x: number, y: number, more: object = {}): void => {
    time += 20;
    for (const el of [stage, map]) {
      const e = Object.assign(new Event(type, { cancelable: true }), { pointerId, clientX: x, clientY: y, pointerType: 'touch', button: 0, buttons: 1, ...more });
      Object.defineProperty(e, 'timeStamp', { value: time });
      if (type === 'pointerdown') {
        down.add(pointerId);
        if (more && 'first' in more) for (const id of down) if (id !== pointerId) down.delete(id);
      }
      if (type === 'pointerup') down.delete(pointerId);
      el.dispatchEvent(e);
      // As browsers do, with how many fingers there really are.
      if (type === 'pointerdown' && e.pointerType === 'touch') el.dispatchEvent(Object.assign(new Event('touchstart'), { touches: { length: down.size } }));
    }
  };
  return { fire, off, orbit: () => orbit, view: () => view, taps: () => taps, rests: () => rests, wait: (ms: number) => (time += ms) };
}
type Pad = ReturnType<typeof make>;

const WAYS: Record<string, (p: Pad) => void> = {
  'it is taken away by the system': (p) => p.fire('pointercancel', 20, 600, 300),
  'its capture is lost': (p) => p.fire('lostpointercapture', 20, 600, 300),
  'another app comes to the front': () => page.dispatchEvent(new Event('blur')),
  'the page is hidden': () => sheet.dispatchEvent(new Event('visibilitychange')),
  // What comes next is the first finger on the glass, so there can be no other.
  'nobody says anything': () => undefined,
};

describe.each(Object.entries(WAYS))('a finger is down, and %s', (_, lose) => {
  const lost = (): Pad => {
    const p = make();
    p.fire('pointerdown', 20, 600, 300);
    p.wait(3000);
    lose(p);
    return p;
  };
  const first = { first: true };

  test('then a tap is a tap', () => {
    const p = lost();
    p.fire('pointerdown', 21, 700, 200, first);
    p.fire('pointerup', 21, 700, 200, first);
    expect(p.taps()).toBe(1);
  });

  test('then one finger only turns the camera and only moves the map', () => {
    const p = lost();
    p.fire('pointerdown', 21, 700, 200, first);
    p.fire('pointermove', 21, 750, 150, first);
    p.fire('pointermove', 21, 800, 100, first);
    expect(p.orbit().yaw).not.toBe(DEFAULT_ORBIT.yaw);
    expect(p.orbit()).toMatchObject({ pitch: DEFAULT_ORBIT.pitch, distance: DEFAULT_ORBIT.distance });
    expect(p.view()).toEqual({ cx: -100, cz: 100, metresPerPixel: 1 });
  });

  test('then a pinch keeps the scale under the fingers', () => {
    const p = lost();
    p.fire('pointerdown', 21, 500, 300, first);
    p.fire('pointerdown', 22, 600, 300);
    p.fire('pointermove', 21, 450, 300, first);
    p.fire('pointermove', 22, 650, 300);
    expect(p.orbit().distance).toBeCloseTo(DEFAULT_ORBIT.distance / 2);
    expect(p.orbit().yaw).toBe(DEFAULT_ORBIT.yaw);
    expect(p.view().metresPerPixel).toBeCloseTo(0.5);
    p.fire('pointerup', 21, 450, 300, first);
    p.fire('pointerup', 22, 650, 300);
    expect(p.taps()).toBe(0);
  });
});

test('the map is told once that it rests, also when the finger was lost', () => {
  const p = make();
  p.fire('pointerdown', 1, 500, 300);
  p.fire('pointerdown', 2, 600, 300);
  page.dispatchEvent(new Event('blur'));
  sheet.dispatchEvent(new Event('visibilitychange'));
  expect(p.rests()).toBe(1);
});

test('a second finger is not taken for a first one', () => {
  const p = make();
  p.fire('pointerdown', 1, 500, 300);
  p.fire('pointerdown', 2, 600, 300);
  p.fire('pointermove', 2, 700, 300);
  expect(p.view().metresPerPixel).toBeCloseTo(0.5);
});

test('whoever stops listening hears of nothing any more', () => {
  const p = make();
  p.fire('pointerdown', 1, 500, 300);
  for (const stop of p.off) (stop as unknown as (() => void) | undefined)?.();
  page.dispatchEvent(new Event('blur'));
  p.fire('pointermove', 1, 600, 300);
  p.fire('pointerup', 1, 600, 300);
  expect([p.taps(), p.rests(), p.view().cx]).toEqual([0, 0, 0]);
});
