import { contains } from '../../core/poly.ts';
import type { Prop } from '../city/props.ts';
import type { PlaceFile } from '../place/shape.ts';

/** Metres that an arm with a bottle reaches over the edge, and to a tap. */
const [REACH, TAP] = [1.3, 1.4];

const ringsOf = new WeakMap<PlaceFile, { rings: number[][]; box: [number, number, number, number] }[]>();
/** The waters of a place, each with the box around it. */
function waters(place: PlaceFile): { rings: number[][]; box: [number, number, number, number] }[] {
  const had = ringsOf.get(place);
  if (had) return had;
  const out = place.ground.filter((g) => g.cls === 'water').map(({ rings }) => {
    const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    const ring = rings[0] ?? [];
    for (let i = 0; i < ring.length; i += 2) {
      const [x, z] = [ring[i] as number, ring[i + 1] as number];
      [box[0], box[1], box[2], box[3]] = [Math.min(box[0], x), Math.min(box[1], z), Math.max(box[2], x), Math.max(box[3], z)];
    }
    return { rings, box };
  });
  ringsOf.set(place, out);
  return out;
}

/** What somebody in the open can reach with a bottle: the water of a river, a pond or a fountain. Null for nothing. */
export function waterBeside(place: PlaceFile, props: readonly Prop[], x: number, z: number): 'pond' | null {
  if (props.some((p) => p.kind === 'fountain' && Math.hypot(p.x - x, p.z - z) < TAP + 1.4)) return 'pond';
  for (const { rings, box } of waters(place)) {
    if (x < box[0] - REACH || z < box[1] - REACH || x > box[2] + REACH || z > box[3] + REACH) continue;
    for (let k = 0; k < 12; k++) {
      const turn = (k * Math.PI) / 6;
      if (contains(rings, x + Math.cos(turn) * REACH, z + Math.sin(turn) * REACH)) return 'pond';
    }
  }
  return null;
}
