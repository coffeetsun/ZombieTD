import { area, simplify } from '../../core/poly.ts';

/** A pitched roof over a rectangle. `along` is the way of the ridge. */
export interface Gable {
  x: number;
  z: number;
  along: readonly [number, number];
  long: number;
  short: number;
  /** The ridge above the eaves. */
  rise: number;
}

const FINE = 0.5;
const FILLS = 0.8;
const STEEP = 0.3;
/** Pieces left over from cutting a house up that are smaller than this, in square metres, get no roof of their own. */
const CRUMB = 4;

/**
 * The roofs of a house. One for a house that nearly fills a rectangle; one that bends is cut at its inner corners and
 * each wing gets its own. None when the shape is too round or ragged: that one has a flat roof.
 */
export function gablesOf(ring: readonly number[]): Gable[] {
  const shape = closedSimplify(ring);
  return (area(shape) > 0 ? wings(shape, 0) : wings(reversed(shape), 0)) ?? [];
}

function wings(ring: number[], depth: number): Gable[] | null {
  const n = ring.length / 2;
  const size = Math.abs(area(ring));
  if (size < CRUMB) return [];
  if (n < 4) return null;
  const box = tightBox(ring);
  if (n <= 6 && size >= FILLS * box.long * box.short) return [box];
  if (depth >= 4 || n > 16) return null;
  let best: Gable[] | null = null;
  for (let i = 0; i < n; i++) {
    const [p, q, r] = [at(ring, i - 1), at(ring, i), at(ring, i + 1)];
    if ((q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]) >= 0) continue;
    // From an inner corner, one of its two walls goes on through the house.
    for (const [dx, dz] of [[q[0] - p[0], q[1] - p[1]], [q[0] - r[0], q[1] - r[1]]] as const) {
      const halves = split(ring, i, dx, dz);
      if (!halves) continue;
      const [a, b] = halves.map((half) => wings(closedSimplify(half), depth + 1));
      if (!a || !b) continue;
      const both = [...a, ...b];
      // Few and wide wings look best.
      if (best === null || worth(both) > worth(best)) best = both;
    }
    if (best) return best;
  }
  return best;
}

const worth = (gables: readonly Gable[]): number => Math.max(0, ...gables.map((g) => g.long * g.short)) / (gables.length || 1);

type P = [number, number];
const at = (ring: readonly number[], i: number): P => {
  const n = ring.length / 2;
  const k = ((i % n) + n) % n;
  return [ring[k * 2] as number, ring[k * 2 + 1] as number];
};

const reversed = (ring: readonly number[]): number[] => Array.from({ length: ring.length / 2 }, (_, i) => at(ring, -1 - i)).flat();

/** Leaves out small bends, also around the first point. */
function closedSimplify(ring: readonly number[]): number[] {
  const n = ring.length / 2;
  // Begin at a corner that surely stays: the one furthest from the middle.
  let [cx, cz] = [0, 0];
  for (let i = 0; i < n; i++) {
    cx += at(ring, i)[0] / n;
    cz += at(ring, i)[1] / n;
  }
  let first = 0;
  let far = -1;
  for (let i = 0; i < n; i++) {
    const off = Math.hypot(at(ring, i)[0] - cx, at(ring, i)[1] - cz);
    if (off > far + 1e-9) [first, far] = [i, off];
  }
  const closed = Array.from({ length: n + 1 }, (_, i) => at(ring, first + i)).flat();
  return simplify(closed, FINE).slice(0, -2);
}

/** Cuts a ring by a line from its corner `from` to the first wall it meets. */
function split(ring: readonly number[], from: number, dx: number, dz: number): [number[], number[]] | null {
  const n = ring.length / 2;
  const [ox, oz] = at(ring, from);
  let best: { edge: number; t: number } | null = null;
  for (let k = 1; k < n - 1; k++) {
    const i = (from + k) % n;
    const [a, b] = [at(ring, i), at(ring, i + 1)];
    const [ex, ez] = [b[0] - a[0], b[1] - a[1]];
    const across = dx * ez - dz * ex;
    if (Math.abs(across) < 1e-9) continue;
    const t = ((a[0] - ox) * ez - (a[1] - oz) * ex) / across;
    const u = ((a[0] - ox) * dz - (a[1] - oz) * dx) / across;
    if (t > 1e-6 && u >= -1e-9 && u <= 1 + 1e-9 && (best === null || t < best.t)) best = { edge: i, t };
  }
  if (best === null) return null;
  const hit: P = [ox + dx * best.t, oz + dz * best.t];
  const one: number[] = [];
  for (let i = from; ; i = (i + 1) % n) {
    one.push(...at(ring, i));
    if (i === best.edge) break;
  }
  one.push(...hit);
  const two: number[] = [...hit];
  for (let i = (best.edge + 1) % n; ; i = (i + 1) % n) {
    two.push(...at(ring, i));
    if (i === from) break;
  }
  return one.length >= 6 && two.length >= 6 ? [one, two] : null;
}

/** The smallest rectangle around a ring that lies along one of its walls. */
function tightBox(ring: readonly number[]): Gable {
  let best: Gable | null = null;
  for (let i = 0; i < ring.length / 2; i++) {
    const [a, b] = [at(ring, i), at(ring, i + 1)];
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (size < 1e-6) continue;
    const [dx, dz] = [(b[0] - a[0]) / size, (b[1] - a[1]) / size];
    let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let k = 0; k < ring.length; k += 2) {
      const [x, z] = [ring[k] as number, ring[k + 1] as number];
      const [u, v] = [x * dx + z * dz, z * dx - x * dz];
      [u0, u1, v0, v1] = [Math.min(u0, u), Math.max(u1, u), Math.min(v0, v), Math.max(v1, v)];
    }
    const [w, d] = [u1 - u0, v1 - v0];
    if (best && w * d >= best.long * best.short - 1e-6) continue;
    const [um, vm] = [(u0 + u1) / 2, (v0 + v1) / 2];
    const along: readonly [number, number] = w >= d ? [dx, dz] : [-dz, dx];
    best = { x: um * dx - vm * dz, z: um * dz + vm * dx, along, long: Math.max(w, d), short: Math.min(w, d), rise: STEEP * Math.min(w, d) };
  }
  return best as Gable;
}

/** The ring moved into its shape by so much. Sharp corners move no further than three times that. */
export function inset(ring: readonly number[], by: number): number[] {
  const n = ring.length / 2;
  const way = area(ring) > 0 ? 1 : -1;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const [p, q, r] = [at(ring, i - 1), at(ring, i), at(ring, i + 1)];
    const normal = (a: P, b: P): P => {
      const size = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(-(b[1] - a[1]) / size) * way, ((b[0] - a[0]) / size) * way];
    };
    const [m, o] = [normal(p, q), normal(q, r)];
    const [sx, sz] = [m[0] + o[0], m[1] + o[1]];
    const size = Math.hypot(sx, sz);
    if (size < 1e-6) {
      out.push(q[0] + m[0] * by, q[1] + m[1] * by);
      continue;
    }
    const reach = Math.min(3, 2 / size) * by;
    out.push(q[0] + (sx / size) * reach, q[1] + (sz / size) * reach);
  }
  return out;
}
