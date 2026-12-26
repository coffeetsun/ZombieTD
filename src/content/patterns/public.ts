import type { PieceId } from '../furniture.ts';
import type { Ranks } from '../ranks.ts';
import { centred, counters, g, may, maybe, one, type Part, type Pattern, type Role, row, run, single, table } from './kit.ts';

/** Places of worship, libraries, museums, theatres, sports halls, town halls and rooms that everybody may use. */
type Lists<T> = Partial<Record<Role, T>>;
const at = (piece: PieceId, u: number, v: number, turn: Part['turn'] = 0, more: Partial<Part> = {}): Part => ({ piece, u, v, turn, ...more });
const place = (on: PieceId | null = 'computer'): Part[] => [at('desk-office', 0, 0.35), ...(on ? [may(at(on, 0.1, 0.22, 0, { y: 0.74 }))] : []), may(at('chair-office', 0.24, 1, 2))];
const sets = (...list: Part[][]): readonly (readonly Part[])[] => list;

/** What stands at the head of a hall, as each faith has it. */
const CHANCEL = [
  [at('panels-altar', 0, 0.17), at('table-altar', 0, 1.6), may(at('stand-candles', -2.2, 1)), may(at('stand-candles', 2.2, 1)), may(at('lectern', 2.3, 2.9)), may(at('font', -2.4, 2.9))],
  [at('cross-wall', 0, 0.04), at('table-altar', 0, 1.2), may(at('lectern', 1.8, 2.3)), may(at('stand-candles', -1.7, 0.9))],
  [at('cross-wall', 0, 0.04), at('table-altar', 0, 0.9)],
  [at('table-altar', 0, 0.5)],
];
const ARK = [
  [at('ark', 0, 0.34), at('desk-reading', 0, 2.4), may(at('stand-candles', -1.8, 0.6)), may(at('stand-candles', 1.8, 0.6))],
  [at('ark', 0, 0.34), may(at('lectern', 1.8, 1.3))],
];
const MIHRAB = [
  [at('niche', 0, 0.16), at('steps-pulpit', 1.8, 1.17)],
  [at('niche', 0, 0.16)],
];
const TEMPLE = [
  [at('altar-temple', 0, 0.48), at('table-offerings', 0, 1.75), may(at('burner-incense', 0, 2.95)), may(at('bell-bowl', 1.9, 1.7)), may(at('stand-candles', -1.9, 1.5))],
  [at('altar-temple', 0, 0.48), at('table-offerings', 0, 1.6), may(at('bell-bowl', 1.4, 1.5))],
  [at('altar-temple', 0, 0.48)],
];
const TABLE = [[at('table-altar', 0, 1.1), may(at('lectern', 1.8, 1.9))], [at('lectern', 0, 0.9)]];

const PEWS: Ranks = { units: [single('pew')], aisle: 0.9, block: 9.7, cross: 1.5, edge: 1.1, front: 2.6, head: 4.6, focus: CHANCEL, size: [150, 1e6] };
const FEW: Ranks = { units: [single('pew-short')], aisle: 0.85, block: 2.7, cross: 1.1, edge: 0.75, front: 1.6, head: 2.6, focus: CHANCEL, size: [0, 150] };
const MIDDLE: Ranks = { ...PEWS, units: [single('pew')], block: 4.9, head: 3.4, size: [60, 340] };
/** Seats of a hall that all look at a stage: so many side by side, and steps between. */
const STALLS: Ranks = { units: [single('seats-row')], aisle: 0.5, block: 9.7, cross: 1.3, edge: 1.1, front: 2.2, head: 6.4, focus: [single('stage-wide').map((p) => ({ ...p, v: 2.12 })), single('stage-small').map((p) => ({ ...p, v: 1.32 }))], size: [170, 1e6], tall: [3.6, 99] };
const LOW: Ranks = { ...STALLS, block: 4.9, cross: 1.2, edge: 0.95, head: 4.4, focus: [single('stage-small').map((p) => ({ ...p, v: 1.32 }))], size: [40, 1e6], tall: [0, 99] };
const FILM: Ranks = { ...STALLS, head: 5, focus: [single('screen-film').map((p) => ({ ...p, v: 0.47 })), single('stage-small').map((p) => ({ ...p, v: 1.32 }))], tall: [4.2, 99] };
const SHOWS: Ranks = { units: [single('case-show'), single('plinth-vase'), single('case-coins'), single('plinth-stone')], aisle: 2.6, block: 9, cross: 2.2, edge: 1.9, front: 2.6, between: 1.7, gaps: 0.12, size: [60, 1e6] };

export const PUBLIC_RANKS: Lists<readonly Ranks[]> = {
  nave: [PEWS, MIDDLE, FEW],
  'synagogue-hall': [{ ...PEWS, focus: ARK, head: 4.4 }, { ...MIDDLE, focus: ARK, head: 4 }, { ...FEW, focus: ARK }],
  'prayer-hall': [{ units: [single('rug-prayer')], aisle: 0.07, block: 24, cross: 0.02, edge: 0.55, front: 2.2, between: 0.04, head: 1.4, focus: MIHRAB }],
  'temple-hall': [{ units: [single('cushion-kneel')], aisle: 0.75, block: 4, cross: 1.6, edge: 1, front: 2.2, between: 0.42, head: 4.2, focus: TEMPLE, most: 9 }],
  'quiet-hall': [{ units: [single('chair-soft')], aisle: 0.7, block: 3.2, cross: 1.3, edge: 0.9, front: 2, between: 0.1, head: 2.8, focus: TABLE }],
  stacks: [
    { units: [single('stack-books')], aisle: 1.1, block: 6.1, cross: 1.5, edge: 2.7, front: 4, size: [260, 1e6] },
    { units: [single('stack-books')], aisle: 1.1, block: 5.1, cross: 1.3, edge: 1.25, front: 2.4, size: [50, 260] },
  ],
  auditorium: [STALLS, LOW, FILM],
  gallery: [SHOWS, { ...SHOWS, units: [single('plinth-stone'), single('plinth-vase'), single('sofa-block')], between: 2.6, gaps: 0.3 }, { ...SHOWS, units: [single('case-coins'), single('case-show')], between: 1.4 }],
  'closed-stack': [{ units: [single('stack-books')], aisle: 0.95, block: 7.1, cross: 1.2, edge: 0.95, front: 1.5, size: [26, 1e6] }],
  courtroom: [{ units: [single('pew')], aisle: 0.9, block: 4.9, cross: 1.3, edge: 0.95, front: 1.8, head: 7.4, most: 5, focus: [[at('bench-judge', 0, 0.62), at('desk-wide', -1.5, 4.2, 2), at('desk-wide', 1.5, 4.2, 2), may(at('chair-soft', -1.5, 4.95, 2)), may(at('chair-soft', 1.5, 4.95, 2)), may(at('dock', 4, 2.4, 3)), may(at('flag-pole', -2.9, 0.4))], [at('bench-judge', 0, 0.62), may(at('desk-wide', 0, 3.4, 2))]] }],
  chamber: [{ units: [[at('desk-council', 0, 0.35), may(at('chair-soft', -0.45, -0.35)), may(at('chair-soft', 0.45, -0.35))]], aisle: 0.8, block: 5.6, cross: 1.5, edge: 0.95, front: 1.8, head: 4.4, most: 6, focus: [[at('bench-judge', 0, 0.62), may(at('flag-pole', -2.9, 0.4)), may(at('flag-pole', 2.9, 0.4)), may(at('lectern', 0, 2.6))], [at('table-meet-eight', 0, 1.6)]] }],
};

const WALLS: readonly PieceId[] = ['painting-large', 'painting-tall', 'painting-large', 'painting-tall'];
const hang = (n: number): Part[][] => Array.from({ length: n }, (_, k) => centred(WALLS.slice(0, n - k).map((id, i): Part => at(id, i * 2.3, 0.03))));
/** A room of a museum: pictures, or old things behind glass. */
const GALLERY: readonly Pattern[] = [
  { name: 'pictures', groups: [maybe('blank', ...hang(4)), maybe('blank', ...hang(3)), maybe('blank', ...hang(2)), maybe('blank', ...hang(2)), maybe('middle', single('sofa-block')), maybe('blank', one('post-label'))] },
  { name: 'something very large', groups: [maybe('middle', single('bones-beast'), single('plinth-stone')), maybe('blank', ...hang(2)), maybe('wall', ...run('case-tall', 4)), maybe('blank', one('post-label')), maybe('middle', single('sofa-block'))] },
  { name: 'pots and coins', groups: [maybe('wall', ...run('case-show', 3)), maybe('wall', ...run('case-tall', 5)), maybe('middle', single('case-coins')), maybe('blank', ...hang(2)), maybe('corner', one('plinth-vase')), maybe('blank', one('post-label'))] },
  { name: 'the town a hundred years ago', groups: [maybe('middle', single('table-model')), maybe('wall', ...run('case-show', 2)), maybe('blank', ...hang(3)), maybe('blank', one('map-wall')), maybe('middle', single('sofa-block')), maybe('corner', one('plinth-stone'))] },
];
const WINDOWS = (n: number): Part[][] => counters('counter-civic', n, { back: ['cabinet-low'], gap: 0.95 });
const benches = (id: PieceId): Part[][] => run(id, 3);

export const PUBLIC_PATTERNS: Lists<readonly Pattern[]> = {
  nave: [
    { name: 'an organ', groups: [maybe('blank', one('organ'), one('piano')), maybe('wall', one('bookcase-low')), maybe('corner', one('stand-candles')), maybe('blank', one('board-pins')), maybe('door', one('table-small'))] },
    { name: 'candles', groups: [maybe('wall', one('stand-candles')), maybe('wall', one('bookcase-low')), maybe('corner', one('font')), maybe('blank', one('piano')), maybe('wall', one('bench'))] },
    { name: 'a table with leaflets', groups: [maybe('wall', one('table-small')), maybe('wall', ...run('bookcase-low', 2)), maybe('corner', one('font')), maybe('corner', one('stand-candles')), maybe('blank', one('organ'))] },
  ],
  'synagogue-hall': [
    { name: 'books at the door', groups: [maybe('blank', ...run('bookcase', 3)), maybe('wall', one('bench')), maybe('corner', one('coat-stand')), maybe('blank', one('board-pins'))] },
    { name: 'shelves all round', groups: [maybe('blank', ...run('bookcase', 2)), maybe('blank', ...run('bookcase', 2)), maybe('wall', one('table-small')), maybe('corner', one('coat-stand'))] },
    { name: 'a quiet corner', groups: [maybe('wall', one('bookcase-low')), maybe('wall', one('bench')), maybe('corner', one('plant-tall')), maybe('blank', one('board-pins'))] },
  ],
  'prayer-hall': [
    { name: 'shoes at the door', groups: [g('door', ...run('shoes-cubby', 3)), maybe('blank', ...run('bookcase-low', 2)), maybe('blank', one('clock')), maybe('corner', one('lamp-floor'))] },
    { name: 'books along the wall', groups: [g('wall', ...run('shoes-cubby', 2)), maybe('blank', ...run('bookcase-low', 3)), maybe('corner', one('chairs-stacked'))] },
    { name: 'a few chairs', groups: [g('door', ...run('shoes-cubby', 2)), maybe('wall', ...run('chair', 3)), maybe('blank', one('bookcase-low')), maybe('blank', one('clock'))] },
  ],
  'temple-hall': [
    { name: 'incense', groups: [maybe('wall', one('box-offerings')), maybe('wall', one('shoes-cubby')), maybe('corner', one('plant-tall')), maybe('corner', one('stand-candles')), maybe('wall', one('cabinet'))] },
    { name: 'a box by the door', groups: [maybe('door', one('box-offerings')), maybe('wall', one('table-small')), maybe('corner', one('burner-incense')), maybe('blank', one('cabinet')), maybe('corner', one('vase'))] },
    { name: 'flowers', groups: [maybe('wall', one('box-offerings')), maybe('corner', one('plant-tall')), maybe('corner', one('plant-tall')), maybe('blank', one('bookcase-low')), maybe('wall', one('bench'))] },
  ],
  'shrine-room': [
    { name: 'a small house for it', groups: [g('across', one('house-shrine')), maybe('corner', one('table-small')), maybe('facing', one('box-offerings')), maybe('corner', one('stand-candles')), maybe('corner', one('plant'))] },
    { name: 'coins in the box', groups: [g('wall', one('house-shrine')), maybe('wall', one('box-offerings')), maybe('corner', one('plant')), maybe('corner', one('bell-bowl'))] },
    { name: 'swept this morning', groups: [g('wall', one('house-shrine')), maybe('wall', one('box-offerings')), maybe('corner', one('mop')), maybe('corner', one('vase'))] },
  ],
  'quiet-hall': [
    { name: 'chairs and flowers', groups: [maybe('wall', one('table-small')), maybe('corner', one('plant-tall')), maybe('blank', one('piano')), maybe('blank', one('bookcase-low')), maybe('corner', one('chairs-stacked'))] },
    { name: 'a piano', groups: [maybe('blank', one('piano')), maybe('corner', one('stand-candles')), maybe('wall', one('bench')), maybe('blank', one('board-pins'))] },
    { name: 'tea afterwards', groups: [maybe('wall', one('pantry-run')), maybe('wall', one('table-fold')), maybe('corner', one('chairs-stacked')), maybe('corner', one('plant-tall'))] },
  ],
  vestry: [
    { name: 'robes', groups: [g('blank', one('wardrobe'), one('garment-rail')), maybe('wall', one('desk'), one('table-small')), maybe('blank', one('cabinet')), maybe('corner', one('chair'))] },
    { name: 'a desk and a safe', groups: [g('wall', place('books'), one('desk')), maybe('blank', one('safe')), maybe('blank', one('garment-rail')), maybe('blank', one('bookcase'))] },
    { name: 'candles in boxes', groups: [g('blank', one('cabinet')), maybe('blank', one('wardrobe')), maybe('corner', one('boxes')), maybe('wall', one('table-small')), maybe('corner', one('stand-candles'))] },
  ],
  parish: [
    { name: 'tea after the service', groups: [g('wall', one('pantry-run')), maybe('middle', table('table-fold', 'chair', [3, 3, 0, 0]).map((p) => ({ ...p, v: p.v - 0.9 }))), maybe('corner', one('chairs-stacked')), maybe('corner', one('chairs-stacked')), maybe('blank', one('board-pins'))], rows: { units: [centred(table('table-fold', 'chair', [3, 3, 0, 0]))], aisle: 1, end: 0.9, front: 1.2, most: 3 } },
    { name: 'children on Sundays', groups: [g('middle', single('rug-play')), maybe('wall', one('toy-box')), maybe('wall', one('table-low')), maybe('corner', one('chairs-stacked')), maybe('blank', one('blackboard-small')), maybe('blank', one('work-pupils'))] },
    { name: 'everything put away', groups: [g('corner', one('chairs-stacked')), maybe('corner', one('chairs-stacked')), maybe('wall', one('table-fold')), maybe('wall', one('piano')), maybe('blank', one('cabinet')), maybe('blank', one('board-pins'))] },
  ],
  ablution: [
    { name: 'a row of taps', groups: [g('wall', ...run('taps-row', 4)), maybe('wall', ...run('taps-row', 2)), maybe('blank', one('coat-hooks')), maybe('corner', one('bench'))] },
    { name: 'taps on two sides', groups: [g('blank', ...run('taps-row', 2)), maybe('facing', ...run('taps-row', 2)), maybe('blank', one('coat-hooks')), maybe('corner', one('mop'))] },
    { name: 'towels', groups: [g('wall', ...run('taps-row', 3)), maybe('blank', one('rack-towels')), maybe('wall', one('bench')), maybe('blank', one('mirror-wide'))] },
  ],

  stacks: [
    { name: 'tables at the windows', groups: [g('door', one('desk-issue')), maybe('glass', table('table-read', 'chair', [2, 0, 0, 0])), maybe('glass', table('table-read', 'chair', [2, 0, 0, 0])), maybe('glass', table('table-read', 'chair', [2, 0, 0, 0])), maybe('blank', ...run('shelf-library', 4)), maybe('wall', one('cart-books')), maybe('blank', one('copier')), maybe('corner', one('plant-tall'))] },
    { name: 'computers for everybody', groups: [g('wall', one('desk-issue')), maybe('glass', table('table-read', 'chair', [2, 0, 0, 0])), maybe('glass', table('table-read', 'chair', [2, 0, 0, 0])), maybe('blank', one('desk-screens')), maybe('blank', ...run('shelf-library', 3)), maybe('wall', one('cart-books')), maybe('blank', one('shelf-magazines'))] },
    { name: 'armchairs', groups: [g('door', one('desk-issue')), maybe('glass', table('table-read', 'chair', [2, 0, 0, 0])), maybe('corner', one('armchair')), maybe('wall', one('armchair')), maybe('blank', one('shelf-magazines')), maybe('blank', ...run('shelf-library', 4)), maybe('corner', one('cart-books')), maybe('blank', one('board-pins'))] },
  ],
  childrens: [
    { name: 'a rug to sit on', groups: [g('blank', ...run('bin-picture-books', 2)), maybe('middle', single('rug-play')), maybe('wall', ...run('cubbies', 2)), maybe('wall', one('beanbag')), maybe('corner', one('beanbag')), maybe('middle', single('table-low')), maybe('blank', one('work-pupils'))] },
    { name: 'a house to read in', groups: [g('corner', one('house-play')), g('wall', ...run('bin-picture-books', 2)), maybe('middle', single('rug-play')), maybe('wall', one('cubbies')), maybe('corner', one('toy-bear')), maybe('corner', one('beanbag'))] },
    { name: 'low tables', groups: [g('wall', ...run('bin-picture-books', 3)), maybe('middle', single('table-low')), maybe('middle', single('table-low')), maybe('blank', one('blackboard-small')), maybe('wall', one('cubbies'))] },
  ],
  'study-room': [
    { name: 'long tables', groups: [maybe('blank', one('whiteboard')), maybe('wall', one('desk-screens')), maybe('corner', one('plant'))], rows: { units: [centred(table('table-read', 'chair', [2, 2, 0, 0]))], aisle: 1, end: 0.85, front: 1 } },
    { name: 'a desk each', groups: [g('wall', ...run('desk-pair', 3)), maybe('wall', ...run('desk-pair', 2)), maybe('wall', ...run('desk-pair', 2)), maybe('corner', one('plant')), maybe('blank', one('bookcase'))] },
    { name: 'screens', groups: [g('wall', ...run('desk-screens', 3)), maybe('wall', ...run('desk-screens', 2)), maybe('blank', one('copier')), maybe('blank', one('whiteboard'))] },
  ],
  'closed-stack': [
    { name: 'shelves that roll', groups: [g('blank', ...run('shelf-mobile', 5)), maybe('blank', ...run('shelf-mobile', 4)), maybe('wall', one('cart-books')), maybe('corner', one('boxes'))] },
    { name: 'boxes and boxes', groups: [g('blank', ...run('wall-files', 3)), maybe('blank', ...run('wall-novels', 3)), maybe('corner', one('boxes')), maybe('corner', one('ladders')), maybe('wall', one('cart-books'))] },
    { name: 'the old catalogue', groups: [g('blank', ...run('filing-cabinet', 5)), maybe('blank', ...run('shelf-mobile', 3)), maybe('wall', one('table-small')), maybe('corner', one('boxes'))] },
  ],

  gallery: GALLERY,
  cloakroom: [
    { name: 'coats', groups: [g('wall', ...counters('counter-plain', 1, { back: ['garment-rail'], gap: 0.95 }), one('garment-rail')), maybe('blank', ...run('locker-school', 3)), maybe('corner', one('umbrella-stand')), maybe('blank', one('coat-hooks'))] },
    { name: 'lockers', groups: [g('blank', ...run('locker-school', 5)), maybe('blank', ...run('locker-school', 3)), maybe('wall', one('bench')), maybe('corner', one('umbrella-stand'))] },
    { name: 'coats left behind', groups: [g('blank', one('garment-rail')), maybe('wall', one('garment-rail')), maybe('blank', ...run('locker-school', 2)), maybe('corner', one('suitcase')), maybe('corner', one('umbrella-stand'))] },
  ],
  collection: [
    { name: 'what nobody has seen', groups: [g('wall', ...run('crate-art', 3)), maybe('wall', ...run('crate-art', 3)), maybe('corner', one('plinth-stone')), maybe('corner', one('plinth-vase')), maybe('blank', ...run('shelf-mobile', 3)), maybe('blank', one('ladders'))], fill: sets(single('crate-art'), single('plinth-vase'), single('pallet')) },
    { name: 'drawers', groups: [g('blank', ...run('cabinet-high', 4)), maybe('blank', ...run('wall-ceramics', 3)), maybe('wall', ...run('crate-art', 2)), maybe('corner', one('hand-truck')), maybe('middle', single('table-steel-long'))], fill: sets(single('crate-art'), single('plinth-stone')) },
    { name: 'on loan', groups: [g('wall', ...run('crate-art', 2)), maybe('blank', ...run('wall-files', 2)), maybe('corner', one('easel')), maybe('corner', one('roll-cage')), maybe('blank', ...run('wall-ceramics', 2))], fill: sets(single('crate-art'), single('crate-art'), single('pallet')) },
  ],
  conservation: [
    { name: 'a pot in pieces', groups: [g('wall', one('bench-lab'), one('steel-table')), maybe('middle', single('table-steel-long')), maybe('corner', one('easel')), maybe('blank', one('cupboard-glass')), maybe('wall', one('sink-steel')), maybe('corner', one('crate-art'))] },
    { name: 'a picture being cleaned', groups: [g('corner', one('easel')), g('wall', one('tool-bench'), one('steel-table')), maybe('corner', one('easel')), maybe('blank', one('cupboard-glass')), maybe('corner', one('lamp-floor')), maybe('wall', one('sink-steel'))] },
    { name: 'glue and patience', groups: [g('wall', one('tool-bench'), one('steel-table')), maybe('wall', one('bench-lab')), maybe('blank', one('cabinet-high')), maybe('corner', one('crate-art')), maybe('corner', one('plinth-vase'))] },
  ],

  foyer: [
    { name: 'a carpet and lamps', groups: [maybe('middle', single('rug-grand')), maybe('wall', one('sofa-three'), one('bench-wait')), maybe('wall', one('sofa-block')), maybe('corner', one('plant-tall')), maybe('blank', ...hang(2)), maybe('blank', one('ticket-post')), maybe('corner', one('plant-tall')), maybe('middle', single('screen-post'))] },
    { name: 'what is on', groups: [maybe('middle', single('screen-post')), maybe('middle', single('map-stand')), maybe('wall', one('bench-wait')), maybe('blank', ...hang(2)), maybe('corner', one('plant-tall')), maybe('wall', one('drinks-machine')), maybe('middle', single('planter-round'))] },
    { name: 'before the doors open', groups: [maybe('middle', single('queue')), maybe('wall', one('sofa-block')), maybe('wall', one('bench-wait')), maybe('blank', ...hang(3)), maybe('corner', one('plant-tall')), maybe('corner', one('coat-stand'))] },
  ],
  auditorium: [
    { name: 'tonight is sold out', groups: [maybe('blank', one('extinguisher')), maybe('wall', one('lamp-wall')), maybe('blank', one('lamp-wall')), maybe('corner', one('piano'))] },
    { name: 'a rehearsal', groups: [maybe('corner', one('piano')), maybe('corner', one('stand-music')), maybe('blank', one('lamp-wall')), maybe('blank', one('extinguisher'))] },
    { name: 'the last night', groups: [maybe('blank', one('lamp-wall')), maybe('blank', one('lamp-wall')), maybe('blank', one('extinguisher')), maybe('corner', one('case-strings'))] },
  ],
  'box-office': [
    { name: 'tickets', groups: [g('blank', ...counters('counter-tickets', 2, { back: ['cabinet-low'], gap: 0.95 })), maybe('blank', one('safe')), maybe('wall', place('papers')), maybe('blank', one('cabinet-high'))] },
    { name: 'one window', groups: [g('blank', ...counters('counter-tickets', 1, { gap: 0.95 }), one('desk-front')), maybe('blank', one('safe-small')), maybe('blank', one('filing-cabinet')), maybe('corner', one('coat-stand'))] },
    { name: 'programmes in piles', groups: [g('wall', one('counter-tickets'), one('desk-front')), maybe('blank', one('shelf-metal')), maybe('corner', one('boxes')), maybe('blank', one('safe'))] },
  ],
  'foyer-bar': [
    { name: 'a glass in the interval', groups: [g('blank', ...counters('bar-counter', 3, { back: ['back-bar'], gap: 0.95 })), maybe('middle', centred(table('table-high', 'stool-bar', [1, 1, 0, 0]))), maybe('middle', centred(table('table-high', 'stool-bar', [1, 1, 0, 0]))), maybe('corner', one('plant-tall')), maybe('blank', ...hang(1))] },
    { name: 'coffee and cake', groups: [g('blank', ...counters('cafe-counter', 2, { back: ['back-bar'], gap: 0.95 })), maybe('middle', centred(table('table-bistro', 'chair-dine', [1, 1, 0, 0]))), maybe('middle', centred(table('table-bistro', 'chair-dine', [1, 1, 0, 0]))), maybe('wall', one('sofa-block'))] },
    { name: 'closed until eight', groups: [g('blank', ...counters('bar-counter', 2, { back: ['back-bar'], gap: 0.95 })), maybe('wall', one('sofa-two')), maybe('corner', one('chairs-stacked')), maybe('blank', one('drinks-machine'))] },
  ],
  dressing: [
    { name: 'mirrors with lamps', groups: [g('wall', ...run('mirror-bulbs', 4)), maybe('wall', ...run('mirror-bulbs', 2)), maybe('blank', one('garment-rail')), maybe('corner', one('trunk')), maybe('wall', one('sofa-two'))] },
    { name: 'the whole choir', groups: [g('blank', ...run('mirror-bulbs', 3)), maybe('blank', one('garment-rail')), maybe('wall', one('garment-rail')), maybe('wall', one('bench-locker')), maybe('corner', one('trunk'))] },
    { name: 'a star', groups: [g('wall', ...run('mirror-bulbs', 1)), maybe('wall', one('sofa-old')), maybe('corner', one('vase')), maybe('corner', one('hat-stand')), maybe('blank', one('garment-rail')), maybe('corner', one('trunk'))] },
  ],
  props: [
    { name: 'a wood and a throne', groups: [g('wall', one('scenery')), maybe('corner', one('armchair-wing')), maybe('wall', one('trunk')), maybe('wall', one('scenery')), maybe('blank', one('garment-rail')), maybe('corner', one('hat-stand')), maybe('corner', one('ladders'))], fill: sets(single('trunk'), single('stage-block')) },
    { name: 'trunks', groups: [g('wall', one('trunk')), maybe('wall', one('trunk')), maybe('blank', ...run('shelf-metal', 2)), maybe('wall', one('scenery')), maybe('corner', one('lamp-floor')), maybe('corner', one('figure'))], fill: sets(single('trunk'), single('trunk')) },
    { name: 'from forty plays', groups: [g('wall', one('scenery'), one('garment-rail')), maybe('wall', one('garment-rail')), maybe('corner', one('rocking-chair')), maybe('corner', one('guitar')), maybe('wall', one('trunk')), maybe('blank', one('shelf-metal'))], fill: sets(single('stage-block'), single('trunk')) },
  ],
  projection: [
    { name: 'a projector', groups: [g('middle', single('projector')), maybe('wall', one('desk-control')), maybe('blank', one('server-rack')), maybe('corner', one('stool-round'))] },
    { name: 'lights and sound', groups: [g('wall', one('desk-control')), maybe('corner', one('projector')), maybe('blank', one('switch-board')), maybe('blank', one('shelf-metal'))] },
    { name: 'reels', groups: [g('corner', one('projector'), one('table-small')), maybe('blank', one('shelf-metal')), maybe('wall', one('desk-control'), one('desk')), maybe('corner', one('boxes'))] },
  ],

  'kit-store': [
    { name: 'balls and mats', groups: [g('corner', one('ball-cage')), maybe('wall', one('mats-rolled')), maybe('wall', one('horse')), maybe('blank', ...run('shelf-metal', 2)), maybe('corner', one('cones')), maybe('corner', one('ball-large'))], fill: sets(single('mats-rolled'), single('ball-cage')) },
    { name: 'nets', groups: [g('wall', one('mats-rolled')), maybe('corner', one('ball-cage')), maybe('blank', one('shelf-metal')), maybe('corner', one('cones')), maybe('wall', one('table-tennis'))], fill: sets(single('mats-rolled'), single('horse')) },
    { name: 'everything at once', groups: [g('blank', ...run('shelf-metal', 3)), maybe('wall', one('horse')), maybe('corner', one('ball-cage')), maybe('corner', one('boxing-bag')), maybe('wall', one('bench-gym'))], fill: sets(single('ball-cage'), single('mats-rolled')) },
  ],

  'public-hall': [
    { name: 'windows with numbers', groups: [g('blank', ...WINDOWS(5)), g('door', one('ticket-post'), one('ticket-stand')), maybe('blank', one('screen-info')), maybe('blank', one('board-ways')), maybe('wall', one('writing-desk')), maybe('blank', one('copier')), maybe('corner', one('plant-tall')), maybe('corner', one('flag-pole'))], rows: { units: [single('chairs-row')], aisle: 1.1, end: 1.2, front: 1.8, most: 6 } },
    { name: 'forms on a table', groups: [g('blank', ...WINDOWS(4)), maybe('door', one('ticket-post')), maybe('wall', ...benches('chairs-row')), maybe('wall', one('writing-desk')), maybe('wall', one('writing-desk')), maybe('blank', one('photo-booth')), maybe('blank', one('board-ways')), maybe('corner', one('plant-tall'))], rows: { units: [single('chairs-row')], aisle: 1.1, end: 1.2, front: 1.8, most: 3 } },
    { name: 'please wait', groups: [g('blank', ...WINDOWS(3)), maybe('door', one('ticket-post')), maybe('wall', ...benches('bench-wait')), maybe('blank', one('drinks-machine')), maybe('blank', one('board-ways')), maybe('corner', one('flag-pole')), maybe('blank', one('screen-info')), maybe('blank', one('shelf-magazines'))], rows: { units: [single('chairs-row')], aisle: 1.1, end: 1.2, front: 1.8, most: 4 } },
  ],
  chamber: [
    { name: 'the council sits', groups: [maybe('blank', ...hang(2)), maybe('blank', one('screen-wall-wide')), maybe('corner', one('plant-tall')), maybe('blank', one('clock')), maybe('wall', ...run('chair-soft', 4))] },
    { name: 'old men in frames', groups: [maybe('blank', ...hang(3)), maybe('blank', ...hang(2)), maybe('wall', one('trophies')), maybe('corner', one('flag-pole'))] },
    { name: 'the public listens', groups: [maybe('wall', ...run('chair-soft', 6)), maybe('blank', ...hang(1)), maybe('corner', one('plant-tall')), maybe('wall', one('water-cooler'))] },
  ],
  courtroom: [
    { name: 'all rise', groups: [maybe('wall', one('bookcase-law')), maybe('blank', one('clock')), maybe('wall', one('bench')), maybe('corner', one('flag-pole')), maybe('blank', ...hang(1))] },
    { name: 'files on every table', groups: [maybe('blank', ...run('bookcase-law', 2)), maybe('wall', one('cart-books')), maybe('blank', one('clock')), maybe('wall', one('bench'))] },
    { name: 'the case is put off', groups: [maybe('wall', one('desk')), maybe('blank', one('bookcase-law')), maybe('corner', one('water-cooler')), maybe('blank', one('clock'))] },
  ],
  'community-hall': [
    { name: 'chairs against the wall', groups: [g('corner', one('chairs-stacked')), maybe('corner', one('chairs-stacked')), maybe('corner', one('chairs-stacked')), maybe('wall', one('table-fold')), maybe('wall', one('piano')), maybe('blank', one('board-pins')), maybe('wall', one('stage-block'))], rows: { units: [centred(table('table-fold', 'chair', [3, 3, 0, 0]))], aisle: 1.3, end: 1.1, front: 1.6, most: 4 } },
    { name: 'a table-tennis evening', groups: [maybe('middle', single('table-tennis')), maybe('middle', single('table-tennis')), g('corner', one('chairs-stacked')), maybe('wall', one('bench')), maybe('blank', one('board-pins')), maybe('wall', one('table-fold'))] },
    { name: 'a talk with pictures', groups: [g('head', one('screen-wall-wide'), one('whiteboard')), maybe('corner', one('lectern')), maybe('corner', one('chairs-stacked')), maybe('wall', one('table-fold')), maybe('blank', one('board-pins'))], rows: { units: [row('chair', 'chair', 'chair', 'chair').map((p) => ({ ...p, v: 0 }))], aisle: 0.8, end: 1, front: 1.6, face: true, lie: 'across' } },
    { name: 'mats on the floor', groups: [maybe('middle', single('mat-gym')), maybe('middle', single('mat-gym')), g('wall', one('mats-rolled')), maybe('corner', one('chairs-stacked')), maybe('wall', one('bench')), maybe('blank', one('clock'))] },
  ],
};

export const PUBLIC_NEEDS: Lists<readonly (readonly PieceId[])[]> = {
  nave: [['table-altar', 'cross-wall']], 'synagogue-hall': [['ark', 'desk-reading']], 'prayer-hall': [['niche', 'rug-prayer'], ['shoes-cubby', 'shoe-rack']], 'temple-hall': [['altar-temple', 'table-offerings']], 'shrine-room': [['house-shrine']],
  stacks: [['stack-books', 'shelf-library'], ['desk-issue', 'desk-high']], childrens: [['bin-picture-books', 'cubbies']], 'closed-stack': [['stack-books', 'shelf-mobile', 'wall-files', 'filing-cabinet']],
  gallery: [['painting-large', 'painting-tall', 'case-show', 'case-coins', 'plinth-vase', 'plinth-stone', 'case-tall', 'post-label', 'picture']], auditorium: [['seats-row']], 'box-office': [['counter-tickets', 'desk-front', 'desk-high', 'counter-plain']], dressing: [['mirror-bulbs']],
  'public-hall': [['counter-civic', 'desk-front']], 'community-hall': [['chairs-stacked', 'chair']], ablution: [['taps-row', 'basin']], cloakroom: [['garment-rail', 'locker-school']], collection: [['crate-art', 'cabinet-high']], 'study-room': [['table-read', 'desk-pair', 'desk-screens']],
};
export const PUBLIC_EXTRAS: Lists<readonly PieceId[]> = {
  nave: ['bench', 'bookcase-low', 'stand-candles', 'chair'], 'synagogue-hall': ['bookcase', 'bench'], 'prayer-hall': ['bookcase-low'], 'temple-hall': ['plant-tall', 'stand-candles', 'cabinet'], 'shrine-room': ['plant', 'vase'], 'quiet-hall': ['plant-tall', 'bench'],
  vestry: ['cabinet', 'bookcase', 'chair', 'boxes'], parish: ['chairs-stacked', 'table-fold', 'cabinet', 'plant-tall'], ablution: ['bench', 'mop'],
  stacks: ['shelf-library', 'armchair', 'cart-books', 'plant-tall', 'shelf-magazines', 'chair'], childrens: ['beanbag', 'cubbies', 'toy-box', 'bin-picture-books'], 'study-room': ['bookcase', 'plant', 'bin-paper'], 'closed-stack': ['wall-files', 'boxes', 'shelf-metal'],
  gallery: ['sofa-block', 'post-label', 'plinth-vase', 'case-tall'], cloakroom: ['coat-stand', 'locker-school', 'umbrella-stand'], collection: ['crate-art', 'wall-ceramics', 'boxes', 'cabinet-high'], conservation: ['cabinet-high', 'stool-lab', 'crate-art', 'shelf-metal'],
  foyer: ['plant-tall', 'sofa-block', 'bench-wait', 'screen-post'], 'box-office': ['cabinet-high', 'chair-metal', 'boxes'], 'foyer-bar': ['plant-tall', 'table-high', 'sofa-block'], dressing: ['garment-rail', 'chair', 'trunk', 'locker'], props: ['trunk', 'shelf-metal', 'garment-rail', 'boxes'], projection: ['cabinet-high', 'boxes', 'chair-metal'],
  'kit-store': ['shelf-metal', 'cones', 'ball-cage', 'boxes'], 'public-hall': ['chairs-row', 'plant-tall', 'shelf-magazines', 'water-cooler', 'bench-wait'], chamber: ['plant-tall', 'chair-soft', 'cabinet-low'], courtroom: ['bookcase-law', 'bench', 'filing-cabinet'], 'community-hall': ['chairs-stacked', 'table-fold', 'bench', 'plant-tall'],
};
export const PUBLIC_ON_WALLS: Lists<readonly PieceId[]> = {
  nave: ['lamp-wall', 'lamp-wall', 'notice', 'lamp-wall'], 'synagogue-hall': ['lamp-wall', 'clock', 'lamp-wall', 'notice'], 'prayer-hall': ['clock', 'lamp-wall', 'clock', 'lamp-wall'], 'temple-hall': ['banner-long', 'lamp-wall', 'banner-long', 'notice'], 'quiet-hall': ['lamp-wall', 'picture-wide', 'clock'],
  vestry: ['calendar', 'mirror'], parish: ['photos', 'clock', 'notice', 'poster'], ablution: ['mirror-wide', 'notice'], stacks: ['clock', 'picture-wide', 'board-pins', 'poster'], childrens: ['work-pupils', 'poster', 'clock'], 'study-room': ['clock', 'picture', 'notice'], 'closed-stack': ['notice', 'pipes'],
  gallery: ['painting-tall', 'painting-large', 'painting-tall', 'painting-large', 'painting-tall', 'painting-large'], cloakroom: ['mirror-long', 'notice'], collection: ['notice', 'extinguisher'], conservation: ['clock', 'notice'],
  foyer: ['painting-tall', 'lamp-wall', 'painting-tall', 'lamp-wall', 'clock'], auditorium: ['lamp-wall', 'lamp-wall', 'lamp-wall', 'lamp-wall', 'extinguisher'], 'box-office': ['clock', 'calendar', 'poster'], 'foyer-bar': ['lamp-wall', 'poster', 'picture-tall'], dressing: ['photos', 'mirror-long', 'clock'], props: ['notice'], projection: ['clock', 'notice'],
  'kit-store': ['notice'], 'public-hall': ['screen-info', 'notice', 'clock', 'board-ways', 'notice'], chamber: ['painting-tall', 'clock', 'painting-tall'], courtroom: ['clock', 'painting-tall', 'notice'], 'community-hall': ['notice', 'clock', 'photos', 'poster'],
};
export const PUBLIC_ON_TOP: Lists<readonly PieceId[]> = {
  nave: ['papers', 'books'], vestry: ['papers', 'books', 'vase'], parish: ['cups', 'papers', 'glasses'].filter((id) => id !== 'cups') as PieceId[], stacks: ['books', 'papers', 'lamp-table'], childrens: ['books', 'toys'], 'study-room': ['books', 'papers'], conservation: ['papers', 'flasks'], 'box-office': ['papers', 'phone-desk'], 'foyer-bar': ['glasses', 'bottles'], dressing: ['papers', 'vase'],
  'public-hall': ['papers', 'papers'], chamber: ['papers', 'glasses'], courtroom: ['papers', 'books'], 'community-hall': ['papers', 'glasses', 'kettle'],
};
export const PUBLIC_ABOUT: Lists<readonly PieceId[]> = {
  nave: ['papers', 'books'], 'prayer-hall': ['shoes'], 'temple-hall': ['shoes', 'papers'], stacks: ['papers', 'bags', 'book-pile'], childrens: ['toys', 'books', 'toys'], 'study-room': ['bags', 'papers'], gallery: ['papers'], foyer: ['papers', 'bags'], auditorium: ['papers', 'bags', 'papers'], dressing: ['shoes', 'clothes', 'bags'], props: ['clothes', 'shoes'],
  'public-hall': ['papers', 'papers', 'bags'], chamber: ['papers'], courtroom: ['papers'], 'community-hall': ['papers', 'bags'], cloakroom: ['bags', 'shoes'], 'kit-store': ['ball-large'], collection: ['box', 'papers'],
};
export const PUBLIC_FULL: Lists<number> = {
  nave: 0.26, 'synagogue-hall': 0.26, 'prayer-hall': 0.05, 'temple-hall': 0.14, 'shrine-room': 0.2, 'quiet-hall': 0.2, vestry: 0.34, parish: 0.26, ablution: 0.3, stacks: 0.28, childrens: 0.26, 'study-room': 0.3, 'closed-stack': 0.38, gallery: 0.12, cloakroom: 0.32, collection: 0.36, conservation: 0.32,
  foyer: 0.12, auditorium: 0.3, 'box-office': 0.32, 'foyer-bar': 0.26, dressing: 0.32, props: 0.36, projection: 0.32, 'kit-store': 0.36, 'public-hall': 0.2, chamber: 0.24, courtroom: 0.26, 'community-hall': 0.16,
};
