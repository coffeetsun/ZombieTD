import { V } from '../content/strings/vehicles.ts';
import { fill } from '../core/fill.ts';
import { h, thumbButton } from './dom.ts';
import type { Steer } from './stick.ts';

/** What whoever drives sees and holds: two pedals under the right thumb, and over them how fast it goes, what is in the tank and how the engine is. */
export interface DrivingShown {
  kind: 'car' | 'two' | 'pedals';
  kmh: number;
  fuel: number | null;
  engine: number;
  runs: boolean;
  flat: boolean;
  /** Whether what can be done in it is on the screen. */
  more: boolean;
}
export interface Driving {
  readonly element: HTMLElement;
  /** Null while nobody rides. */
  show(now: DrivingShown | null): void;
  /** What the thumb holds down: 1, -1 or 0. */
  pedal(): number;
  stop(): void;
}

/** How far the thumb is from the middle before the wheel turns, and what it is raised to: small moves are for small bends. */
const [RESTS, SOFT] = [0.08, 1.35];
const HOLD = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], gas: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'] } as const;

/** Wheel and pedals out of a thumb-stick, keys and what the other thumb holds: left and right of the stick steer, however far up or down it is. */
export function handsOf({ drag, keys }: Steer, pedal: number): { wheel: number; pedal: number } {
  const held = (codes: readonly string[]): number => (codes.some((c) => keys.has(c)) ? 1 : 0);
  const across = drag ? Math.max(-1, Math.min(1, drag.dx)) : 0;
  const far = Math.max(0, (Math.abs(across) - RESTS) / (1 - RESTS)) ** SOFT * Math.sign(across);
  const byKey = held(HOLD.right) - held(HOLD.left);
  const feet = held(HOLD.gas) - held(HOLD.brake);
  return { wheel: byKey !== 0 ? byKey : far, pedal: feet !== 0 ? feet : pedal };
}

/** A button that counts for as long as a finger is on it, whichever finger. */
function pedalOf(label: string, name: string, change: () => void): { el: HTMLButtonElement; down(): boolean; lift(): void } {
  const fingers = new Set<number>();
  const el = h('button', `pedal ${name}`, label);
  el.type = 'button';
  const up = (e: PointerEvent): void => {
    if (!fingers.delete(e.pointerId)) return;
    el.classList.toggle('down', fingers.size > 0);
    change();
  };
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    fingers.add(e.pointerId);
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // It is gone again already.
    }
    el.classList.add('down');
    change();
  });
  for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(kind, up);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  return {
    el,
    down: () => fingers.size > 0,
    lift() {
      fingers.clear();
      el.classList.remove('down');
    },
  };
}

export function driving(on: { engine(): void; out(): void; horn(): void; more(): void }): Driving {
  let now = 0;
  const change = (): void => void (now = gas.down() ? 1 : brake.down() ? -1 : 0);
  const gas = pedalOf(V.gas, 'gas', () => change());
  const brake = pedalOf(V.brake, 'brake', () => change());
  const [engine, out, horn, more] = [thumbButton(V.engineOff, on.engine), thumbButton(V.getOut, on.out), thumbButton(V.horn, on.horn), thumbButton(V.more, on.more)];
  const speed = h('b', '', '');
  const meter = (name: string, label: string): HTMLElement => {
    const el = h('div', `meter ${name}`, h('span', '', label), h('i', ''));
    el.setAttribute('role', 'meter');
    el.setAttribute('aria-label', label);
    return el;
  };
  const [fuel, health] = [meter('fuel', V.fuel), meter('health', V.engineWord)];
  const flat = h('em', '', V.tyreFlat);
  const board = h('div', 'dash', speed, fuel, health, flat);
  const element = h('div', 'driving', board, h('div', 'more', horn, more, engine, out), h('div', 'pedals', brake.el, gas.el));
  element.hidden = true;
  const lift = (): void => {
    gas.lift();
    brake.lift();
    now = 0;
  };
  const away = (): void => lift();
  window.addEventListener('blur', away);
  document.addEventListener('visibilitychange', away);
  let shown = '';
  return {
    element,
    pedal: () => now,
    show(state) {
      if (!state) {
        if (!element.hidden) lift();
        element.hidden = true;
        shown = '';
        return;
      }
      const name = JSON.stringify([state.kind, state.kmh, state.fuel === null ? null : Math.ceil(state.fuel * 40), Math.ceil(state.engine * 20), state.runs, state.flat, state.more]);
      if (name === shown) return;
      shown = name;
      element.hidden = false;
      speed.textContent = fill(V.speedOf, { n: state.kmh });
      gas.el.textContent = state.kind === 'pedals' ? V.pedals : V.gas;
      fuel.hidden = state.fuel === null;
      fuel.style.setProperty('--left', `${Math.round((state.fuel ?? 0) * 100)}%`);
      fuel.classList.toggle('low', (state.fuel ?? 1) < 0.12);
      health.hidden = state.kind === 'pedals' || state.engine > 0.995;
      health.style.setProperty('--left', `${Math.round(state.engine * 100)}%`);
      health.classList.toggle('low', state.engine < 0.45);
      flat.hidden = !state.flat;
      engine.hidden = state.kind === 'pedals';
      engine.textContent = state.runs ? V.engineOff : V.start;
      horn.hidden = state.kind === 'pedals';
      more.ariaPressed = `${state.more}`;
      more.hidden = state.kind === 'pedals';
      out.disabled = state.kmh > 2;
    },
    stop() {
      window.removeEventListener('blur', away);
      document.removeEventListener('visibilitychange', away);
    },
  };
}
