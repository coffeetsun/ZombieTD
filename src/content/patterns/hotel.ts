import type { PieceId } from '../furniture.ts';
import { bed, centred, counters, deep, g, instead, may, maybe, one, type Part, type Pattern, type Role, row, run, single, sitting, table, wide, with_ } from './kit.ts';

/** Hotels: rooms that all have the same, each a little differently, and the halls that one walks through to them. */

/** A bed with its lamps, and a picture over it. */
const slept = (id: PieceId, side: PieceId = 'bedside-lamp', over: PieceId | null = 'picture-wide'): Part[] => [...bed(id, side, side), ...(over ? [may({ piece: over, u: 0, v: deep(over) / 2, turn: 0 })] : [])];
const two = (id: PieceId = 'bed-hotel-single', gap = 0.56): Part[] => [-1, 1].flatMap((s): Part[] => [{ piece: id, u: (s * (wide(id) + gap)) / 2, v: deep(id) / 2, turn: 0 }]).concat([may({ piece: 'bedside-lamp', u: 0, v: 0.21, turn: 0 }), may({ piece: 'picture-wide', u: 0, v: 0.015, turn: 0 })]);
const watch: Part[] = [{ piece: 'television-wall', u: 0, v: 0.035, turn: 0 }];
const writes: Part[] = [{ piece: 'desk-room', u: 0, v: 0.25, turn: 0 }, may({ piece: 'chair-pad', u: 0.3, v: 0.78, turn: 2 }), may({ piece: 'phone-room', u: -0.4, v: 0.2, turn: 0, y: 0.76 }), may({ piece: 'television-wall', u: 0, v: 0.035, turn: 0 })];
const keeps = (...more: (PieceId | `${PieceId}?`)[]): Part[] => row('wardrobe-room', ...more);
const chair: Part[] = [{ piece: 'armchair', u: 0, v: 0.41, turn: 0 }, may({ piece: 'table-round-low', u: 0.95, v: 0.45, turn: 0 })];
/** What every room has, the most important first. */
const REST = [g('blank', keeps('minibar?', 'safe-small?'), keeps('minibar?'), one('wardrobe-room')), maybe('facing', writes, watch), instead('blank', 'screen', watch)] as const;
const LEFT = [maybe('blank', one('rack-luggage')), maybe('corner', one('suitcase')), maybe('blank', one('mirror-long'))] as const;
/** All along one wall, so that there is floor before it. */
const WET = [row('shower-glass', 'toilet', 'vanity'), row('shower-glass', 'toilet', 'basin'), row('vanity', 'toilet', 'shower-glass'), row('basin', 'toilet', 'shower-glass'), row('shower-glass', 'toilet', 'basin-small'), row('shower', 'toilet', 'basin-small')] as const;
const lounge = (sofa: PieceId = 'sofa-three', low: PieceId = 'table-coffee', rug: PieceId | null = 'rug'): Part[] => sitting(sofa, low, ['side-table', 'plant-tall'], rug);
/** Seats around a low table, free in a hall. */
const island: Part[] = centred([{ piece: 'rug-grand', u: 0, v: 0, turn: 0 }, { piece: 'sofa-three', u: 0, v: -1.1, turn: 0 }, may({ piece: 'sofa-three', u: 0, v: 1.1, turn: 2 }), { piece: 'table-coffee', u: 0, v: 0, turn: 0 }, may({ piece: 'armchair', u: 1.65, v: 0, turn: 1 }), may({ piece: 'armchair', u: -1.65, v: 0, turn: 3 })]);
const nookOf: Part[] = centred([{ piece: 'armchair', u: -0.95, v: 0, turn: 3 }, { piece: 'armchair', u: 0.95, v: 0, turn: 1 }, { piece: 'table-round-low', u: 0, v: 0, turn: 0 }]);
const desk = (id: PieceId, behind: PieceId[] = [], over: PieceId[] = []): Part[][] => counters(id, 1, { gap: 1, back: behind, over });
const eats = (tableOf: PieceId, chairs: PieceId, sides: readonly [number, number, number, number]): Part[] => centred(table(tableOf, chairs, sides));
const DINERS = [eats('table-cloth', 'chair-dine', [1, 1, 1, 1]), eats('table-dine', 'chair-dine', [2, 2, 0, 0]), eats('table-bistro', 'chair-soft', [1, 1, 0, 0])] as const;

const DOUBLE: readonly Pattern[] = [
  { name: 'the bed between two lamps', groups: [g('blank', slept('bed-hotel')), ...REST, ...LEFT, maybe('glass', chair, one('armchair'))] },
  { name: 'a king and little else', groups: [g('blank', slept('bed-king'), slept('bed-hotel')), ...REST, maybe('glass', one('armchair')), ...LEFT] },
  { name: 'someone was packing', groups: [g('blank', with_(slept('bed-hotel'), may({ piece: 'suitcase', u: 1.35, v: 1.6, turn: 0 }))), ...REST, maybe('corner', one('suitcase')), maybe('blank', one('rack-luggage')), maybe('corner', one('tray-left')), maybe('glass', one('armchair'))] },
  { name: 'a writing desk at the window', groups: [g('blank', slept('bed-hotel')), g('glass', writes, one('desk-room')), g('blank', keeps('minibar?'), one('wardrobe-room')), instead('blank', 'screen', watch), ...LEFT] },
];

export const HOTEL_PATTERNS: Partial<Record<Role, readonly Pattern[]>> = {
  'room-single': [
    { name: 'one bed and a desk', groups: [g('blank', slept('bed-hotel-single', 'bedside-lamp', 'picture'), one('bed-hotel-single')), ...REST, ...LEFT] },
    { name: 'the bed along the wall', groups: [g('corner', [{ piece: 'bed-hotel-single', u: 0, v: 0.56, turn: 1 }], one('bed-hotel-single')), g('blank', keeps('minibar?'), one('wardrobe-room')), maybe('wall', writes, one('desk-room')), instead('blank', 'screen', watch), ...LEFT] },
    { name: 'smaller than in the picture', groups: [g('blank', one('bed-hotel-single')), maybe('blank', one('bedside-lamp')), g('blank', one('wardrobe-room')), maybe('blank', one('minibar')), maybe('blank', watch), maybe('corner', one('suitcase'))] },
  ],
  'room-double': DOUBLE,
  'room-twin': [
    { name: 'two beds and a lamp between them', groups: [g('blank', two(), two('bed-hotel-single', 0.5)), ...REST, ...LEFT, maybe('glass', one('armchair'))] },
    { name: 'two beds pushed together', groups: [g('blank', two('bed-hotel-single', 0.01), two()), ...REST, maybe('glass', chair, one('armchair')), ...LEFT] },
    { name: 'one at each wall', groups: [g('corner', [{ piece: 'bed-hotel-single', u: 0, v: 0.56, turn: 1 }], one('bed-hotel-single')), g('blank', one('bed-hotel-single'), [{ piece: 'bed-hotel-single', u: 0, v: 0.56, turn: 1 }]), g('blank', keeps('minibar?'), one('wardrobe-room')), instead('blank', 'screen', watch), ...LEFT] },
  ],
  'room-family': [
    { name: 'a large bed and two small ones', groups: [g('blank', slept('bed-hotel')), g('wall', two(), one('bed-hotel-single')), ...REST, ...LEFT, maybe('corner', one('toy-box'))] },
    { name: 'a sofa that folds out', groups: [g('blank', slept('bed-king'), slept('bed-hotel')), maybe('wall', one('bed-hotel-single')), maybe('wall', lounge('sofa-three', 'table-coffee', null), one('sofa-two')), ...REST, ...LEFT] },
    { name: 'bunks for the children', groups: [g('blank', slept('bed-hotel')), g('corner', one('bed-bunk')), ...REST, maybe('glass', chair, one('armchair')), ...LEFT] },
  ],
  suite: [
    { name: 'a room to sit in and one to sleep in', groups: [g('blank', slept('bed-king'), slept('bed-hotel')), g('glass', lounge(), lounge('sofa-two')), ...REST, maybe('blank', one('sideboard')), maybe('corner', one('table-vase'), one('plant-tall')), ...LEFT], fill: [nookOf] },
    { name: 'a piano nobody plays', groups: [g('blank', slept('bed-king'), slept('bed-hotel')), maybe('blank', one('piano')), g('wall', lounge(), lounge('sofa-two')), ...REST, maybe('corner', one('table-vase'), one('plant-tall')), maybe('blank', row('console'))], fill: [nookOf] },
    { name: 'champagne on the table', groups: [g('blank', slept('bed-king'), slept('bed-hotel')), g('middle', eats('table-cloth', 'chair-soft', [1, 1, 1, 1]), nookOf), maybe('glass', one('sofa-three')), ...REST, maybe('blank', one('cupboard-glass')), maybe('corner', one('plant-tall'))], fill: [nookOf] },
  ],
  'hotel-bath': [
    { name: 'a shower behind glass', groups: [g('corner', ...WET), maybe('blank', one('robe-hook')), maybe('blank', one('towel-rail'))] },
    { name: 'a bath', groups: [g('corner', one('bath'), one('shower-glass')), g('blank', one('vanity'), one('basin'), one('basin-small')), g('blank', one('toilet')), maybe('blank', one('towel-rail')), maybe('blank', one('robe-hook'))] },
    { name: 'only a basin has space', groups: [g('blank', one('vanity'), one('basin'), one('basin-small')), g('blank', one('toilet')), maybe('corner', one('shower-glass'), one('shower')), maybe('blank', one('towel-rail'))] },
  ],
  'hotel-lobby': [
    { name: 'under a chandelier', groups: [g('facing', ...desk('desk-grand', ['cabinet-low'], ['rack-keys']), ...desk('desk-lobby'), ...desk('desk-front')), maybe('middle', [{ piece: 'rug-grand', u: 0, v: 0, turn: 0 }, { piece: 'table-vase', u: 0, v: 0, turn: 0 }, may({ piece: 'chandelier', u: 0, v: 0, turn: 0 })], one('table-vase')), maybe('wall', lounge()), maybe('wall', lounge('sofa-two')), maybe('corner', one('cart-luggage')), maybe('corner', one('plant-tall')), maybe('corner', one('plant-tall'))], fill: [island, nookOf] },
    { name: 'sofas in the middle', groups: [g('blank', ...desk('desk-grand', [], ['rack-keys']), ...desk('desk-lobby'), ...desk('desk-front')), maybe('middle', island, nookOf), maybe('corner', one('cart-luggage')), maybe('blank', one('sideboard')), maybe('corner', one('plant-tall')), maybe('blank', one('screen-info'))], fill: [island, nookOf] },
    { name: 'a bell and a book', groups: [g('blank', ...desk('desk-lobby', ['mail-slots']), ...desk('desk-front', ['mail-slots']), one('desk-front')), maybe('wall', lounge('sofa-old', 'table-round-low'), lounge('sofa-two')), maybe('blank', one('rack-keys')), maybe('corner', one('umbrella-stand')), maybe('corner', one('coat-stand')), maybe('blank', one('shelf-magazines')), maybe('corner', one('suitcase'))], fill: [nookOf] },
  ],
  'restaurant-hall': [
    { name: 'breakfast until ten', groups: [g('blank', ...run('buffet', 3)), maybe('blank', ...run('buffet', 2)), maybe('corner', one('tray-stand')), maybe('corner', one('plant-tall')), maybe('blank', one('sideboard'))], rows: { units: [DINERS[1]], aisle: 0.8, end: 0.8, between: 0.7 }, fill: [...DINERS] },
    { name: 'white cloth', groups: [g('blank', one('buffet')), maybe('blank', one('sideboard')), maybe('blank', one('back-bar')), maybe('corner', one('piano')), maybe('corner', one('plant-tall'))], rows: { units: [DINERS[0]], aisle: 0.8, end: 0.8, between: 0.7 }, fill: [...DINERS] },
    { name: 'tables at the wall', groups: [g('blank', ...run('buffet', 2)), g('wall', ...Array.from({ length: 4 }, (_, i) => row(...Array.from({ length: 5 - i }, () => 'booth' as PieceId)))), maybe('corner', one('plant-tall'))], rows: { units: [DINERS[2]], aisle: 0.75, end: 0.7, between: 0.6 }, fill: [...DINERS] },
  ],
  breakfast: [
    { name: 'one long buffet', groups: [g('blank', ...run('buffet', 2)), maybe('corner', one('water-cooler')), maybe('corner', one('plant-tall'))], rows: { units: [DINERS[1]], aisle: 0.75, end: 0.7, between: 0.6 }, fill: [...DINERS] },
    { name: 'tables at the window', groups: [g('blank', one('buffet')), g('glass', table('table-dine', 'chair-dine', [2, 0, 1, 1]), table('table-bistro', 'chair-soft', [1, 0, 1, 1])), maybe('blank', one('sideboard'))], fill: [...DINERS] },
    { name: 'like at an aunt’s', groups: [g('blank', one('dresser')), g('blank', one('buffet'), one('sideboard')), g('middle', table('table-six', 'chair-dine', [3, 3, 1, 1]), table('table-dine', 'chair-dine', [2, 2, 0, 0])), maybe('corner', one('plant')), maybe('blank', one('clock'))], fill: [...DINERS] },
  ],
  lounge: [
    { name: 'magazines from last year', groups: [g('wall', lounge(), lounge('sofa-two')), maybe('blank', one('shelf-magazines')), maybe('corner', one('plant-tall')), maybe('blank', one('sideboard'))], fill: [nookOf] },
    { name: 'chairs to the view', groups: [g('glass', row('armchair', 'side-table', 'armchair?'), one('armchair')), maybe('glass', row('armchair', 'side-table?')), maybe('blank', row('bookcase', 'bookcase?')), maybe('corner', one('plant-tall'))], fill: [nookOf] },
    { name: 'a fire that is a screen', groups: [g('blank', one('television')), g('facing', lounge('sofa-three', 'table-round-low'), one('sofa-two')), maybe('corner', one('lamp-floor')), maybe('corner', one('table-vase'), one('plant-tall'))], fill: [nookOf] },
  ],
  function: [
    { name: 'laid for a wedding', groups: [maybe('blank', one('sideboard')), maybe('corner', one('table-vase')), maybe('corner', one('piano'))], rows: { units: [eats('table-cloth', 'chair-soft', [1, 1, 1, 1])], aisle: 0.85, end: 0.8, between: 0.8 }, fill: [eats('table-cloth', 'chair-soft', [1, 1, 1, 1])] },
    { name: 'chairs for a talk', groups: [g('head', [{ piece: 'screen-wall-wide', u: 0, v: 0.045, turn: 0 }, may({ piece: 'lectern', u: 1.3, v: 1.2, turn: 0 })], one('screen-wall-wide')), maybe('blank', one('sideboard'))], rows: { units: [single('chair-pad')], face: true, front: 2.2, aisle: 0.36, end: 0.8, between: 0.1, gap: 6 } },
    { name: 'round one table', groups: [g('middle', centred(table('table-board', 'chair-office', [5, 5, 1, 0])), centred(table('table-meet-long', 'chair-office', [5, 5, 0, 0])), centred(table('table-meet-eight', 'chair-office', [3, 3, 0, 0]))), maybe('blank', one('screen-wall-wide')), maybe('blank', row('sideboard', 'sideboard?')), maybe('corner', one('plant-tall'))] },
    { name: 'put away', groups: [g('wall', row('chairs-stacked', 'chairs-stacked', 'chairs-stacked', 'chairs-stacked?')), g('wall', row('table-folding', 'table-folding?')), maybe('wall', row('chairs-stacked', 'chairs-stacked')), maybe('corner', one('cart-linen')), maybe('corner', one('flag-pole'))] },
  ],
  nook: [
    { name: 'ice', groups: [g('blank', row('machine-ice', 'drinks-machine?'), one('machine-ice')), maybe('blank', one('snacks-machine')), maybe('corner', one('bin-paper'))] },
    { name: 'something cold', groups: [g('blank', row('drinks-machine', 'snacks-machine?'), one('drinks-machine')), g('blank', one('machine-ice')), maybe('blank', one('notice'))] },
  ],
  luggage: [
    { name: 'waiting for a late flight', groups: [g('blank', ...run('shelf-metal', 4)), g('corner', one('cart-luggage')), maybe('wall', row('suitcase', 'suitcase', 'suitcase', 'suitcase?')), maybe('wall', row('suitcase', 'suitcase', 'suitcase?')), maybe('corner', one('cart-luggage'))], fill: [row('suitcase', 'suitcase'), row('suitcase', 'suitcase', 'suitcase')] },
    { name: 'left behind', groups: [g('wall', row('suitcase', 'suitcase', 'suitcase', 'suitcase', 'suitcase?'), row('suitcase', 'suitcase')), g('blank', ...run('wall-cartons', 2)), maybe('corner', one('umbrella-stand')), maybe('corner', one('cart-luggage')), maybe('blank', one('coat-stand'))], fill: [row('suitcase', 'suitcase')] },
  ],
  'pool-hall': [
    { name: 'loungers in a row', groups: [g('middle', [{ piece: 'pool-long', u: 0, v: 0, turn: 0 }, may({ piece: 'rail-pool', u: 4.15, v: 0, turn: 1 })], [{ piece: 'pool-short', u: 0, v: 0, turn: 0 }]), g('wall', loungers(5), loungers(4), loungers(3), loungers(2), one('lounger')), maybe('wall', loungers(4), loungers(3), loungers(2)), maybe('blank', one('rack-towels')), maybe('corner', one('plant-tall')), maybe('corner', one('plant-tall'))] },
    { name: 'nobody at the bar', groups: [g('middle', [{ piece: 'pool-long', u: 0, v: 0, turn: 0 }], [{ piece: 'pool-short', u: 0, v: 0, turn: 0 }]), maybe('blank', one('rack-towels')), maybe('wall', loungers(3), loungers(2)), maybe('wall', loungers(3), loungers(2)), maybe('corner', eats('table-bistro', 'chair-metal', [1, 1, 0, 0])), maybe('corner', one('plant-tall')), maybe('blank', one('drinks-machine'))] },
    { name: 'towels on every chair', groups: [g('middle', [{ piece: 'pool-long', u: 0, v: 0, turn: 0 }], [{ piece: 'pool-short', u: 0, v: 0, turn: 0 }]), g('glass', loungers(4), loungers(3), loungers(2), one('lounger')), maybe('blank', row('rack-towels', 'rack-towels?')), maybe('corner', one('laundry-cart')), maybe('corner', one('plant-tall'))] },
  ],
  'hotel-way': [
    { name: 'the cart of the maid', groups: [maybe('wall', one('cart-rooms')), maybe('blank', one('console')), maybe('blank', one('picture-wide')), maybe('blank', one('lamp-wall')), maybe('blank', one('lamp-wall')), maybe('corner', one('extinguisher'))] },
    { name: 'trays before doors', groups: [maybe('wall', one('tray-left')), maybe('wall', one('tray-left')), maybe('blank', one('picture-wide')), maybe('blank', one('lamp-wall')), maybe('blank', one('lamp-wall')), maybe('blank', one('lamp-wall')), maybe('corner', one('plant-tall'))] },
    { name: 'pictures of elsewhere', groups: [maybe('blank', one('picture-wide')), maybe('blank', one('picture-wide')), maybe('blank', one('lamp-wall')), maybe('blank', one('lamp-wall')), maybe('blank', one('mirror-long')), maybe('corner', one('extinguisher')), maybe('blank', one('console'))] },
  ],
};
function loungers(n: number): Part[] {
  return Array.from({ length: n }, (_, i): Part => ({ piece: 'lounger', u: (i - (n - 1) / 2) * 1.35, v: 0.97, turn: 0 }));
}

export const HOTEL_NEEDS: Partial<Record<Role, readonly (readonly PieceId[])[]>> = {
  'room-single': [['bed-hotel-single', 'bed-single'], ['wardrobe-room', 'minibar']], 'room-double': [['bed-hotel', 'bed-double', 'bed-hotel-single'], ['wardrobe-room', 'minibar']], 'room-twin': [['bed-hotel-single', 'bed-single'], ['wardrobe-room', 'minibar']], 'room-family': [['bed-hotel', 'bed-double'], ['wardrobe-room', 'minibar']], suite: [['bed-king', 'bed-hotel'], ['wardrobe-room', 'minibar']],
  'hotel-bath': [['toilet'], ['vanity', 'basin', 'basin-small'], ['shower-glass', 'shower', 'bath']], 'hotel-lobby': [['desk-lobby', 'desk-front']], 'restaurant-hall': [['buffet'], ['table-dine', 'table-bistro']], breakfast: [['buffet'], ['table-dine', 'table-bistro']], lounge: [['sofa-two', 'armchair']], nook: [['machine-ice', 'drinks-machine']], luggage: [['shelf-metal', 'suitcase']],
};
/** The same as one tight row: a bathroom as small as they come. */
export const HOTEL_TIGHT: Partial<Record<Role, readonly (readonly Part[])[]>> = {
  'hotel-bath': [...WET, row('toilet', 'basin-small')],
};
export const HOTEL_EXTRAS: Partial<Record<Role, readonly PieceId[]>> = {
  'room-single': ['rack-luggage', 'ottoman'], 'room-double': ['rack-luggage', 'armchair', 'ottoman', 'plant'], 'room-twin': ['rack-luggage', 'armchair', 'ottoman'], 'room-family': ['rack-luggage', 'ottoman', 'armchair', 'plant'], suite: ['console', 'ottoman', 'armchair', 'lamp-floor', 'plant-tall'],
  'hotel-lobby': ['plant-tall', 'console', 'umbrella-stand', 'armchair', 'bench-wait', 'planter-row'], 'restaurant-hall': ['plant-tall', 'sideboard', 'tray-stand'], breakfast: ['plant', 'sideboard', 'coat-stand'], lounge: ['plant-tall', 'bookcase-low', 'console', 'lamp-floor'], function: ['plant-tall', 'sideboard', 'chairs-stacked'], luggage: ['suitcase', 'boxes', 'umbrella-stand'], 'pool-hall': ['plant-tall', 'bench', 'lounger', 'planter-row'],
};
export const HOTEL_ON_WALLS: Partial<Record<Role, readonly PieceId[]>> = {
  'room-single': ['picture', 'mirror-long'], 'room-double': ['mirror-long', 'picture-tall', 'picture'], 'room-twin': ['mirror-long', 'picture'], 'room-family': ['picture', 'mirror-long', 'picture-tall'], suite: ['picture-wide', 'picture-tall', 'mirror-long', 'lamp-wall', 'picture'], 'hotel-lobby': ['picture-wide', 'clock', 'clock', 'clock', 'lamp-wall', 'picture-tall'], 'restaurant-hall': ['picture-wide', 'lamp-wall', 'picture-tall', 'lamp-wall', 'clock'],
  breakfast: ['picture', 'clock', 'poster'], lounge: ['picture-wide', 'lamp-wall', 'picture-tall'], function: ['lamp-wall', 'picture-wide', 'lamp-wall', 'clock'], luggage: ['notice', 'clock'], 'pool-hall': ['clock', 'notice', 'lamp-wall'], 'hotel-way': ['lamp-wall', 'picture', 'lamp-wall', 'picture-wide'],
};
export const HOTEL_ON_TOP: Partial<Record<Role, readonly PieceId[]>> = {
  'room-single': ['tray-tea', 'papers'], 'room-double': ['tray-tea', 'papers', 'glasses'], 'room-twin': ['tray-tea', 'papers', 'glasses'], 'room-family': ['tray-tea', 'papers', 'toy-bear'], suite: ['tray-tea', 'glasses', 'fruit', 'vase', 'bottles'], 'restaurant-hall': ['dishes', 'glasses', 'condiments', 'vase', 'dishes'], breakfast: ['dishes', 'condiments', 'glasses', 'fruit'], lounge: ['papers', 'vase', 'books'], function: ['glasses', 'papers', 'vase', 'dishes'], 'hotel-lobby': ['papers', 'vase', 'papers'], 'pool-hall': ['glasses'],
};
export const HOTEL_ABOUT: Partial<Record<Role, readonly PieceId[]>> = {
  'room-single': ['shoes', 'bags'], 'room-double': ['shoes', 'clothes', 'bags'], 'room-twin': ['shoes', 'bags'], 'room-family': ['toys', 'shoes', 'clothes'], suite: ['shoes', 'clothes'], 'hotel-bath': ['bath-mat', 'clothes'], luggage: ['bags', 'papers'], 'hotel-way': ['tray-left', 'papers'], 'pool-hall': ['shoes', 'bags'], function: ['papers'],
};
export const HOTEL_FULL: Partial<Record<Role, number>> = {
  'room-single': 0.36, 'room-double': 0.36, 'room-twin': 0.36, 'room-family': 0.34, suite: 0.3, 'hotel-bath': 0.4, 'hotel-lobby': 0.13, 'restaurant-hall': 0.28, breakfast: 0.28, lounge: 0.24, function: 0.26, nook: 0.34, luggage: 0.34, 'pool-hall': 0.12, 'hotel-way': 0.04,
};
