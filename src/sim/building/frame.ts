import type { Shape } from '../../core/planar.ts';
import { sizeOf } from '../../core/planar.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import type { Building, PlaceFile } from '../place/shape.ts';
import { at, type Core, placeCores } from './cores.ts';
import type { Door } from './doors.ts';
import { groundOf } from './room.ts';
import { ruleFor } from './rules/index.ts';
import { type Storey, storeysIn } from './storeys.ts';

export type { Core } from './cores.ts';
export type { Storey } from './storeys.ts';

/** What all floors of a building share. Its floors are planned from it, each by itself. */
export interface Frame {
  /** Index into the place's buildings. */
  building: number;
  id: string;
  /** From the lowest up. Every piece of every storey can be reached. */
  storeys: Storey[];
  cores: Core[];
  /** As `doors.ts` gives them, and those of them that open into the building. */
  doors: Door[];
  rule: string;
  /** Pieces that no stair fits into, by floor. From outside they are there; inside they are shut. */
  shut: { floor: number; shape: Shape }[];
}

/**
 * The frame of a building. It depends on nothing but the building itself, its doors and the seed. Null where the map
 * has something too small or too broken to be drawn.
 */
export function* frameSteps(place: PlaceFile, building: number, seed: number, doors: readonly Door[]): Steps<Frame | null> {
  const b = place.buildings[building] as Building;
  const own = doors.filter((d) => d.building === building);
  const all = storeysIn(b, seed);
  if (!all.some((s) => s.floor === 0 && s.shapes.length > 0)) return null;
  const cores = yield* placeCores(b, all, own);
  // From the doors on, up and down whatever stairs there are.
  const reached = new Set<Shape>();
  const names = new Map<Shape, Set<number>>();
  const has = (floor: number, shape: Shape): boolean => names.get(shape)?.has(floor) ?? false;
  const mark = (floor: number, shape: Shape): boolean => {
    if (has(floor, shape)) return false;
    names.set(shape, (names.get(shape) ?? new Set()).add(floor));
    reached.add(shape);
    return true;
  };
  const ground = all.find((s) => s.floor === 0) as Storey;
  const entered = ground.shapes.filter((s) => own.some((d) => groundOf(s).has(d.x - d.nx * 0.4, d.z - d.nz * 0.4)));
  for (const s of entered.length > 0 ? entered : ground.shapes.slice(0, 1)) mark(0, s);
  const pieceAt = (floor: number, core: Core): Shape | undefined => all.find((s) => s.floor === floor)?.shapes.find((s) => groundOf(s).has(...at(core, core.land / 2, 0)));
  for (let more = true; more; ) {
    more = false;
    for (const core of cores) {
      const pieces: [number, Shape][] = [];
      for (let floor = core.from; floor <= core.to; floor++) {
        const piece = pieceAt(floor, core);
        if (piece) pieces.push([floor, piece]);
      }
      if (pieces.some(([f, p]) => has(f, p))) for (const [f, p] of pieces) more = mark(f, p) || more;
    }
  }
  const shut: Frame['shut'] = [];
  const storeys = all.flatMap((s): Storey[] => {
    const shapes = s.shapes.filter((p) => has(s.floor, p));
    for (const p of s.shapes) if (!has(s.floor, p)) shut.push({ floor: s.floor, shape: p });
    return shapes.length > 0 ? [{ ...s, shapes, area: shapes.reduce((sum, p) => sum + sizeOf(p), 0) }] : [];
  });
  const used = cores.filter((c) => {
    const piece = pieceAt(c.from, c);
    return piece !== undefined && has(c.from, piece);
  });
  return { building, id: b.id, storeys, cores: used.map((c, id) => ({ ...c, id })), doors: own, rule: ruleFor(b.kind), shut };
}

export const storeyOf = (frame: Frame, floor: number): Storey | undefined => frame.storeys.find((s) => s.floor === floor);

export const frameOf = (place: PlaceFile, building: number, seed: number, doors: readonly Door[]): Frame | null => runAll(frameSteps(place, building, seed, doors));
