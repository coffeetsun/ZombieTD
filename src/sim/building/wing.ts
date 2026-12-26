import { backOf, isTrade } from '../../content/units.ts';
import { HALL_USES, wingRoom } from '../../content/wings.ts';
import type { RoomLook } from '../../content/insides.ts';
import type { Role } from '../../content/patterns.ts';
import type { Sort } from '../../content/sorts.ts';
import type { Trade } from '../../content/trades.ts';
import { firmLook, hotelLook, type HouseKind, wingLook } from '../../content/wingLooks.ts';
import { createRng } from '../../core/rng.ts';
import { type Firm, FIRM_ROLES, firmsOn } from './firm.ts';
import type { Frame } from './frame.ts';
import { hotelOf, type HotelStyle } from './hotels.ts';
import type { Household } from './household.ts';
import type { FloorPlan } from './plan.ts';
import { lets } from './tenants.ts';
import { windowsOf } from './windows.ts';
import { MADE, MAKES, type Makes, NEEDS_TO_MAKE } from '../../content/works.ts';
import { worksOf } from './works.ts';

/** What somebody deals in, for their stores and their colours. */
export type Deals = Trade | 'school' | 'hotel' | 'mall' | 'works' | 'terminal' | 'parking' | 'public' | 'small' | 'below';

/** The rooms of a large house with a purpose that are nobody's shop: what each is, and in which colours. Worked out from the plan alone. */
export interface WingOn {
  house: HouseKind;
  /** What the house deals in, for its stores and its colours. */
  trade: Deals;
  rooms: Map<number, Role>;
  people: Household;
  /** Those who rent a part of the floor and have colours of their own. */
  firms: readonly Firm[];
  /** The room where the box for first aid hangs, one on each floor. */
  aid: number | null;
}

const HOUSES: Readonly<Partial<Record<Frame['kind'], HouseKind>>> = { hospital: 'hospital', police_fire: 'station', office: 'office', school: 'school', hotel: 'hotel', mall: 'mall', industrial: 'works', station: 'terminal', parking: 'parking', public: 'public', misc: 'small' };
/** What its corridors are to whoever furnishes them. */
const WAYS: Readonly<Record<HouseKind, Role>> = { hospital: 'hallway', station: 'passage', office: 'landing-work', school: 'school-way', hotel: 'hotel-way', mall: 'concourse', works: 'service', terminal: 'service', parking: 'service', public: 'service', small: 'service', below: 'service' };
/** The hall behind the main door of a floor that is still bare. */
const FIRST: Readonly<Record<HouseKind, Role>> = { hospital: 'reception', station: 'front-desk', office: 'office-lobby', school: 'school-hall', hotel: 'hotel-lobby', mall: 'concourse', works: 'stock', terminal: 'station-hall', parking: 'deck', public: 'community-hall', small: 'shed', below: 'stock-hall' };
/** An office is one wherever it is, and some rooms are furnished like others. */
const AS: Readonly<Record<HouseKind, Readonly<Record<string, Role>>>> = { hospital: { bureau: 'office' }, station: { bureau: 'office' }, office: FIRM_ROLES, school: { ...FIRM_ROLES, head: 'manager' }, hotel: { ...FIRM_ROLES, 'hotel-bar': 'bar' }, mall: FIRM_ROLES, works: { bureau: 'office' }, terminal: { bureau: 'office' }, parking: {}, public: { ...FIRM_ROLES, bureau: 'office' }, small: {}, below: { 'stock-hall': 'stock' } };
const HALLS: ReadonlySet<string> = new Set(HALL_USES);

/** What the style of a hotel makes of its rooms. */
const STYLES: Readonly<Record<HotelStyle, Partial<Household>>> = { plain: { era: 'old', wealth: 0, tidy: 1 }, business: { era: 'new', wealth: 1, tidy: 2 }, grand: { era: 'new', wealth: 2, tidy: 2 } };
const NONE: ReadonlySet<number> = new Set();
/** What a bare room of a floor from an old save is, by its size and its light. */
const KEPT: Readonly<Record<Exclude<HouseKind, 'office'>, (area: number, lit: boolean, floor: number, id: number) => Role>> = {
  hospital: (area, _, floor) => (floor > 0 && area > 16 ? 'ward' : 'consult'),
  station: (area) => (area > 45 ? 'mess' : 'office'),
  school: (area, lit, _, id) => (lit ? (area > 110 ? 'library' : area > 36 ? 'classroom' : area > 14 ? 'class-small' : 'office') : area > 60 ? 'music' : area > 30 ? 'computers' : area > 14 && id % 2 === 0 ? 'staffroom' : 'stock'),
  // One hall upstairs becomes a place to sit; what is a room has a bed.
  hotel: (area, lit, floor, id) => (lit ? (area > 46 ? (floor === 0 ? 'breakfast' : 'lounge') : area > 26 ? 'room-twin' : area > 16 ? 'room-double' : area > 10 ? 'room-single' : 'stock') : area > 40 ? 'function' : id % 2 === 0 ? 'linen' : 'stock'),
  works: (area) => (area > 60 ? 'line-metal' : area > 26 ? 'toolroom' : area > 12 ? 'works-office' : 'stock'),
  terminal: (area) => (area > 40 ? 'waiting-room' : area > 14 ? 'staffroom' : area > 9 ? 'ticket-office' : 'stock'),
  parking: (area) => (area > 50 ? 'deck' : area > 14 ? 'sweeper-store' : 'stock'),
  public: (area, lit) => (area > 40 ? 'parish' : area > 9 ? (lit ? 'office' : 'archive') : 'stock'),
  small: (area) => (area > 14 ? 'garage' : 'shed'),
  below: (area) => (area > 14 ? 'cellar-hall' : 'boiler-room'),
  // Larger ones are shops.
  mall: (area, _, __, id) => (area > 8 && id % 3 === 0 ? 'office' : 'stock'),
};
/** What the halls and the stores of works are full of. A hall from before they had rooms is what the whole building is. */
function inWorks(use: string, room: number, frame: Frame, seed: number): Role | null {
  const { stores, makes, farm, drives } = worksOf(frame, seed);
  switch (use) {
    case 'warehouse-hall':
      return `racks-${stores}`;
    case 'factory-hall':
      return `line-${makes}`;
    case 'depot-hall':
      return `depot-${drives}`;
    case 'materials-store':
      return `kept-${NEEDS_TO_MAKE[makes]}`;
    case 'goods-store':
      return `kept-${MADE[makes]}`;
    case 'light-unit':
      return `line-${MAKES[(MAKES.indexOf(makes) + room) % MAKES.length] as Makes}`;
    case 'hall':
      return frame.sort === 'factory' ? `line-${makes}` : frame.sort === 'workshop' ? 'garage-hall' : frame.sort === 'depot' ? `depot-${drives}` : frame.sort === 'farm' ? farm : frame.sort === 'tank' ? 'tank-hall' : `racks-${stores}`;
    default:
      return null;
  }
}

/** A hall from before it had gates: where one waits, or comes in. */
const HALL_OF: Partial<Record<Sort, Role>> = { rail: 'station-hall', metro: 'metro-hall', bus: 'bus-hall', ferry: 'ferry-hall',
  church: 'nave', synagogue: 'synagogue-hall', mosque: 'prayer-hall', temple: 'temple-hall', shrine: 'shrine-room', worship: 'quiet-hall', library: 'stacks', museum: 'gallery', theatre: 'auditorium', sports: 'sports-hall', civic: 'public-hall', hall: 'community-hall',
  shed: 'shed', garage: 'garage', kiosk: 'kiosk', toilets: 'toilet', guard: 'hut', shelter: 'shelter', plant: 'plant-hut', boathouse: 'boathouse', bunker: 'bunker' };

export function wingOn(plan: FloorPlan, frame: Frame, seed: number): WingOn | null {
  // Over the shops of a mall are offices.
  const house = plan.rule === 'offices' ? 'office' : plan.rule === 'mall' ? 'mall' : plan.rule === 'below' ? 'below' : HOUSES[frame.kind];
  if (!house) return null;
  const clinic = house === 'hospital';
  const rooms = new Map<number, Role>();
  // What belongs to a small practice is furnished with it. One that rents a unit in another house has only what is behind it.
  const practice = (clinic || house === 'station') && plan.rooms.some((r) => isTrade(r.use) && (r.use === 'hospital' || r.use === 'police') && plan.rule !== 'bare');
  const firms = house === 'office' ? firmsOn(plan, frame, seed) : [];
  const glass = plan.rule === 'bare' && (house === 'school' || house === 'hotel' || house === 'public') ? new Set(windowsOf(frame, plan).map((g) => g.room)) : NONE;
  for (const f of firms) for (const [id, role] of f.rooms) rooms.set(id, role);
  // A kitchen behind a unit is the unit's.
  const shops = new Set(plan.rooms.flatMap((r) => (isTrade(r.use) ? plan.doors.flatMap((d) => (d.a === r.id ? [d.b] : d.b === r.id ? [d.a] : [])) : [])));
  for (const r of plan.rooms) {
    if (rooms.has(r.id)) continue;
    const first = r.use === 'hall' && plan.rule === 'bare' && plan.floor === 0 && r.area > 18;
    const own = house === 'works' && (first || r.use !== 'hall') ? inWorks(r.use, r.id, frame, seed) : (house === 'terminal' || house === 'public' || (house === 'small' && plan.floor === 0 && r.use === 'hall')) && (first || house === 'small') ? (HALL_OF[frame.sort ?? 'rail'] ?? null) : house === 'parking' && r.use === 'hall' && r.area > 18 ? 'deck' : null;
    // A floor from before these had rooms of their own: bare ones, and one hall behind the door.
    if (own) rooms.set(r.id, own);
    else if (first) rooms.set(r.id, FIRST[house]);
    else if (r.use === 'room' && r.core === null && house !== 'office') rooms.set(r.id, KEPT[house](r.area, glass.has(r.id), plan.floor, r.id));
    else if (r.use === 'corridor' || r.use === 'hall') rooms.set(r.id, plan.floor < 0 && r.use === 'hall' && r.area > 18 && !clinic && house !== 'station' ? 'stock' : WAYS[house]);
    else if (!(practice && backOf(r.use)) && (wingRoom(r.use) || HALLS.has(r.use))) rooms.set(r.id, AS[house][r.use] ?? (r.use as Role));
    else if (r.use === 'galley' && r.core === null && !shops.has(r.id)) rooms.set(r.id, 'galley');
    else if (r.use === 'store') rooms.set(r.id, 'stock');
  }
  const luck = createRng(seed).fork('wing', frame.id);
  const turn = (): number => luck.int(0, 59);
  const style = house === 'hotel' ? STYLES[hotelOf(frame, seed).style] : {};
  // A whole house buys the same of everything; each floor has walls of its own.
  const people: Household = { who: 'one', tidy: luck.pick([1, 1, 2] as const), wealth: 1, era: frame.age.era, wear: frame.age.wear, habits: null, wood: turn(), cloth: turn(), paint: turn(), wall: turn() + (house === 'hotel' || house === 'mall' ? 0 : Math.abs(plan.floor)), floor: turn(), tiles: turn(), ...style };
  // Under a shop lies what it sells.
  const sells = house === 'below' && lets(frame.kind) ? [...frame.tenants.doors.values()][0]?.trade : undefined;
  const trade: Deals = sells ?? (house === 'station' ? (frame.station ?? 'police') : house);
  return { house, trade, rooms, people, firms, aid: plan.floor < 0 || clinic || house === 'station' || house === 'small' ? null : aidOf(plan, rooms) };
}

/** Everybody passes the box for first aid: it hangs in the largest corridor, in the lobby, or else where there is most wall. */
function aidOf(plan: FloorPlan, rooms: ReadonlyMap<number, Role>): number | null {
  const worth = (id: number): number => {
    const { use, area } = plan.rooms[id] as FloorPlan['rooms'][number];
    return (HALLS.has(use) ? 3000 : use === 'corridor' && area > 9 ? 2000 : use === 'pantry' ? 1000 : 0) + area;
  };
  return [...rooms.keys()].reduce<number | null>((best, id) => (best === null || worth(id) > worth(best) ? id : best), null);
}

/** Whose colours a room has. */
export const peopleIn = ({ firms, people }: WingOn, room: number): Household => firms.find((f) => f.rooms.has(room))?.people ?? people;

/** Rooms that differ from those beside them. */
const EACH: ReadonlySet<Role> = new Set<Role>(['stall', 'ward', 'consult', 'office', 'classroom', 'class-small', 'playroom', 'seminar']);
/** What a room of it wears. Rooms of one kind that lie beside each other are not all alike. */
export function lookOfWing(wing: WingOn, role: Role, room: number): RoomLook | null {
  const firm = wing.firms.find((f) => f.rooms.has(room));
  if (firm) return firmLook(firm.type, role, firm.people, room);
  const each = EACH.has(role) ? room : 0;
  return wing.house === 'hotel' ? hotelLook(role, wing.people) : wingLook(role, wing.house, wing.people.wall + each);
}
