import { followFingers } from '../render/fingers.ts';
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
  /** The finger has stayed where it is for as long as a hold takes. Where that is, or null when it is no hold. */
  held(id: number): { x: number; y: number } | null;
}

/** Milliseconds that a finger stays for a hold. */
export const HOLD_MS = 480;

/** Tells a tap from a drag, a pinch and the thumb-stick. A touch as short and still as a tap in the corner of the stick is no tap: it is told by `onCorner`. */
export function createTaps(screen: () => { width: number; height: number }, onTap: (x: number, y: number, double: boolean) => void, onCorner: ((x: number, y: number) => void) | null = null): Taps {
  /** Every finger on the glass but those that began in the corner of the stick. */
  const held = new Set<number>();
  let one: Finger | null = null;
  let thumb: Finger | null = null;
  let last: Finger | null = null;
  const far = (a: Finger, b: Finger): number => Math.hypot(a.x - b.x, a.y - b.y);
  return {
    down(f) {
      if (!f.mouse && inStickCorner(f.x, f.y, screen())) {
        thumb = held.size === 0 && thumb === null ? f : null;
        return;
      }
      held.add(f.id);
      one = held.size === 1 ? f : null;
    },
    move(f) {
      if (one?.id === f.id && far(one, f) >= TAP_PX) one = null;
      if (thumb?.id === f.id && far(thumb, f) >= TAP_PX) thumb = null;
    },
    up(f) {
      held.delete(f.id);
      if (thumb?.id === f.id) {
        const from = thumb;
        thumb = null;
        if (f.time - from.time <= TAP_MS && far(from, f) < TAP_PX) onCorner?.(f.x, f.y);
        return;
      }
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
      if (thumb?.id === id) thumb = null;
    },
    held(id) {
      if (one?.id !== id || held.size !== 1) return null;
      const { x, y } = one;
      // Lifting it is no tap any more.
      one = null;
      return { x, y };
    },
  };
}

/** Listens for taps on an element. Gives back how to stop. */
export function attachTaps(el: HTMLElement, onTap: (x: number, y: number, double: boolean) => void, corner = true, onHold: ((x: number, y: number) => void) | null = null, onCorner: ((x: number, y: number) => void) | null = null): () => void {
  const none = { width: 0, height: 0 };
  const taps = createTaps(() => (corner ? { width: el.clientWidth, height: el.clientHeight } : none), onTap, onCorner);
  const off = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const finger = (e: PointerEvent): Finger => ({ id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, mouse: e.pointerType === 'mouse' });
  followFingers<true>(
    el,
    {
      down(e) {
        // Only the first button of a mouse taps. The others turn and tilt.
        if (e.button !== 0) return null;
        taps.down(finger(e));
        clearTimeout(timer);
        if (onHold) timer = setTimeout(() => {
          const at = taps.held(e.pointerId);
          if (at) onHold(at.x, at.y);
        }, HOLD_MS);
        return true;
      },
      move: (e) => taps.move(finger(e)),
      gone: (id, _, lifted) => (lifted ? taps.up(finger(lifted)) : taps.cancel(id)),
    },
    off.signal,
  );
  return () => {
    clearTimeout(timer);
    off.abort();
  };
}
