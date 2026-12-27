import type { PieceId } from '../furniture.ts';
import type { Ranks } from '../ranks.ts';
import { back, counters, g, may, maybe, one, type Part, type Pattern, type Role, run, single } from './kit.ts';

/** Stations, from an entrance in the pavement to a hall that a whole town goes through, and car parks. */
type Lists<T> = Partial<Record<Role, T>>;
const place = (on: PieceId | null = 'computer'): Part[] => [{ piece: 'desk-office', u: 0, v: 0.35, turn: 0 }, ...(on ? [may({ piece: on, u: 0.1, v: 0.22, turn: 0, y: 0.74 })] : []), may({ piece: 'chair-office', u: 0.24, v: 1, turn: 2 })];
/** Tickets are sold here: whoever sells them stands behind the glass. */
const windows = (n: number): Part[][] => counters('counter-tickets', n, { back: ['cabinet-low'], gap: 0.95 });
const machines = (n: number): Part[][] => run('machine-ticket', n);
const board: Part[] = [{ piece: 'board-departures', u: 0, v: 0, turn: 0 }];

const ISLAND: Ranks = { units: [back('bench-station')], aisle: 5, block: 5.8, cross: 4.6, edge: 2.6, front: 5, bay: 6, gaps: 0.34, size: [260, 1e6] };
const WAITING: Ranks = { units: [back('bench-station')], aisle: 1.5, block: 7.8, cross: 1.8, edge: 1.3, front: 2.4, bay: 3, gaps: 0.04, size: [60, 1e6] };
export const TERMINAL_RANKS: Lists<readonly Ranks[]> = {
  'station-hall': [ISLAND, { ...ISLAND, lie: 'short', aisle: 6 }],
  'paid-hall': [ISLAND, { ...ISLAND, units: [back('bench-station'), single('bin-twin')], aisle: 4 }],
  'bus-hall': [WAITING, { ...WAITING, lie: 'short' }],
  'ferry-hall': [WAITING, { ...WAITING, lie: 'short', aisle: 1.8 }],
};

const HALL: readonly Pattern[] = [
  { name: 'machines along the wall', groups: [g('blank', ...machines(6)), maybe('blank', one('machine-topup')), maybe('middle', board), maybe('blank', one('map-lines')), maybe('wall', ...run('lockers-coin', 5)), maybe('middle', single('desk-info')), maybe('blank', ...run('drinks-machine', 2)), maybe('corner', one('bin-twin')), maybe('middle', single('clock-hall'))] },
  { name: 'a desk to ask at', groups: [g('blank', ...machines(4)), maybe('middle', single('desk-info')), maybe('middle', board), maybe('blank', one('map-lines')), maybe('blank', ...run('lockers-coin', 3)), maybe('wall', one('cash-machine')), maybe('middle', single('planter-round')), maybe('corner', one('bin-twin'))] },
  { name: 'lockers', groups: [g('blank', ...machines(5)), maybe('wall', ...run('lockers-coin', 7)), maybe('middle', board), maybe('blank', one('map-lines')), maybe('blank', one('photo-booth')), maybe('blank', ...run('drinks-machine', 2)), maybe('middle', single('screen-post')), maybe('corner', one('bin-twin'))] },
  { name: 'something for the way', groups: [g('blank', ...machines(4)), maybe('middle', single('kiosk-sweets'), single('kiosk-juice')), maybe('middle', board), maybe('blank', one('map-lines')), maybe('wall', ...run('lockers-coin', 3)), maybe('middle', single('clock-hall')), maybe('corner', one('bin-twin'))] },
];
const PAID: readonly Pattern[] = [
  { name: 'something to eat on the way', groups: [maybe('middle', single('kiosk-juice'), single('kiosk-sweets')), maybe('middle', single('board-platform')), maybe('blank', one('map-lines')), maybe('blank', ...run('drinks-machine', 2)), maybe('wall', one('bench-station')), maybe('corner', one('bin-twin'))] },
  { name: 'down to the trains', groups: [maybe('middle', single('stairs-closed')), maybe('middle', single('board-platform')), maybe('blank', one('map-lines')), maybe('blank', ...run('drinks-machine', 2)), maybe('wall', one('bench-station')), maybe('corner', one('bin-twin'))] },
  { name: 'two ways down', groups: [maybe('middle', single('stairs-closed')), maybe('middle', single('board-platform')), maybe('middle', single('map-stand')), maybe('wall', one('bench-station')), maybe('blank', one('map-lines')), maybe('corner', one('extinguisher'))] },
  { name: 'a clock over it all', groups: [maybe('middle', single('clock-hall')), maybe('middle', single('planter-round')), maybe('blank', one('snacks-machine')), maybe('blank', one('map-lines')), maybe('wall', one('bench-station')), maybe('corner', one('bin-twin'))] },
  { name: 'waiting for the last one', groups: [maybe('wall', one('bench-station')), maybe('wall', one('bench-station')), maybe('middle', single('clock-hall')), maybe('blank', one('snacks-machine')), maybe('blank', one('map-lines')), maybe('corner', one('bin-twin'))] },
];
/** Below ground beside the trains. What stands there stands back to back along the middle, clear of both edges. */
const PLATFORM: readonly Pattern[] = [
  { name: 'benches down the middle', groups: [maybe('middle', back('bench-station')), maybe('middle', back('bench-station')), maybe('middle', single('board-platform')), maybe('middle', single('map-stand')), maybe('middle', single('bin-twin'))] },
  { name: 'the last train has gone', groups: [maybe('middle', single('board-platform')), maybe('middle', back('bench-station')), maybe('middle', back('drinks-machine')), maybe('middle', single('bin-twin')), maybe('middle', back('bench-station'))] },
  { name: 'something from the machine', groups: [maybe('middle', back('snacks-machine')), maybe('middle', back('bench-station')), maybe('middle', single('map-stand')), maybe('middle', single('board-platform')), maybe('middle', single('bin-twin'))] },
];
/** So many bays along the glass, each with a post before it. */
const BAYS = Array.from({ length: 4 }, () => maybe('glass', one('post-bay')));

export const TERMINAL_PATTERNS: Lists<readonly Pattern[]> = {
  'station-hall': HALL,
  'paid-hall': PAID,
  'platform-hall': PLATFORM,
  'metro-hall': [
    { name: 'a way down', groups: [g('middle', single('stairs-closed'), single('map-stand')), maybe('blank', one('machine-ticket')), maybe('blank', one('map-lines')), maybe('corner', one('bin-twin')), maybe('blank', one('machine-topup'))] },
    { name: 'tickets first', groups: [g('blank', ...machines(3)), maybe('middle', single('stairs-closed')), maybe('blank', one('machine-topup')), maybe('blank', one('map-lines')), maybe('wall', one('bench-station')), maybe('corner', one('bin-twin'))] },
    { name: 'before the morning', groups: [g('blank', one('machine-ticket')), maybe('middle', single('stairs-closed')), maybe('blank', one('drinks-machine')), maybe('blank', one('map-lines')), maybe('wall', one('bench-station')), maybe('blank', one('lockers-coin'))] },
  ],
  'bus-hall': [
    { name: 'numbered bays', groups: [...BAYS, maybe('blank', ...machines(2)), maybe('middle', board), maybe('blank', one('map-lines')), maybe('wall', one('lockers-coin')), maybe('blank', ...run('drinks-machine', 2)), maybe('corner', one('bin-twin'))] },
    { name: 'the night coach', groups: [...BAYS, maybe('blank', ...machines(2)), maybe('wall', ...run('lockers-coin', 2)), maybe('middle', single('clock-hall')), maybe('blank', one('snacks-machine')), maybe('wall', one('cart-luggage')), maybe('corner', one('bin-twin'))] },
    { name: 'luggage left standing', groups: [...BAYS, maybe('blank', ...machines(1)), maybe('middle', board), maybe('wall', one('cart-luggage')), maybe('blank', one('photo-booth')), maybe('blank', one('map-lines')), maybe('corner', one('bin-twin'))] },
  ],
  'ferry-hall': [
    { name: 'the sea is rough today', groups: [maybe('middle', board), maybe('blank', ...machines(2)), maybe('blank', one('map-lines')), maybe('wall', one('cart-luggage')), maybe('blank', ...run('drinks-machine', 2)), maybe('corner', one('plant-tall')), maybe('corner', one('bin-twin'))] },
    { name: 'the last boat', groups: [maybe('middle', single('clock-hall')), maybe('blank', ...machines(1)), maybe('blank', one('map-lines')), maybe('wall', ...run('lockers-coin', 2)), maybe('blank', one('snacks-machine')), maybe('corner', one('bin-twin'))] },
    { name: 'day trips', groups: [maybe('blank', one('map-stand')), maybe('blank', ...machines(2)), maybe('middle', board), maybe('wall', one('post-bay')), maybe('blank', one('photo-booth')), maybe('corner', one('bin-twin'))] },
  ],
  'ticket-office': [
    { name: 'behind the glass', groups: [g('blank', ...windows(4)), maybe('wall', place()), maybe('blank', one('safe')), maybe('blank', ...run('cabinet-high', 2)), maybe('corner', one('water-cooler'))] },
    { name: 'two windows open', groups: [g('blank', ...windows(3)), maybe('blank', one('safe')), maybe('blank', one('cabinet-high')), maybe('wall', place('papers')), maybe('blank', one('clock'))] },
    { name: 'lunch at the desk', groups: [g('blank', ...windows(2)), g('wall', place('papers'), one('chair-metal')), maybe('blank', one('safe')), maybe('blank', one('map-lines')), maybe('wall', one('copier'))] },
  ],
  'waiting-room': [
    { name: 'benches along the walls', groups: [g('wall', ...run('bench-station', 4)), maybe('wall', ...run('bench-station', 3)), maybe('blank', one('heater')), maybe('blank', one('map-lines')), maybe('corner', one('bin-twin'))], rows: { units: [back('bench-station')], aisle: 1.3, end: 1.2, front: 1.6, lie: 'in' } },
    { name: 'face to face', groups: [g('wall', ...run('chairs-row', 3)), maybe('facing', ...run('chairs-row', 3)), maybe('blank', one('drinks-machine')), maybe('blank', one('clock')), maybe('corner', one('plant-tall'))], rows: { units: [back('chairs-row')], aisle: 1.3, end: 1.2, front: 1.6, lie: 'in' } },
    { name: 'something to read', groups: [g('wall', ...run('bench-station', 3)), maybe('middle', single('table-coffee')), maybe('blank', one('snacks-machine')), maybe('blank', one('map-wall')), maybe('corner', one('plant-tall'))], rows: { units: [back('bench-station')], aisle: 1.4, end: 1.2, front: 1.6, most: 2 } },
  ],
  'lost-property': [
    { name: 'umbrellas, mostly', groups: [g('blank', ...run('shelf-lost', 5)), maybe('blank', ...run('shelf-lost', 4)), maybe('wall', one('desk-high'), one('desk')), maybe('corner', one('umbrella-stand')), maybe('corner', one('suitcase'))] },
    { name: 'a counter and a book', groups: [g('blank', ...counters('desk-high', 1, { back: ['shelf-lost'], gap: 0.9 }), one('shelf-lost')), maybe('blank', ...run('shelf-lost', 3)), maybe('wall', one('bike-one')), maybe('corner', one('umbrella-stand'))] },
    { name: 'whose is this', groups: [g('blank', ...run('shelf-lost', 3)), maybe('wall', one('garment-rail')), maybe('corner', one('suitcase')), maybe('corner', one('guitar')), maybe('wall', place('papers'))] },
  ],
  'control-room': [
    { name: 'every platform at once', groups: [g('blank', one('screen-wall-wide')), g('facing', [{ piece: 'desk-control', u: 0, v: 0.5, turn: 0 }, may({ piece: 'chair-task', u: -0.55, v: 1.35, turn: 2 }), may({ piece: 'chair-task', u: 0.55, v: 1.35, turn: 2 })], one('desk-control')), maybe('blank', ...run('server-rack', 2)), maybe('blank', ...run('locker', 2)), maybe('corner', one('water-cooler'))] },
    { name: 'the night shift', groups: [g('wall', [{ piece: 'desk-control', u: 0, v: 0.5, turn: 0 }, may({ piece: 'chair-task', u: -0.55, v: 1.35, turn: 2 }), may({ piece: 'chair-task', u: 0.55, v: 1.35, turn: 2 })], place()), maybe('blank', one('switch-board')), maybe('blank', one('map-lines')), maybe('wall', one('sofa-two')), maybe('blank', one('locker'))] },
    { name: 'switches', groups: [g('blank', ...run('switch-board', 3)), g('wall', [{ piece: 'desk-control', u: 0, v: 0.5, turn: 0 }, may({ piece: 'chair-task', u: 0, v: 1.35, turn: 2 })], place()), maybe('blank', one('board-shifts')), maybe('corner', one('water-cooler'))] },
  ],
  deck: [
    { name: 'half empty', groups: [maybe('blank', one('extinguisher')), maybe('blank', one('pipes')), maybe('blank', one('mirror-dome')), maybe('blank', one('board-safety'))] },
    { name: 'someone sweeps here', groups: [maybe('blank', one('extinguisher')), maybe('blank', one('mirror-dome')), maybe('blank', one('pipes')), maybe('blank', one('board-safety'))] },
    { name: 'dripping pipes', groups: [maybe('blank', one('pipes')), maybe('blank', one('pipes')), maybe('blank', one('extinguisher')), maybe('blank', one('post-charge'))] },
  ],
  'deck-lobby': [
    { name: 'pay here', groups: [g('blank', one('machine-pay')), maybe('blank', one('bin-kitchen')), maybe('corner', one('plant'))] },
    { name: 'pay there', groups: [g('wall', one('machine-pay')), maybe('blank', one('notice')), maybe('corner', one('trolleys'))] },
    { name: 'out of order', groups: [g('corner', one('machine-pay')), maybe('blank', one('extinguisher')), maybe('blank', one('notice'))] },
  ],
  'sweeper-store': [
    { name: 'the sweeper', groups: [g('middle', single('sweeper')), maybe('corner', one('cones')), maybe('blank', one('shelf-metal')), maybe('corner', one('mop')), maybe('blank', one('locker'))] },
    { name: 'cones and signs', groups: [g('corner', one('sweeper'), one('cones')), maybe('corner', one('cones')), maybe('corner', one('cones')), maybe('blank', one('wall-household')), maybe('corner', one('drum-oil'))] },
    { name: 'salt for the winter', groups: [g('wall', one('sacks-stack')), maybe('middle', single('sweeper')), maybe('corner', one('mop')), maybe('blank', one('garden-tools')), maybe('blank', one('locker'))] },
  ],
};

export const TERMINAL_NEEDS: Lists<readonly (readonly PieceId[])[]> = {
  'station-hall': [['machine-ticket', 'machine-topup']], 'metro-hall': [['machine-ticket', 'machine-topup']], 'ticket-office': [['counter-tickets', 'desk-high', 'desk-front', 'counter-plain']], 'waiting-room': [['bench-station', 'chair-metal']],
  'lost-property': [['shelf-lost', 'boxes']], 'control-room': [['desk-control', 'desk-office', 'desk']], 'deck-lobby': [['machine-pay']],
};
export const TERMINAL_EXTRAS: Lists<readonly PieceId[]> = {
  'station-hall': ['lockers-coin', 'drinks-machine', 'bench-station', 'snacks-machine', 'bin-twin', 'machine-ticket', 'cash-machine', 'plant-tall', 'extinguisher'], 'platform-hall': ['bin-twin'], 'paid-hall': ['bench-station', 'drinks-machine', 'bin-twin', 'snacks-machine', 'plant-tall'],
  'metro-hall': ['bench-station', 'machine-topup', 'bin-twin', 'extinguisher'], 'bus-hall': ['lockers-coin', 'drinks-machine', 'bench-station', 'bin-twin', 'snacks-machine'], 'ferry-hall': ['drinks-machine', 'bench-station', 'bin-twin', 'lockers-coin', 'suitcase'],
  'ticket-office': ['cabinet-high', 'filing-cabinet', 'chair-metal', 'plant', 'coat-stand'], 'waiting-room': ['bench-station', 'drinks-machine', 'plant-tall', 'bin-twin', 'suitcase'], 'lost-property': ['shelf-lost', 'suitcase', 'boxes', 'umbrella-stand', 'garment-rail'],
  'control-room': ['cabinet-high', 'locker', 'chair-metal', 'plant'], 'sweeper-store': ['cones', 'boxes', 'shelf-metal', 'bin-large'],
};
export const TERMINAL_ON_WALLS: Lists<readonly PieceId[]> = {
  'station-hall': ['map-lines', 'poster', 'poster', 'clock', 'notice', 'extinguisher', 'poster'], 'paid-hall': ['map-lines', 'poster', 'poster', 'clock', 'extinguisher'], 'metro-hall': ['map-lines', 'poster', 'clock', 'notice'], 'bus-hall': ['map-wall', 'poster', 'clock', 'notice', 'poster'], 'ferry-hall': ['picture-wide', 'map-wall', 'clock', 'poster'],
  'ticket-office': ['clock', 'map-lines', 'calendar'], 'waiting-room': ['clock', 'poster', 'picture-wide', 'poster'], 'lost-property': ['clock', 'notice'], 'control-room': ['clock', 'map-lines', 'notice'], deck: ['pipes', 'extinguisher', 'mirror-dome', 'pipes', 'board-safety'], 'deck-lobby': ['notice', 'poster'], 'sweeper-store': ['calendar', 'pipes'],
};
export const TERMINAL_ON_TOP: Lists<readonly PieceId[]> = { 'ticket-office': ['papers', 'phone-desk', 'kettle'], 'control-room': ['papers', 'glasses', 'phone-desk'], 'waiting-room': ['papers', 'books'], 'lost-property': ['papers', 'books'] };
export const TERMINAL_ABOUT: Lists<readonly PieceId[]> = { 'station-hall': ['papers', 'suitcase', 'bags', 'papers'], 'platform-hall': ['papers', 'bags', 'papers'], 'paid-hall': ['papers', 'bags'], 'metro-hall': ['papers'], 'bus-hall': ['suitcase', 'bags', 'papers'], 'ferry-hall': ['suitcase', 'bags'], 'waiting-room': ['suitcase', 'papers'], deck: ['papers'], 'lost-property': ['bags', 'shoes', 'box'] };
export const TERMINAL_FULL: Lists<number> = { 'station-hall': 0.08, 'platform-hall': 0.05, 'paid-hall': 0.07, 'metro-hall': 0.16, 'bus-hall': 0.18, 'ferry-hall': 0.18, 'ticket-office': 0.32, 'waiting-room': 0.24, 'lost-property': 0.38, 'control-room': 0.28, deck: 0.02, 'deck-lobby': 0.14, 'sweeper-store': 0.34 };
