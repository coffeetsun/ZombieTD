import { ANCHORS, EDGES, HANGS, LADDER, LADDER_ARMS, LADDERS, PADS, ROPE } from '../content/climbing.ts';
import { pieceOf } from '../content/furniture.ts';
import type { SoundId } from '../content/sounds.ts';
import type { ThingId } from '../content/things.ts';
import type { Place } from '../content/wounds.ts';
import type { NoiseKind } from '../content/zombies.ts';
import { contains, distanceToStretch } from '../core/poly.ts';
import { createRng } from '../core/rng.ts';
import type { Steps } from '../core/steps.ts';
import type { Body } from '../sim/body/body.ts';
import type { GivenWound } from '../sim/body/wounds.ts';
import type { Placed } from '../sim/building/furnish.ts';
import type { House, OpenClimb } from '../sim/building/house.ts';
import type { DoorStates } from '../sim/building/shutting.ts';
import { floorName } from '../sim/building/stored.ts';
import { airHeight, type Climb, longOf, type Roof } from '../sim/climb/climb.ts';
import { armsOf, costOf, fallFrom, slipsOf } from '../sim/climb/cost.ts';
import type { Rigs } from '../sim/climb/rigs.ts';
import { edgeNear, makeRoofMap, roofOf } from '../sim/climb/roofs.ts';
import { type Against, balconiesOn, type Failed, type Gap, gapOf, groundBefore, hangRope, innerSpot, isLow, LADDER_TOP, overClimb, type Rig, ropeLong, setLadder, sillClimb } from '../sim/climb/ways.ts';
import { edgesCut } from '../sim/body/accidents.ts';
import { type PaneDoor, windowsFound } from '../sim/climb/windows.ts';
import { QUIET } from '../sim/building/shutting.ts';
import type { Spot } from '../sim/city/levels.ts';
import type { Prop } from '../sim/city/props.ts';
import { nearestFree, type WalkMap } from '../sim/city/walk.ts';
import type { PlaceFile } from '../sim/place/shape.ts';
import { HOLDS, listIn } from '../sim/things/carry.ts';
import { spotOf } from '../sim/things/contents.ts';
import type { Moves, Ref } from '../sim/things/moves.ts';
import type { Insides, LiveFloor } from './insides.ts';
import type { Work } from './living.ts';
import type { Walk } from './walker.ts';

/** What somebody stands before that can be climbed, or that something can be done about for climbing. */
export type Before =
  /** A pane. `within` says whether they are in the room behind it. */
  | { is: 'pane'; pane: PaneDoor; within: boolean }
  | { is: 'balcony'; gap: Gap }
  /** From the street with a ladder: the wall over them. */
  | { is: 'wall'; against: Against }
  /** From a roof: its edge. */
  | { is: 'edge'; against: Extract<Against, { map: WalkMap }> }
  /** One end of a ladder that stands or a rope that hangs: 0 is the lower one. */
  | { is: 'rig'; rig: Rig; end: 0 | 1 }
  | { is: 'low'; climb: Climb }
  /** Furniture with a ladder among it. */
  | { is: 'ladders'; name: string; placed: Placed };

export const HOWS = ['open', 'shut', 'latch', 'force', 'pad', 'through', 'over', 'ladder', 'rope', 'up', 'down', 'take', 'push', 'pick', 'drop'] as const;
export type How = (typeof HOWS)[number];
/** One thing that can be done. */
export interface Offer {
  how: How;
  /** What it is done with or to. */
  what?: 'ladder' | 'rope';
  with?: ThingId;
  /** For a rope: how many are knotted together, and metres from its end to the ground. */
  ropes?: number;
  short?: number;
  /** It cannot be done just now, and why. */
  no?: Failed | 'cuts' | 'arms' | 'full' | 'no-anchor' | 'shut-first';
}

export type Said = { say: 'slipped' | 'latched' | 'ladder-set' | 'ladder-gone' | 'rope-tied' | 'hands-full' | 'too-high' | 'no-ground' | 'no-room' | 'no-hold' };

export interface ClimberOf {
  place: PlaceFile;
  seed: number;
  insides: Insides;
  outside: WalkMap;
  props: readonly Prop[];
  start: Rigs;
  doors(): DoorStates;
  walk(): Walk;
  moves(): Moves;
  body(): Body;
  /** Grams as they are felt. */
  load(): number;
  /** How much more breath everything takes, by how they are. */
  breath(): number;
  minute(): number;
  /** They cannot move: held, asleep, or down. */
  stuck(): boolean;
  guard(place: Place): number;
  /** They begin with something of it: whatever else they were at is over, a fight above all. */
  begins(): void;
  work(what: Work, seconds: number, done: () => void): void;
  noise(kind: NoiseKind, at: Spot): void;
  /** A ladder lies in the street from now on. */
  lays(at: { x: number; z: number }): void;
  /** They come to a pane that is latched or never opens: how it is broken is the business of whoever knows locks. */
  locked(pane: PaneDoor): void;
  on: {
    tell(one: Said): void;
    spends(breath: number): void;
    hurt(wound: GivenWound, by: 'pane' | 'height'): void;
    /** They came down where nobody meant to: health that it takes. */
    fell(takes: number): void;
    sounds(id: SoundId, pitch?: number): void;
  };
}

export interface Climber {
  /** What is within reach just now, for the button. */
  near(): Before | null;
  /** What the menu is about. */
  before(): Before | null;
  face(what: Before | null): void;
  offers(what?: Before | null): Offer[];
  does(offer: Pick<Offer, 'how' | 'what'>): void;
  /** The button: over what is low at once, and the menu of everything else. */
  use(): void;
  /** One frame, after they moved. */
  step(dt: number): void;
  /** Sends them before something, and opens its menu there. */
  go(what: Before, run: boolean): void;
  /** What a finger points at, with how far along the line it is. `topOf` says how high the wall of a pane is drawn just now. */
  pointed(line: Line, floor: number | null, topOf: (pane: Pick<Gap, 'x' | 'z'>) => number): { what: Before; t: number } | null;
  /** Metres a second along a climb. */
  pace(climb: Climb, up: boolean): number;
  /** They lose their hold: whoever is on a climb falls to the ground. */
  falls(): void;
  rigs(): readonly Rig[];
  isPadded(name: string): boolean;
  /** Puts something there out of nowhere, for looking. */
  set(rig: Rig): void;
  pad(name: string): void;
  /** Panes of a building at street level that somebody could come in by. */
  sills(building: number): readonly Climb[];
  kept(air: Spot['air']): Rigs;
}
type P3 = { x: number; y: number; z: number };
export interface Line {
  from: P3;
  to: P3;
}

/** Metres from an opening within which hands reach it, from the end of a rig, from what is low, and from furniture. */
const [AT_PANE, AT_END, AT_LOW, AT_PIECE] = [1.6, 1.2, 1.15, 1.5];
/** Metres to a wall within which a ladder is set against it, and along it to what it leads to. */
const [AT_WALL, ASIDE] = [2.8, 1.6];
/** Metres that they may step before the menu closes. */
const AWAY = 1.1;
/** Metres between two sounds of somebody who climbs, and between two draws of luck. */
const STRIDE = 0.5;
/** Milliseconds of a frame for planning the floor over a wall, and the largest that is planned for it, in square metres. */
const [PLANS, LARGEST] = [3, 4000];
const NONE: readonly never[] = [];

export function createClimber({ place, seed, insides, outside, props, start, doors, walk, moves, body, load, breath, minute, stuck, guard, begins, work, noise, lays, locked, on }: ClimberOf): Climber {
  let rigs: Rig[] = [...start.rigs];
  const [padded, taken] = [new Set(start.padded), new Set(start.taken)];
  let version = 0;
  let faced: { what: Before; x: number; z: number } | null = null;
  let wanted: { what: Before; x: number; z: number } | null = null;
  let nth = 0;
  const luckOf = (what: string) => createRng(seed).fork('climbing', what, Math.round(minute() * 10), nth++);
  const changed = (): void => {
    version++;
    known.name = '';
  };

  // What there is.

  const roofs = new Map<string, WalkMap | null>();
  const roofMap = ({ building, solid }: Pick<Roof, 'building' | 'solid'>): WalkMap | null => {
    const name = `${building}/${solid}`;
    let own = roofs.get(name);
    if (own === undefined) {
      const roof = roofOf(place, { building, solid });
      roofs.set(name, (own = roof ? makeRoofMap(place, roof, props) : null));
    }
    return own;
  };
  const liveAt = (building: number, floor: number): LiveFloor | undefined => insides.floors().find((f) => f.building === building && f.floor === floor);
  const paneNamed = (name: string): PaneDoor | undefined => {
    for (const f of insides.floors()) {
      const found = f.panes.find((p) => p.name === name);
      if (found) return found;
    }
    return undefined;
  };
  const isOpen = (p: Pick<PaneDoor, 'name' | 'found'>): boolean => doors().isOpen(p);
  const isBroken = (p: Pick<PaneDoor, 'name'>): boolean => doors().isBroken(p);
  /** The name of the opening that a rig leads to. */
  const gapOfRig = (name: string): string => name.slice(name.indexOf(' ') + 1);
  const rigsAt = (gap: string): Rig[] => rigs.filter((r) => gapOfRig(r.climb.name) === gap);
  const edges = new WeakMap<LiveFloor, Gap[]>();
  const balconies = (f: LiveFloor): Gap[] => {
    const own = edges.get(f) ?? balconiesOn(f.mesh.plan, f.frame);
    edges.set(f, own);
    return own;
  };
  const guards = (['hand-left', 'hand-right'] as const);
  /** Whether its edges would cut whoever goes through. */
  const cuts = (name: string): boolean => isBroken({ name }) && !padded.has(name) && guards.some((p) => guard(p) < 0.75);

  /** Each way through a pane at street level, as long as its floor and the ground are the same. */
  const ways = new WeakMap<PaneDoor, { on: WalkMap | null; furnished: number; ground: number; climb: Climb | null }>();
  const through = (p: PaneDoor): Climb | null => {
    const house = insides.house(p.building);
    const map = house?.mapOf({ building: p.building, floor: p.floor, stair: null }) ?? null;
    if (!house || !map || p.barred) return null;
    const had = ways.get(p);
    if (had && had.on === map && had.furnished === map.version && had.ground === outside.version) return had.climb;
    const climb = sillClimb(gapOf(p), house, outside);
    ways.set(p, { on: map, furnished: map.version, ground: outside.version, climb });
    return climb;
  };
  const sillsOf = (building: number, isOk: (p: PaneDoor) => boolean = () => true): Climb[] => (liveAt(building, 0)?.panes ?? NONE).flatMap((p) => (isOpen(p) && isOk(p) ? (through(p) ?? []) : []));
  let crowdSills = { states: -1, ground: -1, live: undefined as readonly LiveFloor[] | undefined, by: new Map<number, readonly Climb[]>() };

  insides.climbs = (houses: readonly House[]): OpenClimb[] => {
    const own = body();
    const who = { load: load(), arms: armsOf(own.wounds) };
    /** Nobody is sent up a rope whom it would leave with nothing, nor onto a ladder out of breath. */
    const can = (c: Climb, up: boolean): boolean => (c.kind !== 'rope' ? !own.winded && who.arms < LADDER_ARMS : who.arms < 0.35 && !own.winded && longOf(c) * costOf('rope', up, who).takes * breath() < own.stamina - 0.12);
    return [
      ...rigs.flatMap(({ climb }): OpenClimb[] => {
        const gap = gapOfRig(climb.name);
        const pane = gap.includes(':w') ? (paneNamed(gap) ?? { name: gap, found: false }) : null;
        if (climb.ends.includes(null) || (pane && (!isOpen(pane) || cuts(gap)))) return [];
        const [up, down] = [can(climb, true), can(climb, false)];
        return up || down ? [{ climb, up, down }] : [];
      }),
      ...houses.flatMap((h) => sillsOf(h.frame.building, (p) => !cuts(p.name)).map((climb): OpenClimb => ({ climb, up: true, down: true }))),
    ];
  };
  insides.roof = roofMap;
  const lows = props.filter(isLow);
  insides.low = (from, to) => {
    const long = Math.hypot(to.x - from.x, to.z - from.z);
    const [dx, dz] = [(to.x - from.x) / long, (to.z - from.z) / long];
    // Those that the straight line goes over, the nearest first.
    return lows.flatMap((p) => {
      const [along, off] = [(p.x - from.x) * dx + (p.z - from.z) * dz, Math.abs((p.x - from.x) * dz - (p.z - from.z) * dx)];
      if (along < 0 || along > long || off > 1.1) return [];
      const climb = overClimb(p, outside, { x: from.x + dx * Math.max(0, along - 1), z: from.z + dz * Math.max(0, along - 1) });
      return climb ? [{ along, climb }] : [];
    }).sort((a, b) => a.along - b.along).map((o) => o.climb);
  };

  // What they carry for it.

  const find = (test: (id: ThingId) => boolean): { ref: Ref; id: ThingId } | null => {
    for (const from of HOLDS) for (const [at, s] of listIn(moves().carry, from).entries()) if (test(s.id)) return { ref: { from, at }, id: s.id };
    return null;
  };
  const has = (id: ThingId): boolean => find((o) => o === id) !== null;
  const ropes = (): number => HOLDS.reduce((n, h) => n + listIn(moves().carry, h).reduce((m, s) => m + (s.id === 'rope' ? s.n : 0), 0), 0);
  const uses = (id: ThingId, many = 1): boolean => {
    for (let n = 0; n < many; n++) {
      const one = find((o) => o === id);
      if (!one || moves().turn(one.ref, 1, []) < 1) return false;
    }
    return true;
  };
  /** Back into their hands or a bag. False when there is no room. */
  const gets = (id: ThingId, n = 1): boolean => {
    if (moves().room({ id, n }, null) < n) {
      on.tell({ say: 'hands-full' });
      return false;
    }
    moves().receive({ id, n });
    return true;
  };

  /** What a rope can be tied to near an opening: the rail of a balcony, or something heavy or fast. */
  const anchorOf = (what: Extract<Before, { is: 'pane' | 'balcony' | 'edge' }>): readonly [number, number, number] | null => {
    if (what.is === 'balcony') return [what.gap.x - what.gap.nx * 0.05, what.gap.sill - 0.1, what.gap.z - what.gap.nz * 0.05];
    if (what.is === 'edge') {
      const { roof, x, z, nx, nz } = what.against;
      const near = props.filter((p) => p.building === roof.building && Math.abs((p.y ?? 0) - roof.y) < 0.5 && Math.hypot(p.x - x, p.z - z) < ROPE.near * 1.6 && (ANCHORS.roof as readonly string[]).includes(p.kind)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
      return near ? [near.x + nx * 0.3, roof.y + 0.3, near.z + nz * 0.3] : null;
    }
    const { pane } = what;
    const live = liveAt(pane.building, pane.floor);
    const all = (live?.things ?? NONE).filter((t) => t.room === pane.room && t.y < 0.6 && isFast(t.piece)).map((t) => ({ t, far: Math.hypot(t.x - pane.x, t.z - pane.z) })).filter((o) => o.far < ROPE.near).sort((a, b) => a.far - b.far);
    const [best] = all;
    return best && live ? [best.t.x, live.base + 0.35, best.t.z] : null;
  };

  // What is near.

  const known = { name: '', what: null as Before | null };
  /** The floor over a wall is planned a little in each frame once somebody stands there with a ladder. */
  let planning: { building: number; steps: Steps<unknown> } | null = null;
  const upstairs = (building: number): { house: House; gaps: Gap[] } | null => {
    const house = insides.house(building);
    const storey = house?.storey(1);
    if (!house || !storey || storey.base > LADDER_TOP) return null;
    const plan = house.known(1);
    if (!plan) {
      if (storey.area < LARGEST && planning?.building !== building) planning = { building, steps: house.floorSteps(1) };
      return null;
    }
    const gaps = overs.get(plan) ?? [...windowsFound(plan, house.frame, seed, QUIET, true).filter((p) => !p.barred && p.opens).map(gapOf), ...balconiesOn(plan, house.frame)];
    overs.set(plan, gaps);
    return { house, gaps };
  };
  const overs = new WeakMap<object, Gap[]>();
  /** What a ladder could be set against from a spot of the street. */
  const wallAt = ({ x, z }: { x: number; z: number }): Before | null => {
    let [best, least]: [Before | null, number] = [null, Infinity];
    for (const building of nearBuildings(x, z)) {
      const over = upstairs(building);
      for (const gap of over?.gaps ?? []) {
        const [ahead, aside] = [(x - gap.x) * gap.nx + (z - gap.z) * gap.nz, Math.abs((x - gap.x) * gap.nz - (z - gap.z) * gap.nx)];
        if (ahead < 0.2 || ahead > AT_WALL + gap.out || aside > ASIDE || !over) continue;
        const far = aside + ahead * 0.3;
        if (far < least && rigsAt(gap.name).every((r) => r.kind !== 'ladder')) [best, least] = [{ is: 'wall', against: { gap, house: over.house } }, far];
      }
    }
    if (best) return best;
    for (const building of nearBuildings(x, z)) {
      const edge = edgeNear(place, building, { x, z }, LADDER_TOP);
      const map = edge && edge.off < AT_WALL && edge.off < least ? roofMap(edge.roof) : null;
      if (edge && map) [best, least] = [{ is: 'wall', against: { ...edge, map } }, edge.off];
    }
    return best;
  };
  const boxes = place.buildings.map(({ rings: [ring = []] }) => {
    const box = [Infinity, Infinity, -Infinity, -Infinity] as [number, number, number, number];
    for (let i = 0; i < ring.length; i += 2) {
      const [x, z] = [ring[i] as number, ring[i + 1] as number];
      [box[0], box[1], box[2], box[3]] = [Math.min(box[0], x), Math.min(box[1], z), Math.max(box[2], x), Math.max(box[3], z)];
    }
    return box;
  });
  const nearBuildings = (x: number, z: number): number[] => boxes.flatMap(([x0, z0, x1, z1], i) => (x > x0 - AT_WALL && x < x1 + AT_WALL && z > z0 - AT_WALL && z < z1 + AT_WALL ? [i] : []));

  const look = (at: Spot): Before | null => {
    const off = (o: { x: number; z: number }): number => Math.hypot(o.x - at.x, o.z - at.z);
    let [best, least]: [Before | null, number] = [null, Infinity];
    const take = (what: Before, far: number, within: number): void => {
      if (far <= within && far < least) [best, least] = [what, far];
    };
    if (at.air?.climb) {
      // They hang before a pane that was shut when they came.
      const pane = (at.air.climb.kind === 'ladder' || at.air.climb.kind === 'rope') && !at.inside && at.air.gone >= limitOf(at.air.climb) - 0.08 && at.air.gone < limitOf(at.air.climb) + 0.1 ? paneNamed(gapOfRig(at.air.climb.name)) : undefined;
      return pane ? { is: 'pane', pane, within: false } : null;
    }
    const roof = at.air?.roof;
    for (const rig of rigs) for (const end of [0, 1] as const) {
      const e = rig.climb.ends[end];
      if (!e || (e.inside?.building ?? -1) !== (at.inside?.building ?? -1) || (e.inside?.floor ?? 0) !== (at.inside?.floor ?? 0) || (e.air?.roof?.building ?? -1) !== (roof?.building ?? -1) || at.inside?.stair) continue;
      // From inside the pane says what hangs there, and more.
      if (end === 1 && !roof) continue;
      take({ is: 'rig', rig, end }, off(e) * 0.6, AT_END * 0.6);
    }
    if (roof) {
      if (best) return best;
      const edge = edgeNear(place, roof.building, at, roof.y + 0.1);
      const map = roofMap(roof);
      return edge && map && edge.roof.solid === roof.solid && edge.off < AT_PANE ? { is: 'edge', against: { ...edge, map } } : null;
    }
    if (at.inside) {
      if (at.inside.stair) return null;
      const live = liveAt(at.inside.building, at.inside.floor);
      const room = live?.mesh.plan.rooms.find((r) => contains([r.ring, ...r.holes], at.x, at.z))?.id;
      if (!live || room === undefined) return null;
      for (const pane of live.panes) if (pane.room === room) take({ is: 'pane', pane, within: true }, off(pane), AT_PANE + 0.4);
      for (const gap of balconies(live)) if (gap.room === room) take({ is: 'balcony', gap }, off(gap), AT_PANE);
      for (const placed of live.things) {
        if (!LADDERS.has(placed.piece) || placed.room !== room) continue;
        const name = `${floorName(live.frame.id, live.floor)} ${placed.piece}@${spotOf(placed)}`;
        if (!taken.has(name)) take({ is: 'ladders', name, placed }, off(placed), AT_PIECE);
      }
      return best;
    }
    if (at.level !== 0) return null;
    if (best) return best;
    // Whoever carries a ladder wants to go up.
    const wall = has('ladder') ? wallAt(at) : null;
    if (wall) return wall;
    for (const f of insides.floors()) if (f.floor === 0) for (const pane of f.panes) if ((at.x - pane.x) * pane.nx + (at.z - pane.z) * pane.nz > 0) take({ is: 'pane', pane, within: false }, off(pane), AT_PANE);
    if (best) return best;
    for (const p of lows) {
      if (off(p) > 2) continue;
      const climb = overClimb(p, outside, at);
      const [near] = climb?.ends ?? [];
      const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
      if (climb && near) take({ is: 'low', climb }, Math.max(Math.abs((at.z - p.z) * c - (at.x - p.x) * s), Math.abs((at.x - p.x) * c + (at.z - p.z) * s) - 0.6), AT_LOW);
    }
    return best;
  };
  const near = (): Before | null => {
    const at = walk().at();
    if (walk().busy() || stuck()) return null;
    // Asked in every frame, and worked out again only after a step or a change.
    const name = `${at.x.toFixed(1)} ${at.z.toFixed(1)} ${airHeight(at)?.toFixed(1)} ${at.inside?.building} ${at.inside?.floor} ${at.inside?.stair?.core} ${insides.floors().length} ${doors().version} ${version} ${has('ladder')}`;
    if (name !== known.name) [known.name, known.what] = [name, look(at)];
    return known.what;
  };

  /** Whether a shut pane is at the upper end of a climb: until its floor is there nobody knows. */
  const isBlocked = (climb: Climb): boolean => {
    const gap = gapOfRig(climb.name);
    if (climb.kind === 'sill' || climb.kind === 'over' || !gap.includes(':w')) return false;
    const pane = paneNamed(gap);
    return !pane || !isOpen(pane);
  };
  /** Metres along a rig from where on one goes in over its sill. */
  const limits = new WeakMap<Climb, number>();
  const limitOf = (climb: Climb): number => {
    const had = limits.get(climb);
    if (had !== undefined) return had;
    let gone = 0;
    for (const [i, b] of climb.line.entries()) {
      const a = climb.line[i - 1];
      if (a) gone += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      if (b.inside || i === climb.line.length - 2) {
        limits.set(climb, Math.max(0, gone - 0.35));
        break;
      }
    }
    return limits.get(climb) ?? longOf(climb);
  };

  // What can be done.

  const pads = (): ThingId | null => find((id) => PADS.includes(id))?.id ?? null;
  const ropeOffer = (what: Extract<Before, { is: 'pane' | 'balcony' | 'edge' }>, high: number): Offer[] => {
    const n = ropes();
    if (n === 0 || high < 1.5) return [];
    const tied = anchorOf(what);
    if (!tied) return [{ how: 'rope', no: 'no-anchor' }];
    const at = what.is === 'pane' ? what.pane : what.is === 'edge' ? what.against : what.gap;
    const away = Math.hypot(tied[0] - at.x, tied[2] - at.z);
    // As many as it takes, and no more.
    let many = 1;
    while (many < n && ropeLong(many, away) < high - 0.5) many++;
    const short = Math.max(0, high - ropeLong(many, away));
    return [{ how: 'rope', ropes: many, ...(short > 0.5 ? { short } : {}) }];
  };
  const rigOffers = (own: readonly Rig[]): Offer[] => own.flatMap((r): Offer[] => [
    { how: 'down', what: r.kind, ...(r.climb.ends[0] ? {} : { short: r.climb.line[0]?.y ?? 0 }) },
    { how: 'take', what: r.kind },
    // From a roof it is the way down.
    ...(r.kind === 'ladder' && !r.climb.ends[1]?.air?.roof ? [{ how: 'push', what: r.kind } as const] : []),
  ]);
  /** Whoever has no way down from a roof can always let go of its edge. */
  const dropOffer = ({ roof }: Extract<Against, { map: WalkMap }>): Offer[] => (rigs.some(({ climb: { ends: [, top] } }) => top?.air?.roof?.building === roof.building && top.air.roof.solid === roof.solid) ? [] : [{ how: 'drop', short: Math.max(0, roof.y - HANGS) }]);
  const offers = (what: Before | null = faced?.what ?? null): Offer[] => {
    if (!what) return [];
    if (what.is === 'low') return [{ how: 'over' }];
    if (what.is === 'ladders') return [{ how: 'pick', what: 'ladder' }];
    if (what.is === 'rig') return what.end === 1 ? rigOffers([what.rig]) : [{ how: 'up', what: what.rig.kind, ...(armsOf(body().wounds) > 0.8 && what.rig.kind === 'rope' ? { no: 'arms' as const } : {}) }, ...(what.rig.kind === 'ladder' ? [{ how: 'take', what: 'ladder' } as const] : [])];
    if (what.is === 'wall') {
      const rig = setLadder(what.against, outside);
      return [{ how: 'ladder', ...(typeof rig === 'string' ? { no: rig } : {}) }];
    }
    if (what.is === 'edge') return [...(has('ladder') ? ladderOffer(what.against) : []), ...ropeOffer(what, what.against.roof.y), ...dropOffer(what.against)];
    const gap = what.is === 'pane' ? gapOf(what.pane) : what.gap;
    const own = rigsAt(gap.name);
    const house = insides.house(gap.building);
    const out: Offer[] = [];
    if (what.is === 'pane') {
      const { pane, within } = what;
      const [open, broken] = [isOpen(pane), isBroken(pane)];
      if (!open) {
        if (pane.opens && !pane.barred && (within || !doors().isLocked(pane))) out.push({ how: 'open' });
        else if (!pane.barred) out.push({ how: 'force' });
        if (within && pane.opens && !pane.barred && !doors().isLocked(pane) && !doors().isRuined(pane)) out.push({ how: 'latch' });
        return out;
      }
      if (walk().at().air) return [{ how: 'through', ...(cuts(pane.name) ? { no: 'cuts' as const } : {}) }, ...(broken && !padded.has(pane.name) && pads() ? [{ how: 'pad', with: pads() as ThingId } as const] : [])];
      if (pane.floor === 0) out.push({ how: 'through', ...(!through(pane) ? { no: 'no-room' as const } : cuts(pane.name) ? { no: 'cuts' as const } : {}) });
      if (broken && !padded.has(pane.name) && pads()) out.push({ how: 'pad', with: pads() as ThingId });
      if (!broken && own.length === 0) out.push({ how: 'shut' });
      if (!within) return out;
    } else if (what.is === 'balcony' && gap.floor === 0 && house && sillClimb(gap, house, outside)) out.push({ how: 'through' });
    out.push(...rigOffers(own));
    if (house && has('ladder') && !own.some((r) => r.kind === 'ladder') && gap.sill > 1.5) out.push(...ladderOffer({ gap, house }));
    if (!own.some((r) => r.kind === 'rope')) out.push(...ropeOffer(what, gap.sill));
    return out;
  };
  const ladderOffer = (against: Against): Offer[] => {
    const rig = setLadder(against, outside);
    return [{ how: 'ladder', ...(typeof rig === 'string' ? { no: rig } : {}) }];
  };

  const starts = (climb: Climb, up: boolean): void => {
    begins();
    faced = null;
    walk().climb(climb, up);
  };
  const sets = (against: Against): void => {
    const rig = setLadder(against, outside);
    if (typeof rig === 'string') return on.tell({ say: rig });
    work('set', LADDER.sets, () => {
      if (!uses('ladder')) return;
      rigs.push(rig);
      changed();
      on.sounds('ladder-set');
      noise('door', walk().at());
      on.tell({ say: 'ladder-set' });
      refresh();
    });
  };
  /** The menu goes on with what is there now. */
  const refresh = (): void => {
    known.name = '';
    const now = near();
    const { x, z } = walk().at();
    faced = now && now.is !== 'low' ? { what: now, x, z } : null;
  };
  const drops = (rig: Rig): void => {
    rigs = rigs.filter((r) => r !== rig);
    changed();
  };

  const does = ({ how, what: kind }: Pick<Offer, 'how' | 'what'>): void => {
    const what = faced?.what ?? near();
    if (!what || stuck()) return;
    const offer = offers(what).find((o) => o.how === how && o.what === kind);
    if (!offer) return;
    if (offer.no && offer.no !== 'cuts') return on.tell({ say: offer.no === 'no-anchor' ? 'no-hold' : offer.no === 'too-high' || offer.no === 'no-ground' || offer.no === 'no-room' ? offer.no : 'hands-full' });
    begins();
    const at = walk().at();
    const gap = what.is === 'pane' ? gapOf(what.pane) : what.is === 'balcony' ? what.gap : null;
    const own = what.is === 'rig' ? [what.rig] : gap ? rigsAt(gap.name) : [];
    const rig = own.find((r) => r.kind === kind);
    const house = gap && insides.house(gap.building);
    if (what.is === 'low') return starts(what.climb, true);
    if (what.is === 'edge' && how === 'drop') {
      const { x, z, nx, nz } = what.against;
      const down = groundBefore(outside, { x, z, nx, nz }, 0.5, 2.5) ?? nearestFree(outside, x + nx * 0.5, z + nz * 0.5, 0.3);
      faced = null;
      walk().put(down);
      return hits(offer.short ?? 0);
    }
    if (what.is === 'ladders') {
      return work('set', LADDER.takes, () => {
        if (taken.has(what.name) || !gets('ladder')) return;
        taken.add(what.name);
        changed();
        on.sounds('ladder-set', 0.9);
        faced = null;
      });
    }
    if (what.is === 'pane' && (how === 'open' || how === 'shut' || how === 'latch' || how === 'force' || how === 'pad')) {
      const { pane } = what;
      if (how === 'force') {
        faced = null;
        return locked(pane);
      }
      if (how === 'pad') {
        const id = pads();
        return void (id && work('tie', 1.6, () => {
          if (!uses(id)) return;
          padded.add(pane.name);
          changed();
          on.sounds('hand-bandage', 0.8);
        }));
      }
      if (how === 'latch') {
        if (doors().lock(pane)) (on.sounds('lock-turn', 1.2), on.tell({ say: 'latched' }));
        return;
      }
      if (how === 'open') doors().unlock(pane);
      if (!doors().set(pane, how === 'open')) return;
      on.sounds(how === 'open' ? 'pane-open' : 'pane-shut');
      noise('search', at);
      // Whoever opens it from a ladder goes in.
      if (how === 'open' && at.air?.climb) starts(at.air.climb, true);
      return;
    }
    if (how === 'through') {
      if (at.air?.climb) return starts(at.air.climb, true);
      const climb = what.is === 'pane' ? through(what.pane) : gap && house ? sillClimb(gap, house, outside) : null;
      return void (climb && starts(climb, !at.inside));
    }
    if (how === 'up' || how === 'down') return void (rig && starts(rig.climb, how === 'up'));
    if (how === 'take' && rig) {
      return work(rig.kind === 'rope' ? 'tie' : 'set', rig.kind === 'rope' ? ROPE.looses : LADDER.takes, () => {
        if (!rigs.includes(rig) || !gets(rig.kind, Math.max(1, rig.ropes))) return;
        drops(rig);
        on.sounds(rig.kind === 'rope' ? 'rope-tie' : 'ladder-set', 0.9);
        refresh();
      });
    }
    if (how === 'push' && rig) {
      return work('set', LADDER.pushes, () => {
        if (!rigs.includes(rig)) return;
        drops(rig);
        lays({ x: rig.foot[0] + rig.climb.nx, z: rig.foot[2] + rig.climb.nz });
        on.sounds('ladder-fall');
        noise('crash', { x: rig.foot[0], z: rig.foot[2], level: 0 });
        on.tell({ say: 'ladder-gone' });
        refresh();
      });
    }
    if (how === 'ladder') return void (what.is === 'wall' || what.is === 'edge' ? sets(what.against) : gap && house && sets({ gap, house }));
    if (how === 'rope' && what.is !== 'wall' && what.is !== 'rig') {
      const tied = anchorOf(what);
      const many = offer.ropes ?? 1;
      const against: Against | null = what.is === 'edge' ? what.against : gap && house ? { gap, house } : null;
      const hung = tied && against ? hangRope(against, tied, many, outside) : 'no-hold';
      if (typeof hung === 'string') return on.tell({ say: hung });
      return work('tie', ROPE.ties + (many - 1) * 3, () => {
        if (ropes() < many || !uses('rope', many)) return;
        rigs.push(hung);
        changed();
        on.sounds('rope-tie');
        on.tell({ say: 'rope-tied' });
        refresh();
      });
    }
  };
  // On the way.

  let stood = { x: Infinity, z: Infinity };
  /** The building whose wall is nearest to a spot of the street, when it is in reach. */
  const wallNear = (x: number, z: number): number | null => {
    let [best, least]: [number | null, number] = [null, 2.4];
    for (const b of nearBuildings(x, z)) {
      const [ring = []] = place.buildings[b]?.rings ?? [];
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const far = distanceToStretch(x, z, ring[j] as number, ring[j + 1] as number, ring[i] as number, ring[i + 1] as number);
        if (far < least) [best, least] = [b, far];
      }
    }
    return best;
  };
  let asked = '';
  const climbing = { name: '', gone: 0, stride: 0, inside: false };
  const falls = (): void => {
    const at = walk().at();
    const own = at.air?.climb;
    const high = airHeight(at);
    if (!own || high === null) return;
    const down = own.ends[0] ?? groundBefore(outside, { x: at.x, z: at.z, nx: own.nx, nz: own.nz }, 0.1, 2.5) ?? nearestFree(outside, at.x, at.z, 0.3);
    walk().put(high < 0.7 || at.inside ? (own.ends[at.inside ? 1 : 0] ?? down) : down);
    if (high < 0.7 || at.inside) return;
    faced = null;
    on.tell({ say: 'slipped' });
    hits(high);
  };
  /** They are on the ground now, from so high. */
  const hits = (high: number): void => {
    const { takes, wounds } = fallFrom(high, luckOf('fall'));
    noise('fall', walk().at());
    for (const w of wounds) on.hurt(w, 'height');
    on.fell(takes);
  };
  /** Breath, luck and glass for the metres since the last frame. */
  const climbs = (): void => {
    const at = walk().at();
    const own = at.air?.climb;
    if (!own || !at.air?.climb) {
      if (climbing.name !== '') on.sounds('climb-land');
      climbing.name = '';
      return;
    }
    if (climbing.name !== own.name) Object.assign(climbing, { name: own.name, gone: at.air.gone, stride: 0, inside: at.inside != null });
    const by = at.air.gone - climbing.gone;
    climbing.gone = at.air.gone;
    const metres = Math.abs(by);
    if (metres < 1e-6) return;
    const { stamina, winded, wounds } = body();
    const who = { load: load(), arms: armsOf(wounds), stamina, winded };
    on.spends(metres * costOf(own.kind, by > 0, who).takes * breath());
    // Over the sill is where the edges of a broken pane are.
    if ((at.inside != null) !== climbing.inside) {
      climbing.inside = at.inside != null;
      const name = own.kind === 'sill' ? own.name : gapOfRig(own.name);
      // By the same test as the menu and the ways: gloves that turn them keep the rest of somebody clear of them too.
      if (cuts(name)) {
        const wound = edgesCut(luckOf('edges'), EDGES, guard);
        if (wound) on.hurt(wound, 'pane');
      }
    }
    climbing.stride += metres;
    if (climbing.stride < STRIDE) return;
    climbing.stride -= STRIDE;
    on.sounds(own.kind === 'ladder' ? 'climb-ladder' : own.kind === 'rope' ? 'climb-rope' : 'climb-sill', 0.94 + 0.12 * ((climbing.gone * 7) % 1));
    if (!at.inside && luckOf('slip').next() < slipsOf(own.kind, who) * STRIDE) falls();
  };

  const standFor = (what: Before): { stand: Spot; face: { x: number; z: number } } | null => {
    if (what.is === 'rig') {
      const e = what.rig.climb.ends[what.end];
      return e && { stand: e, face: { x: -what.rig.climb.nx, z: -what.rig.climb.nz } };
    }
    if (what.is === 'pane' || what.is === 'balcony') {
      const gap = what.is === 'pane' ? what.pane : what.gap;
      const house = insides.house(gap.building);
      const isWithin = what.is === 'balcony' || what.within;
      const stand = isWithin ? house && innerSpot(house, gap) : groundBefore(outside, gap, 0.5);
      return stand ? { stand, face: isWithin ? { x: gap.nx, z: gap.nz } : { x: -gap.nx, z: -gap.nz } } : null;
    }
    if (what.is === 'wall') {
      const wall = 'gap' in what.against ? what.against.gap : what.against;
      const stand = groundBefore(outside, wall, 1.6);
      return stand && { stand, face: { x: -wall.nx, z: -wall.nz } };
    }
    return null;
  };

  return {
    near,
    before: () => faced?.what ?? null,
    face(what) {
      const { x, z } = walk().at();
      faced = what && { what, x, z };
    },
    offers,
    does,
    use() {
      const what = near();
      if (!what) return;
      if (what.is === 'low') return starts(what.climb, true);
      const { x, z } = walk().at();
      faced = { what, x, z };
    },
    step() {
      climbs();
      // Whoever stands before a wall far from any door wants to know its panes, and whoever has a ladder what is over them.
      const { x: ax, z: az, inside: within, level, air } = walk().at();
      if (within || level !== 0 || air?.climb) insides.ask(null);
      else if (!walk().busy() && walk().speed() < 0.1 && Math.hypot(ax - stood.x, az - stood.z) > 0.3) {
        stood = { x: ax, z: az };
        insides.ask(wallNear(ax, az));
      } else if (Math.hypot(ax - stood.x, az - stood.z) > 6) insides.ask(null);
      // With a ladder the floor over the wall is wanted: looking is what asks for it.
      if (!within && has('ladder')) near();
      if (planning) {
        const until = performance.now() + PLANS;
        do if (planning.steps.next().done) [planning, known.name] = [null, ''];
        while (planning && performance.now() < until);
      }
      const at = walk().at();
      // Up a ladder before a pane that is shut: what now is asked once.
      const hangs = at.air?.climb && !walk().busy() && near()?.is === 'pane' ? at.air.climb.name : '';
      if (hangs !== '' && hangs !== asked) faced = { what: near() as Before, x: at.x, z: at.z };
      asked = hangs;
      if (wanted && !walk().busy()) {
        const { what, x, z } = wanted;
        wanted = null;
        if (Math.hypot(at.x - x, at.z - z) < 0.6) faced = { what, x: at.x, z: at.z };
      }
      if (faced && (Math.hypot(at.x - faced.x, at.z - faced.z) > AWAY || walk().busy())) faced = null;
    },
    go(what, run) {
      const to = standFor(what);
      if (!to) return;
      const at = walk().at();
      faced = null;
      if (Math.hypot(at.x - to.stand.x, at.z - to.stand.z) < 0.5 && (at.inside?.floor ?? null) === (to.stand.inside?.floor ?? null)) return void (faced = { what, x: at.x, z: at.z });
      walk().send(to.stand, { run, face: to.face });
      wanted = { what, x: to.stand.x, z: to.stand.z };
    },
    pointed(line, floor, topOf) {
      const at = walk().at();
      const [dx, dy, dz] = [line.to.x - line.from.x, line.to.y - line.from.y, line.to.z - line.from.z];
      let best: { what: Before; t: number } | null = null;
      const take = (what: Before, t: number): void => {
        if (t > 0 && (!best || t < best.t)) best = { what, t };
      };
      /** Where the line goes through an upright opening. */
      const onto = (g: Pick<Gap, 'x' | 'z' | 'nx' | 'nz'>, half: number, low: number, high: number): number | null => {
        const across = dx * g.nx + dz * g.nz;
        if (Math.abs(across) < 1e-9) return null;
        const t = ((g.x - line.from.x) * g.nx + (g.z - line.from.z) * g.nz) / across;
        const [x, y, z] = [line.from.x + dx * t, line.from.y + dy * t, line.from.z + dz * t];
        return Math.abs((x - g.x) * g.nz - (z - g.z) * g.nx) <= half && y >= low && y <= high ? t : null;
      };
      for (const rig of rigs) {
        const [a, b] = [rig.foot, rig.top];
        const [mx, mz] = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2];
        const long = Math.hypot(dx, dz) || 1;
        // As seen from the camera it is an upright strip.
        const t = onto({ x: mx, z: mz, nx: dx / long, nz: dz / long }, 0.45, a[1], b[1]);
        const end = rig.climb.ends[0] && !at.inside ? 0 : 1;
        if (t !== null && (end === 0 || (at.inside && floor === rig.climb.ends[1]?.inside?.floor))) take({ is: 'rig', rig, end }, t);
      }
      if (at.inside && floor !== null) {
        const live = liveAt(at.inside.building, floor);
        for (const pane of live?.panes ?? NONE) {
          const t = onto(pane, Math.max(pane.left, pane.right, pane.width / 2), pane.sill, Math.min(pane.head, topOf(pane)));
          if (t !== null) take({ is: 'pane', pane, within: true }, t);
        }
        for (const gap of live ? balconies(live) : NONE) {
          const t = onto(gap, gap.width / 2 + 0.3, gap.sill - 0.25, Math.min(gap.sill + 0.9, Math.max(topOf(gap), gap.sill + 0.1)));
          if (t !== null) take({ is: 'balcony', gap }, t);
        }
      } else if (!at.inside && at.level === 0 && !at.air) {
        for (const f of insides.floors()) if (f.floor === 0) for (const pane of f.panes) {
          // From further off a tap on a house means its door, but for what stands open.
          if (dx * pane.nx + dz * pane.nz >= 0 || (Math.hypot(pane.x - at.x, pane.z - at.z) > (isOpen(pane) ? 16 : 3.2))) continue;
          const t = onto(pane, Math.max(pane.left, pane.right, pane.width / 2), pane.sill, Math.min(pane.head, topOf(pane)));
          if (t !== null) take({ is: 'pane', pane, within: false }, t);
        }
      }
      return best;
    },
    pace(climb, up) {
      if (stuck()) return 0;
      const { gone = 0 } = walk().at().air?.climb ? (walk().at().air as { gone: number }) : {};
      // Before a pane that is shut they hold on.
      if (up && isBlocked(climb) && gone >= limitOf(climb) - 0.03) return 0;
      const { pace } = costOf(climb.kind, up, { load: load(), arms: armsOf(body().wounds) });
      return body().winded ? pace * 0.6 : pace;
    },
    falls,
    rigs: () => rigs,
    isPadded: (name) => padded.has(name),
    set(rig) {
      rigs.push(rig);
      changed();
    },
    pad(name) {
      padded.add(name);
      changed();
    },
    sills(building) {
      const live = insides.floors();
      // A car may have been left under a window since, or driven away from under it.
      if (crowdSills.states !== doors().version || crowdSills.ground !== outside.version || crowdSills.live !== live) crowdSills = { states: doors().version, ground: outside.version, live, by: new Map() };
      const own = crowdSills.by.get(building) ?? sillsOf(building);
      crowdSills.by.set(building, own);
      return own;
    },
    kept: (air) => ({ air: air ?? null, rigs, padded: [...padded], taken: [...taken] }),
  };
}

/** Heavy or fast enough that a person hangs from it. */
function isFast(piece: string): boolean {
  const { is, size: [wide, , high] } = pieceOf(piece);
  return ANCHORS.named.test(piece) || (ANCHORS.is as readonly string[]).includes(is) && wide >= 0.5 && high >= 0.3;
}
