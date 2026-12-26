import type { Kind } from '../../content/kinds.ts';
import { type KindHint, nameHint } from '../../content/overtureKinds.ts';
import type { Sort } from '../../content/sorts.ts';
import { area, contains } from '../../core/poly.ts';
import type { Rng } from '../../core/rng.ts';
import type { Draft } from './draft.ts';
import { createNear } from './near.ts';

/**
 * What a building is that the map says nothing of, by its name, and by where it stands: on the land of a school or a factory, in the
 * outline of a car park, or as a hut among houses that people have drawn. Size and neighbours are asked after this.
 */

/** A piece of land whose use is known. */
export interface Land {
  hint: KindHint;
  rings: number[][];
}

/** Metres around an outline in which people have drawn the town, and the share of what is built there that they drew. */
const [AROUND, DRAWN, ENOUGH] = [200, 0.7, 3];
/** Where machines have drawn more than this share of all that is built, they drew the houses. */
const BY_MACHINES = 0.2;
/** Square metres up to which it is a hut where everything else has been drawn. */
const HUTS = 420;
/** In a town that is drawn, only one of these heights is no hut. Metres. */
const TALL = 5.5;
const HUT_SORTS: readonly Sort[] = ['shed', 'shed', 'shed', 'plant', 'guard', 'kiosk'];
/** Storeys up to which a home is a house, and square metres. */
const [LOW, HOUSE] = [3, 250];

export interface Placed {
  kind: Kind;
  sort?: Sort;
  /** It has one floor. */
  low?: boolean;
}

export function placedBy(drafts: readonly Draft[], lands: readonly Land[], carParks: readonly number[][][], rng: Rng): (d: Draft, floors: number | null) => Placed | null {
  const near = createNear<Draft>(AROUND);
  for (const d of drafts) near.add(d, d.x, d.z);
  const smallFirst = lands.map((l) => ({ ...l, size: Math.abs(area(l.rings[0] ?? [])) })).sort((a, b) => a.size - b.size);
  const built = drafts.reduce((sum, d) => sum + d.area, 0);
  const isDrawnTown = drafts.reduce((sum, d) => sum + (d.byMachine ? d.area : 0), 0) < built * BY_MACHINES;
  /** Whether people have drawn what stands around it, so that what they left out is small. */
  const isDrawn = (d: Draft): boolean => {
    if (!isDrawnTown) return false;
    let [all, drawn, count] = [0, 0, 0];
    for (const o of near.within(d.x, d.z, AROUND)) {
      all += o.area;
      if (o.byMachine) continue;
      drawn += o.area;
      count++;
    }
    return count >= ENOUGH && drawn >= all * DRAWN;
  };
  return (d, floors) => {
    if (carParks.some((rings) => contains(rings, d.x, d.z)) && d.area > 200) return { kind: 'parking' };
    const hut = (): Placed => ({ kind: 'misc', sort: rng.fork('hut', d.id).pick(HUT_SORTS), low: true });
    const low = floors === null || floors <= LOW;
    const named = nameHint(d.name);
    if (named) {
      const { hint, sort } = named;
      if (hint === 'home') return { kind: d.area < HOUSE && low ? 'house' : 'flats' };
      if (hint !== 'trade') return { kind: hint, ...(sort && { sort }), ...(hint === 'misc' && { low: true }) };
    }
    const hint = smallFirst.find((l) => contains(l.rings, d.x, d.z))?.hint ?? null;
    if (d.byMachine && d.name === null && (d.realFloors ?? 1) < 2 && (d.realHeight ?? 0) < TALL) {
      if (d.area < HUTS && isDrawn(d)) return hint === 'industrial' && d.area > 120 ? { kind: 'industrial' } : hut();
    }
    if (hint === null) return null;
    const large = d.area >= 80;
    // Among homes a large one of a single floor is where everybody meets.
    if (hint === 'home') return d.area < 20 ? hut() : d.area >= HOUSE && d.realFloors === 1 ? { kind: 'public', sort: 'hall' } : { kind: d.area < HOUSE && low ? 'house' : 'flats' };
    if (hint === 'trade') return d.area < 40 ? hut() : { kind: low && d.area < 1500 ? 'shop' : 'office' };
    if (hint === 'shop') return d.area < 20 ? hut() : { kind: d.area > 5000 ? 'mall' : 'shop' };
    if (hint === 'public') return large ? { kind: 'public', sort: 'worship' } : null;
    if (hint === 'misc') return d.area < 90 ? { kind: 'misc', sort: 'garage', low: true } : null;
    // What is small on such land is a hut that belongs to it, and what is large is the thing itself.
    if (d.area < 45) return hut();
    if (hint === 'hospital' && d.area < 260) return { kind: 'office' };
    return hint === 'police_fire' ? { kind: 'office' } : { kind: hint };
  };
}
