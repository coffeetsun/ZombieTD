import type { Shape } from '../../core/planar.ts';
import { sizeOf } from '../../core/planar.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import { type Balcony, type FacadePiece, facadeOf } from '../city/buildings.ts';
import type { Building, PlaceFile } from '../place/shape.ts';
import type { Sort } from '../../content/sorts.ts';
import { namedAs, sortOf } from '../place/sort.ts';
import { stationOf } from '../place/trade.ts';
import { type Region, regionOf } from '../../content/regions.ts';
import { type Age, ageOf } from './age.ts';
import { at, type Core, isEscalator, isStraight, isWell, placeCores, SMALL } from './cores.ts';
import { wellsOf } from '../city/wells.ts';
import { movingSteps } from './escalators.ts';
import { type Metro, metroOf } from './metro.ts';
import type { Door } from './doors.ts';
import { groundUse, isOpen } from './ground.ts';
import { type Ramp, RAMP_FLOOR, rampAt, spotOfRamp, withoutRamp } from './ramp.ts';
import { groundOf } from './room.ts';
import { reaches } from './floorWalk.ts';
import { openFloor, ruleFor } from './rules/index.ts';
import { type Storey, storeyAt, storeysIn } from './storeys.ts';
import { type Tenants, tenantsOf } from './tenants.ts';
import type { GroundUse } from '../../content/grounds.ts';
import type { Kind } from '../../content/kinds.ts';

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
  /** As `doors.ts` gives them, and those of them that open into the building. That of the ramp is not among them. */
  doors: Door[];
  /** The way down for cars. Null where there is none, and undefined in places from before there were any: a deck below has cars all the same there. */
  ramp: Ramp | null | undefined;
  /** The platform below it, for a station whose trains run there. */
  metro: Metro | null;
  rule: string;
  kind: Kind;
  /** Who rents what of it. */
  tenants: Tenants;
  /** For a station which of the two it is. */
  station: 'police' | 'fire' | null;
  /** What one of a broad kind really is: a warehouse, a library, a shed. */
  sort: Sort | null;
  /** A civic building that is a court, or a police box. */
  named: 'court' | 'police' | null;
  /** What a block of flats has at street level. Open only where its doors are the gaps for it. */
  ground: GroundUse | null;
  age: Age;
  region: Region;
  /** Pieces that no stair fits into, by floor. From outside they are there; inside they are shut. */
  shut: { floor: number; shape: Shape }[];
  /** What its walls show to the street: where the windows are, and the balconies. */
  pieces: readonly FacadePiece[];
  balconies: readonly Balcony[];
}

/**
 * The frame of a building. It depends on nothing but the building itself, its doors and the seed. Null where the map
 * has something too small or too broken to be drawn. `kept` are its stairs from the save, for one that was visited.
 */
export function* frameSteps(place: PlaceFile, building: number, seed: number, doors: readonly Door[], kept?: readonly Core[]): Steps<Frame | null> {
  const frame = yield* bareFrame(place, building, seed, doors, kept);
  if (!frame) return null;
  const b = place.buildings[building] as Building;
  yield { done: 0, total: 1 };
  return { ...frame, ...facadeOf(place, building, seed, doors), tenants: tenantsOf(place, building, seed, frame.doors, frame.ramp ? frame.storeys.filter((s) => s.floor !== RAMP_FLOOR) : frame.storeys), station: b.kind === 'police_fire' ? stationOf(place, building, seed) : null, sort: sortOf(place, building, seed), named: b.kind === 'public' ? namedAs(b.name) : null, ground: groundIn(place, building, seed, frame.doors), age: ageOf(place, building, seed), region: regionOf(place.centre) };
}

function groundIn(place: PlaceFile, building: number, seed: number, doors: readonly Door[]): GroundUse | null {
  const use = groundUse(place, building, seed);
  // In a save from before the third rule for doors it has walls all around.
  return isOpen(use) && !doors.some((d) => d.kind === 'open') ? 'flats' : use;
}

function* bareFrame(place: PlaceFile, building: number, seed: number, doors: readonly Door[], kept?: readonly Core[]): Steps<Frame | null> {
  const b = place.buildings[building] as Building;
  const mine = doors.filter((d) => d.building === building);
  const own = mine.filter((d) => d.kind !== 'ramp');
  const way = mine.find((d) => d.kind === 'ramp');
  const ramp = way ? rampAt(way) : place.formatVersion < 3 ? undefined : null;
  const metro = metroOf(place, building);
  const own_ = storeysIn(b, seed).map((s) => (ramp && s.floor === 0 ? withoutRamp(s, ramp) : s));
  const all = metro ? [...metro.storeys, ...own_.filter((s) => s.floor >= 0)] : own_;
  if (!all.some((s) => s.floor === 0 && s.shapes.length > 0)) return null;
  if (kept) return { ...reachedFrom(b, building, all, own, kept, ramp), metro };
  const fixed = [...wellsOf(place).filter((w) => w.building === building).map((w) => w.core), ...(metro?.stairs ?? [])];
  const slim = place.formatVersion > 4;
  let frame = yield* standing(b, building, all, own, [], ramp, fixed, slim);
  // In a small building a stair may shut a corner off in ways that show only once the floor is planned.
  const banned: Core[] = [];
  for (let tries = 0; tries < TRIES; tries++) {
    const core = yield* inTheWay(frame);
    if (!core) return yield* withMoving({ ...frame, metro });
    banned.push(core);
    const next = yield* standing(b, building, all, own, banned, ramp, fixed, slim);
    if (next.shut.length <= frame.shut.length) frame = next;
  }
  return yield* withMoving({ ...frame, metro });

  /** With its escalators, once all stairs stand. */
  function* withMoving(frame: Frame): Steps<Frame> {
    const moving = yield* movingSteps(b.kind, ramp ? frame.storeys.filter((s) => s.floor >= 0) : frame.storeys, frame.cores, own);
    return moving.length > 0 ? { ...frame, cores: [...frame.cores, ...moving.map((c, i) => ({ ...c, id: frame.cores.length + i }))] } : frame;
  }
}

const TRIES = 16;

/** A stair of a small floor from which not everything can be walked to, even with no walls but its own. */
function* inTheWay(frame: Frame): Steps<Core | null> {
  const seen = new Set<Shape>();
  for (const s of frame.storeys) {
    const [shape] = s.shapes;
    if (!shape || s.area > SMALL * 1.5 || s.shapes.length > 1 || (seen.has(shape) && s.floor !== 0)) continue;
    seen.add(shape);
    const own = frame.cores.filter((c) => c.from <= s.floor && c.to >= s.floor && !isStraight(c));
    if (own.length > 0 && !reaches(yield* openFloor(frame, s), frame).ok) return own[0] as Core;
  }
  return null;
}

function* standing(b: Building, building: number, all: readonly Storey[], own: readonly Door[], banned: readonly Core[], ramp: Frame['ramp'], fixed: readonly Omit<Core, 'id'>[], slim: boolean): Steps<Frame> {
  // Down to a platform below ground lead only the stairs that are made for it.
  const lowest = Math.max(...fixed.filter((c) => !isWell(c) && !isEscalator(c)).map((c) => c.to), -9);
  return reachedFrom(b, building, all, own, yield* placeCores(b, all.filter((s) => s.floor >= lowest), own, banned, ramp ?? null, fixed, slim), ramp);
}

/** What of a building can be reached with these stairs. */
function reachedFrom(b: Building, building: number, all: readonly Storey[], own: readonly Door[], cores: readonly Core[], ramp: Frame['ramp']): Frame {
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
  if (ramp) for (const s of all.find((o) => o.floor === RAMP_FLOOR)?.shapes ?? []) if (groundOf(s).has(...spotOfRamp(ramp, 1, 0))) mark(RAMP_FLOOR, s);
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
  return { building, id: b.id, storeys, cores: used.map((c, id) => ({ ...c, id })), doors: [...own], ramp, metro: null, rule: ruleFor(b.kind), kind: b.kind, tenants: { doors: new Map(), floors: new Map(), left: [] }, station: null, sort: null, named: null, ground: null, age: { years: 0, wear: 0, era: 'new' }, region: 'elsewhere', shut, pieces: [], balconies: [] };
}

export const storeyOf = (frame: Frame, floor: number): Storey | undefined => storeyAt(frame.storeys, floor);

export const frameOf = (place: PlaceFile, building: number, seed: number, doors: readonly Door[], kept?: readonly Core[]): Frame | null => runAll(frameSteps(place, building, seed, doors, kept));
