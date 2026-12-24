/** The camera's place around the point it follows. Angles in radians, distance in metres. */
export interface Orbit {
  yaw: number;
  /** How far the camera looks down: 0 is level with the ground. */
  pitch: number;
  distance: number;
  /** `y` is the height of the feet it follows: 0 when left out. */
  target: { x: number; z: number; y?: number };
}

export const rad = (degrees: number): number => (degrees * Math.PI) / 180;

const TURN = Math.PI * 2;
const LIMITS = { pitch: [rad(12), rad(85)], distance: [4, 1200] } as const;
/** The camera looks at the middle of the person, not at their feet. */
const LOOK_HEIGHT = 0.9;

export const DEFAULT_ORBIT: Orbit = { yaw: 0.6, pitch: rad(50), distance: 14.5, target: { x: 0, z: 0 } };

const clamp = (value: number, [low, high]: readonly [number, number]): number => Math.min(high, Math.max(low, value));

/** The same view with its yaw in one turn and the rest inside the limits. */
export function clampOrbit(o: Orbit): Orbit {
  const turned = o.yaw % TURN;
  // The second remainder is for tiny negative angles, which round up to a whole turn.
  const yaw = turned < 0 ? (turned + TURN) % TURN : turned;
  return { ...o, yaw, pitch: clamp(o.pitch, LIMITS.pitch), distance: clamp(o.distance, LIMITS.distance) };
}

/** Turn and tilt are in radians. Zoom is proportional: the same input is the same ratio at any distance. */
export function orbitStep(o: Orbit, input: { turn: number; tilt: number; zoom: number }): Orbit {
  return clampOrbit({
    ...o,
    yaw: o.yaw + input.turn,
    pitch: o.pitch + input.tilt,
    distance: o.distance * Math.exp(input.zoom),
  });
}

/** Where the camera stands, and the height it looks at. */
export function placeCamera(o: Orbit): { x: number; y: number; z: number; lookY: number } {
  const flat = Math.cos(o.pitch) * o.distance;
  return {
    x: o.target.x + Math.sin(o.yaw) * flat,
    y: (o.target.y ?? 0) + LOOK_HEIGHT + Math.sin(o.pitch) * o.distance,
    z: o.target.z + Math.cos(o.yaw) * flat,
    lookY: (o.target.y ?? 0) + LOOK_HEIGHT,
  };
}

/** A finger that is up again within this many milliseconds, and moved by fewer points than this, was a tap: it turns nothing. */
export const TAP_MS = 250;
export const TAP_PX = 10;

/** Radians for each screen point dragged. */
const DRAG = 0.006;
const WHEEL = 0.0015;
/** A trackpad pinch arrives as a wheel with ctrl held and much smaller steps. */
const WHEEL_PINCH = 0.01;
/** Points for each line, for mice that report lines. */
const LINE = 16;

/**
 * One finger or left drag turns; pinch or wheel zooms; two fingers up and down, or right drag, tilts.
 * Touches that `skip` says yes to belong to something else.
 */
export function attachOrbit(el: HTMLElement, get: () => Orbit, set: (o: Orbit) => void, skip: (e: PointerEvent) => boolean = () => false): void {
  const down = new Map<number, { x: number; y: number }>();
  /** A finger that may still be a tap, and where it went down. */
  let still: { id: number; x: number; y: number; time: number } | null = null;
  const step = (turn: number, tilt: number, zoom: number): void => set(orbitStep(get(), { turn, tilt, zoom }));

  el.style.touchAction = 'none';

  el.addEventListener('pointerdown', (e) => {
    if (skip(e)) return;
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    still = down.size === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp } : null;
    el.setPointerCapture(e.pointerId);
  });

  el.addEventListener('pointermove', (e) => {
    const was = down.get(e.pointerId);
    if (was === undefined) return;
    const now = { x: e.clientX, y: e.clientY };
    down.set(e.pointerId, now);
    let dx = now.x - was.x;
    let dy = now.y - was.y;
    if (still?.id === e.pointerId) {
      const far = Math.hypot(now.x - still.x, now.y - still.y);
      if (far < TAP_PX && e.timeStamp - still.time <= TAP_MS) return;
      // Only what goes past the room a tap has turns the camera, so nothing jumps.
      if (far >= TAP_PX) [dx, dy] = [((now.x - still.x) * (far - TAP_PX)) / far, ((now.y - still.y) * (far - TAP_PX)) / far];
      still = null;
    }
    if (down.size === 1) {
      const rightButton = e.pointerType === 'mouse' && (e.buttons & 2) !== 0;
      if (rightButton) step(0, dy * DRAG, 0);
      else step(-dx * DRAG, 0, 0);
    } else if (down.size === 2) {
      const other = [...down].find(([id]) => id !== e.pointerId)?.[1];
      if (other === undefined) return;
      const before = Math.hypot(was.x - other.x, was.y - other.y);
      const after = Math.hypot(now.x - other.x, now.y - other.y);
      // The middle of the two fingers moves half as far as the one that moved.
      step(0, (dy / 2) * DRAG, before > 0 && after > 0 ? Math.log(before / after) : 0);
    }
  });

  const lift = (e: PointerEvent): void => {
    down.delete(e.pointerId);
    still = null;
  };
  el.addEventListener('pointerup', lift);
  el.addEventListener('pointercancel', lift);

  el.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const points = e.deltaMode === 0 ? e.deltaY : e.deltaY * LINE;
      step(0, 0, points * (e.ctrlKey ? WHEEL_PINCH : WHEEL));
    },
    { passive: false },
  );
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}
