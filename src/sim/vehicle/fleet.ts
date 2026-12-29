import { z } from 'zod';
import { CAR_BODIES } from '../../content/props.ts';
import type { Story } from '../../content/outbreak.ts';
import { VEHICLE_KINDS, type VehicleFacts, type VehicleKind, VEHICLES, VEHICLES_RULE } from '../../content/vehicles.ts';
import { BoxGrid } from '../../core/grid.ts';
import { hash32 } from '../../core/rng.ts';
import type { Inside } from '../city/levels.ts';
import { blockOf, isCar, type Prop } from '../city/props.ts';
import { boxOf } from '../city/structures.ts';
import type { Beside, Block, WalkMap } from '../city/walk.ts';
import type { PlaceFile } from '../place/shape.ts';
import { spotOf } from '../things/contents.ts';
import { readKey } from '../things/keys.ts';
import { isMarred } from './crash.ts';
import { type Condition, foundLike } from './found.ts';
import { Ground } from './ground.ts';
import type { TwoWheels } from './wheels.ts';

/** Where a vehicle stands and which way it looks, in radians from the x axis toward z. */
export interface Pose {
  x: number;
  z: number;
  turn: number;
  level: 0 | 1;
  inside?: Inside | null;
}

/** One vehicle of a place. Its name says what it is and where it stood on the first morning, and is for ever. */
export interface Vehicle {
  readonly id: string;
  readonly kind: VehicleKind;
  readonly facts: VehicleFacts;
  readonly taxi: boolean;
  /** Body and colour, as the street things say it. */
  readonly variant: number;
  readonly home: Pose;
  /** What the street has of it. Null for two wheels, which are no street things. */
  readonly prop: Prop | null;
  at: Pose;
  /** Somebody was at it: from then on it is kept, and follows from no rule. */
  touched: boolean;
}

const Unit = z.number().min(0).max(1);
/** A vehicle that is not as its rule has it. */
export const KeptVehicleSchema = z.object({
  /** Where it is, when it was moved. */
  at: z.object({ x: z.number(), z: z.number(), turn: z.number(), level: z.union([z.literal(0), z.literal(1)]), building: z.string().optional(), floor: z.number().int().optional() }).strict().optional(),
  locked: z.boolean(),
  key: z.enum(['in', 'by', 'away']),
  wired: z.boolean(),
  fuel: z.number().min(0),
  battery: z.boolean(),
  flat: z.number().int().min(0).max(4),
  engine: Unit,
  glass: z.number().int().min(0).max(3),
}).strict();
export type KeptVehicle = z.infer<typeof KeptVehicleSchema>;
/** What a save has of vehicles: which rule they follow, those that somebody was at, and which one the person is in. */
export const VehiclesSchema = z.object({ rule: z.literal(1), changed: z.record(z.string(), KeptVehicleSchema), aboard: z.string().nullable(), /** Metres along its run at which the rear of a train stands that somebody drove. */ trains: z.record(z.string(), z.number()) });
export type KeptVehicles = z.infer<typeof VehiclesSchema>;
export const freshVehicles = (): KeptVehicles => ({ rule: VEHICLES_RULE, changed: {}, aboard: null, trains: {} });

/** What can be seen of how one is. */
type Shows = Pick<Condition, 'engine' | 'glass'>;
const WHOLE: Shows = { engine: 1, glass: 0 };
/** Metres: from further than the first nobody sees a dent, and from nearer than the second they would see one come. */
const [SHOWN, NOTICED] = [140, 45];

const cm = (v: number): number => Math.round(v * 100) / 100;
/** Whose car somebody has a key for, of so many that stand nearest to where they live, and how far away it may stand. */
const [OF_THE_NEAREST, NOT_FAR] = [3, 160];

/** Everything that is ridden and driven in a place, where it is and how it is, and the ground under it. */
export class Fleet {
  readonly all: readonly Vehicle[];
  readonly ground: Ground;
  /** Goes up with every change of where one is. */
  version = 0;
  /** And with every change at all. */
  changes = 0;
  /** Those that are not where the street has them, for whoever draws it. */
  readonly away = new Set<Prop>();
  /** Those, and those that stand in their place and look another than the street has them: dented, or with a pane gone. */
  readonly apart = new Set<Prop>();
  /** What shows of cars that nobody has touched, by what their rule says of them: `notices` finds it out. */
  private readonly found = new Map<string, Shows>();
  private readonly cars: readonly Vehicle[];
  private next = -1;
  /** Goes up when `apart` has others in it. */
  apartAt = 0;
  private readonly byId: ReadonlyMap<string, Vehicle>;
  private readonly states = new Map<string, Condition>();
  private readonly place: PlaceFile;
  private readonly seed: number;
  private readonly told: { story(building: number | null, at: { x: number; z: number }): Story; days(): number };
  private grid: Map<string, Vehicle[]> | null = null;
  private readonly owners = new Map<string, number | null>();
  private near: { boxes: readonly (readonly [number, number, number, number])[]; grid: BoxGrid } | null = null;

  constructor({ place, seed, map, props, under, wheels, story, days, kept = freshVehicles() }: {
    place: PlaceFile; seed: number; map: WalkMap; props: readonly Prop[]; under: ReadonlyMap<Prop, Beside>; wheels: readonly TwoWheels[];
    /** What happened to the building that a vehicle belongs to, or around a spot. */
    story(building: number | null, at: { x: number; z: number }): Story;
    days(): number;
    kept?: KeptVehicles | undefined;
  }) {
    [this.place, this.seed, this.told] = [place, seed, { story, days }];
    const cars = props.filter((p) => isCar(p) && p.building === undefined).map((p): Vehicle => {
      const kind = p.kind === 'taxi' ? 'saloon' : ((CAR_BODIES[p.variant % CAR_BODIES.length]?.name ?? 'saloon') as VehicleKind);
      const home: Pose = { x: p.x, z: p.z, turn: p.turn, level: 0 };
      return { id: `${p.kind}@${spotOf(p)}`, kind, facts: VEHICLES[kind], taxi: p.kind === 'taxi', variant: p.variant, home, prop: p, at: home, touched: false };
    });
    const two = wheels.map((w): Vehicle => {
      const home: Pose = { x: w.x, z: w.z, turn: w.turn, level: 0 };
      const id = `${w.kind}@${spotOf(w)}`;
      this.owners.set(id, w.building);
      return { id, kind: w.kind, facts: VEHICLES[w.kind], taxi: false, variant: w.variant, home, prop: null, at: home, touched: false };
    });
    this.cars = cars;
    this.all = [...cars, ...two];
    this.byId = new Map(this.all.map((v) => [v.id, v]));
    this.ground = new Ground(map, new Map(cars.flatMap((v) => {
      const beside = under.get(v.prop as Prop);
      return beside ? [[v.id, { at: blockOf(v.prop as Prop), beside }] as const] : [];
    })));
    for (const [id, k] of Object.entries(kept.changed)) {
      const v = this.byId.get(id);
      if (!v) continue;
      const { at, ...state } = k;
      this.states.set(id, state);
      v.touched = true;
      this.sorts(v);
      if (!at) continue;
      const building = at.building === undefined ? -1 : place.buildings.findIndex((b) => b.id === at.building);
      this.stands(v, { x: at.x, z: at.z, turn: at.turn, level: at.level, ...(building >= 0 ? { inside: { building, floor: at.floor ?? 0, stair: null } } : {}) });
    }
  }

  get(id: string | null | undefined): Vehicle | undefined {
    return id ? this.byId.get(id) : undefined;
  }

  /** Those within so many metres of a spot, the nearest first. */
  around(x: number, z: number, within: number): Vehicle[] {
    this.grid ??= Map.groupBy(this.all, (v) => `${Math.floor(v.at.x / CELL)},${Math.floor(v.at.z / CELL)}`);
    const out: { v: Vehicle; far: number }[] = [];
    for (let cx = Math.floor((x - within) / CELL); cx <= Math.floor((x + within) / CELL); cx++) for (let cz = Math.floor((z - within) / CELL); cz <= Math.floor((z + within) / CELL); cz++) {
      for (const v of this.grid.get(`${cx},${cz}`) ?? []) {
        const far = Math.hypot(v.at.x - x, v.at.z - z);
        if (far <= within) out.push({ v, far });
      }
    }
    return out.sort((a, b) => a.far - b.far).map(({ v }) => v);
  }

  /** How one is. What its rule says is settled the first time that somebody asks. */
  stateOf(v: Vehicle): Condition {
    const had = this.states.get(v.id);
    if (had) return had;
    const own = foundLike(this.seed, v.id, v.kind, this.told.story(this.ownerOf(v), v.home), this.told.days());
    this.states.set(v.id, own);
    return own;
  }

  /** What shows of what it went through. Asking settles nothing: whoever only sees a car has not been at it. */
  shows(v: Vehicle): Shows {
    return (v.touched ? this.states.get(v.id) : this.found.get(v.id)) ?? WHOLE;
  }

  /**
   * Looks at so many cars, one after the other, for whether they look another than the street has them: some ran into
   * something while people fled. What happens to one later shows when nobody stands near it, or is looking from a room.
   */
  notices(at: { x: number; z: number }, isIndoors: boolean, most = Infinity): void {
    const isFirst = this.next < 0;
    const many = isFirst ? this.cars.length : Math.min(most, this.cars.length);
    this.next = Math.max(0, this.next);
    for (let n = 0; n < many; n++) {
      const v = this.cars[(this.next + n) % this.cars.length] as Vehicle;
      if (v.at !== v.home) continue;
      const far = Math.hypot(v.home.x - at.x, v.home.z - at.z);
      // The place opens with those that can be seen, and comes to the others in time.
      if (isFirst && far > SHOWN) continue;
      if (!v.touched && (isIndoors || far > NOTICED || !this.found.has(v.id))) {
        const { engine, glass } = foundLike(this.seed, v.id, v.kind, this.told.story(this.ownerOf(v), v.home), 0);
        this.found.set(v.id, { engine, glass });
      }
      this.sorts(v, far < SHOWN);
    }
    if (many > 0) this.next = (this.next + many) % this.cars.length;
  }

  /** Something about it is another from now on. */
  change(v: Vehicle, to: Partial<Condition>): void {
    this.states.set(v.id, { ...this.stateOf(v), ...to });
    v.touched = true;
    this.changes++;
    this.sorts(v);
  }

  /** It leaves its place: the ground under it is free. */
  take(v: Vehicle): void {
    this.stateOf(v);
    v.touched = true;
    this.ground.lift(v.id);
    this.moved(v);
    // Whoever is in it draws it, from the first moment on.
    if (v.prop) this.away.add(v.prop);
    this.sorts(v);
  }

  /** It is somewhere on its way: nothing else of it changes. */
  moves(v: Vehicle, to: Pose): void {
    v.at = to;
    this.moved(v);
  }

  /** A train goes, and those that were pushed into it go along: `by` says where a spot of it is now, and how far that turned. */
  carry(by: (at: { x: number; z: number }, name: string) => { x: number; z: number; turn: number } | null): void {
    for (const v of this.all) {
      const to = v.at.level === 1 && !v.at.inside ? by(v.at, v.id) : null;
      if (to) this.moves(v, { ...v.at, x: to.x, z: to.z, turn: v.at.turn + to.turn });
    }
  }

  /** It is left there. */
  put(v: Vehicle, to: Pose): void {
    this.stateOf(v);
    v.touched = true;
    this.stands(v, { ...to, x: cm(to.x), z: cm(to.z), turn: Math.round(to.turn * 1000) / 1000 });
    this.changes++;
  }

  private stands(v: Vehicle, there: Pose): void {
    const { home } = v;
    // Whoever puts one back where it was has moved nothing.
    const to = !there.inside && there.level === home.level && Math.hypot(there.x - home.x, there.z - home.z) < 0.01 && Math.abs(there.turn - home.turn) < 0.002 ? home : there;
    v.at = to;
    // One steps round two wheels, and in a car park below ground the cars there are furniture.
    if (v.facts.is === 'car' && !to.inside) this.ground.put(v.id, to === home && v.prop ? blockOf(v.prop) : boxOfVehicle(v), to.level);
    else this.ground.lift(v.id);
    this.moved(v);
  }

  private moved(v: Vehicle): void {
    if (v.prop && v.at === v.home) this.away.delete(v.prop);
    else if (v.prop) this.away.add(v.prop);
    this.sorts(v);
    this.grid = null;
    this.version++;
  }

  /** Who draws it: the street, or whoever draws those that are not as the street has them. */
  private sorts(v: Vehicle, isNear = true): void {
    const { prop } = v;
    if (!prop) return;
    const is = this.away.has(prop) || (isNear && isMarred(this.shows(v)));
    if (is === this.apart.has(prop)) return;
    if (is) this.apart.add(prop);
    else this.apart.delete(prop);
    this.apartAt++;
  }

  /** The building that one belongs to: the nearest that anybody would drive to. */
  ownerOf(v: Vehicle): number | null {
    const had = this.owners.get(v.id);
    if (had !== undefined) return had;
    this.near ??= (() => {
      const boxes = this.place.buildings.map((b) => boxOf(b.rings[0] ?? []));
      return { boxes, grid: new BoxGrid(boxes) };
    })();
    const { x, z } = v.home;
    let [best, least]: [number | null, number] = [null, 45];
    for (const i of this.near.grid.within([x - 45, z - 45, x + 45, z + 45])) {
      const [x0, z0, x1, z1] = this.near.boxes[i] as readonly [number, number, number, number];
      const off = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) + (this.place.buildings[i]?.kind === 'misc' ? 25 : 0);
      if (off < least) [best, least] = [i, off];
    }
    this.owners.set(v.id, best);
    return best;
  }

  /**
   * The vehicle that a car key is for. One that was taken out of a car says so itself. Any other says whose it was
   * (`keys.ts`): it is one of the cars that belong to that building, or stood nearest to it, always the same one.
   */
  ofKey(k: string | undefined): Vehicle | null {
    if (!k) return null;
    if (k.startsWith(CAR_KEY)) return this.byId.get(k.slice(CAR_KEY.length)) ?? null;
    const own = readKey(k);
    const building = own ? this.place.buildings.findIndex((b) => b.id === own.building) : -1;
    if (building < 0) return null;
    const [x0, z0, x1, z1] = boxOf(this.place.buildings[building]?.rings[0] ?? []);
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const cars = this.all.filter((v) => v.facts.is !== 'bicycle');
    const theirs = cars.filter((v) => this.ownerOf(v) === building);
    const near = theirs.length > 0 ? theirs : cars.map((v) => ({ v, far: Math.hypot(v.home.x - x, v.home.z - z) })).filter((o) => o.far < NOT_FAR).sort((a, b) => a.far - b.far).slice(0, OF_THE_NEAREST).map((o) => o.v);
    return near[hash32('car key', k) % Math.max(1, near.length)] ?? null;
  }

  kept(aboard: string | null, trains: Readonly<Record<string, number>> = {}): KeptVehicles {
    const changed = Object.fromEntries(this.all.filter((v) => v.touched).map((v): [string, KeptVehicle] => {
      const { inside, ...at } = v.at;
      const stays = v.at === v.home;
      return [v.id, { ...this.stateOf(v), ...(stays ? {} : { at: { x: cm(at.x), z: cm(at.z), turn: Math.round(at.turn * 1000) / 1000, level: at.level, ...(inside ? { building: this.place.buildings[inside.building]?.id ?? '', floor: inside.floor } : {}) } }) }];
    }));
    return { rule: VEHICLES_RULE, changed, aboard, trains: { ...trains } };
  }
}
const CELL = 24;

/** How the key of a car says which car it is of. */
export const CAR_KEY = 'c/';
export const keyOfVehicle = (v: Vehicle): string => `${CAR_KEY}${v.id}`;

/** The ground that one stands on. */
export const boxOfVehicle = ({ at, facts }: Pick<Vehicle, 'at' | 'facts'>): Block => ({ x: at.x, z: at.z, turn: at.turn, halfLong: facts.long / 2, halfWide: facts.wide / 2, round: 0 });
export const isVehicleKind = (kind: string): kind is VehicleKind => (VEHICLE_KINDS as readonly string[]).includes(kind);
