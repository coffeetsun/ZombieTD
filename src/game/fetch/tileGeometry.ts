import type { VectorTileFeature } from '@mapbox/vector-tile';

/** Shapes in the units of one tile, before they become longitude and latitude. */
export type Pt = [number, number];

/** How far past its edge a tile still holds things whole. */
const MARGIN = 64;

export const linesOf = (f: VectorTileFeature): Pt[][] => f.loadGeometry().map((line) => line.map((p): Pt => [p.x, p.y]));

/** True when no part of the feature was cut away at the tile's edge. */
export function isWhole(f: VectorTileFeature): boolean {
  const [x0, y0, x1, y1] = f.bbox() as [number, number, number, number];
  return x0 > -MARGIN && y0 > -MARGIN && x1 < f.extent + MARGIN && y1 < f.extent + MARGIN;
}

export const isInside = ([x, y]: Pt, extent: number): boolean => x >= 0 && x < extent && y >= 0 && y < extent;

function signedArea(ring: readonly Pt[]): number {
  let sum = 0;
  ring.forEach(([x, y], i) => {
    const [px, py] = ring.at(i - 1) as Pt;
    sum += px * y - x * py;
  });
  return sum / 2;
}

/** Rings into polygons: one that turns the same way as the first starts a new polygon, the others are holes. */
export function polygonsOf(f: VectorTileFeature): Pt[][][] {
  const polygons: Pt[][][] = [];
  let way = 0;
  for (const closed of linesOf(f)) {
    const [first, last] = [closed[0], closed.at(-1)];
    const repeats = closed.length > 1 && first?.[0] === last?.[0] && first?.[1] === last?.[1];
    const ring = repeats ? closed.slice(0, -1) : closed;
    const turn = Math.sign(signedArea(ring));
    if (ring.length < 3 || turn === 0) continue;
    way ||= turn;
    if (turn === way) polygons.push([ring]);
    else polygons.at(-1)?.push(ring);
  }
  return polygons;
}

/** The part of a ring inside the tile. */
function clipRing(ring: readonly Pt[], extent: number): Pt[] {
  let pts = [...ring];
  for (const [axis, sign, limit] of [[0, 1, extent], [0, -1, 0], [1, 1, extent], [1, -1, 0]] as const) {
    const out: Pt[] = [];
    pts.forEach((q, i) => {
      const p = pts.at(i - 1) as Pt;
      const [a, b] = [p[axis] * sign - limit, q[axis] * sign - limit];
      if (a <= 0 !== b <= 0) {
        const t = a / (a - b);
        out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
      if (b <= 0) out.push(q);
    });
    pts = out;
  }
  return pts;
}

/** The part of a polygon inside the tile, or null when there is none. */
export function clipPolygon(rings: Pt[][], extent: number): Pt[][] | null {
  const [outline, ...holes] = rings.map((ring) => clipRing(ring, extent));
  return outline !== undefined && outline.length > 2 ? [outline, ...holes.filter((h) => h.length > 2)] : null;
}

/** The pieces of a line inside the tile. */
export function clipLine(line: readonly Pt[], extent: number): Pt[][] {
  const pieces: Pt[][] = [];
  let piece: Pt[] = [];
  const end = (): void => {
    if (piece.length > 1) pieces.push(piece);
    piece = [];
  };
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1] as Pt;
    const [bx, by] = line[i] as Pt;
    const [dx, dy] = [bx - ax, by - ay];
    let from = 0;
    let to = 1;
    for (const [d, room] of [[-dx, ax], [dx, extent - ax], [-dy, ay], [dy, extent - ay]] as const) {
      if (d === 0) {
        if (room < 0) from = 2;
      } else if (d < 0) from = Math.max(from, room / d);
      else to = Math.min(to, room / d);
    }
    if (from >= to) {
      end();
      continue;
    }
    if (from > 0) end();
    if (piece.length === 0) piece.push([ax + dx * from, ay + dy * from]);
    piece.push([ax + dx * to, ay + dy * to]);
    if (to < 1) end();
  }
  end();
  return pieces;
}

const lengthsAlong = (line: readonly Pt[]): number[] => {
  const at = [0];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1] as Pt, line[i] as Pt];
    at.push((at[i - 1] as number) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return at;
};

/** The stretch of a line between two fractions of its length. */
export function stretch(line: readonly Pt[], from: number, to: number): Pt[] {
  const at = lengthsAlong(line);
  const length = at.at(-1) as number;
  const point = (along: number): Pt => {
    let i = 1;
    while (i < line.length - 1 && (at[i] as number) < along) i++;
    const [a, b] = [line[i - 1] as Pt, line[i] as Pt];
    const [start, end] = [at[i - 1] as number, at[i] as number];
    const t = end === start ? 0 : (along - start) / (end - start);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  const [a, b] = [from * length, to * length];
  return [point(a), ...line.filter((_, i) => (at[i] as number) > a && (at[i] as number) < b), point(b)];
}

/** Points along a line, `step` apart, without its last end. */
export function spaced(line: readonly Pt[], step: number): Pt[] {
  return line.slice(1).flatMap((b, i) => {
    const a = line[i] as Pt;
    const count = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    return Array.from({ length: count }, (_, k): Pt => [a[0] + ((b[0] - a[0]) * k) / count, a[1] + ((b[1] - a[1]) * k) / count]);
  });
}

/** A line given a width: one four-cornered ring for each stretch, a little longer than it so that bends have no gaps. */
export function ribbon(line: readonly Pt[], width: number): Pt[][] {
  return line.slice(1).flatMap((b, i) => {
    const a = line[i] as Pt;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length === 0) return [];
    const [ux, uy] = [((b[0] - a[0]) / length) * (width / 2), ((b[1] - a[1]) / length) * (width / 2)];
    const [ax, ay, bx, by] = [a[0] - ux / 2, a[1] - uy / 2, b[0] + ux / 2, b[1] + uy / 2];
    return [[[ax - uy, ay + ux], [bx - uy, by + ux], [bx + uy, by - ux], [ax + uy, ay - ux]] as Pt[]];
  });
}
