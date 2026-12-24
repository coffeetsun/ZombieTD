import { type Shape, sizeOf } from '../../core/planar.ts';

/** A shape laid out for asking many questions about it quickly. Its own way of lying is along its longest walls. */
export class Ground {
  readonly shape: Shape;
  readonly size: number;
  /** The way of its walls, in radians, from 0 up to a quarter turn. */
  readonly turn: number;
  readonly lines: Float64Array;
  /** The box around it, seen along `turn`. */
  readonly box: [u0: number, v0: number, u1: number, v1: number];
  private readonly c: number;
  private readonly s: number;

  constructor(shape: Shape, turn = lieOf(shape)) {
    this.shape = shape;
    this.size = sizeOf(shape);
    this.turn = turn;
    [this.c, this.s] = [Math.cos(turn), Math.sin(turn)];
    this.lines = new Float64Array(shape.reduce((n, r) => n + r.length * 2, 0));
    const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    let n = 0;
    for (const ring of shape) {
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        this.lines.set([ring[j] as number, ring[j + 1] as number, ring[i] as number, ring[i + 1] as number], n);
        n += 4;
        const [u, v] = this.toOwn(ring[i] as number, ring[i + 1] as number);
        [box[0], box[1], box[2], box[3]] = [Math.min(box[0], u), Math.min(box[1], v), Math.max(box[2], u), Math.max(box[3], v)];
      }
    }
    this.box = box;
  }

  toOwn(x: number, z: number): [u: number, v: number] {
    return [x * this.c + z * this.s, z * this.c - x * this.s];
  }

  fromOwn(u: number, v: number): [x: number, z: number] {
    return [u * this.c - v * this.s, u * this.s + v * this.c];
  }

  has(x: number, z: number): boolean {
    const { lines } = this;
    let inside = false;
    for (let i = 0; i < lines.length; i += 4) {
      const [az, bz] = [lines[i + 1] as number, lines[i + 3] as number];
      if (az > z !== bz > z && x < (((lines[i + 2] as number) - (lines[i] as number)) * (z - az)) / (bz - az) + (lines[i] as number)) inside = !inside;
    }
    return inside;
  }

  /** Metres to the nearest wall, from either side of it. */
  off(x: number, z: number): number {
    const { lines } = this;
    let near = Infinity;
    for (let i = 0; i < lines.length; i += 4) {
      const [ax, az] = [lines[i] as number, lines[i + 1] as number];
      const [dx, dz] = [(lines[i + 2] as number) - ax, (lines[i + 3] as number) - az];
      const long = dx * dx + dz * dz;
      const t = long === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / long));
      const [ox, oz] = [x - ax - dx * t, z - az - dz * t];
      near = Math.min(near, ox * ox + oz * oz);
    }
    return Math.sqrt(near);
  }

  /** Whether a box lies wholly inside. Its corners come in order around it. */
  holds(corners: readonly (readonly [x: number, z: number])[]): boolean {
    const [first] = corners;
    if (!first || !this.has(...first)) return false;
    for (let k = 0; k < corners.length; k++) {
      const [a, b] = [corners[k] as readonly [number, number], corners[(k + 1) % corners.length] as readonly [number, number]];
      if (this.meets(a[0], a[1], b[0], b[1])) return false;
    }
    // A hole may lie inside the box without touching it.
    for (const hole of this.shape.slice(1)) if (inBox(corners, hole[0] as number, hole[1] as number)) return false;
    return true;
  }

  private meets(ax: number, az: number, bx: number, bz: number): boolean {
    const { lines } = this;
    const [dx, dz] = [bx - ax, bz - az];
    for (let i = 0; i < lines.length; i += 4) {
      const [px, pz, qx, qz] = [lines[i] as number, lines[i + 1] as number, lines[i + 2] as number, lines[i + 3] as number];
      if ((px - ax) * dz - (pz - az) * dx > 0 === (qx - ax) * dz - (qz - az) * dx > 0) continue;
      const [ex, ez] = [qx - px, qz - pz];
      if ((ax - px) * ez - (az - pz) * ex > 0 !== (bx - px) * ez - (bz - pz) * ex > 0) return true;
    }
    return false;
  }

  /** Spots all over it, about so many. */
  spots(count: number): [x: number, z: number][] {
    const step = Math.sqrt(this.size / count);
    const out: [number, number][] = [];
    const [u0, v0, u1, v1] = this.box;
    for (let v = v0 + step / 2; v < v1; v += step) {
      for (let u = u0 + step / 2; u < u1; u += step) {
        const at = this.fromOwn(u, v);
        if (this.has(...at)) out.push(at);
      }
    }
    return out;
  }
}

function inBox(corners: readonly (readonly [number, number])[], x: number, z: number): boolean {
  let [left, right] = [false, false];
  corners.forEach(([ax, az], k) => {
    const [bx, bz] = corners[(k + 1) % corners.length] as readonly [number, number];
    if ((x - ax) * (bz - az) - (z - az) * (bx - ax) > 0) left = true;
    else right = true;
  });
  return left !== right;
}

/** The way that most metres of wall go, up to a quarter turn. */
export function lieOf(shape: Shape): number {
  const bins = new Map<number, { long: number; turn: number; most: number }>();
  for (const ring of shape) {
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const [dx, dz] = [(ring[i] as number) - (ring[j] as number), (ring[i + 1] as number) - (ring[j + 1] as number)];
      const long = Math.hypot(dx, dz);
      const quarter = Math.PI / 2;
      const turn = ((Math.atan2(dz, dx) % quarter) + quarter) % quarter;
      const bin = Math.round((turn / quarter) * 30) % 30;
      const had = bins.get(bin) ?? { long: 0, turn, most: 0 };
      // Long walls count for more than many short ones.
      bins.set(bin, { long: had.long + long * long, turn: long > had.most ? turn : had.turn, most: Math.max(had.most, long) });
    }
  }
  let best = { long: -1, turn: 0 };
  for (const bin of [...bins.keys()].sort((a, b) => a - b)) {
    const b = bins.get(bin) as { long: number; turn: number };
    if (b.long > best.long + 1e-6) best = b;
  }
  return best.turn;
}

const grounds = new WeakMap<Shape, Ground>();
/** Worked out once for a shape. */
export const groundOf = (shape: Shape): Ground => {
  const known = grounds.get(shape) ?? new Ground(shape);
  grounds.set(shape, known);
  return known;
};
