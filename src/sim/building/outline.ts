import { type Shape, layOutSteps, segsOf, sizeOf, spotIn, straighten } from '../../core/planar.ts';
import { area, contains } from '../../core/poly.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import { soundRings } from '../city/mesh.ts';

/** Parts whose edges run this near to each other, in metres, meet. A tile's edge cuts a building with an error of this size. */
const WELD = 0.12;
/** Holes and islands smaller than this, in square metres, or thinner than `THIN` metres, are left over from joining. */
const CRUMB = 1;
const THIN = 0.2;
const STOP = { done: 0, total: 1 };

const thin = (ring: readonly number[]): boolean => {
  let round = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) round += Math.hypot((ring[i] as number) - (ring[j] as number), (ring[i + 1] as number) - (ring[j + 1] as number));
  const size = Math.abs(area(ring));
  return size < CRUMB || (2 * size) / round < THIN;
};

/** The nearest spot of a line to a point, and how far it is. */
function nearestOn(ax: number, az: number, bx: number, bz: number, x: number, z: number): { x: number; z: number; off: number } {
  const [dx, dz] = [bx - ax, bz - az];
  const long = dx * dx + dz * dz;
  const t = long === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / long));
  const [px, pz] = [ax + dx * t, az + dz * t];
  return { x: px, z: pz, off: Math.hypot(px - x, pz - z) };
}

/** Moves the corners of a part onto what lies right beside them, and gives its edges a corner where another part has one. */
function weld(rings: Shape, others: readonly Shape[]): Shape {
  const lines = others.flatMap((o) => segsOf(o));
  if (lines.length === 0) return rings;
  const corners = others.flatMap((o) => o.flatMap((r) => Array.from({ length: r.length / 2 }, (_, i) => [r[i * 2] as number, r[i * 2 + 1] as number] as const)));
  return rings.map((ring) => {
    const moved: number[] = [];
    for (let i = 0; i < ring.length; i += 2) {
      const [x, z] = [ring[i] as number, ring[i + 1] as number];
      let best = { x, z, off: WELD };
      for (const [cx, cz] of corners) {
        const off = Math.hypot(cx - x, cz - z);
        if (off < best.off) best = { x: cx, z: cz, off };
      }
      if (best.off === WELD) {
        for (const l of lines) {
          const on = nearestOn(...l, x, z);
          if (on.off < best.off) best = on;
        }
      }
      moved.push(best.x, best.z);
    }
    const out: number[] = [];
    for (let i = 0; i < moved.length; i += 2) {
      const k = (i + 2) % moved.length;
      const [ax, az, bx, bz] = [moved[i], moved[i + 1], moved[k], moved[k + 1]] as [number, number, number, number];
      out.push(ax, az);
      const beside = corners
        .filter(([cx, cz]) => nearestOn(ax, az, bx, bz, cx, cz).off < WELD && Math.hypot(cx - ax, cz - az) > WELD && Math.hypot(cx - bx, cz - bz) > WELD)
        .sort((p, q) => Math.hypot(p[0] - ax, p[1] - az) - Math.hypot(q[0] - ax, q[1] - az));
      for (const [cx, cz] of beside) out.push(cx, cz);
    }
    return out;
  });
}

/** Everything that some solids cover, as shapes that do not touch: each an outline with its holes. The largest comes first. */
export const joined = (solids: readonly Shape[]): Shape[] => runAll(joinSteps(solids));

/** The same in steps: a mall may be drawn from twenty parts. */
export function* joinSteps(solids: readonly Shape[]): Steps<Shape[]> {
  const sound: Shape[] = [];
  const names = new Set<string>();
  for (const solid of solids) {
    const rings = soundRings(solid);
    const name = JSON.stringify(rings);
    // The map often stacks a building from parts with the same outline.
    if (!rings || names.has(name)) continue;
    names.add(name);
    sound.push(weld(rings, sound));
    yield STOP;
  }
  const laid = yield* layOutSteps(sound.flatMap(segsOf));
  yield STOP;
  const { faces } = laid.join(laid.faces.map((face) => {
    const spot = spotIn(face);
    return spot && sound.some((s) => contains(s, spot.x, spot.z)) ? 0 : -1;
  }));
  yield STOP;
  const outlines: Shape[] = [];
  const holes: number[][] = [];
  for (const ring of faces[0] ?? []) {
    if (thin(ring)) continue;
    // An outline is walked around one way and a hole the other.
    if (area(ring) < 0) outlines.push([straighten(ring)]);
    else holes.push(straighten(ring));
  }
  for (const hole of holes) {
    const spot = spotIn([hole]);
    const own = spot && outlines.filter(([o]) => o && contains([o], spot.x, spot.z)).sort((a, b) => sizeOf([a[0] as number[]]) - sizeOf([b[0] as number[]]))[0];
    if (own) own.push(hole);
  }
  return outlines.sort((a, b) => sizeOf(b) - sizeOf(a));
}
