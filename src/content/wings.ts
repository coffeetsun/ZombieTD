import { BACK_ROOMS, SMALL_TOILET } from './units.ts';

/**
 * The rooms of large buildings with a purpose, hospitals and stations so far: how large each is, whether it wants
 * windows, and what stands on which floor. `src/sim/building/rules/wings.ts` cuts floors by these.
 */
export interface WingRoom {
  /** Square metres: the least, and as much as is wanted. */
  size: readonly [least: number, most: number];
  /** Metres across at least. */
  across: number;
  /** It must have windows, or rather has none. */
  light?: 'glass' | 'dark';
  /** Where it wants to be. */
  near?: 'door' | 'stairs' | 'bay';
  /** Metres of its door, if it is no plain one. */
  door?: number;
  /** Nothing is between it and the corridor but a wide way. */
  open?: true;
}
const room = (least: number, most: number, across: number, more: Omit<WingRoom, 'size' | 'across'> = {}): WingRoom => ({ size: [least, most], across, ...more });
const { consult, treat, stock, staffroom, changing, meeting, dispensary } = BACK_ROOMS;
const toilet = SMALL_TOILET;
const back = ({ size: [least, most], across }: { size: readonly [number, number]; across: number }, more: Omit<WingRoom, 'size' | 'across'> = {}): WingRoom => room(least, most, across, more);
/** A bed is wheeled through these. */
const BED = 1.2;

export const WING_ROOMS = {
  // Malls: a stall of the food court, and the way that goods come.
  stall: room(8, 32, 2.4),
  service: room(5, 200, 1.2),
  // Mostly halls of their own, laid out before anything else.
  reception: room(20, 90, 3.4, { near: 'door', open: true }),
  'front-desk': room(9, 44, 2.5, { near: 'door', open: true }),
  // Hospitals.
  waiting: room(14, 60, 3, { near: 'door', open: true }),
  emergency: room(30, 90, 4.2, { near: 'door', door: BED }),
  dispensary: { ...back(dispensary, { near: 'door' }), size: [13, 44], across: 3.2 },
  medicines: room(4, 18, 1.6, { light: 'dark', near: 'stairs' }),
  xray: room(16, 44, 3.4, { light: 'dark', door: BED }),
  consult: back(consult, { light: 'glass' }),
  treat: back(treat, { door: BED }),
  ward: room(16, 54, 2.9, { light: 'glass', door: BED }),
  /** The bathroom of one ward. */
  'ward-bath': room(3.2, 7, 1.6),
  nurses: room(8, 28, 2.4, { near: 'stairs', open: true }),
  linen: room(5, 20, 1.8, { light: 'dark' }),
  /** Baths and showers for a whole floor. */
  wash: room(6, 20, 2, { light: 'dark' }),
  theatre: room(24, 62, 4.2, { light: 'dark', door: BED }),
  scrub: room(3.6, 12, 1.7),
  recovery: room(22, 74, 3.6, { door: BED }),
  laboratory: room(16, 54, 3, { light: 'glass' }),
  mortuary: room(16, 64, 3.2, { light: 'dark', near: 'bay', door: BED }),
  washhouse: room(16, 70, 3, { near: 'bay' }),
  // Stations.
  bureau: room(11, 68, 2.7, { light: 'glass' }),
  interview: room(7.5, 17, 2.3, { light: 'dark' }),
  cells: room(17, 64, 3.8, { light: 'dark', near: 'bay' }),
  armoury: room(5, 17, 1.9, { light: 'dark' }),
  records: room(9, 36, 2.2, { light: 'dark' }),
  mess: room(14, 64, 3, { light: 'glass' }),
  bunks: room(14, 66, 2.8, { light: 'glass' }),
  gear: room(8, 44, 2.2, { near: 'bay' }),
  workshop: room(11, 48, 2.6, { near: 'bay' }),
  showers: room(5, 24, 1.9, { light: 'dark' }),
  /** To train in, or to learn to walk again. */
  exercise: room(24, 90, 3.6),
  // Firms: what one comes into, and the rooms beside it.
  'floor-open': room(12, 2000, 3),
  'floor-studio': room(12, 2000, 3),
  'floor-tech': room(12, 2000, 3),
  'floor-calls': room(12, 2000, 3),
  'hall-cells': room(5, 600, 1.4),
  'hall-legal': room(5, 600, 1.4),
  'hall-board': room(5, 600, 1.4),
  'to-let': room(8, 5000, 2),
  cell: room(7.5, 17, 2.3, { light: 'glass' }),
  partner: room(12, 32, 3, { light: 'glass' }),
  manager: room(9, 26, 2.6, { light: 'glass' }),
  boardroom: room(26, 90, 4, { light: 'glass' }),
  pantry: room(5.5, 30, 2),
  print: room(4.5, 18, 1.8, { light: 'dark' }),
  archive: room(4.5, 40, 1.8, { light: 'dark' }),
  servers: room(4.5, 24, 1.8, { light: 'dark' }),
  // What all firms of a building share.
  'post-room': room(8, 40, 2.4, { light: 'dark', near: 'door' }),
  guard: room(6, 18, 2.1, { near: 'door' }),
  plant: room(10, 90, 2.6, { light: 'dark' }),
  cycles: room(12, 90, 2.8, { near: 'stairs' }),
  // Schools, from the smallest children to students.
  classroom: room(38, 76, 5, { light: 'glass' }),
  'class-small': room(13, 37, 2.9, { light: 'glass' }),
  playroom: room(20, 76, 3.6, { light: 'glass' }),
  nap: room(11, 46, 2.8),
  'toilet-low': room(4.5, 20, 1.8, { light: 'dark' }),
  science: room(44, 96, 5, { light: 'glass' }),
  prep: room(6, 26, 1.9),
  art: room(38, 92, 4.6, { light: 'glass' }),
  music: room(30, 84, 4.4),
  library: room(44, 170, 4.8, { light: 'glass' }),
  computers: room(34, 82, 4.4),
  lecture: room(60, 230, 6),
  seminar: room(16, 42, 3, { light: 'glass' }),
  head: room(11, 32, 2.8, { light: 'glass', near: 'door' }),
  caretaker: room(6, 20, 2, { near: 'door' }),
  'sick-room': room(8, 26, 2.4, { near: 'door' }),
  /** Where whoever learns after school says that they are there. */
  'desk-hall': room(9, 40, 2.4, { near: 'door', open: true }),
  // Hotels: a room is as large as this together with its bathroom.
  'room-single': room(12, 20, 2.9, { light: 'glass' }),
  'room-double': room(17, 29, 2.9, { light: 'glass' }),
  'room-twin': room(18, 31, 2.9, { light: 'glass' }),
  'room-family': room(27, 46, 3.2, { light: 'glass' }),
  suite: room(40, 86, 4, { light: 'glass' }),
  'hotel-bath': room(2.9, 9, 1.45),
  lounge: room(10, 80, 2.8, { light: 'glass' }),
  /** Ice and something cold to drink. */
  nook: room(3, 16, 1.6, { open: true }),
  /** For weddings and for talks. */
  function: room(24, 110, 4),
  luggage: room(7, 34, 2.2, { near: 'door' }),
  breakfast: room(20, 130, 3.4, { light: 'glass' }),
  'hotel-bar': room(26, 130, 4),
  // Works: what lies at the side of a hall, and smaller ones over it.
  'works-office': room(8, 60, 2.6, { near: 'door' }),
  drivers: room(7, 24, 2.4, { near: 'bay', open: true }),
  cage: room(8, 48, 2.6, { light: 'dark' }),
  toolroom: room(8, 36, 2.4, { light: 'dark' }),
  quality: room(9, 36, 2.6),
  'materials-store': room(12, 240, 3.2, { near: 'bay', door: 2.4 }),
  'goods-store': room(12, 240, 3.2, { near: 'bay', door: 2.4 }),
  'front-office': room(7, 30, 2.4, { near: 'door', open: true }),
  'oil-store': room(4, 16, 1.7, { light: 'dark' }),
  'fuel-store': room(7, 36, 2.4, { near: 'bay' }),
  'duty-room': room(9, 44, 2.6, { near: 'door' }),
  'feed-store': room(6, 44, 2.2),
  'light-unit': room(44, 270, 5, { door: 1.8 }),
  // Stations and car parks.
  'ticket-office': room(8, 70, 2.8, { near: 'door' }),
  'waiting-room': room(14, 140, 3.4, { near: 'door', open: true }),
  'lost-property': room(8, 44, 2.4),
  'control-room': room(10, 54, 3),
  'deck-lobby': room(4, 60, 1.8, { open: true }),
  ramp: room(60, 90, 4, { light: 'dark' }),
  'sweeper-store': room(8, 24, 2.6, { door: 1.8 }),
  // Places for everybody.
  vestry: room(8, 44, 2.4),
  parish: room(20, 130, 4, { door: 1.8 }),
  ablution: room(8, 44, 2.3, { near: 'door' }),
  childrens: room(16, 100, 3.6, { open: true }),
  'study-room': room(14, 70, 3.2, { light: 'glass' }),
  'closed-stack': room(12, 400, 3, { light: 'dark' }),
  cloakroom: room(8, 50, 2.4, { near: 'door', open: true }),
  collection: room(13, 300, 3, { light: 'dark', door: 1.8 }),
  conservation: room(14, 90, 3),
  'box-office': room(8.5, 26, 2.6, { near: 'door' }),
  'foyer-bar': room(14, 90, 3, { open: true }),
  dressing: room(9, 44, 2.6, { light: 'dark' }),
  props: room(12, 90, 3, { light: 'dark', door: 1.8 }),
  projection: room(8, 28, 2.4, { light: 'dark' }),
  chamber: room(48, 260, 6.4, { door: 1.8 }),
  courtroom: room(48, 230, 6.4, { door: 1.8 }),
  'kit-store': room(10, 80, 2.6, { light: 'dark', door: 1.8 }),
  // Below ground.
  'boiler-room': room(3.6, 90, 1.7, { light: 'dark' }),
  larder: room(4, 12, 1.7, { light: 'dark' }),
  'hobby-room': room(12, 34, 3),
  cold: room(4.5, 40, 1.9, { light: 'dark' }),
  washing: room(8, 60, 2.4),
  refuse: room(6, 30, 2.1, { light: 'dark' }),
  // Either.
  toilet: { ...back(toilet, { light: 'dark' }), size: [2.8, 15], across: 1.5 },
  changing: { ...back(changing, { light: 'dark' }), size: [8, 48] },
  meeting: { ...back(meeting, { light: 'glass' }), size: [10, 44] },
  staffroom: { ...back(staffroom), size: [9, 42] },
  stock: { ...back(stock, { light: 'dark' }), size: [4, 90], across: 1.6 },
} as const satisfies Record<string, WingRoom>;
export type WingUse = keyof typeof WING_ROOMS;
/** The room behind the main door, and halls behind bays. */
export const HALL_USES = ['reception', 'front-desk', 'engines', 'gear-hall', 'office-lobby', 'school-hall', 'sports-hall', 'assembly', 'canteen', 'hotel-lobby', 'restaurant-hall', 'pool-hall', 'food-court', 'warehouse-hall', 'factory-hall', 'garage-hall', 'depot-hall', 'barn', 'glasshouse', 'tank-hall', 'station-hall', 'paid-hall', 'platform-hall', 'metro-hall', 'bus-hall', 'ferry-hall', 'deck', 'void-deck', 'nave', 'synagogue-hall', 'prayer-hall', 'temple-hall', 'shrine-room', 'quiet-hall', 'stacks', 'gallery', 'foyer', 'auditorium', 'public-hall', 'community-hall', 'shed', 'garage', 'kiosk', 'hut', 'shelter', 'plant-hut', 'boathouse', 'bunker', 'cellar-hall', 'cages-hall', 'stock-hall'] as const;
export type HallUse = (typeof HALL_USES)[number];
export const wingRoom = (use: string): WingRoom | undefined => (WING_ROOMS as Readonly<Record<string, WingRoom>>)[use];

/** What a floor is made of. */
export interface Programme {
  /** What it cannot be without, the most important first. */
  must: readonly WingUse[];
  /** What a floor has again for every so many square metres more. */
  again: readonly WingUse[];
  /** What all else is, with how much of it is wanted. */
  more: Readonly<Partial<Record<WingUse, number>>>;
  /** Metres along the corridor of rooms with windows and without. */
  lit: readonly [least: number, most: number];
  dark: readonly [least: number, most: number];
  /** What large rooms without windows are when nothing else suits them: no store above ground is that large. */
  vast: readonly [WingUse, ...WingUse[]];
  /** Rooms deeper than this are cut in two, one behind the other, and larger ones are too large. */
  deep?: number;
  large?: number;
  /** Square metres that a room with windows is meant to have, wherever the depth of the floor allows it. */
  area?: readonly [least: number, most: number];
  /** The share of rooms with windows that are small all the same. */
  mixed?: number;
  /** Metres across that such a room has at least. */
  least?: number;
}

const programme = (must: readonly WingUse[], again: readonly WingUse[], more: Programme['more'], lit: Programme['lit'] = [3.2, 6], dark: Programme['dark'] = [2.8, 5.4], vast: Programme['vast'] = ['exercise', 'waiting', 'staffroom']): Programme => ({ must, again, more, lit, dark, vast });
/** Square metres after which a floor has everything in `again` once more. */
export const AGAIN = 900;

export const HOSPITAL_FLOORS = {
  ground: programme(['emergency', 'xray', 'dispensary', 'waiting', 'consult', 'consult', 'consult', 'toilet', 'toilet', 'treat'], ['consult', 'waiting', 'toilet', 'treat', 'xray', 'staffroom'], { consult: 4, treat: 1, meeting: 0.7, waiting: 1, stock: 1, staffroom: 0.6, changing: 0.5, toilet: 0.5 }, [3, 6], [2.8, 5.6]),
  wards: programme(['nurses', 'medicines', 'linen', 'wash', 'ward', 'ward', 'ward', 'ward', 'staffroom'], ['nurses', 'wash', 'linen', 'medicines'], { ward: 9, consult: 0.4, exercise: 0.4, stock: 0.9, treat: 0.8, wash: 0.8, meeting: 0.3, staffroom: 0.5, linen: 0.5 }, [3.4, 6.2], [2.4, 4.6]),
  theatres: programme(['theatre', 'recovery', 'theatre', 'laboratory', 'nurses', 'changing', 'medicines', 'stock', 'toilet'], ['theatre', 'recovery', 'laboratory', 'changing'], { stock: 0.9, theatre: 0.5, medicines: 0.4, linen: 0.4, laboratory: 1, staffroom: 0.8, meeting: 0.8, consult: 1, recovery: 0.6, changing: 0.6, toilet: 0.4 }, [3.8, 7.6], [4.6, 7.4]),
  /** Patients come here for a day. */
  practices: programme(['waiting', 'consult', 'consult', 'consult', 'consult', 'treat', 'toilet', 'toilet', 'xray', 'laboratory'], ['waiting', 'treat', 'toilet', 'consult', 'consult'], { consult: 6, treat: 1.6, exercise: 0.7, stock: 0.8, meeting: 0.8, waiting: 0.7, toilet: 0.4, staffroom: 0.5 }, [3, 5.2], [2.8, 5]),
  below: programme(['mortuary', 'washhouse', 'plant', 'stock', 'stock', 'changing'], ['stock', 'washhouse'], { stock: 5, changing: 0.4, linen: 0.8, toilet: 0.3, medicines: 0.3 }, [4, 8], [4, 8]),
} as const satisfies Record<string, Programme>;

const DRILL: Programme['vast'] = ['exercise', 'staffroom', 'mess'];
export const POLICE_FLOORS = {
  /** All of a station on one floor. */
  only: programme(['cells', 'toilet', 'bureau', 'interview', 'armoury', 'changing', 'mess', 'records'], ['bureau', 'interview', 'toilet'], { bureau: 3, stock: 0.5, interview: 0.6, meeting: 0.6, records: 0.5, staffroom: 0.4 }, [3, 5.6], [2.4, 4.6], DRILL),
  ground: programme(['cells', 'interview', 'toilet', 'bureau', 'interview', 'armoury'], ['cells', 'interview', 'toilet', 'bureau'], { bureau: 3, stock: 0.6, interview: 0.8, records: 0.5, meeting: 0.5, staffroom: 0.6, changing: 0.4 }, [3.4, 6.4], [2.8, 5.4], DRILL),
  first: programme(['mess', 'changing', 'records', 'bureau', 'bureau', 'toilet', 'meeting'], ['changing', 'bureau', 'toilet'], { bureau: 4, meeting: 1, records: 0.6, stock: 0.6, interview: 0.3, staffroom: 0.7, changing: 0.4, exercise: 0.7 }, [3.4, 7], [2.8, 5.2], DRILL),
  above: programme(['bureau', 'bureau', 'meeting', 'toilet', 'records'], ['bureau', 'toilet'], { bureau: 5, meeting: 1.2, records: 0.7, stock: 0.6, staffroom: 0.8, interview: 0.3, changing: 0.3 }, [3.2, 7.4], [2.8, 5.2], DRILL),
  below: programme(['stock', 'plant', 'records', 'changing'], ['stock'], { stock: 3, records: 1.4 }, [3.4, 7], [3.4, 7], DRILL),
} as const satisfies Record<string, Programme>;

export const FIRE_FLOORS = {
  only: programme(['gear', 'bunks', 'mess', 'showers', 'workshop', 'toilet', 'bureau'], ['bunks', 'gear'], { stock: 0.8, bunks: 1, bureau: 1.2, gear: 0.6, workshop: 0.4, staffroom: 0.6, changing: 0.6 }, [3, 5.6], [2.2, 4.6], DRILL),
  ground: programme(['gear', 'workshop', 'toilet', 'bureau'], ['gear', 'bureau'], { stock: 0.8, bureau: 1, gear: 0.8, meeting: 0.6, workshop: 0.5, changing: 0.6, staffroom: 0.6 }, [3, 5.6], [2.4, 5], DRILL),
  first: programme(['bunks', 'mess', 'showers', 'toilet', 'bunks', 'changing', 'bureau'], ['bunks', 'showers', 'toilet'], { bunks: 2, bureau: 1.4, exercise: 1, meeting: 0.8, staffroom: 0.6, stock: 0.6 }, [3.4, 6.6], [2.4, 4.8], DRILL),
  above: programme(['bureau', 'meeting', 'toilet', 'staffroom'], ['bureau', 'toilet'], { bureau: 3, bunks: 1, exercise: 0.8, meeting: 1, stock: 0.7 }, [3.4, 6.6], [2.4, 4.8], DRILL),
  below: programme(['stock', 'plant', 'changing'], ['stock'], { stock: 3, workshop: 1 }, [3.4, 7], [3.4, 7], DRILL),
} as const satisfies Record<string, Programme>;

/** Town halls and courts. */
export const CIVIC_FLOORS = {
  ground: programme(['bureau', 'toilet', 'toilet', 'guard', 'bureau', 'meeting', 'archive', 'bureau'], ['toilet', 'bureau', 'meeting', 'archive', 'staffroom'], { bureau: 6, meeting: 1, archive: 1.4, records: 0.6, stock: 0.5, staffroom: 0.5, print: 0.4 }, [3.2, 6.6], [2.8, 5.4], ['staffroom', 'archive', 'meeting']),
  court: programme(['cells', 'toilet', 'toilet', 'guard', 'bureau', 'interview', 'interview', 'archive'], ['toilet', 'bureau', 'interview', 'archive', 'meeting'], { bureau: 5, meeting: 1.4, interview: 0.9, archive: 1.4, records: 0.8, stock: 0.4, staffroom: 0.5 }, [3.2, 6.6], [2.8, 5.4], ['staffroom', 'archive', 'meeting']),
  above: programme(['toilet', 'bureau', 'bureau', 'meeting', 'archive'], ['toilet', 'bureau', 'meeting'], { bureau: 6, meeting: 1.4, archive: 1, stock: 0.6, staffroom: 0.8, print: 0.4 }, [3.2, 7], [2.8, 5.4], ['staffroom', 'archive', 'meeting']),
  below: programme(['plant', 'archive', 'stock'], ['stock', 'archive', 'plant'], { archive: 3, stock: 2, plant: 0.4 }, [3.6, 7], [3.6, 7], ['staffroom', 'archive']),
} as const satisfies Record<string, Programme>;

const DEEP_OFFICE: Programme['vast'] = ['staffroom', 'archive', 'meeting'];
export const OFFICE_FLOORS = {
  ground: programme(['guard', 'post-room', 'toilet', 'toilet', 'meeting', 'plant'], ['toilet', 'meeting', 'bureau', 'archive', 'staffroom'], { bureau: 4, meeting: 1.4, archive: 1.2, stock: 0.5, staffroom: 0.7, pantry: 0.5, cycles: 0.4, plant: 0.3 }, [3.4, 7], [2.6, 5.4], DEEP_OFFICE),
  below: programme(['plant', 'stock', 'cycles', 'changing', 'plant'], ['stock', 'plant', 'archive'], { stock: 3, archive: 1.4, plant: 0.6, cycles: 0.4 }, [4, 8], [4, 8], DEEP_OFFICE),
} as const satisfies Record<string, Programme>;

const school = (must: readonly WingUse[], again: readonly WingUse[], more: Programme['more'], lit: Programme['lit'] = [6.4, 9.4], area: Programme['area'] = [46, 70]): Programme => ({ ...programme(must, again, more, lit, [3, 6.4], ['library', 'computers', 'music', 'staffroom']), deep: 12.4, large: 78, area });
/** Rooms for one subject: a floor above the ground has two of these by turns. */
export const SUBJECTS = ['science', 'art', 'library', 'music', 'computers'] as const satisfies readonly WingUse[];
export const SCHOOL_FLOORS = {
  school: {
    ground: { mixed: 0.45, ...school(['caretaker', 'bureau', 'head', 'staffroom', 'sick-room', 'toilet', 'toilet', 'classroom', 'classroom'], ['toilet', 'toilet', 'classroom', 'classroom', 'classroom', 'stock'], { classroom: 8, stock: 0.6, meeting: 0.5, 'class-small': 0.7, bureau: 0.4, staffroom: 0.3, lecture: 0.2, library: 0.2 }) },
    above: { mixed: 0.16, ...school(['toilet', 'toilet', 'classroom', 'classroom', 'classroom'], ['toilet', 'toilet', 'classroom', 'classroom', 'stock'], { classroom: 9, stock: 0.7, 'class-small': 0.9, bureau: 0.3, meeting: 0.3, lecture: 0.2, library: 0.2 }) },
  },
  /** Lecture halls, seminars and the rooms of whoever teaches. */
  college: {
    ground: school(['caretaker', 'lecture', 'bureau', 'lecture', 'toilet', 'toilet', 'seminar', 'seminar', 'library'], ['toilet', 'toilet', 'lecture', 'seminar', 'classroom', 'bureau', 'staffroom'], { seminar: 4, classroom: 3, bureau: 3, stock: 0.6, meeting: 0.8, lecture: 0.6, computers: 0.5 }, [4, 9.4], [24, 84]),
    above: school(['toilet', 'toilet', 'lecture', 'seminar', 'seminar', 'bureau', 'bureau'], ['toilet', 'toilet', 'lecture', 'classroom', 'staffroom'], { seminar: 5, bureau: 5, classroom: 2.4, stock: 0.6, meeting: 0.7, computers: 0.6, science: 0.5 }, [3.4, 9], [20, 76]),
  },
  nursery: {
    ground: { ...school(['playroom', 'toilet-low', 'nap', 'pantry', 'playroom', 'staffroom'], ['playroom', 'toilet-low', 'nap'], { playroom: 6, 'class-small': 0.5, stock: 0.8 }, [4.4, 8.4], [24, 52]), vast: ['nap', 'staffroom'] as const },
    above: { ...school(['playroom', 'toilet-low', 'nap', 'playroom', 'bureau'], ['playroom', 'toilet-low'], { playroom: 6, 'class-small': 0.5, stock: 0.8 }, [4.4, 8.4], [24, 52]), vast: ['nap', 'staffroom'] as const },
  },
  /** For learning more after school, in a floor or two of a block. */
  tuition: {
    ground: { ...programme(['desk-hall', 'class-small', 'toilet', 'class-small', 'bureau'], ['toilet', 'class-small', 'class-small'], { 'class-small': 8, stock: 0.6, meeting: 0.3 }, [3.2, 5.6], [2.6, 4.6], ['computers', 'staffroom']) },
    above: { ...programme(['class-small', 'toilet', 'class-small', 'class-small'], ['toilet', 'class-small', 'bureau'], { 'class-small': 9, stock: 0.6, bureau: 0.5, computers: 0.6 }, [3.2, 5.6], [2.6, 4.6], ['computers', 'staffroom']) },
  },
  below: programme(['plant', 'stock', 'stock', 'cycles'], ['stock', 'plant'], { stock: 4, plant: 0.6, archive: 0.8 }, [4, 8], [4, 8], ['staffroom', 'archive']),
} as const;

const nights = (must: readonly WingUse[], again: readonly WingUse[], more: Programme['more'], area: Programme['area'], least: number): Programme => ({ ...programme(must, again, more, [3.4, 4.8], [4.4, 7.6], ['function', 'exercise']), deep: 99, mixed: 0.3, large: 40, area, least });
export const HOTEL_FLOORS = {
  hotel: {
    ground: programme(['bureau', 'luggage', 'toilet', 'toilet', 'hotel-bar', 'staffroom', 'meeting'], ['toilet', 'meeting', 'lounge', 'staffroom'], { lounge: 2, meeting: 2, bureau: 1.4, stock: 0.5, staffroom: 0.5, luggage: 0.4, breakfast: 0.4, function: 3, exercise: 0.6, treat: 0.5 }, [3.8, 7.6], [3.4, 7.4], ['function', 'exercise', 'staffroom']),
    rooms: nights(['linen', 'room-double', 'room-twin', 'nook'], ['linen', 'nook'], { 'room-double': 6, 'room-twin': 4, 'room-single': 2.4, 'room-family': 1.2, linen: 0.3, stock: 0.3, function: 1.6, treat: 0.9, exercise: 0.6, staffroom: 0.3 }, [20, 29], 3.8),
    /** The top of a tall one. */
    suites: nights(['suite', 'suite', 'linen', 'lounge'], ['linen'], { suite: 8, 'room-double': 1, linen: 0.3, stock: 0.3, function: 1.6, treat: 0.9, exercise: 0.6, staffroom: 0.3 }, [42, 62], 4.6),
    /** One floor low down, to swim, to train or to meet. */
    pool: programme(['changing', 'changing', 'exercise', 'toilet', 'toilet'], ['toilet', 'lounge'], { lounge: 2, exercise: 1, treat: 1.6, stock: 0.6 }, [4, 7], [2.6, 5.4], ['staffroom', 'exercise']),
    training: programme(['exercise', 'changing', 'changing', 'lounge', 'treat', 'toilet'], ['exercise', 'toilet'], { exercise: 1.2, treat: 2, lounge: 2, stock: 0.6 }, [5, 9], [2.6, 5.4], ['staffroom', 'exercise']),
    meetings: programme(['meeting', 'meeting', 'toilet', 'toilet', 'pantry', 'lounge', 'boardroom'], ['meeting', 'toilet', 'pantry'], { meeting: 6, boardroom: 1, lounge: 1.6, bureau: 1, stock: 0.6 }, [4.4, 8.6], [2.8, 6], ['staffroom', 'meeting']),
    below: programme(['washhouse', 'linen', 'changing', 'staffroom', 'plant', 'stock'], ['stock', 'plant', 'linen'], { stock: 3, linen: 1, plant: 0.6, archive: 0.4 }, [4, 8], [4, 8], ['staffroom', 'archive']),
  },
  guesthouse: {
    ground: nights(['breakfast', 'bureau', 'pantry', 'room-double', 'toilet'], [], { 'room-double': 4, 'room-single': 3, 'room-twin': 2, stock: 0.5, lounge: 0.3 }, [17, 26], 3.85),
    rooms: nights(['linen', 'room-double', 'room-single'], [], { 'room-double': 4, 'room-single': 3, 'room-twin': 3, 'room-family': 0.6, stock: 0.3 }, [16, 25], 3.85),
  },
} as const satisfies Record<string, Record<string, Programme>>;

/** What lies behind another room, with no way in but through it. What is not here has a store. */
export const BEHIND_OF: Readonly<Partial<Record<WingUse, WingUse>>> = { dispensary: 'medicines', theatre: 'scrub', ward: 'ward-bath', consult: 'treat', waiting: 'toilet', bureau: 'records', science: 'prep', mess: 'stock', bunks: 'showers', armoury: 'stock', cells: 'interview' };
/** A piece cut off a corner of a large room, beside its door, at its far side, or all along one end. `keeps` is how many metres of corridor the large room has left at least. */
export const CARVED: Readonly<Partial<Record<WingUse, { use: WingUse; from: number; box: readonly [wide: number, deep: number]; far?: true; end?: true; keeps?: number }>>> = {
  ward: { use: 'ward-bath', from: 25, box: [2, 2.3] },
  dispensary: { use: 'medicines', from: 13, box: [99, 2.2], far: true },
  theatre: { use: 'scrub', from: 30, box: [2.5, 2.3] },
  'room-single': { use: 'hotel-bath', from: 10, box: [2.15, 2.6], keeps: 1.55 },
  'room-double': { use: 'hotel-bath', from: 13, box: [2.15, 2.6], keeps: 1.55 },
  'room-twin': { use: 'hotel-bath', from: 13, box: [2.15, 2.6], keeps: 1.55 },
  'room-family': { use: 'hotel-bath', from: 20, box: [2, 2.6], keeps: 1.55 },
  suite: { use: 'hotel-bath', from: 30, box: [2.5, 2.9], keeps: 1.55 },
  science: { use: 'prep', from: 56, box: [3, 99], end: true },
};
