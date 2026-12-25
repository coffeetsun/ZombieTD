import { KIND_TABLE, type Kind } from '../../content/kinds.ts';
import { type Shape, sizeOf } from '../../core/planar.ts';
import { area } from '../../core/poly.ts';
import { createRng } from '../../core/rng.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import { solidsOf } from '../city/solids.ts';
import type { Building } from '../place/shape.ts';
import { joinSteps } from './outline.ts';

/** One floor of a building with what it stands on. Floor 0 is the ground floor and floors below it are negative. */
export interface Storey {
  floor: number;
  /** Metres above the ground, and up to the next floor. */
  base: number;
  height: number;
  /** What the building covers here, joined from its parts: pieces that do not touch, each an outline with its holes. */
  shapes: Shape[];
  /** Square metres. */
  area: number;
}

/** A room is never higher than this, in metres. What a hall has above it is closed roof space. */
const HIGHEST_HALL = 9;
/** A storey above this is a hall. */
const TALL = 6;
/** Storeys of a building whose floor count cannot be true: as its windows are drawn (`storeysOf` in `city/facades.ts`). */
const [WRONG_FIRST, WRONG_EACH] = [4.5, 4.2];
export const BASEMENT = 3;
const CELLARS: ReadonlySet<Kind> = new Set<Kind>(['flats', 'office', 'mall']);
/** Square metres and floors from which such a building may have a basement. */
const [CELLAR_AREA, CELLAR_FLOORS] = [600, 4];

/** The heights of the floors above ground. */
export function heightsOf(b: Building): number[] {
  const [only] = b.floors;
  if (b.floors.length > 1 || only === undefined || only <= TALL) return b.floors;
  if (KIND_TABLE[b.kind].tallRoom || only <= HIGHEST_HALL) return [Math.min(only, HIGHEST_HALL)];
  // One floor in a tower of shops: the count is wrong, and its walls already show rows of windows.
  const more = Math.round((only - WRONG_FIRST) / WRONG_EACH);
  return [WRONG_FIRST, ...Array.from({ length: more }, () => (only - WRONG_FIRST) / more)];
}

/** How many floors are below ground: as the place says, or where it does not, by luck for what often has one. */
export function basementsOf(b: Building, seed: number): number {
  if (b.basements > 0) return b.basements;
  const size = Math.max(...solidsOf(b).filter((s) => s.base === 0).map((s) => Math.abs(area(s.rings[0] ?? []))), 0);
  if (!CELLARS.has(b.kind) || size < CELLAR_AREA || (b.kind !== 'mall' && b.floors.length < CELLAR_FLOORS)) return 0;
  return createRng(seed).fork('basement', b.id).next() < 0.5 ? 1 : 0;
}

/** What a building covers on each floor above ground, worked out when it is asked for. */
function coverOf(b: Building): (floor: number, base: number, height: number) => Steps<Shape[]> {
  const solids = solidsOf(b);
  const lowest = Math.min(...solids.map((s) => s.base));
  const known = new Map<string, Shape[]>();
  const shapesAt = function* (y: number): Steps<Shape[]> {
    const here = solids.flatMap((s, i) => (s.base <= y && s.height >= y ? [i] : []));
    const name = here.join();
    const shapes = known.get(name) ?? (yield* joinSteps(here.map((i) => (solids[i] as (typeof solids)[number]).rings)));
    known.set(name, shapes);
    return shapes;
  };
  return (floor, base, height) => {
    // A solid belongs to a storey when it reaches up to somebody's chest in it.
    const y = base + Math.min(height, 3) / 2;
    return shapesAt(floor === 0 ? Math.max(y, lowest + 0.01) : y);
  };
}

/** What the ground floor stands on, as `storeysIn` says it, without the work of all the other floors. */
export function* shapesOnGround(b: Building): Steps<Shape[]> {
  const cover = coverOf(b);
  let base = 0;
  for (const [floor, height] of heightsOf(b).entries()) {
    const shapes = yield* cover(floor, base, height);
    if (shapes.length > 0) return shapes;
    base += height;
  }
  return [];
}

/** Every storey from the lowest up, before anybody asked whether it can be reached. */
export function storeysIn(b: Building, seed: number): Storey[] {
  const cover = coverOf(b);
  const out: Storey[] = [];
  let base = 0;
  heightsOf(b).forEach((height, floor) => {
    const shapes = runAll(cover(floor, base, height));
    out.push({ floor, base, height, shapes, area: shapes.reduce((sum, s) => sum + sizeOf(s), 0) });
    base += height;
  });
  // The map leaves out what is between two parts now and then. What stands on air there stands on more of itself.
  const last = out.findLastIndex((s) => s.shapes.length > 0);
  for (let i = last - 1; i >= 0; i--) if (out[i]?.shapes.length === 0) out[i] = { ...(out[i] as Storey), shapes: (out[i + 1] as Storey).shapes, area: (out[i + 1] as Storey).area };
  out.length = last + 1;
  const ground = out[0];
  if (!ground) return out;
  for (let k = 1; k <= basementsOf(b, seed); k++) out.unshift({ ...ground, floor: -k, base: -k * BASEMENT, height: BASEMENT });
  return out;
}

export const storeyAt = (storeys: readonly Storey[], floor: number): Storey | undefined => storeys.find((s) => s.floor === floor);
