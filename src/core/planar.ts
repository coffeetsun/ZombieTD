import { area, contains } from './poly.ts';
import { runAll, type Steps } from './steps.ts';

/**
 * Straight lines laid over each other, and the faces between them. Everything is rounded to a millimetre, so lines that
 * nearly meet do meet, and the faces always fill what the lines enclose without a gap.
 */
export type Seg = readonly [ax: number, az: number, bx: number, bz: number];

/** A shape with holes: the first ring is its outline. */
export type Shape = number[][];

export interface NetEdge {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  /** The face on either side, or -1 for what no line encloses. Left as somebody sees it who walks from a to b, seen from above with south down. */
  left: number;
  right: number;
}

export interface Net {
  faces: Shape[];
  edges: NetEdge[];
}

const MM = 1000;
/** Points nearer to each other, or to a line, than this many metres are one. */
const TOUCH = 0.002;
const SPAN = 2 ** 25;

class Points {
  readonly xs: number[] = [];
  readonly zs: number[] = [];
  private readonly known = new Map<number, number>();

  at(x: number, z: number): number {
    const [cx, cz] = [Math.round(x * MM), Math.round(z * MM)];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const found = this.known.get((cx + dx + SPAN) * SPAN * 2 + cz + dz + SPAN);
        if (found !== undefined) return found;
      }
    }
    this.known.set((cx + SPAN) * SPAN * 2 + cz + SPAN, this.xs.length);
    this.zs.push(cz / MM);
    return this.xs.push(cx / MM) - 1;
  }
}

type Pair = [a: number, b: number];

/** Cuts lines wherever two of them cross or touch. */
function split(points: Points, lines: readonly Pair[]): { pairs: Pair[]; changed: boolean } {
  const { xs, zs } = points;
  const X = (i: number): number => xs[i] as number;
  const Z = (i: number): number => zs[i] as number;
  const order = lines.map((_, i) => i).sort((p, q) => low(p) - low(q));
  function low(i: number): number {
    const [a, b] = lines[i] as Pair;
    return Math.min(X(a), X(b));
  }
  const on: Set<number>[] = lines.map((l) => new Set(l));
  const touch = (line: number, p: number): void => {
    const [a, b] = lines[line] as Pair;
    if (p === a || p === b) return;
    const [dx, dz] = [X(b) - X(a), Z(b) - Z(a)];
    const long = Math.hypot(dx, dz);
    const t = ((X(p) - X(a)) * dx + (Z(p) - Z(a)) * dz) / long;
    if (t <= 0 || t >= long || Math.abs((X(p) - X(a)) * dz - (Z(p) - Z(a)) * dx) / long > TOUCH) return;
    on[line]?.add(p);
  };
  for (let i = 0; i < order.length; i++) {
    const p = order[i] as number;
    const [a, b] = lines[p] as Pair;
    const right = Math.max(X(a), X(b)) + TOUCH;
    const [top, bottom] = [Math.min(Z(a), Z(b)) - TOUCH, Math.max(Z(a), Z(b)) + TOUCH];
    for (let k = i + 1; k < order.length; k++) {
      const q = order[k] as number;
      if (low(q) > right) break;
      const [c, d] = lines[q] as Pair;
      if (Math.max(Z(c), Z(d)) < top || Math.min(Z(c), Z(d)) > bottom) continue;
      touch(p, c);
      touch(p, d);
      touch(q, a);
      touch(q, b);
      if (a === c || a === d || b === c || b === d) continue;
      const [ux, uz, vx, vz] = [X(b) - X(a), Z(b) - Z(a), X(d) - X(c), Z(d) - Z(c)];
      const across = ux * vz - uz * vx;
      if (Math.abs(across) < 1e-9) continue;
      const [wx, wz] = [X(c) - X(a), Z(c) - Z(a)];
      const t = (wx * vz - wz * vx) / across;
      const s = (wx * uz - wz * ux) / across;
      if (t <= 0 || t >= 1 || s <= 0 || s >= 1) continue;
      const m = points.at(X(a) + ux * t, Z(a) + uz * t);
      on[p]?.add(m);
      on[q]?.add(m);
    }
  }
  const seen = new Set<number>();
  const pairs: Pair[] = [];
  let changed = false;
  lines.forEach(([a, b], i) => {
    const mine = [...(on[i] as Set<number>)];
    if (mine.length > 2) changed = true;
    const [dx, dz] = [X(b) - X(a), Z(b) - Z(a)];
    mine.sort((p, q) => (X(p) - X(q)) * dx + (Z(p) - Z(q)) * dz);
    for (let k = 1; k < mine.length; k++) {
      const [p, q] = [mine[k - 1] as number, mine[k] as number];
      const name = Math.min(p, q) * SPAN + Math.max(p, q);
      if (p === q || seen.has(name)) continue;
      seen.add(name);
      pairs.push([p, q]);
    }
  });
  return { pairs, changed };
}

/** Lines laid over each other, before anybody said which faces are really one. */
export interface Laid extends Net {
  /** The same with some faces joined: `names` names each, and -1 is outside. */
  join(names: readonly number[]): Net;
}

export const layOut = (lines: readonly Seg[]): Laid => runAll(layOutSteps(lines));

/** The same in steps, for many lines at once. */
export function* layOutSteps(lines: readonly Seg[]): Steps<Laid> {
  const points = new Points();
  let pairs: Pair[] = lines.map(([ax, az, bx, bz]): Pair => [points.at(ax, az), points.at(bx, bz)]).filter(([a, b]) => a !== b);
  for (let turn = 0; turn < 6; turn++) {
    yield { done: 0, total: 1 };
    const next = split(points, pairs);
    pairs = next.pairs;
    if (!next.changed) break;
  }
  yield { done: 0, total: 1 };
  const first = trace(points, pairs, sidesOf(points, pairs));
  return {
    ...first,
    join(names) {
      const named = (face: number): number => (face < 0 ? -1 : (names[face] as number));
      const kept: Pair[] = [];
      const labels: Pair[] = [];
      first.edges.forEach((e, i) => {
        const [l, r] = [named(e.left), named(e.right)];
        if (l === r) return;
        kept.push(pairs[i] as Pair);
        labels.push([l, r]);
      });
      return ringsFrom(points, kept, labels);
    },
  };
}

/** For each point the half-lines that leave it, in order of their angle. A half-line is twice its pair, and one more for the way back. */
function sidesOf({ xs, zs }: Points, pairs: readonly Pair[]): number[][] {
  const out: number[][] = xs.map(() => []);
  pairs.forEach(([a, b], i) => {
    out[a]?.push(i * 2);
    out[b]?.push(i * 2 + 1);
  });
  const angle = (h: number): number => {
    const [a, b] = pairs[h >> 1] as Pair;
    const [from, to] = h & 1 ? [b, a] : [a, b];
    return Math.atan2((zs[to] as number) - (zs[from] as number), (xs[to] as number) - (xs[from] as number));
  };
  for (const list of out) if (list.length > 2) list.sort((p, q) => angle(p) - angle(q));
  return out;
}

/** Walks around every face. */
function trace(points: Points, pairs: readonly Pair[], sides: readonly number[][]): Net {
  const { xs, zs } = points;
  const loopOf = new Int32Array(pairs.length * 2).fill(-1);
  const loops: { ring: number[]; size: number }[] = [];
  const endOf = (h: number): number => (pairs[h >> 1] as Pair)[h & 1 ? 0 : 1];
  const next = (h: number): number => {
    const list = sides[endOf(h)] as number[];
    return list[(list.indexOf(h ^ 1) + 1) % list.length] as number;
  };
  for (let h = 0; h < loopOf.length; h++) {
    if (loopOf[h] !== -1) continue;
    const ring: number[] = [];
    for (let at = h; loopOf[at] === -1; at = next(at)) {
      loopOf[at] = loops.length;
      const p = (pairs[at >> 1] as Pair)[at & 1] as number;
      ring.push(xs[p] as number, zs[p] as number);
    }
    loops.push({ ring, size: area(ring) });
  }
  // Loops that turn one way are outlines of faces, those that turn the other are the outside of whatever hangs together.
  const faceOf = loops.map(() => -1);
  const faces: Shape[] = [];
  const outlines: number[] = [];
  loops.forEach(({ size, ring }, i) => {
    if (size >= -1e-9) return;
    faceOf[i] = faces.length;
    outlines.push(i);
    faces.push([ring]);
  });
  loops.forEach(({ size, ring }, i) => {
    if (size < -1e-9) return;
    // The smallest face around it that it is not a part of.
    let best = -1;
    let least = Infinity;
    outlines.forEach((o, f) => {
      const around = loops[o] as (typeof loops)[number];
      if (-around.size >= least || -around.size <= size) return;
      if (!liesIn(around.ring, ring)) return;
      [best, least] = [f, -around.size];
    });
    faceOf[i] = best;
    if (best >= 0 && size > 1e-9) faces[best]?.push(ring);
  });
  const edges = pairs.map(([a, b], i): NetEdge => ({
    ax: xs[a] as number,
    az: zs[a] as number,
    bx: xs[b] as number,
    bz: zs[b] as number,
    left: faceOf[loopOf[i * 2] as number] as number,
    right: faceOf[loopOf[i * 2 + 1] as number] as number,
  }));
  return { faces, edges };
}

/** Whether a ring lies inside another that it may share corners with. */
function liesIn(outer: readonly number[], ring: readonly number[]): boolean {
  const corners = new Set<string>();
  for (let i = 0; i < outer.length; i += 2) corners.add(`${outer[i]},${outer[i + 1]}`);
  for (let i = 0; i < ring.length; i += 2) if (!corners.has(`${ring[i]},${ring[i + 1]}`)) return contains([outer], ring[i] as number, ring[i + 1] as number);
  return false;
}

/** The rings around each name, from the lines that are left between them. */
function ringsFrom(points: Points, pairs: readonly Pair[], labels: readonly Pair[]): Net {
  const { xs, zs } = points;
  const sides = sidesOf(points, pairs);
  const nameOf = (h: number): number => (labels[h >> 1] as Pair)[h & 1] as number;
  const done = new Uint8Array(pairs.length * 2);
  const count = labels.reduce((n, [l, r]) => Math.max(n, l + 1, r + 1), 0);
  const faces: Shape[] = Array.from({ length: count }, () => []);
  for (let h = 0; h < done.length; h++) {
    const name = nameOf(h);
    if (done[h] || name < 0) continue;
    const ring: number[] = [];
    for (let at = h; !done[at]; ) {
      done[at] = 1;
      const [a, b] = pairs[at >> 1] as Pair;
      const [from, to] = at & 1 ? [b, a] : [a, b];
      ring.push(xs[from] as number, zs[from] as number);
      const list = sides[to] as number[];
      const back = list.indexOf(at ^ 1);
      for (let k = 1; k <= list.length; k++) {
        const way = list[(back + k) % list.length] as number;
        if (nameOf(way) !== name) continue;
        at = way;
        break;
      }
    }
    faces[name]?.push(ring);
  }
  for (const rings of faces) rings.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
  const edges = pairs.map(([a, b], i): NetEdge => ({ ax: xs[a] as number, az: zs[a] as number, bx: xs[b] as number, bz: zs[b] as number, left: labels[i]?.[0] ?? -1, right: labels[i]?.[1] ?? -1 }));
  return { faces, edges };
}

/** A spot well inside a shape, or null when it has no inside to speak of. */
export function spotIn(shape: Shape): { x: number; z: number } | null {
  const heights = [...new Set(shape.flatMap((r) => r.filter((_, i) => i % 2 === 1)))].sort((a, b) => a - b);
  let best: { x: number; z: number; wide: number } | null = null;
  const gaps = heights.slice(1).map((z, i) => [z - (heights[i] as number), (z + (heights[i] as number)) / 2] as const).sort((a, b) => b[0] - a[0]);
  for (const [tall, z] of gaps.slice(0, 5)) {
    if (tall < 1e-9) break;
    const cuts: number[] = [];
    for (const ring of shape) {
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const [az, bz] = [ring[j + 1] as number, ring[i + 1] as number];
        if (az > z !== bz > z) cuts.push((ring[j] as number) + (((ring[i] as number) - (ring[j] as number)) * (z - az)) / (bz - az));
      }
    }
    cuts.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cuts.length; k += 2) {
      const [from, to] = [cuts[k] as number, cuts[k + 1] as number];
      const wide = Math.min(to - from, tall);
      if (best === null || wide > best.wide) best = { x: (from + to) / 2, z, wide };
    }
  }
  return best;
}

export const segsOf = (shape: Shape): Seg[] =>
  shape.flatMap((ring) => Array.from({ length: ring.length / 2 }, (_, i): Seg => {
    const j = (i * 2 + 2) % ring.length;
    return [ring[i * 2] as number, ring[i * 2 + 1] as number, ring[j] as number, ring[j + 1] as number];
  }));

/** The square metres of a shape without its holes. */
export const sizeOf = (shape: Shape): number => shape.reduce((sum, ring, i) => sum + Math.abs(area(ring)) * (i === 0 ? 1 : -1), 0);

/** Leaves out corners where a ring goes straight on. */
export function straighten(ring: readonly number[], tolerance = 0.002): number[] {
  let out = [...ring];
  for (let i = 0; i < out.length && out.length > 6; ) {
    const n = out.length;
    const [ax, az, x, z, bx, bz] = [out[(i + n - 2) % n], out[(i + n - 1) % n], out[i], out[i + 1], out[(i + 2) % n], out[(i + 3) % n]] as [number, number, number, number, number, number];
    const long = Math.hypot(bx - ax, bz - az);
    if (long < 1e-9 || Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / long <= tolerance) out = [...out.slice(0, i), ...out.slice(i + 2)];
    else i += 2;
  }
  return out;
}

/** Whether a straight line from one spot to another meets any line of a shape. */
export function crossesShape(shape: Shape, ax: number, az: number, bx: number, bz: number): boolean {
  const [dx, dz] = [bx - ax, bz - az];
  for (const ring of shape) {
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const [px, pz, qx, qz] = [ring[j], ring[j + 1], ring[i], ring[i + 1]] as [number, number, number, number];
      const s = (px - ax) * dz - (pz - az) * dx > 0;
      if (s === (qx - ax) * dz - (qz - az) * dx > 0) continue;
      const [ex, ez] = [qx - px, qz - pz];
      if ((ax - px) * ez - (az - pz) * ex > 0 !== (bx - px) * ez - (bz - pz) * ex > 0) return true;
    }
  }
  return false;
}

/** About how wide a shape is where it is long: its area over half the way around it. */
export function widthOf(shape: Shape): number {
  let round = 0;
  for (const [ax, az, bx, bz] of segsOf(shape)) round += Math.hypot(bx - ax, bz - az);
  return round === 0 ? 0 : (2 * sizeOf(shape)) / round;
}
