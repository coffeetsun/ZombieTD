import { GLASS_FRONTS, type HoldKind, holdOf, LEAF_HOLDS, LEFT_OPEN } from '../../content/holds.ts';
import type { Story } from '../../content/outbreak.ts';
import { createRng } from '../../core/rng.ts';
import type { WalkMap } from '../city/walk.ts';
import type { PlaceFile } from '../place/shape.ts';
import { type Door, isEntrance } from './doors.ts';
import type { Frame } from './frame.ts';
import { homesOf } from './home.ts';
import { hasHomes } from './household.ts';
import { frontsOf, type Leaf, shopFronts } from './leaves.ts';
import type { FloorPlan } from './plan.ts';

/**
 * Which doors can be shut and which of them are. A door that is shut stops the turned and no person: whoever is alive
 * opens it, and it stays open behind them until it is pushed shut. Only what differs from how a door was found is kept.
 */
export interface HungDoor {
  /** Under this name it is in the save. */
  name: string;
  /** Its place in the plan's doors, and for one to the street in the frame's. */
  door: number;
  outer: number | null;
  kind: HoldKind;
  x: number;
  z: number;
  nx: number;
  nz: number;
  width: number;
  /** Whether it stood open before anybody of the game touched it. Panes that slid by themselves stand shut once the power is gone. */
  found: boolean;
}

/** What happened to a building, and to one home of a floor. */
export interface Stories {
  building: Story;
  home(home: number): Story;
}
export const QUIET: Stories = { building: 'none', home: () => 'none' };

/** How a door to the street holds. Null for a gap between columns and the gate of a ramp. */
export function streetHold(kind: Frame['kind'], door: Pick<Door, 'kind' | 'width'>): HoldKind | null {
  if (door.kind === 'open' || door.kind === 'ramp') return null;
  if (door.kind === 'bay') return 'shutter';
  if (isEntrance(door)) return 'slide';
  return kind === 'house' ? 'house' : door.kind !== 'back' && (GLASS_FRONTS.has(kind) || door.kind === 'shop') ? 'shop' : 'street';
}

/** All doors of a floor that can be shut. `leaves` are those that hang between its rooms; `power` keeps panes that slide open. */
export function doorsOf(plan: FloorPlan, frame: Frame, seed: number, leaves: readonly Leaf[], stories: Stories = QUIET, power = true): HungDoor[] {
  const out: HungDoor[] = [];
  const luck = createRng(seed).fork('left open', frame.id);
  const add = (i: number, kind: HoldKind, found: boolean): void => {
    const d = plan.doors[i] as FloorPlan['doors'][number];
    const name = d.outer === null ? `${frame.id}:${plan.floor}:${i}` : streetName(frame.id, d.outer);
    out.push({ name, door: i, outer: d.outer, kind, x: d.x, z: d.z, nx: d.nx, nz: d.nz, width: d.width, found });
  };
  const homes = hasHomes(plan, frame) ? homesOf(plan, frame) : [];
  const own = homes.length === 1 && homes[0]?.number === null ? stories.home(0) : null;
  const fronts = frontsOf(plan, frame);
  const byDoor = new Map(leaves.map((l) => [l.door, l]));
  const glass = new Map(shopFronts(plan, frame, seed).map((f) => [f.door, f]));
  for (const [i, d] of plan.doors.entries()) {
    if (d.outer !== null) {
      const door = frame.doors[d.outer];
      const kind = door ? streetHold(frame.kind, door) : null;
      if (!kind) continue;
      // The door of a house has the story of the family in it.
      const open = own ? LEFT_OPEN[own].home : LEFT_OPEN[stories.building].street;
      add(i, kind, kind === 'slide' ? power : luck.fork('street', d.outer).next() < open);
      continue;
    }
    if (fronts.has(d)) {
      const home = homes.find((h) => h.door === d);
      add(i, 'front', luck.fork(plan.floor, i).next() < LEFT_OPEN[home ? stories.home(home.id) : 'none'].home);
      continue;
    }
    const panes = glass.get(i);
    if (panes) {
      if (panes.panes > 0) add(i, 'slide', power);
      continue;
    }
    const leaf = byDoor.get(i);
    const kind = leaf && LEAF_HOLDS[leaf.look];
    if (leaf && kind) add(i, kind, leaf.rest !== 0);
  }
  return out;
}

/** 0 is shut, 1 open and 2 broken for good; and how many blows it has taken. */
export type KeptDoor = [state: 0 | 1 | 2, blows: number];
export type KeptDoors = Record<string, KeptDoor>;

/** The name of a door to the street, by its place among those of its building. */
const streetName = (id: string, nth: number): string => `${id}:out:${nth}`;

/** The doors to the street that are broken, with no need for the floors behind them. */
export function brokenOutside(place: PlaceFile, doors: readonly Door[], states: DoorStates): HungDoor[] {
  const names = new Set(states.broken().filter((name) => name.includes(':out:')));
  if (names.size === 0) return [];
  const out: HungDoor[] = [];
  const count = new Map<number, number>();
  for (const d of doors) {
    // The gate of a ramp is not among those of a building.
    if (d.kind === 'ramp') continue;
    const nth = count.get(d.building) ?? 0;
    count.set(d.building, nth + 1);
    const b = place.buildings[d.building];
    const name = b ? streetName(b.id, nth) : '';
    const kind = b && names.has(name) ? streetHold(b.kind, d) : null;
    if (kind) out.push({ name, door: -1, outer: nth, kind, x: d.x, z: d.z, nx: d.nx, nz: d.nz, width: d.width, found: true });
  }
  return out;
}

/** How all doors stand that anybody has touched. */
export class DoorStates {
  /** Goes up with every change. */
  version = 0;
  private readonly states: Map<string, KeptDoor>;

  constructor(kept: KeptDoors = {}) {
    this.states = new Map(Object.entries(kept).map(([name, [state, blows]]) => [name, [state, blows]]));
  }

  isOpen({ name, found }: Pick<HungDoor, 'name' | 'found'>): boolean {
    const own = this.states.get(name);
    return own ? own[0] !== 0 : found;
  }

  isBroken({ name }: Pick<HungDoor, 'name'>): boolean {
    return this.states.get(name)?.[0] === 2;
  }

  /** The names of all that are broken. */
  broken(): string[] {
    return [...this.states].flatMap(([name, [state]]) => (state === 2 ? [name] : []));
  }

  /** Panes that nobody touched stand open while they slide by themselves, and shut once nothing moves them. */
  slides(doors: readonly HungDoor[], power: boolean): void {
    for (const d of doors) if (d.kind === 'slide') d.found = power;
    this.version++;
  }

  /** From 0 to 1: how far it is from giving. */
  wear({ name, kind }: Pick<HungDoor, 'name' | 'kind'>): number {
    return Math.min(1, (this.states.get(name)?.[1] ?? 0) / holdOf(kind).blows);
  }

  /** Opens it or pushes it shut. False when nothing changed: it was so already, or it is broken. */
  set(door: Pick<HungDoor, 'name' | 'found'>, open: boolean): boolean {
    if (this.isBroken(door) || this.isOpen(door) === open) return false;
    this.states.set(door.name, [open ? 1 : 0, this.states.get(door.name)?.[1] ?? 0]);
    this.version++;
    return true;
  }

  /** Somebody beats on a door that is shut. True when that was the last it could take: it is broken then. */
  hit(door: Pick<HungDoor, 'name' | 'kind' | 'found'>, blows = 1): boolean {
    if (this.isOpen(door)) return false;
    const taken = (this.states.get(door.name)?.[1] ?? 0) + blows;
    const gives = taken >= holdOf(door.kind).blows;
    this.states.set(door.name, [gives ? 2 : 0, gives ? holdOf(door.kind).blows : taken]);
    if (gives) this.version++;
    return gives;
  }

  /** Only what is not as it was found, for the save. Of the others it knows nothing. */
  kept(): KeptDoors {
    return Object.fromEntries([...this.states].map(([name, [state, blows]]) => [name, [state, Math.round(blows)] satisfies KeptDoor]));
  }
}

/** Half as deep as the squares that a shut door closes, at least, in metres; and how far it goes into the wall at its sides. */
const [DEEP, SIDE] = [0.2, 0.3];

/** The squares of a floor's walk map that its shut doors close to the turned. Null when none is shut. */
export function shutOn(map: WalkMap, doors: readonly HungDoor[], states: DoorStates): Uint8Array | null {
  const shut = doors.filter((d) => !states.isOpen(d));
  if (shut.length === 0) return null;
  const out = new Uint8Array(map.clear.length);
  for (const i of closedBy(map, shut)) out[i] = 1;
  return out;
}

/** The squares of a map that these doors close when they are shut. */
export const closedBy = (map: WalkMap, doors: readonly HungDoor[]): number[] => doors.flatMap((d) => [...squaresOf(map, d, Math.max(DEEP, map.cell * 0.75))]);

function* squaresOf(map: WalkMap, d: HungDoor, deep: number): Generator<number> {
  const reach = d.width / 2 + SIDE + deep;
  const from = (v: number, origin: number): number => Math.max(0, Math.floor((v - reach - origin) / map.cell));
  for (let row = from(d.z, map.originZ); row <= Math.min(map.height - 1, Math.floor((d.z + reach - map.originZ) / map.cell)); row++) {
    for (let col = from(d.x, map.originX); col <= Math.min(map.width - 1, Math.floor((d.x + reach - map.originX) / map.cell)); col++) {
      const [x, z] = [map.originX + (col + 0.5) * map.cell - d.x, map.originZ + (row + 0.5) * map.cell - d.z];
      if (Math.abs(x * d.nx + z * d.nz) <= deep && Math.abs(z * d.nx - x * d.nz) <= d.width / 2 + SIDE) yield row * map.width + col;
    }
  }
}
