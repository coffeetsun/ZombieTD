import { GROUND_SIZE, GROUNDS, type GroundUse, SHOP_EACH, TALL_FROM } from '../../content/grounds.ts';
import { regionOf } from '../../content/regions.ts';
import { area } from '../../core/poly.ts';
import { createRng } from '../../core/rng.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import { aroundOf, aroundSteps } from '../city/around.ts';
import { solidsOf } from '../city/solids.ts';
import type { Building, PlaceFile } from '../place/shape.ts';
import type { DoorsRule } from './doors.ts';
import { groundWalls, HEADROOM, spotAlong } from './edges.ts';

/**
 * What is at street level under a block of flats: by where in the world it stands, how high and how large it is, and the
 * seed. It asks nothing but the place, because the doors and the walk map are made from it.
 */

const known = new WeakMap<PlaceFile, Map<string, GroundUse | null>>();

/** Null for whatever is no block of flats. */
export function groundUse(place: PlaceFile, building: number, seed: number): GroundUse | null {
  const own = known.get(place) ?? new Map<string, GroundUse | null>();
  known.set(place, own);
  const name = `${building} ${seed}`;
  const had = own.get(name);
  if (had !== undefined) return had;
  const found = use(place, building, seed);
  own.set(name, found);
  return found;
}

/** People walk in between its columns from every side. */
export const isOpen = (use: GroundUse | null): boolean => use === 'deck' || use === 'parking';

/** Every block of a place that stands open, by its place in the list: none before the third rule for doors. */
export function* openSteps(place: PlaceFile, seed: number, rule: DoorsRule): Steps<ReadonlySet<number>> {
  const open = new Set<number>();
  if (rule < 3) return open;
  yield* aroundSteps(place);
  let asked = 0;
  for (const [i, b] of place.buildings.entries()) {
    if (b.kind !== 'flats') continue;
    if (++asked % 40 === 0) yield { done: 0, total: 1 };
    if (isOpen(groundUse(place, i, seed))) open.add(i);
  }
  return open;
}
export const openBlocks = (place: PlaceFile, seed: number, rule: DoorsRule): ReadonlySet<number> => runAll(openSteps(place, seed, rule));

/** Of its outline this share must look at free ground, so far out from the wall, in metres. */
const [FREE, OUT] = [0.6, 1.3];
/** Metres between two looks along a wall. */
const LOOK = 2;

function use(place: PlaceFile, building: number, seed: number): GroundUse | null {
  const b = place.buildings[building] as Building;
  if (b.kind !== 'flats') return null;
  const size = solidsOf(b).filter((s) => s.base < HEADROOM).reduce((sum, s) => Math.max(sum, Math.abs(area(s.rings[0] ?? []))), 0);
  const fits = (what: GroundUse): boolean => size >= GROUND_SIZE[what][0] && size <= GROUND_SIZE[what][1];
  // A row of shops has the whole of it, as ever.
  if (b.shops.length * SHOP_EACH > size) return 'flats';
  const shares = GROUNDS[regionOf(place.centre)][b.floors.length >= TALL_FROM ? 'tall' : 'low'];
  let luck = createRng(seed).fork('ground', b.id).next();
  let chosen: GroundUse = 'flats';
  for (const [what, share] of Object.entries(shares) as [GroundUse, number][]) {
    chosen = what;
    luck -= share;
    if (luck < 0) break;
  }
  if (isOpen(chosen) && !(fits(chosen) && isClear(place, building))) chosen = 'lobby';
  return chosen === 'lobby' && !fits('lobby') ? 'flats' : chosen;
}

/** Whether most of its outline has free ground before it. One in a row of houses has not. */
function isClear(place: PlaceFile, building: number): boolean {
  const around = aroundOf(place);
  let [all, free] = [0, 0];
  for (const w of groundWalls(place.buildings[building] as Building)) {
    for (let along = LOOK / 2; along < w.long; along += LOOK) {
      const { x, z, nx, nz } = spotAlong(w, along);
      all++;
      if (around.roofAt(x + nx * OUT, z + nz * OUT, -1, HEADROOM) === 0) free++;
    }
  }
  return all > 0 && free >= all * FREE;
}
