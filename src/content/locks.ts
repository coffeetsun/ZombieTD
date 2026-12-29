import type { HoldKind } from './holds.ts';
import type { Kind } from './kinds.ts';
import type { Story } from './outbreak.ts';
import type { ThingId } from './things.ts';
import type { Trade } from './trades.ts';

/**
 * Locks: which doors have one, how often it is locked where this or that happened, and what opens it without its key.
 * The rules in `src/sim/building/locks.ts` and `src/sim/fight/breaking.ts` only use these numbers. Seconds, and shares
 * from 0 to 1. How a door holds against those who beat on it is `holds.ts`.
 */
export interface Lock {
  /** By hand with something thin: seconds of one try, and how often a first one opens it for somebody who never did it, with proper picks. Null for what no pick goes into. */
  pick: { seconds: number; sure: number; /** A coin does it. */ bare?: true } | null;
  /** From the inside it is locked and opened by hand. */
  bolt: boolean;
  /** Which kind of key turns it. */
  key: 'key' | 'card' | 'small' | null;
}
const lock = (key: Lock['key'], bolt: boolean, pick: Lock['pick']): Lock => ({ key, bolt, pick });
const by = (seconds: number, sure: number): Lock['pick'] => ({ seconds, sure });

export const LOCKS = {
  /** A bathroom or a bedroom: a knob on the inside, and a slot outside that a coin turns. */
  privacy: lock(null, true, { seconds: 4, sure: 1, bare: true }),
  /** Offices, stores and staff rooms. */
  room: lock('key', true, by(5, 0.4)),
  /** The front door of a flat or a house. */
  home: lock('key', true, by(8, 0.16)),
  /** The door of a block or of a whole building, and one of steel in it. */
  street: lock('key', true, by(8, 0.2)),
  steel: lock('key', true, by(8, 0.15)),
  /** At the foot of a glass door, and of panes that slide by day. */
  shop: lock('key', true, by(7, 0.24)),
  /** A shutter that is rolled down, with a padlock at its foot. From inside it is only pushed up. */
  shutter: lock('small', true, by(7, 0.26)),
  /** Hotels: a card, while there is power. */
  card: lock('card', true, null),
  /** Behind bars nobody has a knob on the inside. */
  cell: lock('key', false, by(10, 0.08)),
  armoury: lock('key', true, by(10, 0.07)),
  cage: lock('small', false, by(6, 0.36)),
  /** The latch of a window: no key and no pick, only a hand from inside. */
  latch: lock(null, true, null),
  /** Glass that never opens, and a window behind bars. */
  fixed: lock(null, false, null),
  grille: lock(null, false, null),
  // Things that hold things.
  small: lock('small', false, by(4, 0.45)),
  cabinet: lock('small', false, by(5, 0.34)),
  glass: lock('small', false, by(5, 0.36)),
  machine: lock('small', false, by(8, 0.14)),
  guns: lock('key', false, by(10, 0.09)),
  safe: lock('key', false, null),
} as const satisfies Record<string, Lock>;
export type LockKind = keyof typeof LOCKS;
export const lockFacts = (kind: LockKind): Lock => LOCKS[kind];

/** How often each is locked that was not left standing open: by what happened to the building, and in the home behind it. */
export const LOCKED: { street: Readonly<Record<Story, number>>; home: Readonly<Record<Story, number>>; block: Readonly<Record<Story, number>>; room: Readonly<Record<Story, number>> } = {
  /** The main door of whatever is no shop and is not open yet, or was locked by whoever left last. */
  street: { none: 0, early: 0.75, hurry: 0.1, shut: 0.9, turned: 0.15, died: 0.05 },
  /** Whoever goes to work locks up, and whoever hides does it twice. */
  home: { none: 0.92, early: 0.95, hurry: 0.18, shut: 1, turned: 0.62, died: 0.4 },
  /** The door of a block from the street, that everybody there has a key for. */
  block: { none: 0.4, early: 0.45, hurry: 0.15, shut: 0.6, turned: 0.25, died: 0.1 },
  /** What the share of a room's own is multiplied with. */
  room: { none: 1, early: 1.1, hurry: 0.7, shut: 1, turned: 0.7, died: 0.45 },
};
/** Where somebody turned or hides, the share of its bedrooms and bathrooms that are bolted from within. */
export const BOLTED: Readonly<Partial<Record<Story, number>>> = { shut: 0.12, turned: 0.16 };
/** The share of back doors that are never left unlocked, open or not. */
export const BACK_LOCKED = 0.8;

/** Hours at which places open for people, when their doors are glass or roll up. What is not here has been open all night, or since before the game begins. */
export const OPENS_AT: Readonly<Partial<Record<Trade, number>>> = {
  grocery: 8, pharmacy: 9, hardware: 8.5, clothes: 10, electronics: 10, books: 10, beauty: 10, sports: 10, gifts: 10, homeware: 10, hobby: 10.5, second_hand: 10.5, pet: 10,
  salon: 9.5, laundry: 8, bank: 9.5, post: 9, restaurant: 11, noodles: 9.5, bar: 17, bakery: 7, clinic: 8.5, office: 8.5, department: 10, cafe: 7.5,
};
export const KIND_OPENS_AT: Readonly<Partial<Record<Kind, number>>> = { public: 9, industrial: 7.5, misc: 9 };
/** Not all of them at once: hours that one is sooner or later than that. */
export const OPENS_ABOUT = 0.7;

/** Rooms with a lock on their door, and how often it is locked. */
export const LOCKED_ROOMS: Readonly<Record<string, readonly [LockKind, number]>> = {
  store: ['room', 0.45], plant: ['steel', 0.85], refuse: ['room', 0.1], lockers: ['room', 0.2], cycles: ['room', 0.4],
  stock: ['room', 0.25], 'back-office': ['room', 0.4], staffroom: ['room', 0.15], cold: ['room', 0], dispensary: ['room', 0.45],
  cells: ['cell', 0.35], armoury: ['armoury', 1],
  medicines: ['steel', 0.8], mortuary: ['room', 0.4], laboratory: ['room', 0.25], linen: ['room', 0.15], xray: ['room', 0.1], theatre: ['room', 0.05],
  records: ['room', 0.45], gear: ['room', 0.1], interview: ['room', 0.1],
  'to-let': ['room', 0.9], partner: ['room', 0.3], manager: ['room', 0.3], archive: ['room', 0.5], servers: ['steel', 0.85], 'post-room': ['room', 0.2], guard: ['room', 0.3], boardroom: ['room', 0.1],
  'hall-cells': ['shop', 0.25], 'hall-legal': ['room', 0.25], 'hall-board': ['shop', 0.25], 'floor-open': ['shop', 0.2], 'floor-studio': ['shop', 0.2], 'floor-tech': ['shop', 0.2], 'floor-calls': ['shop', 0.15],
  prep: ['room', 0.6], computers: ['room', 0.45], science: ['room', 0.3], music: ['room', 0.2], head: ['room', 0.35], caretaker: ['room', 0.5],
  'room-single': ['card', 0.72], 'room-double': ['card', 0.72], 'room-twin': ['card', 0.72], 'room-family': ['card', 0.72], suite: ['card', 0.75], luggage: ['room', 0.4],
  'works-office': ['room', 0.3], cage: ['cage', 0.85], toolroom: ['room', 0.35], 'oil-store': ['steel', 0.8], 'fuel-store': ['steel', 0.7],
  'ticket-office': ['room', 0.6], 'lost-property': ['room', 0.5], 'control-room': ['steel', 0.7], 'sweeper-store': ['room', 0.6],
  vestry: ['room', 0.5], 'closed-stack': ['room', 0.7], collection: ['steel', 0.8], conservation: ['room', 0.5], 'box-office': ['room', 0.7], projection: ['room', 0.6], props: ['room', 0.3], 'kit-store': ['room', 0.5],
  'boiler-room': ['steel', 0.6], larder: ['room', 0.2],
  // Of a home, only from the inside.
  bath: ['privacy', 0], wc: ['privacy', 0], bedroom: ['privacy', 0], study: ['privacy', 0], toilet: ['privacy', 0], 'hotel-bath': ['privacy', 0], changing: ['privacy', 0], consult: ['privacy', 0], treat: ['privacy', 0],
};

/**
 * What it takes to break one open: how many shoves with a shoulder, how many blows of something that lands like a bat, and
 * how many heaves of a crowbar. Null where that does nothing. `glass` breaks and is stepped through.
 */
export interface Breaks {
  body: number | null;
  blow: number | null;
  pry: number | null;
  glass?: true;
}
const breaks = (body: number | null, blow: number | null, pry: number | null, more: Pick<Breaks, 'glass'> = {}): Breaks => ({ body, blow, pry, ...more });
const glass = { glass: true } as const;
export const DOOR_BREAKS: Readonly<Record<HoldKind, Breaks>> = {
  inner: breaks(5, 4, 1),
  'inner-glass': breaks(3, 2, 1, glass),
  steel: breaks(null, 40, 9),
  bars: breaks(null, null, 14),
  front: breaks(28, 16, 4),
  house: breaks(18, 11, 3),
  street: breaks(22, 14, 4),
  shop: breaks(4, 2, 2, glass),
  slide: breaks(6, 3, 2, glass),
  carriage: breaks(null, 6, 3, glass),
  shutter: breaks(null, 45, 10),
  window: breaks(2, 1, 2, glass),
};
export const BOX_BREAKS: Readonly<Record<'small' | 'cabinet' | 'glass' | 'machine' | 'guns' | 'safe', Breaks>> = {
  small: breaks(7, 4, 1),
  cabinet: breaks(14, 7, 2),
  glass: breaks(3, 1, 1, glass),
  machine: breaks(16, 8, 4, glass),
  guns: breaks(null, 34, 11),
  safe: breaks(null, null, 44),
};
export type BoxKind = keyof typeof BOX_BREAKS;

/** A shove with the shoulder, and a heave: seconds, the share of all breath, and how often the shoulder is bruised or bare hands are cut by the glass. */
export const SHOVES = { seconds: 1.5, breath: 0.045, bruises: 0.07, cuts: 0.3, /** From so little breath on they stop by themselves. */ stops: 0.06 } as const;
export const HEAVES = { seconds: 2.2, breath: 0.03 } as const;
/** How often a door is broken for good and not only its lock, by how it was opened. */
export const RUINS = { body: 0.35, blow: 0.75, pry: 0.45 } as const;

/** What one can heave with: how much of a crowbar each is, and how many heaves it lasts. What is not here is no lever. */
export const PRIES: Readonly<Partial<Record<ThingId, { good: number; lasts: number }>>> = {
  crowbar: { good: 1, lasts: 900 },
  pickaxe: { good: 0.7, lasts: 260 },
  'bolt-cutters': { good: 0.5, lasts: 300 },
  shovel: { good: 0.45, lasts: 60 },
  'metal-pipe': { good: 0.35, lasts: 200 },
  axe: { good: 0.4, lasts: 90 },
  hatchet: { good: 0.35, lasts: 80 },
  screwdriver: { good: 0.22, lasts: 24 },
  'adjustable-spanner': { good: 0.15, lasts: 60 },
};
/** What cuts a padlock, in seconds, with hardly a sound. */
export const CUTS: Readonly<Partial<Record<ThingId, number>>> = { 'bolt-cutters': 5, hacksaw: 55 };

/** What goes into a lock: how much of what proper picks do it does, and how often a try breaks it. */
export const PICKS: Readonly<Partial<Record<ThingId, { good: number; breaks: number }>>> = {
  'lock-picks': { good: 1, breaks: 0.025 },
  'wire-coil': { good: 0.42, breaks: 0.12 },
  tweezers: { good: 0.36, breaks: 0.1 },
  'sewing-kit': { good: 0.3, breaks: 0.16 },
};
/** What practice does to a try, at all of it: how much of what is missing to a sure one it gives, and what it takes off the time. What each try teaches, of what is still missing, and one that opens. */
export const PICKING = { gives: 0.72, faster: 0.45, each: 0.012, opens: 0.05, /** A lock that has resisted so often gives in the end, one more time so much surer. */ patience: 0.035 } as const;

/** What a door that is locked holds more than one that is only shut. */
export const LOCKED_HOLDS = 1.35;

/** Pieces of furniture that lock, by name: with what, and how often. The first that fits counts. Cars, lorries and engines wait for the step that lets them be driven. */
export const BOX_LOCKS: readonly (readonly [RegExp, BoxKind, number])[] = [
  [/^(safe|vault|cash-machine)$/, 'safe', 1],
  [/^safe-small$/, 'cabinet', 0.6],
  [/^(rack-guns|cupboard-rounds)$/, 'guns', 1],
  [/^(rack-shields|shelf-evidence)$/, 'cabinet', 0.5],
  [/^(medicine-cupboard|fridge-medicine|cart-red)$/, 'cabinet', 0.75],
  [/^(letter-boxes)$/, 'small', 0.97],
  [/^(lockers-coin|locker-school)$/, 'small', 0.8],
  [/^(locker|cage)$/, 'small', 0.65],
  [/^(filing-cabinet|cabinet-high)$/, 'cabinet', 0.3],
  [/^(desk-boss|pedestal|board-key|tool-chest)$/, 'small', 0.3],
  [/^(server-rack)$/, 'cabinet', 0.7],
  [/^(case-|counter-jewels)/, 'glass', 0.85],
  [/^(machine-(ticket|topup|pay)|drinks-machine|snacks-machine|capsules)$/, 'machine', 1],
  [/^(box-offerings)$/, 'small', 1],
  [/(till|^checkout$)/, 'small', 0.45],
];
