import { TAP_MS, TAP_PX } from '../render/orbit.ts';
import { inStickCorner } from './stick.ts';

/** Two taps within this many milliseconds and points are a double tap. */
const DOUBLE_MS = 350;
const DOUBLE_PX = 40;

export interface Finger {
  id: number;
  x: number;
  y: number;
  /** Milliseconds. */
  time: number;
  mouse: boolean;
}

export interface Taps {
  down(f: Finger): void;
  move(f: Finger): void;
  up(f: Finger): void;
  cancel(id: number): void;
}

/** Tells a tap from a drag, a pinch and the thumb-stick. */
export function createTaps(screen: () => { width: number; height: number }, onTap: (x: number, y: number, double: boolean) => void): Taps {
  /** Every finger on the glass but those that began in the corner of the stick. */
  const held = new Set<number>();
  let one: Finger | null = null;
  let last: Finger | null = null;
  const far = (a: Finger, b: Finger): number => Math.hypot(a.x - b.x, a.y - b.y);
  return {
    down(f) {
      if (!f.mouse && inStickCorner(f.x, f.y, screen())) return;
      held.add(f.id);
      one = held.size === 1 ? f : null;
    },
    move(f) {
      if (one?.id === f.id && far(one, f) >= TAP_PX) one = null;
    },
    up(f) {
      held.delete(f.id);
      if (one?.id !== f.id) return;
      const from = one;
      one = null;
      if (f.time - from.time > TAP_MS || far(from, f) >= TAP_PX) return;
      const double = last !== null && f.time - last.time < DOUBLE_MS && far(last, f) < DOUBLE_PX;
      last = double ? null : f;
      onTap(f.x, f.y, double);
    },
    cancel(id) {
      held.delete(id);
      if (one?.id === id) one = null;
    },
  };
}

/** Listens for taps on an element. Gives back how to stop. */
export function attachTaps(el: HTMLElement, onTap: (x: number, y: number, double: boolean) => void, corner = true): () => void {
  const none = { width: 0, height: 0 };
  const taps = createTaps(() => (corner ? { width: el.clientWidth, height: el.clientHeight } : none), onTap);
  const off = new AbortController();
  const finger = (e: PointerEvent): Finger => ({ id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, mouse: e.pointerType === 'mouse' });
  const listen = (type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel', act: (e: PointerEvent) => void): void => el.addEventListener(type, act, { signal: off.signal });
  // Only the first button of a mouse taps. The others turn and tilt.
  listen('pointerdown', (e) => e.button === 0 && taps.down(finger(e)));
  listen('pointermove', (e) => taps.move(finger(e)));
  listen('pointerup', (e) => taps.up(finger(e)));
  listen('pointercancel', (e) => taps.cancel(e.pointerId));
  return () => off.abort();
}
