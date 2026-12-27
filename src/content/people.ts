import type { Kind } from './kinds.ts';
import type { Sort } from './sorts.ts';
import type { Who } from './patterns.ts';

/**
 * Who is in a place on a working morning: how many live in a home, how many square metres of a building there are for
 * each who works or shops there, and at what hour. Buildings that nobody has been in are counted by these tables alone,
 * and a floor that is planned shares the same number out over its rooms (`src/sim/outbreak/persons.ts`).
 */

/** Why somebody is where they are. What they wear follows from it (`wear.ts`). */
export const PARTS = ['resident', 'worker', 'staff', 'customer', 'patient', 'nurse', 'teacher', 'student', 'guest', 'traveller', 'visitor', 'officer', 'firefighter', 'mechanic', 'passer'] as const;
export type Part = (typeof PARTS)[number];

/** Of a home: somebody who lives alone has somebody staying now and then, and grown children come home. Chances of one, two, three and four grown people, and how many children there are for each room of a child, or with none. */
export const HOUSEHOLDS: Readonly<Record<Who, { adults: readonly number[]; children: number }>> = {
  one: { adults: [0.7, 0.3], children: 0 },
  couple: { adults: [0, 0.85, 0.15], children: 0 },
  old: { adults: [0.3, 0.6, 0.1], children: 0 },
  family: { adults: [0.06, 0.6, 0.22, 0.12], children: 1.4 },
  sharers: { adults: [0, 0.3, 0.5, 0.2], children: 0 },
};
/** What that comes to for a home of which nobody knows yet who lives there, in a block and in a house: grown people and children. */
export const HOME_MEAN = { flats: [1.73, 0.17], house: [2.06, 0.74] } as const;
/** Square metres of a floor of flats for each home, with its share of the corridor; the same at street level, where there are lobbies as well. */
export const HOME_EACH = { above: 83, ground: 122 } as const;
/** A floor smaller than this is part of the home below it. */
export const HOME_FROM = 30;

/** The share of those who live there that are at home at 8, 9, 10 and 11 in the morning. */
export type Morning = readonly [eight: number, nine: number, ten: number, eleven: number];
export const AT_HOME: { grown: Morning; children: Morning } = { grown: [0.72, 0.5, 0.44, 0.42], children: [0.7, 0.24, 0.2, 0.2] };
/** Of those who are out, the share that is still in the place: at work, in its shops and on its streets. The others were elsewhere when it began. */
export const OUT_NEARBY = 0.3;

export interface Group {
  part: Part | 'pupil';
  /** Square metres of all floors for each of them when it is full. */
  each: number;
  at: Morning;
}
const ALL: Morning = [1, 1, 1, 1];
const WORKS: Morning = [0.35, 0.85, 1, 1];
const OPENS: Morning = [0.12, 0.3, 0.8, 1];
const staff = (each: number, at: Morning = WORKS): Group => ({ part: 'staff', each, at });
const group = (part: Group['part'], each: number, at: Morning = ALL): Group => ({ part, each, at });

type Else = Exclude<Kind, 'flats' | 'house' | 'school'>;
export const CROWDS: Readonly<Record<Else, readonly Group[]>> = {
  shop: [staff(90, [0.5, 0.8, 1, 1]), group('customer', 60, OPENS)],
  food: [staff(70, [0.6, 0.8, 1, 1]), group('customer', 40, [0.5, 0.4, 0.4, 0.7])],
  supermarket: [staff(120, ALL), group('customer', 55, [0.4, 0.6, 0.9, 1])],
  mall: [staff(150, [0.6, 0.85, 1, 1]), group('customer', 62, [0.2, 0.45, 1, 1])],
  hospital: [group('nurse', 70), group('patient', 60), group('visitor', 220, [0.4, 0.8, 1, 1])],
  office: [group('worker', 34, WORKS), staff(900, ALL)],
  police_fire: [group('officer', 60), group('visitor', 400, [0.4, 1, 1, 1])],
  industrial: [group('mechanic', 130)],
  hotel: [group('guest', 85, [1, 0.8, 0.6, 0.45]), staff(190, ALL)],
  station: [group('traveller', 13, [1, 0.8, 0.55, 0.5]), staff(420, ALL)],
  public: [group('visitor', 110, [0.2, 0.6, 1, 1]), staff(420)],
  parking: [group('passer', 1200)],
  misc: [group('passer', 160)],
};

/** What differs from the rest of its kind, as a share of the numbers above. */
export const SORT_CROWDS: Readonly<Partial<Record<Sort, number>>> = {
  warehouse: 0.45, factory: 1.5, workshop: 1.2, farm: 0.3, tank: 0, metro: 1.5, bus: 1.2, ferry: 0.8,
  church: 0.3, mosque: 0.3, synagogue: 0.3, temple: 0.6, shrine: 0.5, worship: 0.3, library: 1.8, museum: 1.2, theatre: 0.15, civic: 1.6,
  shed: 0, garage: 0.3, kiosk: 6, toilets: 3, guard: 6, shelter: 0.5, plant: 0, boathouse: 0.2, bunker: 0,
};

export const SCHOOLS: Readonly<Record<'nursery' | 'tuition' | 'school' | 'college', readonly Group[]>> = {
  nursery: [group('pupil', 11), group('teacher', 60)],
  /** For after school: nobody has come yet. */
  tuition: [group('teacher', 300, [0, 0.4, 1, 1])],
  school: [group('pupil', 13), group('teacher', 150), staff(700, ALL)],
  college: [group('student', 32, [0.4, 0.9, 1, 1]), group('teacher', 170, WORKS), staff(700, ALL)],
};

/** Floors of a mall from this one up are offices. */
export const OFFICES_FROM = 9;
/** Below ground there is hardly anybody, but in malls and stations: the share of the numbers above. */
export const BELOW: Readonly<Partial<Record<Kind, number>>> = { mall: 0.7, station: 1, supermarket: 0.6, hospital: 0.35, food: 0.4 };
export const BELOW_ELSE = 0.04;

/** In each car of a train that stood at a platform when it began, and how much fuller or emptier one is than the next. */
export const ABOARD: { car: Morning; spread: number } = { car: [30, 21, 12, 10], spread: 0.5 };

/** On the streets: square metres of street for each who walks there when nothing busy is near, and how many more there are for each hundred people in the houses along it. */
export const PASSERS = { each: 620, perHundred: 2.6, most: 0.035 } as const;

/** How full each room of a floor is beside the others: people for a hundred square metres. What is not here has `ROOM_ELSE`. */
export const ROOM_CROWDS: Readonly<Record<string, number>> = {
  corridor: 4, lobby: 3, core: 1.5, lift: 0, hall: 5, store: 0.4, stock: 0.8, toilet: 6, plant: 0.3, refuse: 0.1, lockers: 0.3, cycles: 0.6, washing: 2, residents: 2,
  'back-office': 6, staffroom: 9, changing: 6, meeting: 8, galley: 10, cold: 0.5, cells: 5, armoury: 1, archive: 0.8, servers: 0.4, print: 2, pantry: 6, records: 1,
  // Offices.
  'floor-open': 10, 'floor-studio': 9, 'floor-tech': 9, 'floor-calls': 16, 'hall-cells': 3, 'hall-legal': 3, 'hall-board': 2, cell: 8, partner: 5, manager: 6, boardroom: 6, 'office-lobby': 4, bureau: 8, 'to-let': 0.1,
  // Hospitals.
  reception: 10, waiting: 22, emergency: 18, ward: 11, consult: 10, treat: 9, theatre: 6, recovery: 9, nurses: 14, laboratory: 6, mortuary: 1, xray: 4, dispensary: 5,
  // Schools.
  classroom: 14, 'class-small': 10, lecture: 20, seminar: 14, library: 7, computers: 10, science: 10, art: 8, music: 7, canteen: 9, 'sports-hall': 4, assembly: 5, 'school-hall': 6,
  // Hotels.
  'hotel-lobby': 7, breakfast: 14, 'restaurant-hall': 10, 'room-single': 5, 'room-double': 5, 'room-twin': 5, 'room-family': 5, suite: 3, lounge: 5, 'hotel-bath': 2,
  // Malls and stations.
  'food-court': 14, 'station-hall': 12, 'metro-hall': 14, 'bus-hall': 12, 'ferry-hall': 9, 'paid-hall': 16, 'platform-hall': 18, 'waiting-room': 14, 'ticket-office': 6, service: 1,
  department: 7, grocery: 7, convenience: 12, restaurant: 14, noodles: 16, cafe: 14, bar: 4, fast_food: 16, bakery: 10, pharmacy: 9, bank: 8, office: 7,
  // Works and others.
  'warehouse-hall': 1.2, 'factory-hall': 4, 'garage-hall': 3, 'depot-hall': 2, deck: 0.5, ramp: 0, gallery: 5, stacks: 5, 'public-hall': 7, nave: 3, auditorium: 1,
};
export const ROOM_ELSE = 5;
