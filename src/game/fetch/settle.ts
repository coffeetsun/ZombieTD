import { type LatLon, toMetres } from '../../core/geo.ts';
import type { RawFeatures } from '../../sim/place/raw.ts';

/** A road as it was read. Of one whose height nobody could tell, `mostly` says that the most of it lies in a tunnel. */
export type ReadRoad = RawFeatures['roads'][number] & { mostly?: 'tunnel' };
type RawRoad = ReadRoad;
/** The line of a bridge as the map's other layer has it, and which of the things over each other it is. */
export interface BridgeLine {
  pts: [number, number][];
  tier: number;
}

/** Metres between two looks along a road, how near the line of a bridge must be to be its own, and the shortest stretch that counts. */
const [LOOK, NEAR, SHORTEST] = [3, 1.8, 6];
/** Metres along the side of the squares that bridges are looked up by. */
const CELL = 40;

interface Piece {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  tier: number;
}

/**
 * Roads and railways of which nobody could tell the height: where the map has the line of a bridge on them they are on
 * a bridge, and elsewhere on the ground, or in the tunnel that most of them is. An underground railway that no bridge
 * carries is below the ground.
 */
export function settleLevels(read: readonly RawRoad[], bridges: readonly BridgeLine[], centre: LatLon): RawFeatures['roads'] {
  if (!read.some((r) => r.level === 'unknown')) return [...read];
  const roads = read;
  const cells = new Map<string, Piece[]>();
  for (const { pts, tier } of bridges) {
    const line = pts.map(([lon, lat]) => toMetres(centre, { lon, lat }));
    line.slice(1).forEach((b, i) => {
      const a = line[i] as { x: number; z: number };
      const piece = { ax: a.x, az: a.z, bx: b.x, bz: b.z, tier };
      for (let cx = Math.floor((Math.min(a.x, b.x) - NEAR) / CELL); cx <= Math.floor((Math.max(a.x, b.x) + NEAR) / CELL); cx++) {
        for (let cz = Math.floor((Math.min(a.z, b.z) - NEAR) / CELL); cz <= Math.floor((Math.max(a.z, b.z) + NEAR) / CELL); cz++) {
          const list = cells.get(`${cx},${cz}`);
          if (list) list.push(piece);
          else cells.set(`${cx},${cz}`, [piece]);
        }
      }
    });
  }
  /** The bridge under a spot, whose line goes the same way. */
  const under = (x: number, z: number, dx: number, dz: number): Piece | undefined =>
    cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`)?.find(({ ax, az, bx, bz }) => {
      const long = Math.hypot(bx - ax, bz - az);
      if (long < 0.1 || Math.abs((bx - ax) * dz - (bz - az) * dx) > long * 0.35) return false;
      const t = Math.max(0, Math.min(long, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long));
      return Math.hypot(ax + ((bx - ax) * t) / long - x, az + ((bz - az) * t) / long - z) < NEAR;
    });
  return roads.flatMap(({ mostly, ...road }): RawFeatures['roads'] => {
    if (road.level !== 'unknown') return [road];
    /** The line cut into short steps, each with the bridge it is on. */
    const steps: { from: [number, number]; to: [number, number]; long: number; on: number | null }[] = [];
    road.pts.slice(1).forEach((b, i) => {
      const a = road.pts[i] as [number, number];
      const [p, q] = [toMetres(centre, { lon: a[0], lat: a[1] }), toMetres(centre, { lon: b[0], lat: b[1] })];
      const long = Math.hypot(q.x - p.x, q.z - p.z);
      if (long < 0.01) return;
      const n = Math.max(1, Math.round(long / LOOK));
      const at = (t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const piece = under(p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t, (q.x - p.x) / long, (q.z - p.z) / long);
        steps.push({ from: at(k / n), to: k + 1 === n ? b : at((k + 1) / n), long: long / n, on: piece?.tier ?? null });
      }
    });
    const runs: { pts: [number, number][]; long: number; on: number | null }[] = [];
    for (const s of steps) {
      const last = runs.at(-1);
      if (last && (last.on === null) === (s.on === null)) {
        last.pts.push(s.to);
        last.long += s.long;
      } else runs.push({ pts: [s.from, s.to], long: s.long, on: s.on });
    }
    // A step or two that miss the line of the bridge, or touch that of another, are nothing.
    const joined: typeof runs = [];
    for (const r of runs) {
      const last = joined.at(-1);
      if (last && (r.long < SHORTEST || (last.on === null) === (r.on === null))) {
        last.pts.push(...r.pts.slice(1));
        last.long += r.long;
      } else joined.push(r);
    }
    const isTube = road.subtype === 'rail' && road.cls === 'subway';
    return joined.flatMap(({ pts, on }): RawFeatures['roads'] => (on === null && isTube ? [] : [{ ...road, pts, level: on === null ? (mostly ?? 'ground') : 'bridge', ...(on && on > 0 ? { tier: on } : {}) }]));
  });
}
