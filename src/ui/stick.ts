import { followFingers } from '../render/fingers.ts';
import { h } from './dom.ts';

/** Metres a second. */
const WALK = 1.4;
const RUN = 3.6;
/** Shares of the way from the middle of the stick to its ring. */
const RESTING = 0.15;
const RUN_FROM = 0.7;
/** From the middle of the stick to its ring, in screen points. */
const RING = 64;

export interface Steer {
  /** How far the thumb is from where it went down: 1 is at the ring. Null when it is up. */
  drag: { dx: number; dy: number } | null;
  /** Keys that are down, by their place on the keyboard (`KeyboardEvent.code`). */
  keys: ReadonlySet<string>;
}

const KEYS = { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], run: ['ShiftLeft', 'ShiftRight'] } as const;
const STEERING: ReadonlySet<string> = new Set(Object.values(KEYS).flat());

const WRITES: Readonly<Record<string, string>> = { w: 'KeyW', a: 'KeyA', s: 'KeyS', d: 'KeyD', shift: 'ShiftLeft' };
/** The place of a key on the keyboard. One that does not say it is known by what it writes. */
export function codeOf({ code, key }: Pick<KeyboardEvent, 'code' | 'key'>): string {
  if (code !== '' && code !== 'Unidentified') return code;
  return key.startsWith('Arrow') ? key : (WRITES[key.toLowerCase()] ?? '');
}

/** Which way to go over the ground, in metres a second. Up is away from the camera. */
export function steer({ drag, keys }: Steer, cameraYaw: number): { dx: number; dz: number; run: boolean } {
  const held = (codes: readonly string[]): number => (codes.some((code) => keys.has(code)) ? 1 : 0);
  let right = held(KEYS.right) - held(KEYS.left);
  let ahead = held(KEYS.up) - held(KEYS.down);
  let run = held(KEYS.run) === 1;
  if (drag && Math.hypot(drag.dx, drag.dy) >= RESTING) {
    right = drag.dx;
    ahead = -drag.dy;
    run ||= Math.hypot(drag.dx, drag.dy) > RUN_FROM;
  }
  const length = Math.hypot(right, ahead);
  if (length === 0) return { dx: 0, dz: 0, run: false };
  const speed = (run ? RUN : WALK) / length;
  const [sin, cos] = [Math.sin(cameraYaw), Math.cos(cameraYaw)];
  return { dx: (right * cos - ahead * sin) * speed, dz: (-right * sin - ahead * cos) * speed, run };
}

/** Touches that begin here steer. Anywhere else they turn the camera. */
export const inStickCorner = (x: number, y: number, screen: { width: number; height: number }): boolean => x < screen.width / 3 && y > screen.height / 2;

export interface Stick {
  /** What is held right now. */
  read(): Steer;
  /** Whether this touch belongs to the stick, and so not to the camera. */
  takes(e: PointerEvent): boolean;
  remove(): void;
}

/** Steering by a thumb in the lower left corner of the canvas, and by keys. */
export function attachStick(canvas: HTMLElement, root: HTMLElement): Stick {
  const knob = h('div', 'knob');
  const ring = h('div', 'stick', knob);
  root.append(ring);
  const keys = new Set<string>();
  let thumb: { id: number; x: number; y: number } | null = null;
  let drag: Steer['drag'] = null;

  const takes = (e: PointerEvent): boolean =>
    // With a first finger on the glass there is no thumb any more, even if nobody has said so yet.
    e.pointerType !== 'mouse' && (thumb === null || e.isPrimary || thumb.id === e.pointerId) && inStickCorner(e.clientX, e.clientY, { width: canvas.clientWidth, height: canvas.clientHeight });
  const show = (): void => {
    ring.classList.toggle('held', thumb !== null);
    ring.style.left = thumb ? `${thumb.x}px` : '';
    ring.style.top = thumb ? `${thumb.y}px` : '';
    const far = Math.max(1, Math.hypot(drag?.dx ?? 0, drag?.dy ?? 0));
    knob.style.transform = drag ? `translate(${(drag.dx / far) * RING}px, ${(drag.dy / far) * RING}px)` : '';
  };
  const letGo = (): void => {
    thumb = null;
    drag = null;
    show();
  };

  const off = new AbortController();
  const on = { signal: off.signal };
  followFingers<true>(
    canvas,
    {
      down(e) {
        if (thumb !== null || !takes(e)) return null;
        thumb = { id: e.pointerId, x: e.clientX, y: e.clientY };
        drag = { dx: 0, dy: 0 };
        canvas.setPointerCapture(e.pointerId);
        show();
        return true;
      },
      move(e) {
        if (thumb === null) return;
        drag = { dx: (e.clientX - thumb.x) / RING, dy: (e.clientY - thumb.y) / RING };
        show();
      },
      gone: letGo,
    },
    off.signal,
  );
  window.addEventListener(
    'keydown',
    (e) => {
      const code = codeOf(e);
      if (e.ctrlKey || e.metaKey || e.altKey || !STEERING.has(code)) return;
      e.preventDefault();
      keys.add(code);
    },
    on,
  );
  // A key lifted while the page is away is never heard of, nor, on Apple's keyboards, one lifted while Command is down.
  const all = (): void => keys.clear();
  window.addEventListener('keyup', (e) => (e.key === 'Meta' ? all() : keys.delete(codeOf(e))), on);
  window.addEventListener('blur', all, on);
  document.addEventListener('visibilitychange', all, on);

  return {
    read: () => ({ drag, keys }),
    takes,
    remove() {
      off.abort();
      ring.remove();
    },
  };
}
