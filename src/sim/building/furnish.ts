import { type Is, type Piece, type PieceId, pieceOf, stops } from '../../content/furniture.ts';
import { DESK_LIGHT, DESKS, firmOfRoom } from '../../content/firms.ts';
import { ABOUT, type At, EXTRAS, type Group, HOTEL_FULL, KITCHENS_IN, NEEDS, MALL_FULL, OFFICE_FULL, PUBLIC_FULL, ON_TOP, ON_WALLS, ON_WORKTOPS, type Part, type Pattern, PATTERNS, type Role, type Rows, SCHOOL_FULL, SMALL_FULL, STOCK_OF, TERMINAL_FULL, TIGHT, WORKS_FULL, ZONES } from '../../content/patterns.ts';
import { COMMON, SHARED } from '../../content/homes.ts';
import { LOTS } from '../../content/pieces/shelves.ts';
import { type Habit, HABIT_OF } from '../../content/district.ts';
import { type Other, OTHERS, SHOP_TRACES, TABLE_TRACES, type Trace, TRACES, WITH_TABLES } from '../../content/traces.ts';
import { createRng, type Rng } from '../../core/rng.ts';
import { copyAll, type Steps } from '../../core/steps.ts';
import type { WalkMap } from '../city/walk.ts';
import { coresOn } from './cut.ts';
import { Fit, type Origin, type Placed, quadOf, type Snapshot } from './fit.ts';
import { reachSteps, walkAround, walkSteps, writeThings } from './floorWalk.ts';
import { isWell } from './cores.ts';
import { edgesOf } from './metro.ts';
import type { Frame } from './frame.ts';
import { cornersOfPart, HALL_FROM, type HallPart, inPart, isLarge, partsOf } from './halls.ts';
import { laidIn } from './laid.ts';
import { numberOf } from './home.ts';
import { type Household, livingOn, rolesOf } from './household.ts';
import type { FloorPlan, Room } from './plan.ts';
import { roomsOf } from './rooms.ts';
import { shopsOn } from './shop.ts';
import { lets } from './tenants.ts';
import { type Glass, windowsOf } from './windows.ts';
import { type Deals, peopleIn, wingOn } from './wing.ts';

export type { Placed } from './fit.ts';

const STOP = { done: 0, total: 1 };
/** What came of furnishing a floor, for whoever looks into it: the names of the patterns, by room. */
export interface Furnished {
  placed: Placed[];
  patterns: Map<number, string>;
  /** Where one can walk between it all. */
  map: WalkMap;
}

/** What is in the rooms of a floor. It is worked out from the plan as it is given, so a floor from the save is furnished the same each time. */
export function* furnish(plan: FloorPlan, frame: Frame, seed: number): Steps<Placed[]> {
  return (yield* furnishing(plan, frame, seed)).placed;
}

export function* furnishing(plan: FloorPlan, frame: Frame, seed: number): Steps<Furnished> {
  const filling = yield* fillingOf(plan, frame, seed);
  while (!filling.done) yield* filling.next();
  return yield* filling.close();
}

/** One room, or one part of a hall, that is furnished by itself. */
interface Work {
  room: Room;
  role: Role;
  people: Household;
  at: number;
  trade: Deals | null;
  part: HallPart | null;
  /** The floor's box for first aid hangs here. */
  aid: boolean;
  /** What stands in ranks through all of the room, laid out before anything else. */
  laid: readonly Placed[];
  /** The box around it. */
  box: readonly [x0: number, z0: number, x1: number, z1: number];
  /** Once somebody has begun: whoever comes next goes on with the same steps. */
  steps: Steps<void> | null;
  job: RoomJob | null;
  /** What came of it, until it is put there. */
  ready: Placed[] | null;
  done: boolean;
}

/** The furnishing of a floor while it goes on, room by room and part by part, in any order: each comes out the same whatever was before it. */
export class Filling {
  /** All that is there so far. What comes is added at the end. */
  readonly placed: Placed[] = [];
  /** Where one can walk between it. */
  readonly map: WalkMap;
  private readonly plan: FloorPlan;
  private readonly frame: Frame;
  private readonly bare: WalkMap;
  private readonly list: Work[];
  private readonly patterns = new Map<number, string>();
  private readonly begin: (w: Work) => RoomJob;

  constructor(plan: FloorPlan, frame: Frame, bare: WalkMap, map: WalkMap, list: Work[], numbered: readonly Placed[], begin: (w: Work) => RoomJob) {
    [this.plan, this.frame, this.bare, this.map, this.list, this.begin] = [plan, frame, bare, map, list, begin];
    this.placed.push(...numbered);
  }

  get done(): boolean {
    return this.list.every((w) => w.done);
  }

  /** Metres from somebody to what is nearest of all that is still empty. What would shut them in has to wait until they are gone. */
  nearest({ x, z }: { x: number; z: number }): number {
    return this.list.reduce((least, w) => (w.done || inTheWay(w, x, z) ? least : Math.min(least, offOf(w, x, z))), Infinity);
  }

  /** Furnishes what is nearest to somebody, or simply the next, and says what came of it. Nothing where they stand. */
  *next(near?: { x: number; z: number }): Steps<readonly Placed[]> {
    let best: Work | null = null;
    let least = Infinity;
    for (const w of this.list) {
      if (w.done || (near && inTheWay(w, near.x, near.z))) continue;
      const off = near ? offOf(w, near.x, near.z) : 0;
      if (best === null || off < least) [best, least] = [w, off];
    }
    if (!best) return [];
    if (!best.ready) {
      const job = (best.job ??= this.begin(best));
      best.steps ??= job.run();
      while (!best.ready) {
        if (best.steps?.next().done !== false) break;
        yield STOP;
      }
      if (!best.ready) {
        best.ready = job.done();
        // In a hut that somebody hardly turns around in, what came first is enough.
        if (this.frame.kind === 'misc' && best.room.area < TINY) best.ready = best.ready.slice(0, FEW);
        const { id } = best.room;
        this.patterns.set(id, [this.patterns.get(id) ?? '', job.name].filter((n) => n !== '').join(' + '));
        best.job = null;
        best.steps = null;
      }
    }
    // Somebody else may have gone on with it meanwhile, or somebody stands where it would be.
    if (best.done || (near && inTheWay(best, near.x, near.z))) return [];
    best.done = true;
    const more = best.ready;
    best.ready = null;
    this.placed.push(...more);
    writeThings(this.map, more.flatMap((p) => (stops(pieceOf(p.piece), p.y) ? [quadOf(p, pieceOf(p.piece))] : [])));
    this.map.version++;
    return more;
  }

  /** Once all of it is there. Rooms were looked at one by one: should a way be shut all the same, what shuts it goes. */
  *close(): Steps<Furnished> {
    const { plan, frame, patterns } = this;
    const out: Furnished = { placed: this.placed, patterns, map: this.map };
    const bare = yield* reachSteps(plan, frame);
    const laid = new Set(this.list.flatMap((w) => w.laid));
    for (let tries = 0; ; tries++) {
      const cut = (yield* reachSteps(plan, frame, { map: out.map, bare })).cutOff.filter((id) => !bare.cutOff.includes(id));
      if (cut.length === 0) return out;
      const off = new Set(cut);
      // What shuts them is in the first of them that one comes to, or right before it: first goes what stands there by itself, then the glass at the ends of its gates, then its ranks and gates as well.
      const first = new Set(plan.doors.flatMap((d) => (d.outer !== null ? (off.has(d.a) ? [d.a] : []) : off.has(d.a) !== off.has(d.b) ? [off.has(d.a) ? d.a : d.b] : [])));
      const doors = plan.doors.filter((d) => off.has(d.a) || off.has(d.b));
      const near = new Set(tries < 3 && first.size > 0 ? first : tries < 4 ? cut : doors.flatMap((d) => [d.a, d.b]));
      // It was not in them, so they have it back, and the hall in front of them loses what is near their doors before all of it is emptied.
      if (tries === 4) out.placed = this.placed.filter((p) => !doors.some((d) => (d.a === p.room || d.b === p.room) && Math.hypot(d.x - p.x, d.z - p.z) < (off.has(p.room) ? INSIDE_DOORS : BEFORE_DOORS)));
      else out.placed = tries > 5 ? [] : out.placed.filter((p) => !near.has(p.room) || (tries < 2 && laid.has(p) && (tries === 0 || pieceOf(p.piece).is !== 'wall')));
      yield STOP;
      out.map = walkAround(this.bare, out.placed.flatMap((p) => (stops(pieceOf(p.piece), p.y) ? [quadOf(p, pieceOf(p.piece))] : [])));
      yield STOP;
    }
  }
}

/** Metres before the doors of rooms that cannot be reached, and behind them, within which things are taken away first. */
const [BEFORE_DOORS, INSIDE_DOORS] = [9, 1.5];

const offOf = ({ box: [x0, z0, x1, z1] }: Work, x: number, z: number): number => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));

/** Square metres of a hut, and how many things are in it at most. */
const [TINY, FEW] = [6, 3];
/** Metres around somebody that stay free. */
const BODY = 0.4;
/** Whether what is ready would stand where somebody is. */
const inTheWay = ({ ready }: Work, x: number, z: number): boolean =>
  ready !== null && ready.some((p) => {
    if (Math.abs(p.x - x) + Math.abs(p.z - z) > 12) return false;
    const piece = pieceOf(p.piece);
    const q = quadOf(p, piece);
    return stops(piece, p.y) && Math.hypot(Math.max(0, Math.abs((x - q.x) * q.c + (z - q.z) * q.s) - q.hd), Math.max(0, Math.abs((z - q.z) * q.c - (x - q.x) * q.s) - q.hw)) < BODY;
  });

const boxAround = (flat: readonly number[]): Work['box'] => {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < flat.length; i += 2) [x0, z0, x1, z1] = [Math.min(x0, flat[i] as number), Math.min(z0, flat[i + 1] as number), Math.max(x1, flat[i] as number), Math.max(z1, flat[i + 1] as number)];
  return [x0, z0, x1, z1];
};

/** Square metres of a floor for each flat of it, at most. */
const EACH_FLAT = 140;
/** Numbers of flats that a block surely has: to know all of them its floors would have to be planned, which takes seconds. */
const flatsOf = (frame: Frame): string[] => frame.storeys.filter((s) => s.floor > 0).flatMap(({ floor, area }) => Array.from({ length: Math.floor(area / EACH_FLAT) }, (_, n) => numberOf(floor, n)));

/** What there is to furnish on a floor: nothing of it is there yet. */
export function* fillingOf(plan: FloorPlan, frame: Frame, seed: number): Steps<Filling> {
  const bare = yield* walkSteps(plan, frame);
  const map: WalkMap = { ...bare, clear: yield* copyAll(bare.clear, new Int8Array(bare.clear.length), STOP), blocked: yield* copyAll(bare.blocked, new Uint8Array(bare.blocked.length), STOP) };
  const list: Work[] = [];
  const [lived, let_, shops] = [frame.rule === 'flats' || frame.rule === 'house', lets(frame.kind), shopsOn(plan, frame, seed)];
  yield STOP;
  const wing = wingOn(plan, frame, seed);
  const glass = lived || let_ || wing || shops.length > 0 ? windowsOf(frame, plan) : [];
  const luck = createRng(seed).fork('furniture', frame.id, plan.floor);
  /** The walk map with what was laid out through whole halls. */
  let around = bare;
  const leaves = isLarge(plan);
  const begin = ({ room, role, people, at, trade, part, aid, laid }: Work): RoomJob => new RoomJob(plan, frame, room, role, people, around, glass, part ? luck.fork('room', room.id, part.nth) : luck.fork('room', room.id), luck.fork('order', role), at, trade, part, leaves, aid, laid);
  if (!lived && !let_ && !wing && shops.length === 0) return new Filling(plan, frame, bare, map, list, [], begin);
  yield STOP;
  const homes = lived || plan.rule === 'shops' ? livingOn(plan, frame, seed) : [];
  const shared: Household = { who: 'one', tidy: 1, wealth: 1, era: frame.age.era, wear: frame.age.wear * 0.7, habits: null, wood: luck.int(0, 59), cloth: luck.int(0, 59), paint: luck.int(0, 59), wall: 0, floor: 0, tiles: 0 };
  const add = (room: Room, role: Role, people: Household, at: number, trade: Deals | null = null): void => {
    if (!PATTERNS[role]) return;
    const parts = room.area > HALL_FROM ? partsOf(room, plan) : [null];
    for (const part of parts) list.push({ room, role, people, at: at + (part?.nth ?? 0) * 2, trade, part, aid: wing?.aid === room.id && (part?.front ?? true), box: boxAround(part ? cornersOfPart(part).flat() : room.ring), steps: null, job: null, ready: null, done: false, laid: [] });
  };
  const done = new Set<number>();
  for (const shop of shops) {
    // The same trade next door begins elsewhere in the list.
    const nth = shops.filter((o) => o.trade === shop.trade && o.id < shop.id).length;
    for (const [id, role] of shop.rooms) {
      done.add(id);
      add(plan.rooms[id] as Room, role, shop.people, (id === shop.front ? nth + shop.people.paint : id + shop.id) * 2, shop.trade);
    }
  }
  if (wing) {
    const count = new Map<Role, number>();
    for (const [id, role] of wing.rooms) {
      if (done.has(id)) continue;
      done.add(id);
      const nth = count.get(role) ?? 0;
      count.set(role, nth + 1);
      const people = peopleIn(wing, id);
      add(plan.rooms[id] as Room, role, people, (nth + people.wall) * 2, wing.trade);
    }
  }
  for (const living of homes) {
    const count = new Map<Role, number>();
    for (const [id, role] of rolesOf(plan, living)) {
      if (done.has(id)) continue;
      done.add(id);
      const nth = count.get(role) ?? 0;
      count.set(role, nth + 1);
      // A second bedroom begins elsewhere in the list too.
      add(plan.rooms[id] as Room, role, living.people, living.home.id * 2 + nth * 3);
    }
  }
  for (const room of plan.rooms) {
    if (done.has(room.id)) continue;
    const way = room.use === 'corridor' || room.use === 'hall';
    let role: Role | null = null;
    if (lived) role = way ? (plan.floor === 0 && room.use === 'hall' ? 'lobby' : 'corridor') : room.use === 'lobby' || room.use === 'void-deck' || room.use === 'deck' || room.use in COMMON ? (room.use as Role) : null;
    else if (let_) role = way || room.use === 'lobby' ? 'passage' : room.use === 'store' || room.use === 'room' ? 'stock' : null;
    if (role) add(room, role, shared, room.id);
  }
  yield STOP;
  const tall = frame.storeys.find((s) => s.floor === plan.floor)?.height ?? 3;
  const flats = list.some((w) => w.role === 'cages-hall') ? flatsOf(frame) : [];
  for (const own of Map.groupBy(list, (w) => w.room).values()) {
    const [{ room, role, people }] = own as [Work];
    const laid = yield* laidIn(plan, frame, room, role, people, bare, luck.fork('laid', room.id), tall, flats, glass);
    if (laid.length === 0) continue;
    for (const w of own) w.laid = laid;
    const stand = laid.flatMap((p) => (stops(pieceOf(p.piece), p.y) ? [quadOf(p, pieceOf(p.piece))] : []));
    if (around === bare) around = { ...bare, clear: yield* copyAll(bare.clear, new Int8Array(bare.clear.length), STOP), blocked: yield* copyAll(bare.blocked, new Uint8Array(bare.blocked.length), STOP) };
    for (let i = 0; i < stand.length; i += 60) {
      writeThings(around, stand.slice(i, i + 60));
      yield STOP;
    }
  }
  yield STOP;
  return new Filling(plan, frame, bare, map, list, numbers(plan, wing?.house === 'hotel' ? roomsOf(plan).map((r) => ({ ...r, rooms: [r.room, r.bath] })) : homes.map((l) => l.home), frame.storeys.find((s) => s.floor === plan.floor)?.height ?? 3), begin);
}

const isList = (rows: Rows | readonly Rows[]): rows is readonly Rows[] => Array.isArray(rows);

const LIVED: ReadonlySet<Role> = new Set(['living', 'open', 'studio', 'bedsit', 'bedroom', 'child', 'dining', 'study']);

/** Metres: half of the longest thing there is. */
const BESIDE = 6;
/** Square metres. */
const [FILL_TO, HALL, SLIVER] = [240, 240, 12];
/** Where one pays or asks, and what stands at the door: a hall has that where people come in, and nowhere else. */
const atFront = ({ at, ways }: Group): boolean => at === 'door' || (ways[0] ?? []).some((p) => ['till', 'counter'].includes(pieceOf(p.piece).is));
/** Shops are full of what they sell; where people sit there has to be space to get to the tables. */
const SHOPS_FULL: Partial<Record<Role, number>> = {
  convenience: 0.36, grocery: 0.33, pharmacy: 0.33, hardware: 0.36, clothes: 0.33, electronics: 0.3, books: 0.36, beauty: 0.3, sports: 0.33, gifts: 0.34, homeware: 0.34, hobby: 0.36, second_hand: 0.38, pet: 0.34,
  salon: 0.24, laundry: 0.32, bank: 0.26, gym: 0.26, post: 0.26, restaurant: 0.28, noodles: 0.27, cafe: 0.26, bar: 0.28, fast_food: 0.27, bakery: 0.3, clinic: 0.2, office: 0.28,
  stock: 0.36, galley: 0.42, cold: 0.38, toilet: 0.2, 'back-office': 0.36, staffroom: 0.3, changing: 0.3, meeting: 0.3, consult: 0.3, treat: 0.3, passage: 0.05,
  dispensary: 0.36, cells: 0.3, armoury: 0.4, police: 0.22, reception: 0.16, waiting: 0.24, emergency: 0.3, medicines: 0.42, xray: 0.26, ward: 0.32, 'ward-bath': 0.3, nurses: 0.34, linen: 0.4, wash: 0.3, theatre: 0.24, scrub: 0.3, recovery: 0.3, laboratory: 0.36, mortuary: 0.3, washhouse: 0.32, exercise: 0.24, hallway: 0.05,
  'front-desk': 0.2, interview: 0.24, records: 0.4, mess: 0.3, bunks: 0.36, gear: 0.4, workshop: 0.38, showers: 0.3, engines: 0.42, 'gear-hall': 0.24,
};
/** Square metres of furniture for each of floor that a room is filled up to. */
const FULL: Partial<Record<Role, number>> = { living: 0.3, open: 0.28, studio: 0.32, bedsit: 0.3, bedroom: 0.33, child: 0.33, kitchen: 0.36, dining: 0.3, study: 0.3, utility: 0.35, cellar: 0.16, store: 0.22, landing: 0.1, entry: 0.12, bath: 0.42, lobby: 0.1, 'void-deck': 0.07, residents: 0.18, washing: 0.3, lockers: 0.4, plant: 0.2, cycles: 0.4, ...SHOPS_FULL, ...OFFICE_FULL, ...SCHOOL_FULL, ...HOTEL_FULL, ...MALL_FULL, ...WORKS_FULL, ...TERMINAL_FULL, ...PUBLIC_FULL, ...SMALL_FULL };

/** From this many square metres on there is space for one thing more. */
const ROOMY: Partial<Record<Role, number>> = { living: 21, open: 27, studio: 27, bedroom: 16, child: 13, dining: 17, study: 14, store: 22 };

/** Halls with islands of things all over them, for as long as there is not enough. */
const SPREADS: ReadonlySet<Role> = new Set<Role>(['hotel-lobby', 'restaurant-hall', 'function', 'lounge', 'breakfast', 'library', 'office-lobby', 'food-court', 'department', 'foyer', 'community-hall', 'shelter', 'void-deck']);

class RoomJob {
  readonly fit: Fit;
  name = '';
  private readonly empty: Snapshot;
  private readonly plan: FloorPlan;
  private readonly room: Room;
  private readonly role: Role;
  private readonly people: Household;
  private readonly rng: Rng;
  private readonly order: Rng;
  private readonly at: number;
  private readonly tall: number;
  /** Whether one gets from this building to a platform. */
  private readonly boarded: boolean;
  /** What the shop sells that the room is part of. */
  private readonly trade: Deals | null;
  /** Where the last set stands, for those that look at it. */
  private last: Origin | null = null;

  /** The part of a hall that this is about, or null for a whole room. */
  private readonly part: HallPart | null;
  /** Square metres. */
  private readonly area: number;
  private readonly aid: boolean;
  private readonly laid: ReadonlySet<Placed>;
  /** What somebody has left here. The room beside it has something else. */
  private readonly trace: Trace | null;

  constructor(plan: FloorPlan, frame: Frame, room: Room, role: Role, people: Household, map: WalkMap, glass: readonly Glass[], rng: Rng, order: Rng, at: number, trade: Deals | null, part: HallPart | null, leaves: boolean, aid: boolean, laid: readonly Placed[]) {
    this.aid = aid;
    [this.plan, this.room, this.role, this.people, this.rng, this.order, this.at, this.trade] = [plan, room, role, people, rng, order, at, trade];
    this.boarded = frame.metro !== null || frame.cores.some(isWell);
    this.tall = frame.storeys.find((s) => s.floor === plan.floor)?.height ?? 3;
    this.part = part;
    this.fit = new Fit(plan, room, map, coresOn(frame, plan.floor), glass, this.tall, { part, leaves, ...(frame.metro?.floor === plan.floor ? { keep: edgesOf(frame.metro) } : {}), ...(firmOfRoom(role) ? { near: { pieces: DESKS, metres: DESK_LIGHT } } : {}) });
    this.area = this.fit.area;
    this.laid = new Set(laid);
    const traces = (TRACES[role] ?? (trade !== role ? [] : WITH_TABLES.has(role) ? TABLE_TRACES : SHOP_TRACES)).filter((t) => !t.who || people.habits === null || t.who.includes(people.who)).filter((t) => !t.worn || people.wear > 0.3);
    // By turns, in an order that is this floor's own.
    this.trace = traces.length === 0 ? null : (shuffled(order.fork('traces'), traces)[(at + room.id) % traces.length] as Trace);
    if (laid.length > 0) {
      const own = part ? laid.filter((p) => inPart(part, p.x, p.z)) : laid;
      // Those of the next part that reach over here.
      const box = part ? boxAround(cornersOfPart(part).flat()) : null;
      this.fit.adopt(own, box ? laid.filter((p) => p.x > box[0] - BESIDE && p.x < box[2] + BESIDE && p.z > box[1] - BESIDE && p.z < box[3] + BESIDE && !inPart(part as HallPart, p.x, p.z)) : []);
    }
    this.empty = this.fit.snapshot();
  }

  *run(): Steps<void> {
    const { role } = this;
    // A sliver at the edge of a hall stays empty, and so does a room without walls.
    if (this.part ? this.area < SLIVER : this.fit.faces.length === 0) return;
    if (role === 'open' || role === 'studio') this.name = yield* this.pattern(KITCHENS_IN, 'kitchen');
    const list = (role === 'bedsit' ? PATTERNS.studio : PATTERNS[role]) ?? [];
    this.name = [this.name, yield* this.pattern(list, role)].filter((n) => n !== '').join(' + ');
    yield STOP;
    if (this.once) yield* this.needs();
    yield STOP;
    if (this.once) yield* this.habits();
    yield* this.zones();
    if (role === 'corridor') this.mats();
    // What somebody left finds a place before what only fills the room.
    if (this.once) yield* this.leaves();
    yield* this.extras();
    yield STOP;
    yield* this.finishing();
  }

  /** All that came of it, with something else of the same size here and there. */
  done(): Placed[] {
    const { people, rng } = this;
    const luck = rng.fork('others');
    const once = new Map<string, Other | null>();
    const swap = ({ piece }: Placed, i: number): Other | null => {
      const list = OTHERS[piece as PieceId];
      if (!list) return null;
      const own = luck.fork(piece, i);
      const draw = (each: boolean): Other | null => {
        const lot = each ? own : luck.fork(piece);
        for (const o of list) {
          if ((o.each === true) !== each || (o.era && o.era !== people.era) || (o.who && !o.who.includes(people.who)) || !this.does(o.habit)) continue;
          const often = o.share * (o.worn ? Math.min(1, people.wear * 1.5) : 1) * (o.loose ? ([1.5, 1, 0.3][people.tidy] as number) : 1);
          if (this.trace?.empty && pieceOf(piece).is === 'bed') continue;
          if (lot.next() < often) return o;
        }
        return null;
      };
      if (!once.has(piece)) once.set(piece, draw(false));
      return draw(true) ?? once.get(piece) ?? null;
    };
    return this.fit.standing.map(({ placed }, i) => {
      const other = this.laid.has(placed) ? null : swap(placed, i);
      return other ? { ...placed, piece: other.piece, finish: placed.finish % pieceOf(other.piece).finishes.length } : placed;
    });
  }

  /** Whether they have the habit. Where nobody lives there is everything. */
  private does(habit: Habit | undefined): boolean {
    return habit === undefined || this.people.habits === null || this.people.habits.has(habit);
  }
  private allows(id: PieceId): boolean {
    return this.does(HABIT_OF[id]);
  }

  /** What a home has because of what they do: a fan or a stove, an altar, shoes at the door. */
  private *habits(): Steps<void> {
    const { people, role, rng } = this;
    if (!people.habits || this.plan.floor < 0) return;
    const luck = rng.fork('habits');
    const stays = role === 'living' || role === 'open' || role === 'studio';
    const sleeps = role === 'bedroom' || role === 'child' || role === 'bedsit';
    const put = (at: At, ...ids: PieceId[]): boolean => ids.some((id) => !this.fit.standing.some((s) => s.placed.piece === id) && this.place(at, this.alone(id)) !== null);
    if (stays || role === 'entry') this.shoes(luck);
    if (stays) {
      if (people.habits.has('altar')) put('blank', ...(luck.next() < 0.6 ? ['altar-wall', 'shrine'] as const : ['shrine', 'altar-wall'] as const));
      yield STOP;
      if (people.habits.has('wood')) put('corner', 'stove-wood');
      else if (people.habits.has('oil')) put('corner', 'heater-oil');
      yield STOP;
      if (people.habits.has('woven')) put('corner', 'pouf');
    }
    if (stays || sleeps) {
      if (people.habits.has('radiator')) put('glass', 'radiator') || put('blank', 'radiator');
      yield STOP;
      if (people.habits.has('cool')) put('blank', 'air-con');
      if (people.habits.has('fan')) (this.tall > 2.55 && luck.next() < 0.45 && put('middle', 'fan-ceiling')) || put('corner', 'fan');
      yield STOP;
    }
  }

  /** Shoes at the door that one comes home by, where people take them off. */
  private shoes(luck: Rng): void {
    if (!this.does('shoes')) return;
    for (const d of this.plan.doors) {
      if (d.a !== this.room.id && d.b !== this.room.id) continue;
      const beyond = this.plan.rooms[d.a === this.room.id ? d.b : d.a]?.use ?? '';
      if (d.outer === null && !SHARED.has(beyond)) continue;
      const way = d.a === this.room.id ? -1 : 1;
      for (const side of luck.next() < 0.5 ? [1, -1] : [-1, 1]) {
        const off = d.width / 2 + 0.62;
        const o = { x: d.x + d.nx * way * (d.outer !== null ? 0.56 : 0.3) - d.nz * side * off, z: d.z + d.nz * way * (d.outer !== null ? 0.56 : 0.3) + d.nx * side * off, nx: d.nx * way, nz: d.nz * way };
        if (this.fit.put([{ piece: 'shoes-row', u: 0, v: 0, turn: 0 }], o, 1, this.finish)) {
          if (luck.next() < 0.6) this.fit.put([{ piece: 'slippers', u: 0, v: 0, turn: 0 }], { ...o, x: o.x + d.nx * way * 0.45, z: o.z + d.nz * way * 0.45 }, 1, this.finish);
          return;
        }
      }
    }
  }

  /** What somebody has left along the walls and on the floor. What lies on tables waits until all of them stand. */
  private *leaves(): Steps<void> {
    const { trace } = this;
    if (!trace || this.plan.floor < 0) return;
    for (const id of trace.corners ?? []) {
      if (this.allows(id)) this.place('corner', this.alone(id)) ?? this.place('blank', this.alone(id));
      yield STOP;
    }
    for (const id of trace.walls ?? []) {
      this.hang(id);
      yield STOP;
    }
    for (const id of trace.floor ?? []) this.strew(id);
  }

  /** Lays something on the floor wherever there is space for it. */
  private strew(id: PieceId): void {
    const piece = pieceOf(id);
    for (let tries = 0; tries < 6; tries++) {
      const o = this.fit.somewhere(this.rng);
      // Papers lie on the floor when they are about.
      if (this.fit.atDoor(o.x, o.z)) continue;
      if (this.fit.put([{ piece: id, u: 0, v: 0, turn: 0, y: piece.flat || piece.small ? 0.002 : 0 }], o, 1, this.finish)) return;
    }
  }

  /** One of a list of patterns: the first, in this home's own order, that all goes in. */
  private *pattern(list: readonly Pattern[], what: string): Steps<string> {
    const { people } = this;
    // A part of a hall goes by the size of the hall.
    const { area } = this.room;
    const fits = list.filter((p) => (!p.who || p.who.includes(people.who)) && (!p.era || p.era === people.era) && this.does(p.habit) && (!p.size || (area >= p.size[0] && area <= p.size[1])));
    // Shuffled the same way for the whole floor, and begun one further along at each home: so no two beside each other begin alike.
    const luck = this.order.fork(what);
    const key = new Map(list.map((p) => [p, luck.next()]));
    fits.sort((a, b) => (key.get(a) as number) - (key.get(b) as number));
    const start = this.fit.snapshot();
    let best: { name: string; pattern: Pattern; count: number } | null = null;
    for (let i = 0; i < Math.min(5, fits.length); i++) {
      const pattern = fits[(this.trade ? (this.at >> 1) + i : this.at + i + this.rng.int(0, 1)) % fits.length] as Pattern;
      const { missed, count } = yield* this.lay(pattern, false);
      if (missed === 0) return pattern.name;
      if (!best || count > best.count) best = { name: pattern.name, pattern, count };
      this.fit.restore(start);
      yield STOP;
    }
    if (!best) return '';
    yield* this.lay(best.pattern, true);
    return best.name;
  }

  private *lay({ groups, rows, fill: always, spare }: Pattern, anyway: boolean): Steps<{ missed: number; count: number }> {
    let [missed, count, units] = [0, 0, 0];
    this.last = null;
    for (const group of groups) {
      if (!this.once && atFront(group)) continue;
      if (group.unless && this.has(group.unless)) continue;
      yield STOP;
      if (this.group(group)) count++;
      else if (!group.may) {
        missed++;
        if (!anyway) return { missed, count };
      }
    }
    const { area } = this;
    const hall = area > HALL || this.part !== null;
    if (rows && !isList(rows) && this.trade === this.role && hall) {
      // In a hall a few rows of each kind the trade knows, one lot after the other.
      const kinds = [rows, ...shuffled(this.rng, (PATTERNS[this.role] ?? []).flatMap((p) => (p.rows && !isList(p.rows) && p.rows !== rows ? [p.rows] : [])))];
      for (let i = 0, gone = 0; i < Math.min(16, area / 50) && gone < kinds.length; i++) {
        const put = yield* this.fit.rows({ ...(kinds[i % kinds.length] as Rows), lie: rows.lie ?? 'in', most: this.rng.int(2, 3) }, this.rng, this.finish);
        gone = put === 0 ? gone + 1 : 0;
        count += Math.min(1, put);
      }
    } else for (const more of rows === undefined ? [] : isList(rows) ? rows : [rows]) {
      const put = yield* this.fit.rows(more, this.rng, this.finish, this.last);
      units += put;
      count += Math.min(3, put);
    }
    const fill = always ?? (units < 4 ? spare : undefined);
    // As many again as there is space for, by turns. In a hall the rows have filled it, but on a floor of desks there are dark corners for other things.
    const firm = firmOfRoom(this.role) !== null || SPREADS.has(this.role);
    for (let i = 0, gone = 0; fill && area < (firm ? HALL_FROM : FILL_TO) && gone < fill.length && i < 40; i++) {
      yield STOP;
      if (firm && this.filled() >= (FULL[this.role] ?? 1)) break;
      if (!this.place('middle', fill[i % fill.length] as readonly Part[])) gone++;
      else gone = 0;
    }
    // Where no row fits, in a crooked room, there are islands of what the rows are made of.
    if (rows && !fill && !isList(rows) && this.trade === this.role && !hall) {
      const goal = (FULL[this.role] ?? 0) * 0.75;
      for (let i = 0, gone = 0; gone < 2 && i < 8 && this.filled() < goal; i++) {
        yield STOP;
        const unit = rows.units[i % rows.units.length] as readonly Part[];
        const long = Math.max(...unit.map((p) => pieceOf(p.piece).size[p.turn % 2 === 1 ? 1 : 0]));
        const two = [-1, 1].flatMap((side) => unit.map((p) => ({ ...p, u: p.u + (side * long) / 2 })));
        gone = this.place('middle', gone > 0 ? unit : two) ? 0 : gone + 1;
      }
    }
    return { missed, count };
  }

  private group({ at, ways: all }: Group): boolean {
    const { rng } = this;
    const mirror = rng.next() < 0.5 ? 1 : -1;
    // Where trains can really be come to no stair is a painted one.
    const known = this.boarded ? all.filter((w) => !w.some((p) => p.piece === 'stairs-closed')) : all;
    const ways = this.people.habits === null ? known : known.flatMap((w) => (w.some((p) => !p.may && !this.allows(p.piece)) ? [] : [w.filter((p) => this.allows(p.piece))]));
    // Something smaller at the right end of a room is better than something large along its side.
    for (const [where, parts] of [...(at === 'head' ? ways.map((w) => ['end', w] as const) : []), ...ways.map((w) => [at, w] as const)]) {
      const spot = this.place(where, parts, mirror);
      if (!spot) continue;
      // What comes next looks at the first large thing, or at what was put down last.
      if (!this.last || at === 'wall' || at === 'glass') this.last = spot;
      return true;
    }
    return false;
  }

  /** Puts a set somewhere that suits it. */
  private place(at: At, parts: readonly Part[], mirror: 1 | -1 = 1, everywhere = false): Origin | null {
    for (const o of this.fit.spots(at, parts, mirror, this.rng, this.last, everywhere)) {
      if (this.fit.put(parts, o, mirror, this.finish)) return o;
    }
    return null;
  }

  /** The colour of a piece: that of its home's wood, cloth or paint, or one of its own. */
  private readonly finish = (piece: Piece): number => {
    const n = piece.finishes.length;
    const { people, rng } = this;
    if (piece.wears === 'room') return (people.cloth + this.room.id) % n;
    if (piece.wears === 'own') return this.trade === null ? rng.int(0, n - 1) : this.scheme(piece, n);
    // Now and then something came from somewhere else, and rooms differ in their cloth.
    const odd = rng.next() < (people.tidy === 0 ? 0.3 : 0.1) ? 1 : 0;
    const base = piece.wears === 'wood' ? people.wood : piece.wears === 'paint' ? people.paint : people.cloth + (this.role === 'living' || this.role === 'open' ? 0 : this.room.id % 3) + (piece.flat ? 2 : piece.hangs !== undefined ? 1 : 0);
    return (base + odd) % n;
  };

  /** A shop bought its tables, chairs and counters in one colour, and its shelves too. Only what it sells is of every colour. */
  private scheme({ is, finishes, holds, stand, size }: Piece, n: number): number {
    const { people, rng } = this;
    if (finishes.length % LOTS === 0 && finishes[0] === finishes[LOTS - 1]) return ((people.paint * LOTS) % n) + rng.int(0, LOTS - 1);
    if (finishes[0] === finishes[1]) return ((people.paint * 2) % n) + rng.int(0, 1);
    if (is === 'table' || (is === 'storage' && stand === 'any' && size[2] < 1)) return people.wood % n;
    if (is === 'seat') return finishes.length === 6 && finishes[0]?.startsWith('wood') ? people.wood % n : people.cloth % n;
    if (is === 'counter' || is === 'till' || is === 'light' || is === 'machine' || is === 'cooker' || is === 'sink' || is === 'fridge' || is === 'bed' || is === 'wall') return people.paint % n;
    return holds || is === 'decor' ? rng.int(0, n - 1) : people.paint % n;
  }

  /** All curtains of a room are of one cloth. */
  private readonly colourOfCurtains = (piece: Piece): number => (this.people.cloth + this.room.id + 1) % piece.finishes.length;

  private has(is: Is): boolean {
    return this.fit.standing.some((s) => s.piece.is === is);
  }

  private alone(id: PieceId, turned = false): Part[] {
    const { size, hangs } = pieceOf(id);
    return [{ piece: id, u: 0, v: (turned ? size[0] : size[1]) / 2, turn: turned ? 1 : 0, ...(hangs !== undefined ? { y: hangs } : {}) }];
  }

  /** Whether this is a whole room, or the part of a hall where people come in: there is what a hall has once. */
  private get once(): boolean {
    return this.part === null || this.part.front;
  }

  /** What such a room cannot be without. Where the pattern left no space for it, this comes first and the pattern goes. */
  private *needs(): Steps<void> {
    const lists = NEEDS[this.role] ?? [];
    // The first of them is what the room is for.
    const lacks = (): number => lists.reduce((s, list, i) => s + (this.has(pieceOf(list[0] as PieceId).is) ? 0 : i === 0 ? 1.5 : 1), 0);
    let [least, best] = [Infinity, this.fit.snapshot()];
    for (let tries = 0; tries < 8; tries++) {
      if (tries > 0) this.fit.restore(this.empty);
      const row = TIGHT[this.role]?.[tries - 1];
      if (row) this.place('corner', row, tries % 2 === 0 ? 1 : -1, true);
      for (const list of tries === 0 ? lists : shuffled(this.rng, lists)) {
        const { is } = pieceOf(list[0] as PieceId);
        if (this.has(is)) continue;
        for (const id of tries < 5 ? list : list.toReversed()) {
          yield STOP;
          if (this.place('corner', this.alone(id), 1, true) || (is === 'bed' && this.place('corner', this.alone(id, true), 1, true))) break;
        }
      }
      if (lacks() < least) [least, best] = [lacks(), this.fit.snapshot()];
      if (least === 0) return;
    }
    this.fit.restore(best);
  }

  private filled(): number {
    return this.fit.standing.reduce((s, { piece, quad }) => s + (piece.flat || quad.y0 > 0.4 ? 0 : piece.size[0] * piece.size[1]), 0) / this.area;
  }

  /** Large rooms are for more than one thing. */
  private *zones(): Steps<void> {
    const most = ROOMY[this.role];
    // A large store has rack after rack of the same shelves.
    const again = this.role === 'store' ? Math.min(10, Math.floor(this.area / 14)) : 1;
    const list = shuffled(this.rng, (ZONES[this.role] ?? []).filter((p) => (!p.who || p.who.includes(this.people.who)) && (!p.size || this.area >= p.size[0]))).flatMap((p) => Array.from({ length: again }, () => p));
    let left = most ? Math.min(again > 1 ? again : 3, Math.floor((this.area - most) / 11) + 1) : 0;
    for (const pattern of list) {
      if (left <= 0) return;
      const before = this.fit.snapshot();
      if ((yield* this.lay(pattern, false)).missed > 0) this.fit.restore(before);
      else {
        if (!this.name.endsWith(pattern.name)) this.name += ` + ${pattern.name}`;
        left--;
      }
      yield STOP;
    }
  }

  /** More things while there is space for them. */
  private *extras(): Steps<void> {
    const { trade } = this;
    const some = shuffled(this.rng, EXTRAS[this.role] ?? []).filter((id) => this.allows(id));
    const list = trade === null ? some : this.role === 'stock' ? [...shuffled(this.rng, STOCK_OF[trade] ?? []), ...some] : some;
    const goal = (FULL[this.role] ?? 0) * (0.8 + this.people.wealth * 0.1 + (this.people.tidy === 0 ? 0.12 : 0));
    let count = 0;
    for (const id of list) {
      if (this.filled() >= goal || count > (this.area < 8 ? 2 : 6)) break;
      // One of a kind is enough of most things.
      if (this.fit.standing.some((s) => s.placed.piece === id) && pieceOf(id).is !== 'storage') continue;
      if (this.place(id.startsWith('plant') || id.startsWith('lamp') ? 'corner' : 'blank', this.alone(id))) count++;
      yield STOP;
    }
    // A shop puts up more of what it sells, along every wall that is bare.
    if (trade !== null && EXTRAS[this.role]) {
      const goods = list.filter((id) => pieceOf(id).holds || this.role === trade);
      for (let tries = 0; goods.length > 0 && tries < Math.min(40, this.area / 5) && this.filled() < goal; tries++) {
        this.place('blank', this.alone(goods[tries % goods.length] as PieceId));
        yield STOP;
      }
    }
    // A large room still half empty: what it has, again.
    if (this.area > 24 && LIVED.has(this.role)) {
      for (const id of shuffled(this.rng, list).slice(0, 6)) if (this.filled() < goal * 0.75) this.place('wall', this.alone(id));
    }
  }

  /** Curtains, pictures, small things on tables and things left on the floor. */
  private *finishing(): Steps<void> {
    const { fit, rng, role, people } = this;
    if (LIVED.has(role) && this.plan.floor >= 0) {
      for (const f of fit.faces) {
        for (const g of f.glass) {
          if (g.to - g.from < 0.5) continue;
          for (const [t, way] of [[g.from - 0.05, 1], [g.to + 0.05, -1]] as const) {
            for (const id of ['curtain', 'curtain-slim'] as const) {
              // It hangs mostly beside the glass, and a little before it where the wall is short.
              const half = pieceOf(id).size[0] / 2 + 0.01;
              const u = Math.max(half, Math.min(f.long - half, t - way * (half - 0.16)));
              if (fit.put(this.alone(id), { x: f.x + f.ax * u, z: f.z + f.az * u, nx: f.nx, nz: f.nz }, 1, this.colourOfCurtains)) break;
            }
          }
        }
      }
    }
    const lit = ['living', 'open', 'studio', 'bedsit', 'bedroom', 'child', 'study'].includes(role);
    if (lit && !this.has('light')) {
      if (!this.onTop('lamp-table') && !this.place('corner', this.alone('lamp-floor'))) this.place('corner', this.alone('lamp-paper'));
    }
    // Worktops first, then tables and cupboards.
    const tops = fit.standing.filter((s) => s.piece.top !== undefined && s.quad.y0 < 0.1);
    const kitchen = shuffled(rng, ON_WORKTOPS).filter((id) => this.allows(id));
    // Whoever eats rice has the cooker out.
    if (people.habits?.has('rice')) kitchen.sort((a, b) => Number(b === 'rice-cooker') - Number(a === 'rice-cooker'));
    const small = this.trace?.every ?? ON_TOP[role] ?? [];
    const other = shuffled(rng, small);
    const left = shuffled(rng, [...(this.trace?.tops ?? []), ...(people.habits?.has('flask') && (role === 'living' || role === 'open') ? ['flask-tea' as const] : [])]).filter((id) => this.allows(id));
    const chance = people.tidy === 2 ? 0.45 : people.tidy === 1 ? 0.7 : 0.95;
    for (const { placed, piece } of tops) {
      const list = ['worktop', 'island', 'trolley', 'washer', 'fridge-small'].includes(placed.piece) ? kitchen : other;
      const slots = piece.size[0] > 1.15 ? 3 : piece.size[0] > 0.75 ? 2 : 1;
      for (let i = 0; i < slots; i++) {
        // In a shop every table is laid.
        if (list === other && other.length === 0 && this.trade !== null) other.push(...shuffled(rng, small));
        // First what somebody left there, wherever it fits.
        const at = slots === 1 ? 0 : ((i + 0.5) / slots - 0.5) * piece.size[0];
        const mine = left.findIndex((id) => pieceOf(id).size[0] <= piece.size[0] && pieceOf(id).size[1] <= piece.size[1]);
        if (mine >= 0 && rng.next() < 0.8) {
          const [id] = left.splice(mine, 1) as [PieceId];
          if (this.setOn(id, placed, piece, at)) continue;
        }
        const id = list.length > 0 && rng.next() < chance ? list.shift() : undefined;
        if (!id) continue;
        this.setOn(id, placed, piece, at);
        // In a hall there are hundreds of tables.
        yield STOP;
      }
    }
    yield STOP;
    const walls = (ON_WALLS[role] ?? []).filter((id) => this.allows(id));
    const many = Math.min(walls.length, Math.round(this.area / 9) + (people.wealth > 0 ? 1 : 0) + (rng.next() < 0.4 ? 1 : 0));
    const first = rng.int(0, Math.max(0, walls.length - 1));
    if (this.aid) this.place('blank', this.alone('first-aid'), 1, true);
    for (let i = 0; i < many; i++) this.hang(walls[(first + i) % walls.length] as PieceId);
    if (role === 'bath' || role === 'wc' || role === 'toilet' || role === 'hotel-bath') {
      for (const basin of fit.standing.filter((s) => s.piece.is === 'sink')) this.over(role === 'toilet' ? 'mirror' : rng.pick(['mirror', 'cabinet-mirror', 'mirror-round'] as const), basin.placed);
      if (role === 'bath') this.place('wall', this.alone(rng.pick(['towel-rail', 'towel-rail', 'hooks-towel', 'shelf-bath'] as const)));
      if (role === 'bath' && people.wealth < 2 && rng.next() < 0.6) this.place('blank', this.alone('heater'));
      if (role === 'bath' && people.tidy > 0) this.before('bath-mat', fit.standing.find((s) => s.piece.is === 'bath')?.placed ?? null);
    }
    if (role === 'bedroom' && !fit.standing.some((s) => s.placed.piece.startsWith('rug')) && rng.next() < 0.6) this.before('rug-long', fit.standing.find((s) => s.piece.is === 'bed')?.placed ?? null, true);
    if (role === 'entry' || role === 'landing') this.mats(false);
    yield STOP;
    const about = shuffled(rng, ABOUT[role] ?? []);
    const lies = people.tidy === 2 ? (rng.next() < 0.3 ? 1 : 0) : people.tidy === 1 ? rng.int(1, 2) : rng.int(3, 5);
    for (const id of about.slice(0, this.area < 5 ? Math.min(1, lies) : lies)) {
      this.strew(id);
    }
  }

  private onTop(id: PieceId): boolean {
    for (const { placed, piece } of [...this.fit.standing]) if (piece.top !== undefined && piece.top < 0.95 && piece.is !== 'cooker' && this.setOn(id, placed, piece, 0)) return true;
    return false;
  }

  /** Puts something small on something large, `u` to the side of its middle. */
  private setOn(id: PieceId, on: Placed, piece: Piece, u: number): boolean {
    const [c, s] = [Math.cos(on.turn), Math.sin(on.turn)];
    const { size } = pieceOf(id);
    if (size[0] > piece.size[0] || size[1] > piece.size[1]) return false;
    const [side, ahead] = [Math.max(0, (piece.size[0] - size[0]) / 2 - 0.03), Math.max(0, (piece.size[1] - size[1]) / 2 - 0.03)];
    const [w, v] = [Math.max(-side, Math.min(side, u + (this.rng.next() - 0.5) * 0.16)), (this.rng.next() * 1.4 - 0.9) * ahead];
    const o = { x: on.x + c * v - s * w, z: on.z + s * v + c * w, nx: c, nz: s };
    return this.fit.put([{ piece: id, u: 0, v: 0, turn: 0, y: piece.top ?? 0 }], o, 1, this.finish) !== null;
  }

  /** Hangs something on a wall right over a thing that stands at it. */
  private over(id: PieceId, on: Placed): boolean {
    const spot = this.fit.behind(on);
    return spot !== null && this.fit.put(this.alone(id), spot, 1, this.finish) !== null;
  }

  private hang(id: PieceId): void {
    if ((pieceOf(id).hangs ?? 0) + pieceOf(id).size[2] > this.tall - 0.12) return;
    // Over a sofa, a bed's head or a low cupboard, or anywhere there is wall.
    const low = shuffled(this.rng, this.fit.standing.filter(({ piece, quad }) => quad.y0 < 0.1 && !piece.flat && quad.y1 < (pieceOf(id).hangs ?? 0) - 0.05 && piece.size[0] >= 0.8));
    if (this.rng.next() < 0.75) for (const { placed } of low) if (this.over(id, placed)) return;
    this.place('blank', this.alone(id));
  }

  /** Lays something flat before a thing, or at its side. */
  private before(id: PieceId, thing: Placed | null, beside = false): void {
    if (!thing) return;
    const [own, { size }] = [pieceOf(id).size, pieceOf(thing.piece)];
    const [c, s] = [Math.cos(thing.turn), Math.sin(thing.turn)];
    const ways = beside ? [[0, 1], [0, -1]] : [[1, 0]];
    for (const [u, w] of shuffled(this.rng, ways) as [number, number][]) {
      const off = beside ? size[0] / 2 + own[0] / 2 + 0.06 : size[1] / 2 + own[1] / 2 + 0.05;
      const o = { x: thing.x + (c * u - s * w) * off, z: thing.z + (s * u + c * w) * off, nx: c, nz: s };
      if (this.fit.put([{ piece: id, u: 0, v: 0, turn: 0 }], o, 1, this.finish)) return;
    }
  }

  /** Mats at doors: of every home in a corridor, or inside a front door. */
  private mats(every = true): void {
    for (const d of this.plan.doors) {
      if (d.a !== this.room.id && d.b !== this.room.id) continue;
      if (every ? d.outer !== null || SHARED.has(this.plan.rooms[d.a === this.room.id ? d.b : d.a]?.use ?? '') : d.outer === null) continue;
      if (this.rng.next() < (every ? 0.3 : 0.15)) continue;
      const way = d.a === this.room.id ? -1 : 1;
      const off = d.outer !== null ? 0.62 : 0.36;
      this.fit.put([{ piece: 'doormat', u: 0, v: 0, turn: 0 }], { x: d.x + d.nx * way * off, z: d.z + d.nz * way * off, nx: d.nx * way, nz: d.nz * way }, 1, this.finish);
      // Some leave their shoes outside.
      if (every && this.rng.next() < 0.3) this.fit.put([{ piece: 'shoes', u: 0, v: 0, turn: 0 }], { x: d.x + d.nx * way * 0.28 - d.nz * 0.72, z: d.z + d.nz * way * 0.28 + d.nx * 0.72, nx: d.nx * way, nz: d.nz * way }, 1, this.finish);
    }
  }
}

/** The numbers beside the doors of flats, one figure after the other. */
function numbers(plan: FloorPlan, homes: readonly { number: string | null; door: FloorPlan['doors'][number] | null; rooms: readonly number[] }[], tall: number): Placed[] {
  const out: Placed[] = [];
  for (const { number, door, rooms } of homes) {
    if (!number || !door) continue;
    const outside = rooms.includes(door.a) ? door.b : door.a;
    const way = outside === door.b ? 1 : -1;
    const [nx, nz] = [door.nx * way, door.nz * way];
    // To the right of who stands before it, to the left where there is no wall, or over the door.
    const [rx, rz] = [nz, -nx];
    const wide = number.length * 0.11;
    const holds = (side: 1 | -1): boolean => {
      const t = side * (door.width / 2 + 0.12 + wide / 2);
      const [x, z] = [door.x + rx * t, door.z + rz * t];
      return plan.walls.some((w) => {
        const [dx, dz] = [w.bx - w.ax, w.bz - w.az];
        const long = Math.hypot(dx, dz) || 1;
        const [px, pz] = [x - w.ax, z - w.az];
        const along = (px * dx + pz * dz) / long;
        return w.rooms.includes(outside) && Math.abs(px * dz - pz * dx) / long < 0.03 && along > wide / 2 + 0.31 && along < long - wide / 2 - 0.31;
      });
    };
    const side = holds(1) ? 1 : holds(-1) ? -1 : 0;
    // Under a low ceiling there is no wall over a door.
    if (side === 0 && tall < 2.4) continue;
    [...number].forEach((figure, i) => {
      const t = side * (door.width / 2 + 0.12 + wide / 2) + (i - (number.length - 1) / 2) * 0.11;
      const { hangs = 1.5, size } = pieceOf('figure');
      out.push({ piece: 'figure', x: door.x + rx * t + nx * (0.075 + size[1] / 2), z: door.z + rz * t + nz * (0.075 + size[1] / 2), y: side === 0 ? 2.16 : hangs, turn: Math.atan2(nz, nx), finish: Number(figure), room: outside });
    });
  }
  return out;
}

function shuffled<T>(rng: Rng, list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const k = rng.int(0, i);
    [out[i], out[k]] = [out[k] as T, out[i] as T];
  }
  return out;
}
