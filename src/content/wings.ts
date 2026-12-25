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
  // Either.
  toilet: { ...back(toilet, { light: 'dark' }), size: [2.8, 15], across: 1.5 },
  changing: { ...back(changing, { light: 'dark' }), size: [8, 48] },
  meeting: { ...back(meeting, { light: 'glass' }), size: [10, 44] },
  staffroom: { ...back(staffroom), size: [9, 42] },
  stock: { ...back(stock, { light: 'dark' }), size: [4, 90], across: 1.6 },
} as const satisfies Record<string, WingRoom>;
export type WingUse = keyof typeof WING_ROOMS;
/** The room behind the main door, and halls behind bays. */
export type HallUse = 'reception' | 'front-desk' | 'engines' | 'gear-hall' | 'office-lobby';
export const HALL_USES: readonly HallUse[] = ['reception', 'front-desk', 'engines', 'gear-hall', 'office-lobby'];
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
  below: programme(['mortuary', 'washhouse', 'stock', 'stock', 'changing'], ['stock', 'washhouse'], { stock: 5, changing: 0.4, linen: 0.8, toilet: 0.3, medicines: 0.3 }, [4, 8], [4, 8]),
} as const satisfies Record<string, Programme>;

const DRILL: Programme['vast'] = ['exercise', 'staffroom', 'mess'];
export const POLICE_FLOORS = {
  /** All of a station on one floor. */
  only: programme(['cells', 'toilet', 'bureau', 'interview', 'armoury', 'changing', 'mess', 'records'], ['bureau', 'interview', 'toilet'], { bureau: 3, stock: 0.5, interview: 0.6, meeting: 0.6, records: 0.5, staffroom: 0.4 }, [3, 5.6], [2.4, 4.6], DRILL),
  ground: programme(['cells', 'interview', 'toilet', 'bureau', 'interview', 'armoury'], ['cells', 'interview', 'toilet', 'bureau'], { bureau: 3, stock: 0.6, interview: 0.8, records: 0.5, meeting: 0.5, staffroom: 0.6, changing: 0.4 }, [3.4, 6.4], [2.8, 5.4], DRILL),
  first: programme(['mess', 'changing', 'records', 'bureau', 'bureau', 'toilet', 'meeting'], ['changing', 'bureau', 'toilet'], { bureau: 4, meeting: 1, records: 0.6, stock: 0.6, interview: 0.3, staffroom: 0.7, changing: 0.4, exercise: 0.7 }, [3.4, 7], [2.8, 5.2], DRILL),
  above: programme(['bureau', 'bureau', 'meeting', 'toilet', 'records'], ['bureau', 'toilet'], { bureau: 5, meeting: 1.2, records: 0.7, stock: 0.6, staffroom: 0.8, interview: 0.3, changing: 0.3 }, [3.2, 7.4], [2.8, 5.2], DRILL),
  below: programme(['stock', 'records', 'changing'], ['stock'], { stock: 3, records: 1.4 }, [3.4, 7], [3.4, 7], DRILL),
} as const satisfies Record<string, Programme>;

export const FIRE_FLOORS = {
  only: programme(['gear', 'bunks', 'mess', 'showers', 'workshop', 'toilet', 'bureau'], ['bunks', 'gear'], { stock: 0.8, bunks: 1, bureau: 1.2, gear: 0.6, workshop: 0.4, staffroom: 0.6, changing: 0.6 }, [3, 5.6], [2.2, 4.6], DRILL),
  ground: programme(['gear', 'workshop', 'toilet', 'bureau'], ['gear', 'bureau'], { stock: 0.8, bureau: 1, gear: 0.8, meeting: 0.6, workshop: 0.5, changing: 0.6, staffroom: 0.6 }, [3, 5.6], [2.4, 5], DRILL),
  first: programme(['bunks', 'mess', 'showers', 'toilet', 'bunks', 'changing', 'bureau'], ['bunks', 'showers', 'toilet'], { bunks: 2, bureau: 1.4, exercise: 1, meeting: 0.8, staffroom: 0.6, stock: 0.6 }, [3.4, 6.6], [2.4, 4.8], DRILL),
  above: programme(['bureau', 'meeting', 'toilet', 'staffroom'], ['bureau', 'toilet'], { bureau: 3, bunks: 1, exercise: 0.8, meeting: 1, stock: 0.7 }, [3.4, 6.6], [2.4, 4.8], DRILL),
  below: programme(['stock', 'changing'], ['stock'], { stock: 3, workshop: 1 }, [3.4, 7], [3.4, 7], DRILL),
} as const satisfies Record<string, Programme>;

const DEEP_OFFICE: Programme['vast'] = ['staffroom', 'archive', 'meeting'];
export const OFFICE_FLOORS = {
  ground: programme(['guard', 'post-room', 'toilet', 'toilet', 'meeting', 'plant'], ['toilet', 'meeting', 'bureau', 'archive', 'staffroom'], { bureau: 4, meeting: 1.4, archive: 1.2, stock: 0.5, staffroom: 0.7, pantry: 0.5, cycles: 0.4, plant: 0.3 }, [3.4, 7], [2.6, 5.4], DEEP_OFFICE),
  below: programme(['plant', 'stock', 'cycles', 'changing', 'plant'], ['stock', 'plant', 'archive'], { stock: 3, archive: 1.4, plant: 0.6, cycles: 0.4 }, [4, 8], [4, 8], DEEP_OFFICE),
} as const satisfies Record<string, Programme>;

/** What lies behind another room, with no way in but through it. What is not here has a store. */
export const BEHIND_OF: Readonly<Partial<Record<WingUse, WingUse>>> = { dispensary: 'medicines', theatre: 'scrub', ward: 'ward-bath', consult: 'treat', waiting: 'toilet', bureau: 'records', mess: 'stock', bunks: 'showers', armoury: 'stock', cells: 'interview' };
/** A piece cut off a corner of a large room, beside its door or at its far side. */
export const CARVED: Readonly<Partial<Record<WingUse, { use: WingUse; from: number; box: readonly [wide: number, deep: number]; far?: true }>>> = {
  ward: { use: 'ward-bath', from: 25, box: [2, 2.3] },
  dispensary: { use: 'medicines', from: 13, box: [99, 2.2], far: true },
  theatre: { use: 'scrub', from: 30, box: [2.5, 2.3] },
};
