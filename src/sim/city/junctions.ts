import type { PlaceFile, Street } from '../place/shape.ts';

/** Points nearer than this, in metres, are one. */
const SAME = 0.6;

/** One way out of a junction. */
export interface Arm {
  /** Index into the place's streets. */
  street: number;
  /** Which point of the street's line is at the junction, and which way along the line this arm goes. */
  at: number;
  step: 1 | -1;
  /** One metre along it. */
  dx: number;
  dz: number;
}

export interface Junction {
  x: number;
  z: number;
  arms: Arm[];
}

/** Whether cars drive on it, on the ground. */
export const isRoad = (s: Street): boolean => s.level === 'ground' && (s.cls === 'main' || s.cls === 'street' || s.cls === 'lane');

/**
 * Every spot where roads meet or end, with the ways out of it. The map's lines share a point there, but some end on the
 * side of another: that one then passes through with two arms whose `at` is the point before.
 */
export function junctionsOf(place: PlaceFile): Junction[] {
  const cells = new Map<string, Junction[]>();
  const nodes: Junction[] = [];
  const nodeAt = (x: number, z: number): Junction => {
    const [cx, cz] = [Math.floor(x), Math.floor(z)];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const n of cells.get(`${cx + i},${cz + j}`) ?? []) if (Math.hypot(n.x - x, n.z - z) < SAME) return n;
    const node: Junction = { x, z, arms: [] };
    nodes.push(node);
    const key = `${cx},${cz}`;
    cells.set(key, [...(cells.get(key) ?? []), node]);
    return node;
  };
  const roads = place.streets.flatMap((s, i) => (isRoad(s) ? [{ s, i }] : []));
  const arm = (node: Junction, street: number, pts: readonly number[], at: number, step: 1 | -1): void => {
    const n = pts.length / 2;
    const [x, z] = [pts[at * 2] as number, pts[at * 2 + 1] as number];
    for (let k = at + step; k >= 0 && k < n; k += step) {
      const [dx, dz] = [(pts[k * 2] as number) - x, (pts[k * 2 + 1] as number) - z];
      const long = Math.hypot(dx, dz);
      if (long < 0.05) continue;
      node.arms.push({ street, at, step, dx: dx / long, dz: dz / long });
      return;
    }
  };
  for (const { s, i } of roads) {
    for (let at = 0; at < s.pts.length / 2; at++) {
      const node = nodeAt(s.pts[at * 2] as number, s.pts[at * 2 + 1] as number);
      arm(node, i, s.pts, at, 1);
      arm(node, i, s.pts, at, -1);
    }
  }
  // Ends that lie on the side of another road.
  for (const node of nodes) {
    if (node.arms.length !== 1) continue;
    for (const { s, i } of roads) {
      if (i === node.arms[0]?.street) continue;
      for (let k = 0; k + 3 < s.pts.length; k += 2) {
        const [ax, az, bx, bz] = [s.pts[k], s.pts[k + 1], s.pts[k + 2], s.pts[k + 3]] as [number, number, number, number];
        const long = Math.hypot(bx - ax, bz - az);
        if (long < SAME * 2) continue;
        const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
        const t = (node.x - ax) * dx + (node.z - az) * dz;
        if (t < SAME || t > long - SAME || Math.abs((node.x - ax) * dz - (node.z - az) * dx) > SAME) continue;
        node.arms.push({ street: i, at: k / 2, step: 1, dx, dz }, { street: i, at: k / 2, step: -1, dx: -dx, dz: -dz });
      }
    }
  }
  return nodes;
}
