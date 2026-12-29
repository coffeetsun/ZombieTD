import type { Steps } from '../core/steps.ts';
import { type Door, ownGround } from '../sim/building/doors.ts';
import { type Frame, frameSteps } from '../sim/building/frame.ts';
import { packFloor, floorName, storedCores, unpackFloor } from '../sim/building/stored.ts';
import type { Save } from '../sim/save/shape.ts';
import { House, type Seen, type Ways, type WellAt } from '../sim/building/house.ts';
import { at as inCore, type Core, isWell, longOf } from '../sim/building/cores.ts';
import { boardingOf, platformAt } from '../sim/city/boarding.ts';
import type { Train } from '../sim/city/trains.ts';
import { isLarge } from '../sim/building/halls.ts';
import { type InsideMesh, insideSteps, type Part } from '../sim/building/insideMesh.ts';
import { stairsMesh } from '../sim/building/stairsMesh.ts';
import type { Placed } from '../sim/building/furnish.ts';
import { litOf } from '../sim/building/lamps.ts';
import { type Pools, poolsOf } from '../sim/building/pools.ts';
import { type RoomMap, roomMapSteps } from '../sim/building/roomLight.ts';
import { RAMP_FLOOR } from '../sim/building/ramp.ts';
import { type Sunspots, sunspotSteps } from '../sim/building/sunspots.ts';
import { lockUp } from '../sim/building/locks.ts';
import { doorsOf, type HungDoor, QUIET, type Stories } from '../sim/building/shutting.ts';
import { hungOn } from '../sim/building/trainDoors.ts';
import { windowsOf } from '../sim/building/windows.ts';
import { type PaneDoor, windowsFound } from '../sim/climb/windows.ts';
import type { FloorPlan } from '../sim/building/plan.ts';
import type { Storey } from '../sim/building/storeys.ts';
import type { Spot } from '../sim/city/levels.ts';
import type { WalkMap } from '../sim/city/walk.ts';
import type { Building, PlaceFile } from '../sim/place/shape.ts';

/** Metres from a door: this near the building's frame is worked out, this near its ground floor is there, and further than this all of it is dropped. */
const [FRAME, GROUND, GONE] = [30, 9, 40];
/** The same for a block that stands open: one sees under it from down the street. */
const [OPEN_FRAME, OPEN_GROUND, OPEN_GONE] = [70, 48, 80];
/** Metres along a platform within which its stairs are looked for. */
const ALONG = 260;
/** Milliseconds of a frame that making insides may take. */
const BUDGET = 4;
/** The same for somebody within so many metres of a door. */
const [HURRY, AT_DOOR] = [8, 6];
/** And for somebody right before a door with nothing behind it yet, or on a floor that is not there yet: they are waiting. */
const [WAITED_FOR, BEFORE_DOOR] = [12, 2.5];
/** Metres around the person that are furnished before anything else is made, and as far as rooms are furnished behind the doors of a street. */
const [ABOUT, BEHIND_DOORS] = [22, 26];
/** The most ground floors that are there while somebody walks along a street. */
const MOST_GROUNDS = 3;
/** And of open ones besides. */
const MOST_OPEN = 4;

/** A floor that can be drawn. */
export interface LiveFloor {
  building: number;
  floor: number;
  /** Feet of the floor and of the one above, in metres. */
  base: number;
  top: number;
  mesh: InsideMesh;
  /** The stairs from this floor up, and what stands around the holes in it. */
  stairs: Part | null;
  cores: readonly Core[];
  /** What stands in its rooms, and when the lamps of each room are lit. While a large floor is furnished the list grows at its end. */
  things: readonly Placed[];
  lamps: readonly number[];
  /** Where the lamps of its large halls shine. */
  pools: Pools | null;
  /** The floor behind its windows, for the sun. */
  sunspots: Sunspots | null;
  /** Which room each spot of it is in. */
  rooms: RoomMap | null;
  frame: Frame;
  /** The doors on it that can be shut. */
  doors: readonly HungDoor[];
  /** Its windows, and how each was found. */
  panes: readonly PaneDoor[];
  /** What lies about on it since it began. */
  left: readonly Placed[];
  /** What had happened there when it was made. */
  stories: Stories;
}

/** The floors that are there when this one is looked at: it, the one above and the one below. */
export const floorsAround = (frame: Frame, floor: number): number[] => [floor, floor + 1, floor - 1].filter((f) => frame.storeys.some((s) => s.floor === f));

export interface Insides extends Ways {
  readonly tried: Set<string>;
  /** Somebody stands before a wall of this building, far from its doors: its ground floor is wanted as well. Null for none. */
  ask(building: number | null): void;
  /** Somebody drives toward the ramp of this building: the deck below it is made while they are still on their way, or its gate would be shut to them. Null for none. */
  drivesTo(building: number | null): void;
  /** One frame: makes what is needed soon, a little at a time, and lets go of what is far. */
  update(at: Spot): void;
  /** Makes everything that is needed here at once: for stills, and when a save is opened. */
  settle(at: Spot): void;
  /** Lets go of every floor that is there, so that doors are found again as things stand now. */
  forget(): void;
  /** Every floor that is there just now. */
  floors(): readonly LiveFloor[];
  /** Those of them that somebody there may see something of: the hall under a platform only through the holes of its stairs, so only near one. */
  seenFrom(at: Spot): readonly LiveFloor[];
  /** Every floor that somebody has stepped onto, for the save. */
  visited(): Visited;
  /** Whether a building stands open at street level. */
  isOpen(building: number): boolean;
  /** How many those are. */
  steppedOn(): number;
}

/** What happened to buildings since the morning it began, and whether doors slide by themselves: how doors are found follows from it. */
export interface Meanwhile {
  stories(plan: FloorPlan, frame: Frame): Stories;
  power(): boolean;
  /** The minute of the first day by which its doors were locked or not, and whether all of them are found open, because somebody was in it before there were locks. Null where nothing happens. */
  locks?(frame: Frame): { minute: number; none: boolean } | null;
  /** What lies on a floor because of it. */
  left(plan: FloorPlan, frame: Frame, map: WalkMap, stories: Stories): readonly Placed[];
}
const NOTHING: Meanwhile = { stories: () => QUIET, power: () => true, left: () => [] };

/** What the save keeps of insides. */
export type Visited = Pick<Save, 'floors' | 'stairs'>;

/** A building, one floor of it, or what is still empty of a floor within so many metres. */
interface Need {
  building: number;
  floor: number | null;
  within?: number;
}
const WHOLE = 1e9;

type Parts = Pick<LiveFloor, 'mesh' | 'lamps' | 'pools' | 'rooms' | 'sunspots'>;
/** Houses, and what was made of their floors, that are not let go of. */
export interface Made {
  houses: Map<number, House>;
  parts: WeakMap<FloorPlan, Parts>;
}

interface Held {
  house: House;
  live: Map<number, LiveFloor>;
}

/** Keeps the insides that are near, and only those. */
export function createInsides(place: PlaceFile, outside: WalkMap, doors: readonly Door[], seed: number, before: Visited = { floors: {}, stairs: {} }, now: () => number = () => performance.now(), meanwhile: Meanwhile = NOTHING, trains?: () => readonly Train[], /** Keeps all that was made: for whoever lives weeks with no screen, where the time to make it again counts and its room does not. */ made?: Made): Insides {
  const held = new Map<number, Held | null>();
  const visited: Visited = { floors: { ...before.floors }, stairs: { ...before.stairs } };
  let steppedOn = Object.keys(visited.floors).length;
  const seenOf = (building: number): Seen => (id, floor) => {
    const stored = visited.floors[floorName(id, floor)];
    return stored ? unpackFloor(stored, building, floor) : null;
  };
  /** Keeps the floor that somebody stands on, the first time. */
  const visit = ({ inside }: Spot): void => {
    if (!inside || inside.stair) return;
    const house = held.get(inside.building)?.house;
    const plan = house?.known(inside.floor);
    if (!house || !plan) return;
    const name = floorName(house.frame.id, inside.floor);
    if (visited.floors[name]) return;
    visited.floors[name] = packFloor(plan);
    steppedOn++;
    visited.stairs[house.frame.id] ??= storedCores(house.frame.cores);
  };
  const CELL = 40;
  const cells = Map.groupBy(doors, (d) => `${Math.floor(d.x / CELL)},${Math.floor(d.z / CELL)}`);
  /** What blocks that stand open cover of the ground, with the box around each. */
  const open = [...new Set(doors.flatMap((d) => (d.kind === 'open' ? [d.building] : [])))].map((building) => ({ building, covers: ownGround(place.buildings[building] as Building) }));
  const near = (x: number, z: number, within: number): { door: Door; off: number }[] => {
    const out: { door: Door; off: number }[] = [];
    for (let cx = Math.floor((x - within) / CELL); cx <= Math.floor((x + within) / CELL); cx++) {
      for (let cz = Math.floor((z - within) / CELL); cz <= Math.floor((z + within) / CELL); cz++) {
        for (const door of cells.get(`${cx},${cz}`) ?? []) {
          const off = Math.hypot(door.x - x, door.z - z);
          if (off <= within) out.push({ door, off });
        }
      }
    }
    return out.sort((a, b) => a.off - b.off);
  };

  /** The heads of the stairs that lead up to platforms, with the floor that each begins on. */
  const heads = boardingOf(place).wells.map(({ building, platform, core }) => {
    const [x, z] = inCore(core, longOf(core) - core.land / 2, 0);
    return { building, platform, x, z, floor: core.from };
  });
  const headsNear = (x: number, z: number, within: number): (WellAt & { off: number })[] => heads.map((h) => ({ ...h, off: Math.hypot(h.x - x, h.z - z) })).filter((h) => h.off <= within).sort((a, b) => a.off - b.off);

  /** The heads of the stairs of the platform that somebody is on, or beside which their train stands, the nearest first. */
  const hallsBelow = ({ x, z }: { x: number; z: number }): readonly WellAt[] => {
    const on = platformAt(place, x, z, trains?.());
    return on === null ? headsNear(x, z, GROUND) : headsNear(x, z, ALONG).filter((h) => h.platform === on);
  };
  /** The floor that such a stair begins on, and the one of the street, from where others come in. */
  const hallFloors = ({ floor }: WellAt): number[] => (Math.abs(floor) === 1 ? [floor, 0] : [floor]);

  function* houseSteps(building: number): Steps<House | null> {
    const known = held.get(building);
    if (known !== undefined) return known?.house ?? null;
    const frame = made?.houses.get(building)?.frame ?? (yield* frameSteps(place, building, seed, doors, visited.stairs[place.buildings[building]?.id ?? '']));
    // Somebody else may have made it meanwhile.
    const by = held.get(building);
    if (by !== undefined) return by?.house ?? null;
    const house = frame && (made?.houses.get(building) ?? new House(frame, seed, seenOf(building)));
    if (house) made?.houses.set(building, house);
    held.set(building, house && { house, live: new Map() });
    return held.get(building)?.house ?? null;
  }

  function* floorSteps(building: number, floor: number, at: Spot): Steps<void> {
    yield* houseSteps(building);
    const h = held.get(building);
    if (!h || h.live.has(floor)) return;
    const plan = yield* h.house.floorSteps(floor, at);
    const storey = h.house.storey(floor);
    if (!plan || !storey) return;
    const kind = place.buildings[building]?.kind ?? 'misc';
    const parts = made?.parts.get(plan) ?? (yield* partsOf(h.house, plan, storey, kind, floor));
    made?.parts.set(plan, parts);
    const { mesh, lamps, pools, rooms, sunspots } = parts;
    yield { done: 0, total: 1 };
    const stories = meanwhile.stories(plan, h.house.frame);
    const hung = [...doorsOf(plan, h.house.frame, seed, mesh.hung, stories, meanwhile.power()), ...h.house.trainsOn(floor).flatMap((t) => hungOn(t, stories.building))];
    const locks = meanwhile.locks?.(h.house.frame) ?? null;
    if (locks) lockUp(hung, plan, h.house.frame, seed, stories, locks.minute, locks.none);
    yield { done: 0, total: 1 };
    const panes = windowsFound(plan, h.house.frame, seed, stories, locks?.none ?? true);
    const map = h.house.mapOf({ building, floor, stair: null });
    const left = map ? meanwhile.left(plan, h.house.frame, map, stories) : [];
    // While this waited somebody went away, and the plan was let go of. It begins again.
    if (h.house.known(floor) !== plan) return;
    h.live.set(floor, { building, floor, base: storey.base, top: storey.base + storey.height, mesh, stairs: stairsMesh(h.house.frame, storey), cores: h.house.frame.cores, things: h.house.things(floor), lamps, pools, sunspots, rooms, frame: h.house.frame, doors: hung, panes, left, stories });
    list = null;
  }

  /** What follows from its plan alone. */
  function* partsOf(house: House, plan: FloorPlan, storey: Storey, kind: Building['kind'], floor: number): Steps<Parts> {
    // Doors are hung by what stands beside them. On a large floor nothing comes into their way: see `Fit`.
    const mesh = yield* insideSteps(plan, house.frame, storey, kind, seed, isLarge(plan) ? [] : house.things(floor));
    const lamps = litOf(plan, house.frame, seed);
    const pools = yield* poolsOf(plan, lamps);
    const rooms = yield* roomMapSteps(plan);
    const sunspots = floor < 0 ? null : yield* sunspotSteps(place, house.frame, plan, windowsOf(house.frame, plan));
    return { mesh, lamps, pools, rooms, sunspots };
  }

  /** One room more of a floor that is there. */
  function* fillSteps(building: number, floor: number, at: Spot): Steps<void> {
    const h = held.get(building);
    if (!h) return;
    yield* h.house.moreSteps(floor, at);
    // What shut a way was taken out at the end: it is another floor then to whoever draws it.
    const live = h.live.get(floor);
    if (!live || live.things === h.house.things(floor) || h.house.known(floor) !== live.mesh.plan) return;
    h.live.set(floor, { ...live, things: h.house.things(floor) });
    list = null;
  }

  /** Work that has begun, by the building and the floor. The most urgent goes on first, and the others wait where they are. */
  const begun = new Map<string, { building: number; steps: Steps<unknown> }>();
  let list: LiveFloor[] | null = null;

  /** Whether somebody stands under a block that is open: they see out of it on every side, and under those beside it. */
  const isUnder = ({ inside }: Spot): boolean => inside != null && inside.floor === 0 && !inside.stair && open.some((o) => o.building === inside.building);
  /** The nearest open blocks around a spot. */
  const openAround = (at: Spot): number[] => [...new Set(near(at.x, at.z, OPEN_GROUND).flatMap(({ door }) => (door.kind === 'open' ? [door.building] : [])))].slice(0, MOST_OPEN);
  /** What is needed at a spot, the most urgent first: a whole building, one floor of it, or the rooms of one that are so near. */
  const wanted = (at: Spot): Need[] => {
    // Whoever is on a wall is about to come in where it leads.
    const over = at.inside ? undefined : leadsTo(at);
    if (over) return [over, { ...over, within: ABOUT }, ...onFoot(at)];
    return onFoot(at);
  };
  const leadsTo = ({ air }: Spot): { building: number; floor: number } | undefined => air?.climb?.ends.flatMap((e) => (e?.inside ? [{ building: e.inside.building, floor: e.inside.floor }] : []))[0];
  let asked: number | null = null;
  let lane: number | null = null;
  const onFoot = (at: Spot): Need[] => {
    if (asked === null || at.inside || at.level !== 0) return usual(at);
    const own: Need = { building: asked, floor: 0 };
    return [own, { ...own, within: BEHIND_DOORS }, ...usual(at).filter((n) => n.building !== asked)];
  };
  const usual = (at: Spot): Need[] => {
    if (at.inside) {
      const { building } = at.inside;
      const house = held.get(building)?.house;
      if (!house) return [{ building, floor: at.inside.floor }];
      const [own, ...others] = floorsAround(house.frame, house.looksAt(at)).map((floor): Need => ({ building, floor }));
      if (!own) return [];
      const beside = isUnder(at) ? openAround(at).filter((b) => b !== building).map((b): Need => ({ building: b, floor: 0 })) : [];
      return [own, { ...own, within: ABOUT }, ...beside, ...beside.map((o) => ({ ...o, within: BEHIND_DOORS })), ...others, ...others.map((o) => ({ ...o, within: ABOUT })), ...[own, ...others].map((o) => ({ ...o, within: WHOLE }))];
    }
    if (at.level === 1) {
      // On a platform: the hall that its stairs lead down to.
      const down = headsNear(at.x, at.z, FRAME);
      const [hall] = hallsBelow(at);
      // It is there wherever on the platform somebody is, also when they came another way or opened the game here: whoever is after them comes through it.
      if (hall || down.length > 0) return [...(hall ? hallFloors(hall).flatMap((floor): Need[] => [{ building: hall.building, floor }, { building: hall.building, floor, within: BEHIND_DOORS }]) : []), ...[...new Set(down.map((h) => h.building))].map((building): Need => ({ building, floor: null }))];
    }
    const all = near(at.x, at.z, open.length > 0 ? OPEN_FRAME : FRAME);
    const close = all.filter((c) => c.off < FRAME || c.door.kind === 'open');
    const behind = [...new Set(close.filter((c) => c.door.kind !== 'open' && c.door.kind !== 'ramp' && c.off < GROUND).map((c) => c.door.building))].slice(0, MOST_GROUNDS);
    const grounds = [...new Set([...behind, ...openAround(at)])];
    const lanes = [...(lane === null ? [] : [lane]), ...close.filter((c) => c.door.kind === 'ramp' && c.off < GROUND).map((c) => c.door.building)].map((building): Need => ({ building, floor: RAMP_FLOOR })).slice(0, 1);
    return [...lanes, ...grounds.map((building): Need => ({ building, floor: 0 })), ...grounds.map((building): Need => ({ building, floor: 0, within: BEHIND_DOORS })), ...[...new Set(close.map((c) => c.door.building))].map((building): Need => ({ building, floor: null }))];
  };

  const drop = (at: Spot, needs: readonly Need[]): void => {
    const [close, about, halls] = [new Set<number>(), new Set<number>(), new Set<string>()];
    const under = isUnder(at);
    if (!at.inside || under) {
      for (const { door, off } of near(at.x, at.z, open.length > 0 ? OPEN_GONE : GONE)) {
        const isOpen = door.kind === 'open';
        if (under && !isOpen) continue;
        if (off < (isOpen ? OPEN_GONE : GONE)) about.add(door.building);
        if (off < (isOpen ? OPEN_GROUND : GROUND) + 3) close.add(door.building);
      }
    }
    if (!at.inside && at.level === 1) for (const h of [...headsNear(at.x, at.z, GONE), ...hallsBelow(at).slice(0, 1)]) {
      about.add(h.building);
      // The hall that somebody came up from stays while they are on its platform: whoever is after them comes the same way.
      close.add(h.building);
      for (const floor of hallFloors(h)) halls.add(`${h.building}/${floor}`);
    }
    for (const own of at.inside ? [] : [asked, lane]) if (own !== null) {
      about.add(own);
      close.add(own);
    }
    const over = leadsTo(at);
    if (over) {
      about.add(over.building);
      close.add(over.building);
      halls.add(`${over.building}/${over.floor}`);
    }
    for (const [name, { building }] of begun) if (at.inside?.building !== building && !about.has(building)) begun.delete(name);
    for (const [building, h] of held) {
      if (at.inside?.building === building) {
        const keep = needs.filter((n) => n.building === building).map((n) => n.floor as number);
        for (const f of h?.live.keys() ?? []) if (!keep.includes(f)) [list] = [null, h?.live.delete(f)];
        // The ground floor's map stays: its doors lead out.
        if (!made) h?.house.keep([...keep, 0, at.inside.floor, at.inside.floor + 1]);
        continue;
      }
      const wants = (floor: number): boolean => needs.some((n) => n.building === building && n.floor === floor);
      const ground = needs.some((n) => n.building === building && n.floor !== null);
      if (h && !ground && h.live.size > 0 && !close.has(building)) {
        h.live.clear();
        list = null;
      } else if (h) for (const f of h.live.keys()) if (f !== 0 && !wants(f) && !halls.has(`${building}/${f}`)) [list] = [null, h.live.delete(f)];
      if (!about.has(building)) {
        held.delete(building);
        list = null;
      }
    }
  };

  /** The most urgent of what is not there yet. */
  const missing = (at: Spot): Need | undefined =>
    wanted(at).find(({ building, floor, within }) => {
      const h = held.get(building);
      if (within !== undefined && floor !== null) return h?.live.has(floor) === true && h.house.emptyNear(floor, at) < within;
      return h === undefined || (h !== null && floor !== null && !h.live.has(floor));
    });

  const run = (at: Spot, until: () => boolean): void => {
    for (let next = missing(at); next; ) {
      const { building, floor, within } = next;
      const name = `${building}/${floor}${within === undefined ? '' : ' more'}`;
      const work = begun.get(name) ?? { building, steps: floor === null ? houseSteps(building) : within === undefined ? floorSteps(building, floor, at) : fillSteps(building, floor, at) };
      begun.set(name, work);
      if (work.steps.next().done) {
        begun.delete(name);
        next = missing(at);
      }
      if (until()) return;
    }
  };

  const all = (): readonly LiveFloor[] => (list ??= [...held.values()].flatMap((h) => [...(h?.live.values() ?? [])]));

  /** Whether somebody stands and waits for what is being made. */
  const waits = (at: Spot): boolean => {
    if (at.inside) {
      const h = held.get(at.inside.building);
      return h === undefined || (h !== null && !h.live.has(h.house.looksAt(at)));
    }
    const first = near(at.x, at.z, BEFORE_DOOR)[0]?.door;
    if (first === undefined) return false;
    const h = held.get(first.building);
    return h === undefined || (h !== null && !h.live.has(first.kind === 'ramp' ? RAMP_FLOOR : 0));
  };

  const update = (at: Spot, until: () => boolean): void => {
    drop(at, wanted(at));
    run(at, until);
    visit(at);
  };

  return {
    ask: (building) => void (asked = building),
    drivesTo: (building) => void (lane = building),
    outside,
    doors,
    tried: new Set<string>(),
    house: (building) => held.get(building)?.house,
    houseSteps,
    doorsNear: (x, z, within) => near(x, z, within).map((d) => d.door),
    isOpen: (building) => open.some((o) => o.building === building),
    under: (x, z) => open.find((o) => o.covers(x, z))?.building ?? null,
    wellsNear: headsNear,
    platformAt: (x, z) => platformAt(place, x, z, trains?.()),
    update(at) {
      const began = now();
      // Whoever stands at a door is about to go in.
      const most = waits(at) ? WAITED_FOR : at.inside || lane !== null || near(at.x, at.z, AT_DOOR).length > 0 ? HURRY : BUDGET;
      update(at, () => now() - began > most);
    },
    settle: (at) => {
      // Once for the house, and again for the floors that it turns out to have.
      for (let i = 0; i < 3; i++) update(at, () => false);
    },
    forget() {
      for (const h of held.values()) h?.live.clear();
      begun.clear();
      list = null;
    },
    visited: () => visited,
    steppedOn: () => steppedOn,
    seenFrom(at) {
      // From the street, and from a wall, nothing is seen of the floors over the first.
      if (!at.inside && at.level === 0) return at.air ? all().filter((f) => f.floor <= 0) : all();
      if (at.inside || at.level !== 1) return all();
      const near = headsNear(at.x, at.z, GROUND + 3);
      return all().filter((f) => !f.cores.some(isWell) || near.some((h) => h.building === f.building && h.floor === f.floor));
    },
    floors: all,
  };
}
