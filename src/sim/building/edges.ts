import { area } from '../../core/poly.ts';
import { type Edge, runsOf } from '../city/facades.ts';
import { soundRings } from '../city/mesh.ts';
import { solidsOf } from '../city/solids.ts';
import type { Building } from '../place/shape.ts';

/** A solid that begins this high leaves room to walk under. */
export const HEADROOM = 2.5;
/** Corners that turn by less than this, as a cosine, do not show behind a door. */
const FLAT = Math.cos((3 * Math.PI) / 180);

/** One wall of a building where it meets the ground: edges that hardly turn, one after the other. */
export interface Wall {
  edges: Edge[];
  long: number;
  /** 1 when out of the building is to the left of somebody who walks along, seen from above with south down. */
  way: 1 | -1;
  /** How far along it bends, however little. */
  bends: number[];
}

/** The walls that stand on the ground, or, when none does, those that begin lowest. */
export function groundWalls(b: Building): Wall[] {
  const solids = solidsOf(b).flatMap(({ rings, base, height }) => {
    const sound = height > base ? soundRings(rings) : null;
    return sound ? [{ rings: sound, base }] : [];
  });
  if (solids.length === 0) return b.rings[0] ? wallsOf(b.rings[0], true) : [];
  const lowest = Math.min(...solids.map((s) => s.base));
  const low = solids.filter((s) => s.base === 0);
  const under = solids.filter((s) => s.base < HEADROOM);
  const used = low.length > 0 ? low : under.length > 0 ? under : solids.filter((s) => s.base === lowest);
  // The map often stacks a building from parts with the same outline. Their walls are one wall.
  const seen = new Set<string>();
  return used
    .flatMap(({ rings }) => rings.flatMap((ring, r) => wallsOf(ring, r === 0)))
    .filter((w) => {
      const name = `${w.way} ${w.edges.map((e) => [e.ax, e.az, e.bx, e.bz].map((v) => v.toFixed(2)).join()).join()}`;
      return !seen.has(name) && seen.add(name);
    });
}

function wallsOf(ring: readonly number[], outer: boolean): Wall[] {
  const way = area(ring) > 0 === outer ? 1 : -1;
  const runs = new Map<number, Edge[]>();
  for (const e of runsOf(ring)) {
    if (e.to - e.from < 1e-6) continue;
    const run = runs.get(e.run);
    if (run) run.push(e);
    else runs.set(e.run, [e]);
  }
  return [...runs.values()].map((run) => {
    const edges = run.toSorted((a, b) => a.from - b.from);
    const bends = edges.slice(1).flatMap((e, i) => {
      const o = edges[i] as Edge;
      const turn = ((e.bx - e.ax) * (o.bx - o.ax) + (e.bz - e.az) * (o.bz - o.az)) / ((e.to - e.from) * (o.to - o.from));
      return turn < FLAT ? [e.from] : [];
    });
    return { edges, long: edges[0]?.long ?? 0, way, bends };
  });
}

/** The spot so many metres along a wall, and the way out of the building there. */
export function spotAlong({ edges, way }: Wall, along: number): { x: number; z: number; nx: number; nz: number } {
  const e = edges.find((o) => along <= o.to) ?? (edges.at(-1) as Edge);
  const long = e.to - e.from;
  const t = Math.max(0, Math.min(1, (along - e.from) / long));
  // Adding 0 turns -0 into 0.
  return { x: e.ax + (e.bx - e.ax) * t, z: e.az + (e.bz - e.az) * t, nx: ((e.bz - e.az) / long) * way + 0, nz: (-(e.bx - e.ax) / long) * way + 0 };
}
