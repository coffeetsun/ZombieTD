import type { PieceId } from '../furniture.ts';
import { back, centred, g, may, maybe, one, type Pattern, type Role, row, run, single, sitting, table, with_, working } from './kit.ts';

/** What a large common room is full of: somewhere to sit, to eat, to play. */
const CORNER = centred(sitting('sofa-two', 'table-round-low', ['side-table', null], 'rug'));
const PLAY = centred(table('table-four', 'chair', [2, 2, 0, 0]));
const ROUND = centred(table('table-round', 'chair-soft', [1, 1, 1, 1]));
const SOFAS = centred([...sitting('sofa-three', 'table-coffee', [], 'rug'), may({ piece: 'armchair', u: 1.3, v: 1.6, turn: 1 })]);

const LETTERS = g('blank', row('letter-boxes', 'letter-boxes', 'letter-boxes?'), row('letter-boxes', 'letter-boxes'), one('letter-boxes'));
/** Two benches back to back with a little between them, and bicycles side by side. */
const BENCHES = centred([{ piece: 'bench-block', u: 0, v: 0.24, turn: 2 }, { piece: 'bench-block', u: 0, v: 1.02, turn: 0 }]);
const RACKS = centred([{ piece: 'bike-rack', u: -0.97, v: 0.88, turn: 0 }, may({ piece: 'bike-rack', u: 0.97, v: 0.88, turn: 0 })]);

/** Rooms that everybody in a block shares. */
export const BLOCK_PATTERNS: Partial<Record<Role, readonly Pattern[]>> = {
  washing: [
    { name: 'washers and dryers', groups: [g('blank', ...run('washer-coin', 6)), g('blank', ...run('dryer-stack', 4)), maybe('wall', one('table-folding')), maybe('blank', one('bench')), maybe('corner', one('drinks-machine'))], rows: { units: [back('washer-coin')], aisle: 1.4, most: 2 } },
    { name: 'around a table', groups: [g('blank', ...run('washer-coin', 5)), maybe('middle', with_(single('table-folding'), may({ piece: 'laundry-basket', u: 1.1, v: 0, turn: 0 }))), maybe('blank', ...run('washer-coin', 4)), maybe('blank', one('dryer-stack')), maybe('blank', row('chair', 'chair', 'chair?'))], rows: { units: [single('table-folding')], aisle: 1.5, most: 2 } },
    { name: 'towers and carts', groups: [g('blank', ...run('dryer-stack', 5)), g('blank', ...run('washer-coin', 4)), maybe('corner', one('laundry-cart')), maybe('wall', one('laundry-cart')), maybe('wall', one('ironing-board')), maybe('blank', one('notice'))], rows: { units: [back('dryer-stack'), back('washer-coin')], aisle: 1.5, most: 2 } },
  ],
  cycles: [
    { name: 'racks along the wall', groups: [g('blank', ...run('bike-rack', 5)), maybe('blank', ...run('bike-rack', 3)), maybe('corner', one('boxes'))], rows: { units: [single('bike-rack')], aisle: 1.3, end: 1 } },
    { name: 'rows of bicycles', groups: [maybe('blank', one('tool-bench')), maybe('blank', one('bicycle')), maybe('blank', one('bicycle'))], rows: { units: [single('bike-rack')], aisle: 1.4, end: 1, lie: 'long' } },
  ],
  lockers: [
    { name: 'cages', groups: [g('blank', ...run('cage', 7)), maybe('blank', ...run('cage', 5)), maybe('blank', ...run('cage', 3)), maybe('corner', one('box'))], rows: { units: [back('cage')], aisle: 1.25 } },
    { name: 'cages and what did not fit', groups: [g('blank', ...run('cage', 5)), maybe('blank', one('wardrobe-old')), maybe('blank', one('bicycle')), maybe('corner', one('boxes'))], rows: { units: [back('cage')], aisle: 1.4, lie: 'long' } },
  ],
  plant: [
    { name: 'water', groups: [g('corner', one('water-tank')), maybe('blank', one('water-tank')), maybe('blank', row('pump', 'pump?')), maybe('blank', ...run('switch-board', 2)), maybe('blank', one('pipes')), maybe('blank', one('pipes'))], rows: { units: [single('water-tank'), back('pump')], aisle: 1.3 } },
    { name: 'boilers', groups: [g('blank', row('boiler', 'boiler', 'boiler?'), one('boiler')), maybe('blank', one('pump')), maybe('blank', one('pipes')), maybe('blank', one('switch-board')), maybe('corner', one('extinguisher'))], rows: { units: [single('water-tank'), single('pump')], aisle: 1.2 } },
    { name: 'electricity', groups: [g('blank', ...run('switch-board', 5)), maybe('blank', ...run('switch-board', 3)), maybe('corner', one('extinguisher')), maybe('blank', one('pump')), maybe('blank', one('pipes'))], rows: { units: [back('switch-board')], aisle: 1.4 } },
  ],
  residents: [
    { name: 'table tennis', size: [30, 999], groups: [g('middle', single('table-tennis')), maybe('blank', sitting('sofa-three', 'table-coffee', ['plant-tall', null])), maybe('corner', one('drinks-machine')), maybe('blank', row('bookcase', 'bookcase?')), maybe('blank', one('notice'))], fill: [SOFAS, PLAY, single('table-tennis'), ROUND, single('pool-table')] },
    { name: 'long tables', groups: [g('blank', row('bookcase-low', 'bookcase-low?'), one('cabinet')), maybe('corner', one('chairs-stacked')), maybe('corner', one('television')), maybe('blank', one('notice')), maybe('corner', one('drinks-machine'))], rows: { units: [centred(table('table-six', 'chair', [3, 3, 0, 0]))], aisle: 0.95, end: 0.9, most: 4 }, fill: [CORNER, SOFAS, single('table-tennis')] },
    { name: 'to keep fit', groups: [g('blank', row('exercise-bike', 'exercise-bike', 'exercise-bike?')), maybe('blank', one('bench')), maybe('blank', row('sofa-two', 'plant-tall?')), maybe('corner', one('television')), maybe('blank', one('shelf-metal'))], rows: { units: [single('exercise-bike')], aisle: 1.3, most: 2 }, fill: [single('mat-gym'), single('bench-press'), CORNER, single('table-tennis')] },
    { name: 'a room to read in', groups: [g('blank', row('bookcase', 'bookcase', 'bookcase?')), g('blank', sitting('sofa-three', 'table-coffee', ['lamp-floor', 'plant-tall']), sitting('sofa-two', 'table-round-low')), maybe('blank', sitting('sofa-two', 'table-round-low', ['side-table', null], 'rug-round')), maybe('wall', working('desk', 'chair')), maybe('corner', one('piano'))], fill: [CORNER, ROUND, single('bookcase-low'), SOFAS, centred(back('bookcase'))] },
  ],
  // Hardly anything stands under a block: whoever crosses it has to get through, and its walls are those of the lifts.
  'void-deck': [
    { name: 'tables with stools', groups: [LETTERS, maybe('middle', single('table-chess')), maybe('blank', one('drinks-machine')), maybe('blank', one('board-block')), maybe('blank', one('bins-sorted')), maybe('middle', single('table-chess')), maybe('middle', BENCHES)], fill: [single('table-chess'), BENCHES, single('board-block')] },
    { name: 'benches and bicycles', groups: [LETTERS, maybe('middle', BENCHES), maybe('blank', row('drinks-machine', 'drinks-machine?')), maybe('blank', one('bins-sorted')), maybe('middle', single('board-block')), maybe('middle', RACKS), maybe('middle', single('table-chess'))], fill: [BENCHES, single('table-chess'), RACKS] },
    { name: 'where the old ones sit', groups: [LETTERS, maybe('middle', with_(single('table-chess'), may({ piece: 'bench-block', u: 0, v: 1.6, turn: 0 }))), maybe('blank', one('bench-block')), maybe('blank', one('board-block')), maybe('blank', one('drinks-machine')), maybe('blank', one('bin-large')), maybe('middle', single('table-chess'))], fill: [single('table-chess'), single('bench-block'), single('table-chess'), BENCHES] },
  ],
  refuse: [
    { name: 'large bins', groups: [g('blank', ...run('bin-large', 3)), maybe('blank', one('bins-sorted')), maybe('corner', one('boxes')), maybe('blank', one('mop'))] },
    { name: 'sorted', groups: [g('blank', one('bins-sorted'), one('bin-large')), maybe('blank', ...run('bin-large', 2)), maybe('corner', one('box'))] },
  ],
};

export const BLOCK_NEEDS: Partial<Record<Role, readonly (readonly PieceId[])[]>> = {
  washing: [['washer-coin', 'washer']],
  'void-deck': [['letter-boxes'], ['table-chess'], ['bench-block']],
  cycles: [['bike-rack', 'bicycle']],
  lockers: [['cage', 'shelf-metal', 'box']],
  plant: [['switch-board', 'pump', 'boiler']],
  refuse: [['bins-sorted', 'bin-kitchen']],
};

export const BLOCK_EXTRAS: Partial<Record<Role, readonly PieceId[]>> = {
  washing: ['bench', 'laundry-cart', 'laundry-basket', 'plant', 'notice'],
  cycles: ['bicycle', 'bicycle', 'boxes', 'shelf-metal'],
  lockers: ['cage', 'box', 'boxes', 'shelf-metal'],
  plant: ['pump', 'switch-board', 'water-tank', 'mop', 'box'],
  residents: ['plant-tall', 'armchair', 'bookcase', 'sofa-two', 'plant', 'chairs-stacked', 'bookcase-low'],
};
export const BLOCK_ON_WALLS: Partial<Record<Role, readonly PieceId[]>> = {
  washing: ['clock', 'calendar'],
  'void-deck': ['notice', 'extinguisher', 'notice'],
  residents: ['picture', 'poster', 'clock', 'photos', 'picture-tall'],
  cycles: ['pipes'],
  plant: ['pipes', 'pipes'],
};
export const BLOCK_ON_TOP: Partial<Record<Role, readonly PieceId[]>> = { residents: ['books', 'papers', 'vase', 'dishes', 'plant-small'], washing: ['bottles', 'papers'] };
export const BLOCK_ABOUT: Partial<Record<Role, readonly PieceId[]>> = { washing: ['clothes', 'laundry-basket'], 'void-deck': ['papers', 'box'], lockers: ['box', 'boxes'], refuse: ['box', 'papers'], cycles: ['box'] };
