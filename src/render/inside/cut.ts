import { FOOT, type Standing } from '../../sim/building/insideMesh.ts';

interface At {
  x: number;
  y: number;
  z: number;
}

/** Metres to each side of the line of sight that are kept clear beside the person, and how much more for each metre toward the camera. */
const [BESIDE, WIDER] = [1.5, 0.35];
/** Walls are looked at in steps of this many metres. */
const LOOK = 0.4;
/** A wall whose outside leans this much toward the camera is on its side of the room. */
const TOWARD = 0.2;
const FEET = 0.2;

/**
 * Which walls of a floor come down for the camera to see the person: those between the two, and those of the person's
 * own room on the camera's side, so that one looks down into it. By their place in the list.
 */
export function wallsToCut(walls: readonly Standing[], eye: At, person: At, room: number | null): number[] {
  const [ex, ez] = [eye.x - person.x, eye.z - person.z];
  const far = Math.hypot(ex, ez) || 1e-6;
  const [dx, dz] = [ex / far, ez / far];
  const steep = Math.max(0.05, (eye.y - person.y - FEET) / far);
  const out: number[] = [];
  walls.forEach((w, i) => {
    // Further toward the camera than this the line of sight passes over the wall.
    const reach = Math.min(far + 1, (w.top - person.y - FEET) / steep + 0.5);
    const long = Math.hypot(w.bx - w.ax, w.bz - w.az) || 1e-6;
    // Thousands of things stand in a large hall, and most are nowhere near the line of sight.
    const [mx, mz] = [(w.ax + w.bx) / 2 - person.x, (w.az + w.bz) / 2 - person.z];
    if (Math.abs(mx) + Math.abs(mz) > (far + 2 + BESIDE + far * WIDER + long) * 1.5) return;
    const n = Math.max(1, Math.ceil(long / LOOK));
    let own = false;
    if (room !== null && w.rooms.includes(room) && w.rooms[0] !== w.rooms[1]) {
      // Out of the room is to the right of the way from a to b when the room is on its left.
      const way = w.rooms[0] === room ? -1 : 1;
      own = (((w.bz - w.az) * dx - (w.bx - w.ax) * dz) / long) * way > TOWARD;
    }
    for (let k = 0; k <= n; k++) {
      const [px, pz] = [w.ax + ((w.bx - w.ax) * k) / n - person.x, w.az + ((w.bz - w.az) * k) / n - person.z];
      const t = px * dx + pz * dz;
      const side = Math.abs(px * dz - pz * dx);
      if ((own && t < far + 2) || (t > -0.1 && t < reach && side < BESIDE + Math.max(0, t) * WIDER)) {
        out.push(i);
        return;
      }
    }
  });
  return out;
}

/** Something that hangs from the ceiling: its middle, half as far as it is across, and from where to where it is high. */
export interface Hanging {
  x: number;
  z: number;
  half: number;
  foot: number;
  top: number;
}
/** Metres: half of somebody's width with a little around it, and their height from the waist up. */
const [SHOULDERS, WAIST, HEAD] = [0.55, 0.8, 1.85];

/** Which of these come between the camera and the person from the waist up. By their place in the list. */
export function hangingToCut(hanging: readonly Hanging[], eye: At, person: At): number[] {
  const out: number[] = [];
  const [dx, dz] = [person.x - eye.x, person.z - eye.z];
  const far = dx * dx + dz * dz;
  hanging.forEach((o, i) => {
    // The two lines of sight to the waist and to the crown pass its height between these shares of the way.
    let [from, to] = [1, 0];
    for (const high of [WAIST, HEAD]) {
      const drop = person.y + high - eye.y;
      if (Math.abs(drop) < 1e-3) [from, to] = [0, 1];
      else for (const y of [o.foot, o.top]) {
        const t = Math.max(0, Math.min(1, (y - eye.y) / drop));
        [from, to] = [Math.min(from, t), Math.max(to, t)];
      }
    }
    if (to <= from) return;
    // How near the line comes to it over that stretch.
    const near = far < 1e-6 ? from : Math.max(from, Math.min(to, ((o.x - eye.x) * dx + (o.z - eye.z) * dz) / far));
    if (Math.hypot(eye.x + dx * near - o.x, eye.z + dz * near - o.z) < o.half * Math.SQRT2 + SHOULDERS) out.push(i);
  });
  return out;
}

/** Seconds for a wall to go down or come up. */
const EASE = 0.15;
/** Above anything: not cut. */
export const WHOLE = 1e5;

/** How high each wall of a floor is drawn, eased. `levels` begins with the floor itself, which is never cut. */
export class WallLevels {
  readonly levels: Float32Array<ArrayBuffer>;
  private readonly going = new Map<number, number>();
  private readonly walls: readonly Standing[];
  /** The height that all walls are at together, or null while they go up and down one by one. */
  private even: number | null = WHOLE;

  constructor(walls: readonly Standing[], room: number) {
    this.walls = walls;
    this.levels = new Float32Array(room).fill(WHOLE);
  }

  /** Whether anything changed. */
  update(cut: readonly number[], dt: number): boolean {
    const wanted = new Set(cut);
    for (const i of wanted) if (!this.going.has(i)) this.going.set(i, 0);
    let changed = false;
    if (this.even !== null && this.even !== WHOLE) {
      this.levels.fill(WHOLE, 1);
      changed = true;
    }
    this.even = null;
    for (const [i, was] of this.going) {
      const now = wanted.has(i) ? Math.min(1, was + dt / EASE) : Math.max(0, was - dt / EASE);
      if (now === was && now === 1) continue;
      const { base, top } = this.walls[i] as Standing;
      const foot = Math.min(top, base + FOOT);
      this.levels[i + 1] = now === 0 ? WHOLE : foot + (top - foot) * (1 - now);
      if (now === 0) this.going.delete(i);
      else this.going.set(i, now);
      changed = true;
    }
    return changed;
  }

  /** All walls down to one height at once, as those of a building that is cut from outside. */
  flatten(level: number): boolean {
    this.going.clear();
    if (this.even === level) return false;
    this.even = level;
    this.levels.fill(level, 1);
    return true;
  }
}
