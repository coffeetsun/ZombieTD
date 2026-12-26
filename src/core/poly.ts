/**
 * Geometry on flat lists of points, [x0, z0, x1, z1, ...]. A ring does not repeat its first point.
 * Broken rings are worth nothing and never throw.
 */

const at = (pts: readonly number[], i: number): number => pts[i] as number;

/** Signed: rings that turn opposite ways have opposite signs. */
export function area(ring: readonly number[]): number {
  if (ring.length < 6) return 0;
  // Measured from the first point, so that rings far from the middle lose nothing to rounding.
  const x0 = at(ring, 0);
  const z0 = at(ring, 1);
  let sum = 0;
  for (let i = 2; i + 3 < ring.length; i += 2) {
    sum += (at(ring, i) - x0) * (at(ring, i + 3) - z0) - (at(ring, i + 2) - x0) * (at(ring, i + 1) - z0);
  }
  return sum / 2;
}

/** The middle by area. For a ring with no area, the mean of its points. */
export function centroid(ring: readonly number[]): { x: number; z: number } {
  const x0 = ring[0] ?? 0;
  const z0 = ring[1] ?? 0;
  const a = area(ring);
  let x = 0;
  let z = 0;
  if (Math.abs(a) < 1e-9) {
    const n = ring.length >> 1;
    for (let i = 0; i < n; i++) {
      x += at(ring, i * 2) / n;
      z += at(ring, i * 2 + 1) / n;
    }
    return { x, z };
  }
  for (let i = 2; i + 3 < ring.length; i += 2) {
    const ax = at(ring, i) - x0;
    const az = at(ring, i + 1) - z0;
    const bx = at(ring, i + 2) - x0;
    const bz = at(ring, i + 3) - z0;
    const cross = ax * bz - bx * az;
    x += (ax + bx) * cross;
    z += (az + bz) * cross;
  }
  return { x: x0 + x / (6 * a), z: z0 + z / (6 * a) };
}

function inRing(ring: readonly number[], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i + 1 < ring.length; j = i, i += 2) {
    const zi = at(ring, i + 1);
    const zj = at(ring, j + 1);
    if (zi > z !== zj > z && x < ((at(ring, j) - at(ring, i)) * (z - zi)) / (zj - zi) + at(ring, i)) inside = !inside;
  }
  return inside;
}

/** Inside the first ring and in none of the others, which are holes. */
export function contains(rings: readonly (readonly number[])[], x: number, z: number): boolean {
  const [outline, ...holes] = rings;
  return outline !== undefined && inRing(outline, x, z) && !holes.some((hole) => inRing(hole, x, z));
}

/** The same for one outline given corner by corner. Asked so often of corridors and halls that nothing is made for it. */
export function inCorners(corners: readonly (readonly [number, number])[], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    const [xi, zi] = corners[i] as readonly [number, number];
    const [xj, zj] = corners[j] as readonly [number, number];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Sides of the polygon that stands in for the circle. */
const SIDES = 96;

/** The part of a ring within `r` of the middle. The circle is taken as a polygon of 96 sides. */
export function clipToCircle(ring: readonly number[], r: number): number[][] {
  if (Math.abs(area(ring)) === 0) return [];
  let pts = [...ring];
  if (reach(pts) <= r) return [pts];
  const apothem = r * Math.cos(Math.PI / SIDES);
  for (let side = 0; side < SIDES && pts.length > 0; side++) {
    const angle = (side * 2 * Math.PI) / SIDES;
    const nx = Math.cos(angle);
    const nz = Math.sin(angle);
    const out: number[] = [];
    for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
      const [ax, az, bx, bz] = [at(pts, j), at(pts, j + 1), at(pts, i), at(pts, i + 1)];
      const a = ax * nx + az * nz - apothem;
      const b = bx * nx + bz * nz - apothem;
      if (a <= 0 !== b <= 0) out.push(ax + ((bx - ax) * a) / (a - b), az + ((bz - az) * a) / (a - b));
      if (b <= 0) out.push(bx, bz);
    }
    pts = out;
  }
  return Math.abs(area(pts)) > 1e-6 ? [pts] : [];
}

/** Distance from the middle to the furthest point. */
function reach(pts: readonly number[]): number {
  let far = 0;
  for (let i = 0; i + 1 < pts.length; i += 2) far = Math.max(far, Math.hypot(at(pts, i), at(pts, i + 1)));
  return far;
}

/** The pieces of a line within `r` of the middle. */
export function lineInCircle(pts: readonly number[], r: number): number[][] {
  const pieces: number[][] = [];
  let piece: number[] = [];
  const end = (): void => {
    if (piece.length >= 4) pieces.push(piece);
    piece = [];
  };
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const [ax, az] = [at(pts, i), at(pts, i + 1)];
    const dx = at(pts, i + 2) - ax;
    const dz = at(pts, i + 3) - az;
    const length = dx * dx + dz * dz;
    if (length === 0) continue;
    // Where the endless line meets the circle, as fractions of this stretch.
    const middle = -(ax * dx + az * dz) / length;
    const under = middle * middle - (ax * ax + az * az - r * r) / length;
    const half = Math.sqrt(Math.max(0, under));
    const from = Math.max(0, middle - half);
    const to = Math.min(1, middle + half);
    if (under <= 0 || from >= to) {
      end();
      continue;
    }
    if (from > 0) end();
    if (piece.length === 0) piece.push(ax + dx * from, az + dz * from);
    piece.push(to === 1 ? ax + dx : ax + dx * to, to === 1 ? az + dz : az + dz * to);
    if (to < 1) end();
  }
  end();
  return pieces;
}

export function distanceToStretch(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const length = dx * dx + dz * dz;
  const t = length === 0 ? 0 : Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / length));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

/** Leaves out points that lie within `tolerance` of the line without them. The two ends stay. */
export function simplify(pts: readonly number[], tolerance: number): number[] {
  const last = (pts.length >> 1) - 1;
  if (last < 2) return [...pts];
  const keep = new Set([0, last]);
  const spans: [number, number][] = [[0, last]];
  for (let span = spans.pop(); span !== undefined; span = spans.pop()) {
    const [a, b] = span;
    let worst = tolerance;
    let split = -1;
    for (let i = a + 1; i < b; i++) {
      const off = distanceToStretch(at(pts, i * 2), at(pts, i * 2 + 1), at(pts, a * 2), at(pts, a * 2 + 1), at(pts, b * 2), at(pts, b * 2 + 1));
      if (off > worst) [worst, split] = [off, i];
    }
    if (split > 0) {
      keep.add(split);
      spans.push([a, split], [split, b]);
    }
  }
  return [...keep].sort((a, b) => a - b).flatMap((i) => [at(pts, i * 2), at(pts, i * 2 + 1)]);
}

/** To the nearest edge, from either side. Endless for a ring with no points. */
export function distanceToRing(ring: readonly number[], x: number, z: number): number {
  let near = Number.POSITIVE_INFINITY;
  for (let i = 0, j = ring.length - 2; i + 1 < ring.length; j = i, i += 2) {
    near = Math.min(near, distanceToStretch(x, z, at(ring, j), at(ring, j + 1), at(ring, i), at(ring, i + 1)));
  }
  return near;
}

/** A ring with no more corners than so many: those that change its shape least go first. */
export function fewerCorners(ring: readonly number[], most: number): number[] {
  const out = [...ring];
  while (out.length / 2 > most) {
    const n = out.length;
    let [at, least] = [0, Infinity];
    for (let i = 0; i < n; i += 2) {
      const [ax, az, bx, bz, cx, cz] = [(i + n - 2) % n, (i + n - 1) % n, i, i + 1, (i + 2) % n, (i + 3) % n].map((k) => out[k] as number) as [number, number, number, number, number, number];
      const size = Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax));
      if (size < least) [at, least] = [i, size];
    }
    out.splice(at, 2);
  }
  return out;
}
