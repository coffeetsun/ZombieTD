import type { PieceId } from '../furniture.ts';
import { back, banquette, booths, counters, g, type Group, laid, may, maybe, mixed, one, type Part, type Pattern, type Role, row, run, single, tables } from './kit.ts';

/** Places to eat and drink, and the kitchens and stores behind them. */

/** Where one pays, small, by the door. */
const pay = (at: 'door' | 'corner' = 'door'): Group => maybe(at, ...counters('till-small', 1, { gap: 0.75 }), one('till-small'));
const two = (chair: PieceId, lamp: PieceId | null = null, tableOf: PieceId = 'table-two'): Part[] => laid(tableOf, chair, [1, 1, 0, 0], lamp);
const four = (chair: PieceId, lamp: PieceId | null = null, tableOf: PieceId = 'table-dine'): Part[] => laid(tableOf, chair, [2, 2, 0, 0], lamp);
/** A counter to eat at with the cooking right behind it. */
const cooking = (most: number, seat: PieceId, hearth: readonly PieceId[], over: readonly PieceId[] = ['menu-strips']): Part[][] => counters('noodle-counter', most, { back: hearth, gap: 0.92, seat, over });
/** The bar: bottles behind it, stools before it. */
const bar = (most: number): Part[][] => counters('bar-counter', most, { back: ['back-bar'], gap: 0.92, seat: 'stool-bar', on: ['tap-tower', 'glasses', 'bottles'] });
const coffee = (most: number, over: readonly PieceId[] = ['menu-board']): Part[][] => counters('cafe-counter', most, { back: ['counter-plain', 'steel-table'], gap: 0.9, over, end: 'cafe-till' });
/** Seats along a glass front, looking out over a narrow board. */
const lookout = (most: number): Part[][] => Array.from({ length: most }, (_, less) => Array.from({ length: most - less }, (_, i): Part[] => {
  const u = (i - (most - less - 1) / 2) * 1.504;
  return [{ piece: 'board-lean', u, v: 0.19, turn: 0 }, ...[-0.38, 0.38].map((side) => may({ piece: 'stool-bar', u: u + side, v: 0.6, turn: 2 }))];
}).flat());

export const FOOD_PATTERNS: Partial<Record<Role, readonly Pattern[]>> = {
  restaurant: [
    { name: 'benches along the wall', groups: [g('blank', ...booths(5)), pay(), maybe('blank', ...booths(4)), maybe('corner', one('plant-tall'))], ...tables([four('chair-pad', 'lamp-shade'), four('chair-pad', 'lamp-shade')]) },
    { name: 'white cloth', groups: [g('wall', one('sideboard')), pay(), maybe('corner', one('plant-tall')), maybe('blank', one('back-bar')), maybe('corner', one('coat-stand'))], ...tables([laid('table-cloth', 'chair-pad', [1, 1, 1, 1]), laid('table-cloth', 'chair-pad', [1, 1, 0, 0])], { aisle: 0.85, end: 0.8 }) },
    { name: 'round a fire', groups: [pay(), g('blank', one('drinks-machine'), one('sideboard')), maybe('blank', one('fish-lucky'))], ...tables([laid('table-grill', 'chair-dine', [2, 2, 0, 0]), laid('table-grill', 'chair-dine', [2, 2, 0, 0])]) },
    { name: 'one long bench', groups: [g('blank', ...banquette(7, 'chair-dine')), pay(), maybe('blank', ...banquette(4, 'chair-dine'))], ...tables([two('chair-dine', 'lamp-shade')]) },
    { name: 'bar and tables', groups: [g('blank', ...bar(3)), maybe('blank', ...booths(3)), pay('corner'), maybe('corner', one('plant-tall'))], ...tables([four('chair-dine', 'lamp-shade'), two('chair-dine', 'lamp-shade')]) },
    { name: 'tables for many', groups: [pay(), maybe('blank', one('fish-lucky')), maybe('corner', one('coat-stand'))], ...tables([laid('table-long', 'chair-dine', [3, 3, 0, 0], 'lantern-red'), laid('table-long', 'chair-dine', [3, 3, 0, 0], 'lantern-red')], { aisle: 0.85 }) },
    { name: 'close and simple', groups: [pay('corner'), maybe('blank', one('chiller')), maybe('glass', ...banquette(3, 'chair-metal'))], ...tables([four('chair-metal'), two('chair-metal')], { aisle: 0.7, end: 0.65 }) },
    { name: 'round tables by the glass', groups: [pay(), g('glass', laid('table-cloth', 'chair-pad', [1, 0, 1, 1]), two('chair-pad', 'lamp-shade')), maybe('glass', two('chair-pad', 'lamp-shade')), maybe('blank', one('cupboard-glass')), maybe('blank', one('piano')), maybe('corner', one('lamp-floor'))], ...tables([laid('table-round', 'chair-pad', [1, 1, 1, 1], 'lamp-shade'), two('chair-pad', 'lamp-shade')], { aisle: 0.9, end: 0.8 }) },
    { name: 'half in the kitchen', groups: [g('blank', ...cooking(3, 'stool-bar', ['griddle', 'steel-table'], ['menu-board'])), pay(), maybe('blank', ...booths(3))], ...tables([two('chair-dine', 'lamp-shade'), four('chair-dine')]) },
  ],

  noodles: [
    { name: 'the long counter', groups: [g('blank', ...cooking(5, 'stool-round', ['noodle-boiler', 'steel-table', 'range'])), maybe('door', one('order-post')), maybe('blank', one('chiller')), maybe('wall', ...banquette(3, 'stool-round'))], ...tables([two('stool-round')]) },
    { name: 'counter and lanterns', groups: [g('blank', ...cooking(4, 'stool-round', ['noodle-boiler', 'range'], ['menu-strips'])), g('middle', lanterns(3), lanterns(2), lanterns(1)), maybe('wall', ...booths(2)), maybe('door', one('order-post'))], ...tables([four('stool-round')]) },
    { name: 'tables and a hatch', groups: [g('blank', ...counters('noodle-counter', 2, { back: ['noodle-boiler', 'steel-table'], gap: 0.9, over: ['menu-strips'] })), pay(), maybe('blank', ...booths(3)), maybe('corner', one('fish-lucky'))], ...tables([four('stool-round', 'lantern-red'), four('stool-round')]) },
    { name: 'standing room', groups: [g('blank', ...counters('noodle-counter', 4, { back: ['noodle-boiler', 'fryer', 'steel-table'], gap: 0.9, over: ['menu-strips', 'menu-board'] })), g('door', one('order-post')), maybe('blank', one('drinks-machine'))], ...tables([single('table-high')], { aisle: 1, end: 0.8 }) },
    { name: 'around the corner', groups: [g('corner', ...cooking(3, 'stool-round', ['range', 'noodle-boiler'])), pay(), g('wall', ...banquette(4, 'stool-round')), maybe('corner', one('drinks-machine'))], ...tables([two('stool-round', 'lantern-red')]) },
    { name: 'steam and wood', groups: [g('blank', ...cooking(4, 'stool-bar', ['noodle-boiler', 'noodle-boiler', 'steel-table'], ['menu-strips'])), g('blank', ...booths(3), ...booths(1), one('chiller')), maybe('corner', one('plant-tall'))], ...tables([laid('table-long', 'stool-round', [3, 3, 0, 0], 'lantern-red')]) },
  ],

  cafe: [
    { name: 'cakes and a long bench', groups: [g('blank', ...coffee(2)), g('wall', ...banquette(5, 'chair-dine', 'table-bistro')), maybe('corner', one('plant-tall')), maybe('blank', one('wall-gifts'))], ...tables([two('chair-dine', 'lamp-shade', 'table-bistro')]) },
    { name: 'sofas and books', groups: [g('blank', ...coffee(1, ['chalkboard'])), g('wall', easy('sofa-two'), easy('armchair')), maybe('wall', easy('sofa-old'), easy('armchair-wing')), maybe('blank', row('bookcase', 'bookcase?')), maybe('corner', one('lamp-floor'))], ...tables([two('chair-pad', null, 'table-bistro'), four('chair-dine', 'lamp-shade')]) },
    { name: 'a seat at the window', groups: [g('blank', ...coffee(2, ['menu-board', 'chalkboard'])), g('glass', ...lookout(4), ...banquette(2, 'chair-metal', 'table-bistro')), maybe('corner', one('plant-tall'))], ...tables([two('chair-metal', null, 'table-bistro'), two('chair-metal', 'lamp-shade', 'table-bistro')]) },
    { name: 'a table for everybody', groups: [g('blank', ...coffee(2, ['chalkboard', 'menu-board'])), g('middle', laid('table-long', 'chair-dine', [3, 3, 1, 1], 'lamp-shade'), four('chair-dine', 'lamp-shade')), maybe('wall', ...banquette(4, 'chair-dine', 'table-bistro')), maybe('blank', one('wall-gifts')), maybe('corner', one('plant-tall'))] },
    { name: 'to take away', groups: [g('door', ...coffee(2)), maybe('wall', ...banquette(3, 'stool-bar', 'table-bistro')), maybe('blank', one('chiller')), maybe('door', one('order-post')), maybe('blank', one('wall-gifts'))], ...tables([single('table-high')], { aisle: 1, end: 0.8 }) },
    { name: 'plants everywhere', groups: [g('blank', ...coffee(1)), maybe('corner', one('plant-tall')), maybe('corner', one('plant-tall')), maybe('glass', row('planter', 'plant', 'planter?')), g('wall', ...banquette(3, 'chair-pad', 'table-bistro')), maybe('wall', row('plant', 'plant-tall?'))], ...tables([two('chair-dine', 'lamp-shade', 'table-bistro'), two('chair-pad', null, 'table-bistro')], { aisle: 0.9 }) },
  ],

  bar: [
    { name: 'one long bar', groups: [g('blank', ...bar(6)), maybe('wall', ...booths(3, 'glasses')), maybe('corner', one('jukebox')), maybe('wall', one('darts'))], ...tables([laid('table-high', 'stool-bar', [1, 1, 0, 0], 'lamp-shade')]) },
    { name: 'small and dark', groups: [g('blank', ...bar(3)), maybe('wall', ...banquette(3, 'stool-round')), maybe('corner', one('jukebox')), maybe('blank', one('chiller'))] },
    { name: 'cloth and cues', size: [44, 999], groups: [g('middle', [{ piece: 'pool-table', u: 0, v: 0, turn: 0 }, may({ piece: 'lamp-shade', u: -0.6, v: 0, turn: 0 }), may({ piece: 'lamp-shade', u: 0.6, v: 0, turn: 0 })]), g('blank', ...bar(3)), maybe('wall', one('darts')), maybe('corner', one('jukebox')), maybe('wall', ...booths(2, 'glasses'))], ...tables([laid('table-high', 'stool-bar', [1, 1, 0, 0])]) },
    { name: 'sofas and low light', groups: [g('blank', ...bar(2)), g('wall', easy('sofa-three'), easy('sofa-two')), maybe('wall', easy('sofa-two')), maybe('wall', easy('armchair-wing')), maybe('corner', one('lamp-floor')), maybe('corner', one('plant-tall'))], ...tables([laid('table-round-low', 'armchair', [0, 0, 1, 1])], { aisle: 0.9 }) },
    { name: 'the corner to sing in', groups: [g('blank', ...bar(3)), g('blank', one('screen-wall'), one('television')), g('wall', easy('sofa-three'), ...banquette(2, 'stool-round')), maybe('corner', one('guitar')), maybe('wall', easy('sofa-two'))], ...tables([two('stool-round')]) },
    { name: 'crates and lanterns', groups: [g('blank', ...bar(3)), g('middle', lanterns(3), lanterns(2), lanterns(1)), maybe('corner', row('crates-drinks', 'crates-drinks', 'crates-drinks?')), maybe('blank', ...cooking(1, 'stool-bar', ['griddle']))], ...tables([four('stool-round'), two('stool-round')], { aisle: 0.7, end: 0.65 }) },
    { name: 'high tables', groups: [g('blank', ...bar(4)), maybe('wall', one('darts')), maybe('blank', one('arcade')), maybe('corner', one('jukebox'))], ...tables([laid('table-high', 'stool-bar', [1, 1, 1, 1], 'lamp-shade'), laid('table-high', 'stool-bar', [1, 1, 0, 0], 'lamp-shade')]) },
  ],

  fast_food: [
    { name: 'order, wait, sit', groups: [g('blank', ...counters('fast-counter', 3, { back: ['fryer', 'griddle', 'soda-fountain'], gap: 0.95, over: ['menu-board'] })), g('blank', ...booths(5, null)), maybe('door', one('tray-bin')), maybe('door', row('order-post', 'order-post?'))], ...tables([four('chair-metal'), two('chair-metal')]) },
    { name: 'posts to order at', groups: [g('door', row('order-post', 'order-post', 'order-post?'), one('order-post')), g('blank', ...counters('fast-counter', 2, { back: ['soda-fountain', 'fryer'], gap: 0.95, over: ['menu-board'] })), maybe('wall', ...banquette(5, 'chair-metal')), maybe('corner', one('tray-bin'))], ...tables([four('chair-metal')]) },
    { name: 'a window and stools', groups: [g('blank', ...counters('fast-counter', 2, { back: ['griddle', 'fryer', 'soda-fountain'], gap: 0.95, over: ['menu-board'] })), g('wall', ...booths(3, null), one('tray-bin')), maybe('corner', one('tray-bin')), maybe('blank', one('drinks-machine'))], ...tables([two('chair-metal'), single('table-high')]) },
  ],

  bakery: [
    { name: 'help yourself', groups: [g('door', one('tray-stand')), g('blank', ...run('wall-bread', 5)), g('blank', ...counters('bread-case', 1, { back: ['bread-rack', 'bread-rack'], gap: 0.9, end: 'till-small' }), one('till-small')), maybe('glass', one('bread-island'))], rows: { units: [single('bread-island')], aisle: 1.1, end: 0.9 } },
    { name: 'over the counter', groups: [g('blank', ...counters('bread-case', 3, { back: ['wall-bread'], gap: 0.95, end: 'till-small' }), one('bread-case')), maybe('glass', ...banquette(2, 'chair-dine', 'table-bistro')), maybe('blank', ...run('wall-bread', 3)), maybe('corner', one('chiller')), maybe('door', one('tray-stand'))], ...tables([two('chair-dine', null, 'table-bistro')]) },
    { name: 'bread and coffee', groups: [g('blank', ...coffee(2, ['menu-board'])), g('blank', ...run('wall-bread', 4)), maybe('glass', one('bread-island')), maybe('wall', ...banquette(3, 'chair-dine', 'table-bistro')), maybe('corner', one('till-small'))], rows: { units: [single('bread-island')], aisle: 1.1, end: 0.9, most: 2 } },
  ],

  galley: [
    { name: 'one line', groups: [g('blank', ...line('range', 'steel-table', 'griddle', 'steel-table', 'fryer')), g('blank', ...mixed('sink-steel', 'dishwasher', 'steel-table')), g('blank', ...run('fridge-steel', 2)), maybe('blank', shelved(2), shelved(1))], rows: { units: [back('steel-table')], aisle: 1.1, end: 1 } },
    { name: 'pots and steam', groups: [g('blank', ...line('noodle-boiler', 'range', 'range', 'steel-table')), g('blank', ...mixed('sink-steel', 'steel-table', 'dishwasher')), g('blank', one('fridge-steel')), maybe('blank', shelved(2), shelved(1)), maybe('corner', one('crates-drinks'))], rows: { units: [back('steel-table')], aisle: 1.1, end: 1 } },
    { name: 'the oven', groups: [g('blank', ...line('deck-oven', 'steel-table', 'range')), g('blank', row('fridge-steel', 'sink-steel', 'mixer?'), one('fridge-steel')), g('blank', one('sink-steel')), maybe('blank', shelved(2), shelved(1)), maybe('corner', one('bread-rack'))], rows: { units: [single('steel-table'), back('steel-table')], aisle: 1.1, end: 1 } },
    { name: 'small and hot', size: [0, 16], groups: [g('blank', ...line('range', 'fryer')), g('blank', one('sink-steel'), one('sink-small')), g('blank', one('fridge-steel'), one('fridge')), maybe('blank', shelved(1), one('steel-table')), maybe('blank', one('dish-shelf'))] },
  ],

  cold: [
    { name: 'racks', groups: [g('blank', ...run('cold-rack', 5)), maybe('blank', ...run('cold-rack', 4)), maybe('corner', one('crates-drinks'))], rows: { units: [back('cold-rack')], aisle: 1.2, end: 1 } },
    { name: 'hooks', groups: [g('wall', one('meat-rail'), one('cold-rack')), g('blank', ...run('cold-rack', 3)), maybe('corner', one('crates-drinks')), maybe('blank', one('steel-table'))], rows: { units: [single('meat-rail')], aisle: 0.9, end: 0.9 } },
    { name: 'milk and crates', groups: [g('blank', ...run('cold-rack', 3)), maybe('wall', row('crates-drinks', 'crates-drinks', 'crates-drinks', 'crates-drinks?')), maybe('blank', one('roll-cage'))], rows: { units: [single('roll-cage'), back('cold-rack')], aisle: 1.1, end: 1 } },
  ],
};

/** What cooks, side by side, with hoods over it. */
function line(...ids: PieceId[]): Part[][] {
  return mixed(...ids).map((parts) => [...parts, ...parts.filter((p) => p.piece === 'range' || p.piece === 'griddle').map((p): Part => ({ piece: 'range-hood', u: p.u, v: 0.4, turn: 0, may: true })), ...parts.filter((p) => p.piece === 'steel-table').map((p): Part => ({ piece: 'dish-shelf', u: p.u, v: 0.17, turn: 0, may: true }))]);
}
function shelved(n: number): Part[] {
  const own = row(...Array.from({ length: n }, (): PieceId => 'steel-table'));
  return [...own, ...own.map((p): Part => ({ piece: 'dish-shelf', u: p.u, v: 0.17, turn: 0, may: true }))];
}
/** A sofa or a chair with a low table before it. */
function easy(seat: PieceId): Part[] {
  const wide = seat.startsWith('sofa-three') ? 1 : seat.startsWith('sofa') ? 0.85 : 0.5;
  return [{ piece: seat, u: 0, v: 0.46, turn: 0 }, { piece: 'table-round-low', u: 0, v: 1.42, turn: 0 }, may({ piece: 'armchair', u: wide + 0.35, v: 1.4, turn: 1 }), may({ piece: 'rug', u: 0, v: 1.5, turn: 0 })];
}
/** Lanterns over the middle of the room. */
function lanterns(n: number): Part[] {
  return Array.from({ length: n }, (_, i): Part => ({ piece: 'lantern-red', u: (i - (n - 1) / 2) * 0.9, v: 0, turn: 0 }));
}

const PAY: readonly PieceId[] = ['till-small', 'cafe-till', 'fast-counter', 'noodle-counter', 'bar-counter'];
export const FOOD_NEEDS: Partial<Record<Role, readonly (readonly PieceId[])[]>> = {
  restaurant: [['table-dine', 'table-two', 'table-bistro'], PAY], noodles: [['noodle-counter'], ['table-two']], cafe: [PAY, ['table-bistro']], bar: [['bar-counter'], ['stool-bar']], fast_food: [PAY, ['table-two', 'table-bistro']], bakery: [PAY, ['wall-bread', 'bread-rack']],
  galley: [['range', 'griddle', 'gas-stove', 'hob'], ['sink-steel', 'sink-unit', 'sink-small'], ['fridge-steel', 'fridge', 'fridge-small']],
  cold: [['cold-rack', 'crates-drinks']],
};
export const FOOD_TIGHT: Partial<Record<Role, readonly (readonly Part[])[]>> = {
  galley: [row('range', 'sink-steel', 'fridge-steel'), row('range', 'sink-steel', 'fridge'), row('gas-stove', 'sink-unit', 'fridge'), row('gas-stove', 'sink-small', 'fridge-small'), row('sink-small', 'gas-stove')],
};
export const FOOD_EXTRAS: Partial<Record<Role, readonly PieceId[]>> = {
  restaurant: ['plant-tall', 'back-bar', 'coat-stand', 'chiller', 'plant', 'sideboard', 'fish-lucky', 'lamp-floor', 'drinks-machine'],
  noodles: ['drinks-machine', 'crates-drinks', 'chiller', 'fish-lucky', 'plant', 'umbrella-stand', 'order-post'],
  cafe: ['plant-tall', 'bookcase-low', 'plant', 'wall-gifts', 'coat-stand', 'cards-spinner', 'chiller', 'lamp-floor', 'planter'],
  bar: ['back-bar', 'jukebox', 'arcade', 'crates-drinks', 'chiller', 'lamp-floor', 'plant-tall', 'coat-stand', 'table-high'],
  fast_food: ['tray-bin', 'drinks-machine', 'order-post', 'plant', 'soda-fountain', 'chiller'],
  bakery: ['wall-bread', 'bread-rack', 'chiller', 'bread-island', 'plant', 'wall-gifts'],
  galley: ['steel-table', 'fridge-steel', 'bread-rack', 'dishwasher', 'crates-drinks', 'mixer', 'shelf-metal', 'bin-kitchen', 'sacks-stack'],
  cold: ['cold-rack', 'crates-drinks', 'cold-rack', 'roll-cage'],
};
export const FOOD_ON_WALLS: Partial<Record<Role, readonly PieceId[]>> = {
  restaurant: ['picture', 'picture-tall', 'mirror', 'chalkboard', 'photos', 'clock'], noodles: ['menu-strips', 'noren', 'menu-strips', 'calendar', 'poster', 'clock'], cafe: ['picture', 'chalkboard', 'picture-tall', 'photos', 'poster'],
  bar: ['poster', 'darts', 'picture', 'photos', 'mirror', 'chalkboard'], fast_food: ['menu-board', 'poster', 'sale-sign', 'clock'], bakery: ['chalkboard', 'picture', 'clock'], galley: ['dish-shelf', 'clock', 'dish-shelf', 'calendar'],
};
/** For every table, by turns. */
export const FOOD_ON_TOP: Partial<Record<Role, readonly PieceId[]>> = {
  restaurant: ['condiments', 'bowls', 'dishes', 'glasses', 'vase'], noodles: ['condiments', 'bowls', 'condiments'], cafe: ['dishes', 'glasses', 'vase', 'papers', 'plant-small'], bar: ['glasses', 'bottles', 'glasses'], fast_food: ['dishes', 'papers', 'glasses'], bakery: ['dishes', 'glasses'],
  galley: ['stock-pot', 'dishes', 'pots', 'bowls', 'bottles', 'dish-rack', 'rice-cooker', 'coffee-machine'],
};
export const FOOD_ABOUT: Partial<Record<Role, readonly PieceId[]>> = { restaurant: ['papers', 'bags'], bar: ['bottles', 'papers', 'box'], noodles: ['papers', 'box'], galley: ['box', 'crates-drinks', 'bags'], fast_food: ['papers', 'bags'] };
