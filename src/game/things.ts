import { searchSeconds } from '../content/loot/room.ts';
import { pieceOf } from '../content/furniture.ts';
import { type Use, useOf } from '../content/uses.ts';
import { contains } from '../core/poly.ts';
import { freeIn } from '../sim/building/floorWalk.ts';
import type { Placed } from '../sim/building/fit.ts';
import type { Meant } from '../sim/building/pickInside.ts';
import { floorName } from '../sim/building/stored.ts';
import { FLOOR } from '../sim/city/mesh.ts';
import type { Roof } from '../sim/climb/climb.ts';
import type { Spot } from '../sim/city/levels.ts';
import type { Prop } from '../sim/city/props.ts';
import { isFree, type WalkMap } from '../sim/city/walk.ts';
import type { Look } from '../sim/person/look.ts';
import type { PlaceFile } from '../sim/place/shape.ts';
import { type Carry, felt, paceOf } from '../sim/things/carry.ts';
import { carContainers, type Container, containerOf, searchable, seatsOf, spotOf, STREET } from '../sim/things/contents.ts';
import { createMoves, type Ground, IN_REACH, type Moves, type Weather } from '../sim/things/moves.ts';
import { boxOfCar, intoBox, type Line, pileAt, pointedAt, type Shown } from '../sim/things/point.ts';
import { BODY, standAt } from '../sim/things/reach.ts';
import { regionOf } from '../content/regions.ts';
import { heightIn } from '../sim/building/house.ts';
import type { Fallen } from '../sim/outbreak/dead.ts';
import { pocketsOf } from '../sim/things/pockets.ts';
import { createStuff, type Kept, type Pile, type Stuff } from '../sim/things/stuff.ts';
import type { Insides } from './insides.ts';
import type { Walk } from './walker.ts';

/** What lies on the deck of a bridge is kept apart from what lies under it. */
export const DECK = 'deck';
/** The name of a roof, for what lies on it. */
export const roofName = ({ building, solid }: Pick<Roof, 'building' | 'solid'>, place: PlaceFile): string => `${place.buildings[building]?.id}:roof${solid}`;

/** Something to look into or to use, where one stands for it, and the middle of its top. */
export interface Found {
  /** What it is: a piece of furniture, or a `car`. */
  piece: string;
  /** None for what can only be used. */
  containers: Container[];
  /** What it is good for beside holding things, with the piece as it stands and what it is known by. */
  use: { use: Use; placed: Placed; place: string; key: string; base: number } | null;
  /** Whose pockets these are. */
  fallen?: Fallen;
  stand: Spot;
  face: { x: number; z: number };
  top: { x: number; y: number; z: number };
}

/** A car as it stands somewhere, with where it stood on the first morning: what is in it is known by that. */
export interface Parked {
  id?: string;
  x: number;
  z: number;
  turn: number;
  variant: number;
  home: { x: number; z: number };
  /** Litres on its seats and before them. */
  seats?: number;
}
export type CarPart = 'boot' | 'cabin';

/** Metres: so near to where one stands for it a search begins, and so far one may go from it before it is over. */
const [THERE, AWAY] = [0.6, 0.5];
/** As far as an arm goes in any case, when the way there ends sooner. */
const STRETCH = 1.9;
/** Metres around somebody in which a key finds the next thing to search. */
const AROUND = 2.4;
/** Metres from the feet of somebody who lies there to their chest. */
const CHEST = 1.15;

type State = { now: 'going'; found: Found } | { now: 'fetching'; pile: Pile; place: string } | { now: 'searching'; found: Found; share: number; seconds: number } | { now: 'open'; found: Found; at: { x: number; z: number } };

export interface Things {
  readonly moves: Moves;
  readonly stuff: Stuff;
  /** Something of the floor that is looked at, or a car, that a line from the eye meets. `meant` is what else it meets there. */
  pointed(line: Line, shown: Shown | null, floor: number | null, meant: { meant: Meant; t: number } | null): Found | Pile | null;
  /** The parked car that a line meets before it has gone so far. */
  carAt(line: Line, before: number): Found | null;
  /** Looks into a part of a car from where they are: from the seats, or beside it. */
  lookInto(car: Parked, part: CarPart): void;
  /** One of those who were put down, as something to go to. */
  onDead(fallen: Fallen): Found | null;
  /** What lies about at a spot of the ground outside. */
  pileOutside(spot: Pick<Spot, 'x' | 'z' | 'level'>): Pile | null;
  /** Goes there and looks into it, or picks it up. */
  go(to: Found | Pile, run: boolean): void;
  /** The nearest thing around them that can be searched or picked up. Nothing when there is none. */
  nearest(): Found | Pile | null;
  /** Stands before the nearest piece of a kind, or a car, with it searched and open: for stills. Null when there is none. */
  settle(piece: string, /** Only stands before it. */ shut?: boolean): Found | null;
  /** Every piece of the floor they are on that can be searched. */
  holders(): Placed[];
  /** The piece that stands at a spot of that floor, as something to go to. */
  holderAt(x: number, z: number): Found | null;
  /** The nearest thing around them that can be used: a bed, a seat, a tap, a stove. */
  /** With `anywhere` in any room of the floor. */
  nearestUse(within?: number, does?: Use['does'], anywhere?: boolean): Found | null;
  /** Lets go of whatever they were about to do. */
  stop(): void;
  /** One frame, after the person has walked. */
  step(dt: number): void;
  /** How far the search is, and of what, or null when they search nothing. */
  search(): { share: number; top: Found['top'] } | null;
  /** What stands open before them. */
  open(): Found | null;
  /** The floor they are on, for what lies there. */
  ground(): Ground;
  burden(): ReturnType<typeof paceOf>;
  kept(): Kept & { carry: Carry };
}

export interface ThingsDeps {
  place: PlaceFile;
  seed: number;
  outside: WalkMap;
  props: readonly Prop[];
  /** The cars out of doors where they stand now. Without it those of the street, where they were parked. */
  parked?: () => readonly Parked[];
  insides: Insides;
  walk: () => Walk;
  floorOf(s: Spot): number | null;
  /** The ground beside the door of what they sit in: what falls out of their hands lies there. Null for whoever is on their feet. */
  beside?: () => Spot | null;
  start: { carry: Carry; look: Look; kept?: Kept | undefined };
  /** Those who were put down, wherever they lie. */
  dead?: () => readonly Fallen[];
  /** Whether something that holds things is locked. */
  isLocked?: (found: Found) => boolean;
  /** What a search takes longer by: the dark, tiredness, and wounds with step 4. */
  hindered?: () => number;
  /** What time it is, for what grows old. */
  ages?: () => Weather;
  on: {
    /** They stand before something that can be used. */
    used?(found: Found): void;
    /** They stand before something that is locked. */
    locked?(found: Found): void;
    /** The way there does not exist. */
    short(): void;
    /** So many of a pile were picked up, and so many stayed because there is no room for them. */
    picked(pile: Pile, taken: number): void;
    /** Something stands open before them now, or nothing any more. */
    opened(found: Found | null): void;
    /** What they wear or carry has changed how they look. */
    looks(look: Look): void;
  };
}

/** The person among things: finds what is meant, goes there, searches it, and says what then stands open. */
export function createThings({ place, seed, outside, props, parked, insides, walk, floorOf, beside = () => null, start, dead = () => [], isLocked = () => false, hindered = () => 1, ages, on }: ThingsDeps): Things {
  const stuff = createStuff(seed, start.kept);
  const street: readonly Parked[] = parked ? [] : props.filter((p) => p.kind === 'car' || p.kind === 'taxi').map((p) => ({ ...p, home: p }));
  const cars = (): readonly Parked[] => parked?.() ?? street;
  let state: State | null = null;

  const mapHere = (s: Spot): WalkMap | null => (s.air ? (s.air.roof ? (insides.roof?.(s.air.roof) ?? null) : null) : s.inside ? (insides.house(s.inside.building)?.mapOf(s.inside) ?? null) : outside);
  const ground = (): Ground => {
    const at = beside() ?? walk().at();
    const house = at.inside && insides.house(at.inside.building);
    const floor = floorOf(at);
    let { x, z } = at;
    let map = mapHere(at);
    if (house && floor !== null && at.inside?.stair) {
      // Nothing lies on steps: it goes to the floor that they lead to.
      const plan = house.known(floor);
      map = house.mapOf({ building: at.inside.building, floor, stair: null });
      if (plan && map) ({ x, z } = freeIn(plan, map, at));
    }
    const level = at.inside ? 0 : at.level;
    const free = (px: number, pz: number): boolean => {
      if (!map) return true;
      // Not through a wall, and not under a cupboard.
      const steps = Math.ceil(Math.hypot(px - x, pz - z) / 0.12);
      for (let i = 1; i <= steps; i++) if (!isFree(map, x + ((px - x) * i) / steps, z + ((pz - z) * i) / steps, 0.04, level)) return false;
      return true;
    };
    if (at.air?.roof) return { place: roofName(at.air.roof, place), x, z, free, open: true };
    return { place: house && floor !== null ? floorName(house.frame.id, floor) : level === 1 ? DECK : STREET, x, z, free, open: !house };
  };

  const moves = createMoves(stuff, start, ground, ages);
  let burden = paceOf(felt(moves.carry));
  let drawn = JSON.stringify(moves.look);
  moves.onChange(() => {
    burden = paceOf(felt(moves.carry));
    const next = JSON.stringify(moves.look);
    if (next === drawn) return;
    drawn = next;
    on.looks(moves.look);
  });

  const pieceFound = (p: Placed, building: number, floor: number): Found | null => {
    const house = insides.house(building);
    const [plan, map, storey] = [house?.known(floor), house?.mapOf({ building, floor, stair: null }), house?.storey(floor)];
    if (!house || !plan || !map || !storey) return null;
    const [container, use] = [containerOf(p, plan, house.frame, seed), useOf(p.piece)];
    const at = (container || use) && standAt(p, plan, map, walk().at());
    if (!at) return null;
    const off = Math.hypot(p.x - at.x, p.z - at.z) || 1;
    return {
      piece: p.piece,
      containers: container ? [container] : [],
      use: use && { use, placed: p, place: floorName(house.frame.id, floor), key: `${p.piece}@${spotOf(p)}`, base: storey.base + FLOOR },
      stand: { ...at, level: 0, inside: { building, floor, stair: null } },
      face: { x: (p.x - at.x) / off, z: (p.z - at.z) / off },
      top: { x: p.x, y: storey.base + FLOOR + Math.min(2.1, p.y + pieceOf(p.piece).size[2]), z: p.z },
    };
  };
  const partsOf = (car: Parked): Container[] => [...carContainers({ x: car.home.x, z: car.home.z, variant: car.variant, ...(car.id ? { id: car.id } : {}) }, place), ...(car.seats ? [seatsOf(car.home, car.seats, place)] : [])];
  const carFound = (car: Parked, near: { x: number; z: number }): Found | null => {
    const b = boxOfCar(car);
    const [c, s] = [Math.cos(b.turn), Math.sin(b.turn)];
    let [best, least]: [{ x: number; z: number } | null, number] = [null, Infinity];
    // Behind it, and beside its doors.
    for (const off of [0.42, 0.7]) for (const [u, v] of [[-b.halfDeep - off, 0], [-b.halfDeep - off, 0.6], [-b.halfDeep - off, -0.6], [0.4, b.halfWide + off], [0.4, -b.halfWide - off], [-1.2, b.halfWide + off], [-1.2, -b.halfWide - off], [b.halfDeep + off, 0]] as const) {
      const at = { x: b.x + c * u - s * v, z: b.z + s * u + c * v };
      const far = Math.hypot(at.x - near.x, at.z - near.z) + off + (u > 0.5 ? 2 : 0);
      if (far < least && isFree(outside, at.x, at.z, BODY)) [best, least] = [at, far];
    }
    if (!best) return null;
    const off = Math.hypot(b.x - best.x, b.z - best.z) || 1;
    return { piece: 'car', containers: partsOf(car), use: null, stand: { ...best, level: 0 }, face: { x: (b.x - best.x) / off, z: (b.z - best.z) / off }, top: { x: b.x, y: b.top, z: b.z } };
  };
  const region = regionOf(place.centre);
  const deadFound = (f: Fallen): Found => {
    const at = walk().at();
    // On their knees beside the chest, on the side that they come from, or as near as there is room.
    const [cx, cz] = [f.at.x + f.hx * CHEST, f.at.z + f.hz * CHEST];
    const map = mapHere(f.at);
    const side = (at.x - cx) * -f.hz + (at.z - cz) * f.hx < 0 ? -1 : 1;
    const spots = [[0.5 * side, 0], [-0.5 * side, 0], [0.55 * side, -0.5], [-0.55 * side, -0.5]].map(([a, u]) => ({ x: cx - f.hz * (a as number) + f.hx * (u as number), z: cz + f.hx * (a as number) + f.hz * (u as number) }));
    const spot = (f.at.inside?.stair ? undefined : spots.find((s) => map && isFree(map, s.x, s.z, BODY, f.at.level))) ?? { x: f.at.x, z: f.at.z };
    const off = Math.hypot(cx - spot.x, cz - spot.z) || 1;
    return { piece: 'pockets', containers: [pocketsOf(f, region, place.buildings)], use: null, fallen: f, stand: { ...f.at, ...spot }, face: { x: (cx - spot.x) / off, z: (cz - spot.z) / off }, top: { x: cx, y: heightIn(insides, f.at) + 0.5, z: cz } };
  };
  /** A list of piles is remembered by where it is, so that one is found again after others have changed. */
  const lyingAt = (name: string): readonly Pile[] => stuff.lying(name);

  const near = (a: { x: number; z: number }, b: { x: number; z: number }, within: number): boolean => Math.hypot(a.x - b.x, a.z - b.z) <= within;
  const begin = (found: Found): void => {
    if (found.containers.length === 0) {
      state = null;
      return void on.used?.(found);
    }
    if (isLocked(found)) {
      state = null;
      return void on.locked?.(found);
    }
    // What was looked into once stands open at once.
    const seconds = found.containers.every((c) => stuff.isOpen(c)) ? 0 : hindered() * searchSeconds(found.containers.reduce((sum, c) => sum + c.litres, 0));
    state = { now: 'searching', found, share: 0, seconds };
  };
  const shut = (): void => {
    const was = state;
    state = null;
    if (was?.now !== 'open') return;
    moves.face([]);
    on.opened(null);
  };

  const holders = (): Placed[] => {
    const at = walk().at();
    const floor = floorOf(at);
    return at.inside && floor !== null ? (insides.house(at.inside.building)?.things(floor) ?? []).filter((p) => searchable(p.piece)) : [];
  };

  return {
    moves,
    stuff,
    holders,
    holderAt(x, z) {
      const at = walk().at();
      const floor = floorOf(at);
      const p = holders().find((o) => Math.hypot(o.x - x, o.z - z) < 0.01);
      return p && at.inside && floor !== null ? pieceFound(p, at.inside.building, floor) : null;
    },
    pointed(line, shown, floor, along) {
      const at = walk().at();
      const house = at.inside && insides.house(at.inside.building);
      if (!at.inside || !house || floor === null) return null;
      const { building } = at.inside;
      const live = insides.floors().find((f) => f.building === building && f.floor === floor);
      if (!live) return null;
      const things = house.things(floor);
      const hit = pointedAt(things, live.mesh.walls, live.base + FLOOR, line, shown ?? undefined);
      if (hit && (!along || along.meant.kind === 'floor' || hit.t < along.t)) {
        const found = pieceFound(things[hit.at] as Placed, building, floor);
        if (found) return found;
      }
      // Only what nobody can search is used by a tap: with a chair before a cupboard the cupboard is meant.
      const used = hit ? null : pointedAt(things, live.mesh.walls, live.base + FLOOR, line, shown ?? undefined, (p) => useOf(p) !== null);
      if (used && (!along || along.meant.kind === 'floor' || used.t < along.t)) {
        const found = pieceFound(things[used.at] as Placed, building, floor);
        if (found) return found;
      }
      return along?.meant.kind === 'floor' ? pileAt(lyingAt(floorName(house.frame.id, floor)), along.meant) : null;
    },
    carAt(line, before) {
      let [best, least]: [Parked | null, number] = [null, before + 1e-6];
      for (const car of cars()) {
        const t = intoBox(line, boxOfCar(car));
        if (t !== null && t < least) [best, least] = [car, t];
      }
      return best && carFound(best, walk().at());
    },
    lookInto(car, part) {
      shut();
      const at = walk().at();
      const b = boxOfCar(car);
      const containers = partsOf(car).filter((c) => (c.piece === 'boot') === (part === 'boot'));
      begin({ piece: part === 'boot' ? 'boot' : 'seats', containers, use: null, stand: at, face: walk().heading(), top: { x: b.x, y: b.top, z: b.z } });
    },
    onDead: deadFound,
    pileOutside: (spot) => pileAt(lyingAt(spot.level === 1 ? DECK : STREET), spot, 0.45),
    go(to, run) {
      shut();
      const at = walk().at();
      if ('containers' in to) {
        if (near(at, to.stand, 0.12) && (at.inside?.building ?? null) === (to.stand.inside?.building ?? null) && !at.inside?.stair) {
          walk().put(at);
          return begin(to);
        }
        walk().send(to.stand, { run, face: to.face, found: ({ reached }) => void (!reached && on.short()) });
        state = { now: 'going', found: to };
        return;
      }
      const { place: name } = ground();
      if (!near(at, to, IN_REACH * 0.6)) walk().send({ x: to.x, z: to.z, level: at.inside ? 0 : at.level, ...(at.inside ? { inside: { building: at.inside.building, floor: floorOf(at) ?? at.inside.floor, stair: null } } : {}) }, { run });
      state = { now: 'fetching', pile: to, place: name };
    },
    nearest() {
      const at = walk().at();
      const house = at.inside && insides.house(at.inside.building);
      const floor = floorOf(at);
      const piles = [...lyingAt(ground().place)].map((p) => ({ p, far: Math.hypot(p.x - at.x, p.z - at.z) })).filter((o) => o.far < 1.2);
      let [best, least]: [Found | Pile | null, number] = [null, AROUND];
      if (at.inside && house && floor !== null && !at.inside.stair) {
        const plan = house.known(floor);
        const room = plan?.rooms.find((r) => contains([r.ring, ...r.holes], at.x, at.z))?.id;
        for (const p of house.things(floor)) {
          const [w, d] = pieceOf(p.piece).size;
          // From its side, not from its middle, and what they look at rather than what is behind them.
          const far = Math.hypot(p.x - at.x, p.z - at.z);
          const facing = far < 1e-6 ? 0 : ((p.x - at.x) * walk().heading().x + (p.z - at.z) * walk().heading().z) / far;
          const worth = far - Math.min(w, d) / 2 - facing * 0.5 + (stuffIsOpen(p, at.inside.building, floor) ? 0.8 : 0);
          if (p.room !== room || worth >= least) continue;
          const found = pieceFound(p, at.inside.building, floor);
          if (found) [best, least] = [found, worth];
        }
      } else if (!at.inside && at.level === 0 && !at.air) for (const car of cars()) {
        const far = Math.hypot(car.x - at.x, car.z - at.z) - 1.6;
        const found = far < least ? carFound(car, at) : null;
        if (found) [best, least] = [found, far];
      }
      for (const f of dead()) {
        if ((f.at.inside?.building ?? null) !== (at.inside?.building ?? null) || (f.at.inside?.floor ?? 0) !== (at.inside?.floor ?? 0) || f.at.level !== at.level) continue;
        const far = Math.hypot(f.at.x + f.hx * CHEST - at.x, f.at.z + f.hz * CHEST - at.z);
        if (far > AROUND) continue;
        const found = deadFound(f);
        // Whom they have searched comes after everything else.
        const worth = far + (found.containers.every((c) => stuff.isOpen(c)) ? 1.6 : -0.9);
        if (worth < least) [best, least] = [found, worth];
      }
      for (const { p, far } of piles) if (far < least) [best, least] = [p, far];
      return best;
    },
    nearestUse(within = AROUND, does, anywhere = false) {
      const at = walk().at();
      const house = at.inside && insides.house(at.inside.building);
      const floor = floorOf(at);
      if (!at.inside || !house || floor === null || at.inside.stair) return null;
      const room = house.known(floor)?.rooms.find((r) => contains([r.ring, ...r.holes], at.x, at.z))?.id;
      const near = house.things(floor).flatMap((p) => {
        const use = anywhere || p.room === room ? useOf(p.piece) : null;
        const far = Math.hypot(p.x - at.x, p.z - at.z) - Math.min(...pieceOf(p.piece).size.slice(0, 2)) / 2;
        return use && far < within && (!does || use.does === does) ? [{ p, far: far + (use.does === 'sit' ? 0.4 : use.does === 'water' && use.dirty ? 1 : 0) }] : [];
      }).sort((a, b) => a.far - b.far);
      for (const { p } of near) {
        const found = pieceFound(p, at.inside.building, floor);
        if (found) return found;
      }
      return null;
    },
    settle(piece, isShut = false) {
      const at = walk().at();
      const floor = floorOf(at);
      const by = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z);
      const pieces = at.inside && floor !== null ? (insides.house(at.inside.building)?.things(floor) ?? []).filter((p) => p.piece === piece).sort(by) : [];
      const [car] = piece === 'car' ? [...cars()].sort(by) : [];
      const found = car ? carFound(car, at) : at.inside && floor !== null && pieces[0] ? pieceFound(pieces[0], at.inside.building, floor) : null;
      if (!found) return null;
      walk().put(found.stand);
      if (isShut) return found;
      state = { now: 'open', found, at: found.stand };
      moves.face(found.containers);
      return found;
    },
    stop: shut,
    step(dt) {
      if (!state) return;
      const at = walk().at();
      if (state.now === 'fetching') {
        const { pile, place: name } = state;
        if (near(at, pile, IN_REACH * 0.6)) {
          walk().put(at);
          state = null;
          moves.face([]);
          // They may lie differently by now.
          const n = moves.inSource(0).findIndex((s) => (s as Pile).x === pile.x && (s as Pile).z === pile.z && s.id === pile.id);
          if (n >= 0 && ground().place === name) on.picked(pile, moves.take(0, n, Infinity));
        } else if (!walk().busy()) state = null;
      } else if (state.now === 'going') {
        if (walk().busy()) return;
        const { found } = state;
        const same = (at.inside?.building ?? null) === (found.stand.inside?.building ?? null) && (at.inside?.floor ?? 0) === (found.stand.inside?.floor ?? 0);
        state = null;
        if (same && (near(at, found.stand, THERE) || near(at, found.top, STRETCH))) begin(found);
      } else if (state.now === 'searching') {
        if (walk().busy() || walk().speed() > 0.05) return void (state = null);
        state.share = state.seconds === 0 ? 1 : Math.min(1, state.share + dt / state.seconds);
        if (state.share < 1) return;
        const { found } = state;
        state = { now: 'open', found, at: { x: at.x, z: at.z } };
        moves.face(found.containers);
        // From here on they are known as opened.
        found.containers.forEach((_, i) => moves.inSource(i));
        on.opened(found);
      } else if (!near(at, state.at, AWAY)) shut();
    },
    search: () => (state?.now === 'searching' && state.seconds > 0 ? { share: state.share, top: state.found.top } : null),
    open: () => (state?.now === 'open' ? state.found : null),
    ground,
    burden: () => burden,
    kept: () => ({ ...stuff.kept(), carry: moves.carry }),
  };

  function stuffIsOpen(p: Placed, building: number, floor: number): boolean {
    const house = insides.house(building);
    const plan = house?.known(floor);
    const c = house && plan ? containerOf(p, plan, house.frame, seed) : null;
    return c !== null && stuff.isOpen(c);
  }
}
