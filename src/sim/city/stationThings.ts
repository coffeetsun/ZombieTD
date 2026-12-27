import { hash32 } from '../../core/rng.ts';
import { contains } from '../../core/poly.ts';
import type { PlaceFile } from '../place/shape.ts';
import { isRailway } from '../place/sort.ts';
import type { Boarding } from './boarding.ts';
import type { Prop } from './props.ts';
import { acrossAt } from './platforms.ts';
import { holesOf, postsUnder } from './stationMesh.ts';

/** What stands on platforms in the open: benches, bins and machines, along the middle of an island and at the back of any other. */

/** Metres from one thing to the next, and how far they stay from stairs, posts and the ends. */
const [EVERY, FROM_STAIR, FROM_POST, FROM_END] = [6.5, 2.6, 1.5, 7];
const ORDER = ['bench', 'bench', 'bin', 'bench', 'vending', 'bench', 'bin'] as const;
/** Half of what each takes on the walk map, along the platform and across. */
export const TAKES: Readonly<Record<(typeof ORDER)[number], readonly [number, number]>> = { bench: [0.8, 0.28], bin: [0.3, 0.3], vending: [0.5, 0.38] };

const known = new WeakMap<Boarding, readonly Prop[]>();
export function platformThings(place: PlaceFile, b: Boarding): readonly Prop[] {
  const found = known.get(b) ?? put(place, b);
  known.set(b, found);
  return found;
}

function put(place: PlaceFile, b: Boarding): Prop[] {
  const out: Prop[] = [];
  const halls = place.buildings.flatMap((o, i) => (isRailway(place, i) ? [{ i, rings: [o.rings, ...o.parts.filter((p) => p.base === 0).map((p) => p.rings)] }] : []));
  for (const p of b.platforms) {
    if (p.up < 0.5) continue;
    const [holes, posts, tops] = [holesOf(p, b), postsUnder(p, b), b.tops[p.id] as number[]];
    const [first, last] = [p.cuts[0]?.s ?? 0, p.cuts.at(-1)?.s ?? 0];
    const beside = b.stairs.filter((s) => s.platform === p.id && !s.through);
    const luck = hash32('platform', Math.round(p.x), Math.round(p.z));
    let [next, n] = [first + FROM_END + (luck % 4), luck % ORDER.length];
    for (const [i, c] of p.cuts.entries()) {
      if (c.s < next || c.s > last - FROM_END) continue;
      const [x, z] = acrossAt(c, p.side, c.island ? (c.near + c.far) / 2 : c.far - 0.55);
      // On the part that slopes down to the ground nothing stands.
      if ((tops[i] as number) < c.y + p.up - 0.02 || holes.some((h) => c.s > h.s0 - FROM_STAIR && c.s < h.s1 + FROM_STAIR) || posts.some((q) => Math.hypot(q.x - x, q.z - z) < FROM_POST) || beside.some((s) => Math.hypot(s.x + s.dx * s.long - x, s.z + s.dz * s.long - z) < 3.5)) continue;
      const kind = ORDER[n++ % ORDER.length] as (typeof ORDER)[number];
      const along = Math.atan2(c.dz, c.dx);
      // A machine looks at whoever waits: at the platform, not along it.
      const turn = kind === 'vending' ? along + (p.side > 0 ? Math.PI / 2 : -Math.PI / 2) : along + ((luck >> n % 8) % 2 ? Math.PI : 0);
      const over = halls.find((h) => h.rings.some((r) => contains(r, x, z)))?.i;
      out.push({ kind, x, z, y: tops[i] as number, turn, variant: (luck + n) % 3, blocks: 0, ...(over === undefined ? {} : { over }) });
      next = c.s + EVERY + ((luck >> n % 9) % 4);
    }
  }
  return out;
}
