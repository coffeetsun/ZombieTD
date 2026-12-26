import { type Trade, TRADES } from './trades.ts';

/**
 * Doors between the rooms of a floor. Which rooms have one, how it looks and how often it is shut. Between living
 * rooms, kitchens and halls the way stands open.
 */
export const LEAF_LOOKS = ['wood', 'white', 'dark', 'glass', 'steel', 'swing', 'bars', 'strips', 'ward', 'pane'] as const;
export type LeafLook = (typeof LEAF_LOOKS)[number];

export interface InnerDoorFacts {
  /** One of these: a home chooses once for all its rooms. */
  looks: readonly LeafLook[];
  /** How often it is shut, from 0 to 1. Otherwise it is ajar. */
  shut: number;
  /** Of two rooms the one with the higher rank says what is between them. */
  rank: number;
}
const door = (rank: number, shut: number, ...looks: LeafLook[]): InnerDoorFacts => ({ rank, shut, looks });
const HOME: readonly LeafLook[] = ['wood', 'white', 'dark', 'white', 'wood'];

const SHOP_DOORS: Partial<Record<Trade, InnerDoorFacts>> = {
  bar: door(2, 0.7, 'dark', 'wood'),
  office: door(2, 0.6, 'glass', 'white', 'wood'),
  salon: door(2, 0.4, 'glass', 'white'),
  clinic: door(2, 0.5, 'glass', 'white'),
};

export const INNER_DOORS: Readonly<Record<string, InnerDoorFacts>> = {
  // Homes.
  bath: door(9, 0.8, ...HOME),
  wc: door(9, 0.8, ...HOME),
  bedroom: door(8, 0.35, ...HOME),
  bedsit: door(8, 0.35, ...HOME),
  study: door(7, 0.3, ...HOME),
  utility: door(6, 0.55, ...HOME),
  closet: door(6, 0.75, ...HOME),
  // A block's own rooms.
  store: door(7, 0.9, 'steel'),
  plant: door(8, 1, 'steel'),
  refuse: door(8, 1, 'steel'),
  lockers: door(7, 0.8, 'steel'),
  cycles: door(7, 0.7, 'steel'),
  washing: door(6, 0.4, 'glass'),
  residents: door(6, 0.3, 'glass'),
  // Shops: the way in from a landing, and what lies behind.
  ...Object.fromEntries(TRADES.map((t) => [t, SHOP_DOORS[t] ?? door(2, 0.35, 'glass', 'wood', 'glass', 'dark')])),
  toilet: door(9, 0.9, 'white', 'wood', 'dark'),
  galley: door(5, 0.5, 'swing'),
  cold: door(8, 1, 'steel'),
  stock: door(6, 0.5, 'strips', 'swing', 'steel'),
  'back-office': door(7, 0.6, 'wood', 'white'),
  staffroom: door(6, 0.5, 'white', 'wood'),
  changing: door(6, 0.7, 'white', 'dark'),
  meeting: door(4, 0.35, 'glass', 'glass', 'wood'),
  consult: door(6, 0.6, 'white', 'wood'),
  treat: door(7, 0.5, 'white', 'glass'),
  dispensary: door(7, 0.7, 'white', 'glass'),
  cells: door(8, 0.3, 'bars'),
  armoury: door(9, 1, 'bars', 'steel'),
  // Hospitals. Waiting rooms and nurses' stations stand open.
  emergency: door(5, 0.3, 'ward'),
  medicines: door(9, 0.95, 'white', 'steel'),
  xray: door(8, 0.8, 'steel', 'ward'),
  ward: door(6, 0.35, 'ward'),
  'ward-bath': door(9, 0.75, 'white'),
  linen: door(7, 0.8, 'white'),
  wash: door(7, 0.7, 'white'),
  theatre: door(8, 0.8, 'ward'),
  scrub: door(9, 0.6, 'glass', 'ward'),
  recovery: door(6, 0.4, 'ward'),
  laboratory: door(7, 0.7, 'glass', 'white'),
  mortuary: door(9, 0.9, 'steel'),
  washhouse: door(6, 0.5, 'swing', 'steel'),
  exercise: door(5, 0.4, 'glass'),
  // Stations.
  bureau: door(5, 0.45, 'glass', 'wood'),
  interview: door(7, 0.7, 'steel', 'wood'),
  records: door(7, 0.8, 'wood', 'steel'),
  mess: door(4, 0.3, 'swing', 'glass'),
  bunks: door(6, 0.5, 'wood', 'white'),
  gear: door(5, 0.4, 'swing', 'steel'),
  workshop: door(5, 0.4, 'swing', 'steel'),
  showers: door(8, 0.7, 'white'),
  engines: door(3, 0.5, 'steel'),
  'gear-hall': door(3, 0.5, 'steel'),
  // Offices: one comes to a firm through glass, or through wood.
  'office-lobby': door(1, 0.1, 'glass'),
  'floor-open': door(3, 0.4, 'glass'),
  'floor-studio': door(3, 0.2, 'glass'),
  'floor-tech': door(3, 0.2, 'glass'),
  'floor-calls': door(3, 0.4, 'glass', 'white'),
  'hall-cells': door(3, 0.4, 'glass', 'wood'),
  'hall-legal': door(3, 0.6, 'dark'),
  'hall-board': door(3, 0.5, 'glass', 'dark'),
  'to-let': door(3, 0.8, 'glass'),
  cell: door(6, 0.5, 'wood', 'glass', 'white'),
  partner: door(6, 0.7, 'dark', 'wood'),
  manager: door(6, 0.4, 'glass', 'wood'),
  boardroom: door(6, 0.6, 'dark', 'glass'),
  pantry: door(4, 0.2, 'glass', 'white'),
  print: door(5, 0.3, 'white', 'glass'),
  archive: door(7, 0.8, 'wood', 'white'),
  servers: door(8, 0.95, 'steel'),
  'post-room': door(6, 0.4, 'white', 'steel'),
  guard: door(7, 0.4, 'steel', 'wood'),
  // Schools.
  classroom: door(6, 0.4, 'glass', 'wood', 'white'),
  'class-small': door(6, 0.4, 'glass', 'white'),
  playroom: door(5, 0.3, 'glass', 'white'),
  nap: door(7, 0.6, 'white'),
  'toilet-low': door(8, 0.5, 'white'),
  science: door(6, 0.6, 'glass', 'wood'),
  prep: door(8, 0.9, 'wood', 'white'),
  art: door(6, 0.4, 'glass', 'wood'),
  music: door(7, 0.7, 'wood', 'dark'),
  library: door(5, 0.4, 'glass'),
  computers: door(6, 0.7, 'glass', 'white'),
  lecture: door(5, 0.5, 'dark', 'wood'),
  seminar: door(6, 0.5, 'wood', 'glass'),
  head: door(7, 0.6, 'dark', 'wood'),
  caretaker: door(7, 0.6, 'steel', 'wood'),
  'sick-room': door(7, 0.6, 'white'),
  'sports-hall': door(4, 0.5, 'swing', 'steel'),
  assembly: door(4, 0.4, 'swing', 'dark'),
  canteen: door(3, 0.3, 'swing', 'glass'),
  // Hotels: every room is shut, and some are ajar where nobody pulled the door to.
  'room-single': door(7, 0.85, 'wood', 'dark', 'white'),
  'room-double': door(7, 0.85, 'wood', 'dark', 'white'),
  'room-twin': door(7, 0.85, 'wood', 'dark', 'white'),
  'room-family': door(7, 0.85, 'wood', 'dark', 'white'),
  suite: door(7, 0.8, 'dark', 'wood'),
  'hotel-bath': door(9, 0.5, 'white', 'glass'),
  function: door(5, 0.5, 'dark', 'wood'),
  luggage: door(6, 0.5, 'white', 'wood'),
  lounge: door(3, 0.2, 'glass'),
  breakfast: door(3, 0.2, 'glass', 'wood'),
  'hotel-bar': door(3, 0.4, 'dark', 'glass'),
  'restaurant-hall': door(3, 0.3, 'glass'),
  'pool-hall': door(4, 0.6, 'glass'),
  // Malls.
  service: door(4, 0.6, 'steel', 'swing'),
  // Works.
  'works-office': door(6, 0.4, 'glass', 'white'),
  cage: door(9, 0.9, 'bars'),
  toolroom: door(6, 0.5, 'steel', 'bars'),
  quality: door(6, 0.6, 'white', 'glass'),
  'materials-store': door(4, 0.3, 'strips', 'steel'),
  'goods-store': door(4, 0.3, 'strips', 'steel'),
  'oil-store': door(9, 0.9, 'steel'),
  'fuel-store': door(8, 0.8, 'steel'),
  'duty-room': door(5, 0.4, 'glass', 'wood'),
  'feed-store': door(5, 0.5, 'wood', 'strips'),
  'light-unit': door(6, 0.6, 'steel', 'swing'),
  // Stations and car parks.
  'ticket-office': door(7, 0.9, 'white', 'glass'),
  'lost-property': door(6, 0.5, 'white', 'wood'),
  'control-room': door(8, 0.7, 'steel', 'glass'),
  'deck-lobby': door(5, 0.5, 'glass'),
  'sweeper-store': door(7, 0.7, 'steel', 'bars'),
  // Places for everybody.
  vestry: door(7, 0.7, 'wood', 'dark'),
  parish: door(5, 0.4, 'wood', 'white', 'glass'),
  ablution: door(6, 0.4, 'white', 'glass'),
  childrens: door(4, 0.2, 'glass', 'white'),
  'study-room': door(6, 0.5, 'glass', 'white'),
  'closed-stack': door(8, 0.9, 'steel', 'white'),
  collection: door(8, 0.9, 'steel'),
  conservation: door(7, 0.8, 'white', 'steel'),
  'box-office': door(7, 0.9, 'white', 'dark'),
  auditorium: door(5, 0.7, 'swing', 'dark'),
  dressing: door(6, 0.6, 'white', 'wood'),
  props: door(6, 0.6, 'steel', 'swing'),
  projection: door(8, 0.9, 'dark', 'steel'),
  chamber: door(5, 0.6, 'dark', 'wood'),
  courtroom: door(5, 0.8, 'dark', 'wood'),
  'kit-store': door(6, 0.6, 'steel', 'swing'),
  // Below ground.
  'boiler-room': door(8, 0.8, 'steel'),
  larder: door(7, 0.7, 'wood', 'bars'),
  'hobby-room': door(6, 0.4, 'wood', 'white', 'dark'),
  // Until a kind has rooms of its own.
  room: door(3, 0.5, 'wood', 'white'),
};

/** What is between two rooms, by what they are for. Null for a way that stands open. */
export function doorOf(a: string, b: string): InnerDoorFacts | null {
  const [p, q] = [INNER_DOORS[a], INNER_DOORS[b]];
  if ([a, b].some((u) => u === 'core' || u === 'lift' || u === 'balcony')) return null;
  return p && q ? (q.rank > p.rank ? q : p) : (p ?? q ?? null);
}
