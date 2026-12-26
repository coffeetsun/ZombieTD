import type { PieceId } from '../furniture.ts';
import type { Ranks } from '../ranks.ts';
import { back, centred, counters, g, may, maybe, one, type Pattern, type Role, row, run, single, sitting, table } from './kit.ts';

/** Whatever stands alone and is no larger than a room, and the floors below ground. */
type Lists<T> = Partial<Record<Role, T>>;

export const SMALL_RANKS: Lists<readonly Ranks[]> = {
  'cages-hall': [
    { units: [back('cage')], aisle: 1.3, block: 9.7, cross: 1.4, edge: 0.95, front: 1.6, size: [30, 1e6] },
    { units: [back('cage')], aisle: 1.4, block: 7.3, cross: 1.3, edge: 0.95, front: 1.6, lie: 'short', size: [30, 1e6] },
  ],
};

const SHELVES: readonly PieceId[] = ['shelf-garden', 'shelf-metal', 'shelf-garden'];
export const SMALL_PATTERNS: Lists<readonly Pattern[]> = {
  shed: [
    { name: 'the mower', groups: [g('corner', one('mower'), one('garden-tools')), maybe('blank', ...SHELVES.map(one)), maybe('corner', one('pots-stacked')), maybe('blank', one('garden-tools')), maybe('corner', one('box'))] },
    { name: 'pots and seeds', groups: [g('blank', one('shelf-garden'), one('pots-stacked')), maybe('wall', one('tool-bench')), maybe('corner', one('pots-stacked')), maybe('corner', one('sacks-stack')), maybe('corner', one('wheelbarrow'))] },
    { name: 'a workbench', groups: [g('wall', one('tool-bench'), one('garden-tools')), maybe('blank', one('tool-wall')), maybe('corner', one('stool')), maybe('blank', one('shelf-metal')), maybe('corner', one('boxes'))] },
    { name: 'bicycles', groups: [g('wall', one('bicycle'), one('garden-tools')), maybe('wall', one('bicycle')), maybe('blank', one('shelf-metal')), maybe('corner', one('sledge')), maybe('corner', one('pots-stacked'))] },
    { name: 'firewood and paint', groups: [g('wall', one('timber-rack'), one('shelf-garden'), one('boxes')), maybe('blank', one('wall-paint')), maybe('corner', one('wheelbarrow')), maybe('corner', one('ladders')), maybe('corner', one('box'))] },
    { name: 'nobody has been here for years', groups: [g('corner', one('boxes'), one('box')), maybe('corner', one('wardrobe-old')), maybe('wall', one('sofa-old')), maybe('corner', one('sledge')), maybe('corner', one('deck-chair')), maybe('blank', one('shelf-metal'))] },
  ],
  garage: [
    { name: 'the car is in', groups: [g('middle', single('car-hatch'), single('car-boxy')), maybe('blank', one('shelf-metal')), maybe('blank', one('tool-wall')), maybe('corner', one('box')), maybe('corner', one('cans-fuel'))] },
    { name: 'the good car', groups: [g('middle', single('car-saloon'), single('car-boxy')), maybe('blank', one('shelf-garden')), maybe('corner', one('box')), maybe('wall', one('bicycle'))] },
    { name: 'no space for a car', groups: [g('wall', one('tool-bench')), maybe('wall', one('bicycle')), maybe('wall', one('bicycle')), maybe('corner', one('boxes')), maybe('blank', one('freezer-chest')), maybe('wall', one('sofa-old')), maybe('blank', ...run('shelf-metal', 2)), maybe('corner', one('mower'))] },
    { name: 'a freezer and shelves', groups: [g('blank', one('freezer-chest'), one('shelf-metal')), maybe('blank', ...run('shelf-metal', 2)), maybe('wall', one('bicycle')), maybe('corner', one('sledge')), maybe('corner', one('ladders')), maybe('corner', one('boxes'))] },
    { name: 'always taking something apart', groups: [g('wall', one('tool-bench')), maybe('blank', one('tool-wall')), maybe('blank', one('rack-tyres')), maybe('corner', one('tool-chest')), maybe('corner', one('drum-oil')), maybe('corner', one('stool')), maybe('middle', single('exercise-bike'))] },
    { name: 'a band plays here', groups: [g('corner', one('drums'), one('guitar')), maybe('corner', one('guitar')), maybe('wall', one('sofa-old')), maybe('blank', one('poster')), maybe('corner', one('fridge-small')), maybe('blank', one('shelf-metal'))] },
  ],
  kiosk: [
    { name: 'sweets and papers', groups: [g('blank', ...counters('counter-kiosk', 2, { back: ['wall-snacks'], gap: 0.85 }), one('counter-kiosk')), maybe('blank', one('rack-papers')), maybe('blank', one('chiller')), maybe('corner', one('rack-papers'))] },
    { name: 'cold drinks', groups: [g('wall', one('counter-kiosk')), maybe('blank', one('chiller')), maybe('blank', one('wall-snacks')), maybe('blank', one('rack-papers')), maybe('corner', one('crates-drinks'))] },
    { name: 'coffee to go', groups: [g('wall', one('counter-kiosk'), one('cafe-till')), maybe('blank', one('soda-fountain')), maybe('blank', one('wall-snacks')), maybe('corner', one('stool')), maybe('blank', one('menu-board')), maybe('corner', one('crates-drinks'))] },
  ],
  hut: [
    { name: 'the long night', groups: [g('wall', [{ piece: 'desk', u: 0, v: 0.32, turn: 0 }, may({ piece: 'chair-metal', u: 0.1, v: 0.92, turn: 2 })], one('table-small')), maybe('blank', one('board-key')), maybe('wall', one('heater')), maybe('corner', one('stool'))] },
    { name: 'keys and a radio', groups: [g('wall', [{ piece: 'desk', u: 0, v: 0.32, turn: 0 }, may({ piece: 'radio', u: 0.3, v: 0.22, turn: 0, y: 0.75 }), may({ piece: 'chair-office', u: -0.1, v: 0.95, turn: 2 })], one('table-small')), maybe('blank', one('board-key')), maybe('blank', one('locker')), maybe('corner', one('cones'))] },
    { name: 'who goes there', groups: [g('blank', one('locker'), one('chair-metal')), maybe('blank', one('board-key')), maybe('wall', one('table-small')), maybe('wall', one('chair-metal')), maybe('corner', one('fan'))] },
  ],
  shelter: [
    { name: 'a bench', groups: [g('wall', one('bench-wait'), one('bench')), maybe('blank', one('bin-kitchen')), maybe('blank', one('notice'))], fill: [single('bench')] },
    { name: 'benches on two sides', groups: [g('wall', one('bench'), one('stool')), maybe('wall', one('bench')), maybe('corner', one('bin-kitchen')), maybe('wall', one('bike-one'))], fill: [single('bench'), single('planter')] },
    { name: 'out of the rain', groups: [g('wall', one('bench'), one('stool')), maybe('corner', one('bin-twin')), maybe('blank', one('map-wall')), maybe('blank', one('poster'))], fill: [single('bench-wait'), single('bike-rack')] },
  ],
  'plant-hut': [
    { name: 'the hum of a transformer', groups: [g('middle', single('transformer'), single('pump')), maybe('blank', ...run('switch-board', 3)), maybe('blank', one('fence-mesh')), maybe('blank', one('board-safety')), maybe('corner', one('extinguisher'))], fill: [single('transformer')] },
    { name: 'pumps', groups: [g('middle', single('pump-large'), single('pump')), maybe('blank', one('switch-board')), maybe('blank', one('pipes')), maybe('blank', one('pipes')), maybe('blank', one('board-safety'))], fill: [single('pump-large'), single('water-tank')] },
    { name: 'switches', groups: [g('blank', ...run('switch-board', 4)), maybe('blank', ...run('switch-board', 2)), maybe('blank', one('board-safety')), maybe('corner', one('extinguisher'))], fill: [single('transformer'), single('generator-large')] },
  ],
  boathouse: [
    { name: 'a boat on trestles', groups: [g('middle', single('boat'), single('boat-short')), maybe('blank', one('rack-oars')), maybe('blank', one('vests-life')), maybe('corner', one('box'))], fill: [single('boat'), single('boat-short')] },
    { name: 'paint for the hull', groups: [g('middle', single('boat-short')), maybe('blank', one('vests-life')), maybe('wall', one('tool-bench')), maybe('blank', one('rack-oars')), maybe('corner', one('cans-fuel'))], fill: [single('boat-short')] },
    { name: 'oars', groups: [g('blank', one('rack-oars')), maybe('blank', one('rack-oars')), maybe('blank', one('vests-life')), maybe('middle', single('boat'), single('boat-short')), maybe('wall', one('bench'))], fill: [single('boat'), single('boat-short')] },
  ],
  bunker: [
    { name: 'beds of iron', groups: [g('wall', one('bunk-iron'), one('bench')), maybe('wall', one('bunk-iron')), maybe('blank', ...run('shelf-metal', 2)), maybe('corner', one('sandbags')), maybe('corner', one('drum-oil'))] },
    { name: 'tins for a year', groups: [g('blank', ...run('shelf-metal', 3)), maybe('blank', ...run('shelf-jars', 2)), maybe('wall', one('bench')), maybe('corner', one('sandbags')), maybe('corner', one('boxes'))] },
    { name: 'nothing but a bench', groups: [g('wall', one('bench')), maybe('corner', one('sandbags')), maybe('wall', one('sandbags')), maybe('blank', one('locker')), maybe('corner', one('box'))] },
  ],

  // Below ground.
  'cellar-hall': [
    { name: 'jars and old chairs', groups: [g('blank', ...run('shelf-jars', 2)), maybe('blank', ...run('shelf-metal', 2)), maybe('corner', one('boxes')), maybe('wall', one('bicycle')), maybe('corner', one('chair')), maybe('wall', one('freezer-chest'))] },
    { name: 'a place to mend things', groups: [g('wall', one('tool-bench')), maybe('blank', one('tool-wall')), maybe('blank', one('shelf-metal')), maybe('blank', one('shelf-jars')), maybe('corner', one('boxes')), maybe('wall', one('washer'))] },
    { name: 'washing', groups: [g('blank', row('washer', 'washer-tower?'), one('washer')), maybe('wall', one('clothes-horse')), maybe('blank', one('shelf-metal')), maybe('blank', one('freezer-chest')), maybe('corner', one('laundry-basket')), maybe('corner', one('boxes'))] },
    { name: 'everything nobody throws away', groups: [g('corner', one('boxes')), maybe('corner', one('wardrobe-old')), maybe('wall', one('sofa-old')), maybe('blank', ...run('shelf-metal', 2)), maybe('corner', one('sledge')), maybe('corner', one('boxes')), maybe('wall', one('exercise-bike'))] },
  ],
  larder: [
    { name: 'jars', groups: [g('blank', ...run('shelf-jars', 3)), maybe('blank', one('freezer-chest')), maybe('corner', one('sacks-stack'))] },
    { name: 'wine', groups: [g('blank', ...run('rack-bottles', 3)), maybe('blank', one('shelf-jars')), maybe('corner', one('crates-drinks')), maybe('corner', one('stool'))] },
    { name: 'potatoes and a freezer', groups: [g('blank', one('freezer-chest'), one('shelf-jars')), maybe('corner', one('sacks-stack')), maybe('blank', one('shelf-jars')), maybe('blank', one('rack-bottles'))] },
  ],
  'hobby-room': [
    { name: 'a railway', groups: [g('middle', single('railway-toy')), maybe('blank', one('shelf-metal')), maybe('wall', one('desk')), maybe('corner', one('stool')), maybe('corner', one('lamp-floor'))] },
    { name: 'a bar of one\u2019s own', groups: [g('wall', ...counters('bar-home', 1, { back: ['rack-bottles'], gap: 0.8 }), one('bar-home')), maybe('blank', one('darts')), maybe('corner', one('jukebox')), maybe('wall', sitting('sofa-old', 'table-round-low', [], null)), maybe('middle', centred(table('table-high', 'stool-bar', [1, 1, 0, 0])))] },
    { name: 'films on the sofa', groups: [g('wall', sitting('sofa-old', 'table-coffee', [], 'rug'), one('sofa-old')), maybe('facing', one('television')), maybe('corner', one('beanbag')), maybe('blank', one('bookcase')), maybe('corner', one('fridge-small'))] },
    { name: 'weights', groups: [g('wall', one('bench-press'), one('exercise-bike')), maybe('wall', one('exercise-bike')), maybe('corner', one('boxing-bag')), maybe('blank', one('weights-rack')), maybe('middle', single('mat-gym'))] },
  ],
  'boiler-room': [
    { name: 'a boiler and its tank', groups: [g('blank', one('boiler-large'), one('boiler')), maybe('wall', one('tank-heating')), maybe('blank', one('switch-board')), maybe('blank', one('pump')), maybe('blank', one('pipes')), maybe('blank', one('pipes')), maybe('corner', one('water-tank')), maybe('wall', one('generator-large')), maybe('corner', one('extinguisher'))], fill: [single('water-tank'), single('generator-large')] },
    { name: 'two boilers', groups: [g('blank', row('boiler-large', 'boiler-large'), one('boiler-large'), one('boiler')), maybe('blank', ...run('switch-board', 3)), maybe('wall', one('tank-heating')), maybe('corner', one('water-tank')), maybe('blank', one('pipes')), maybe('wall', one('generator-large')), maybe('blank', one('cans-fuel'))], fill: [single('generator-large'), single('water-tank')] },
    { name: 'in case the lights go out', groups: [g('wall', one('generator-large'), one('boiler-large'), one('boiler')), g('blank', one('boiler-large'), one('boiler'), one('pipes')), maybe('wall', one('tank-heating')), maybe('blank', ...run('switch-board', 2)), maybe('blank', one('pipes')), maybe('corner', one('drum-oil')), maybe('corner', one('water-tank'))], fill: [single('water-tank'), single('pump-large')] },
  ],
  'cages-hall': [
    { name: 'a cage for each flat', groups: [maybe('blank', one('extinguisher')), maybe('blank', one('pipes')), maybe('blank', one('notice')), maybe('corner', one('box'))] },
    { name: 'what did not fit', groups: [maybe('blank', one('wardrobe-old')), maybe('blank', one('bicycle')), maybe('blank', one('extinguisher')), maybe('corner', one('boxes')), maybe('blank', one('pipes'))] },
    { name: 'a pram by the door', groups: [maybe('wall', one('trolley')), maybe('blank', one('pipes')), maybe('blank', one('extinguisher')), maybe('corner', one('chair'))] },
  ],
};

export const SMALL_NEEDS: Lists<readonly (readonly PieceId[])[]> = {
  shed: [['garden-tools', 'shelf-garden', 'boxes', 'box', 'pots-stacked']], garage: [['shelf-metal', 'box', 'tool-bench', 'freezer-chest', 'shelf-garden', 'rack-tyres']], kiosk: [['counter-kiosk', 'cafe-till']], hut: [['chair-metal', 'chair-office', 'stool']],
  shelter: [['bench', 'bench-wait', 'stool']], 'plant-hut': [['switch-board', 'transformer', 'pump-large', 'pump']], boathouse: [['rack-oars', 'vests-life']], bunker: [['shelf-metal', 'box', 'locker', 'shelf-jars', 'drum-oil']],
  'cellar-hall': [['shelf-jars', 'shelf-metal', 'boxes', 'box']], larder: [['shelf-jars', 'rack-bottles', 'freezer-chest']], 'boiler-room': [['boiler-large', 'boiler', 'switch-board']], 'cages-hall': [['cage']],
};
export const SMALL_EXTRAS: Lists<readonly PieceId[]> = {
  shed: ['box', 'pots-stacked', 'garden-tools', 'wheelbarrow', 'shelf-metal'], garage: ['box', 'boxes', 'shelf-metal', 'cans-fuel', 'garden-tools'], kiosk: ['wall-snacks', 'crates-drinks', 'box'], hut: ['bin-paper'], shelter: ['bench', 'bin-kitchen'],
  'plant-hut': ['switch-board', 'pump'], boathouse: ['box', 'shelf-metal', 'bench', 'rack-oars'], bunker: ['shelf-metal', 'box', 'sandbags', 'boxes', 'bunk-iron'],
  'cellar-hall': ['shelf-metal', 'boxes', 'shelf-jars', 'box', 'bicycle'], larder: ['shelf-jars', 'box', 'sacks-stack'], 'hobby-room': ['shelf-metal', 'boxes', 'bookcase', 'armchair'], 'boiler-room': ['pump', 'switch-board', 'water-tank', 'tank-heating', 'box'], 'cages-hall': ['cage', 'boxes'],
};
export const SMALL_ON_WALLS: Lists<readonly PieceId[]> = {
  garage: ['notice', 'calendar'], kiosk: ['poster', 'clock'], hut: ['clock', 'calendar', 'notice'], shelter: ['notice', 'poster'], 'plant-hut': ['board-safety', 'pipes'], bunker: ['pipes', 'clock'], boathouse: ['notice'],
  'cellar-hall': ['pipes', 'calendar'], 'hobby-room': ['poster', 'photos', 'clock'], 'boiler-room': ['pipes', 'pipes', 'board-safety'], 'cages-hall': ['pipes', 'pipes'], larder: ['calendar'],
};
export const SMALL_ON_TOP: Lists<readonly PieceId[]> = { hut: ['papers', 'radio', 'kettle'], kiosk: ['papers'], garage: ['radio', 'box'], shed: ['pots', 'box'], 'cellar-hall': ['radio', 'box'], 'hobby-room': ['bottles', 'papers', 'glasses'] };
export const SMALL_ABOUT: Lists<readonly PieceId[]> = { shed: ['box'], garage: ['box', 'shoes'], shelter: ['papers', 'papers'], bunker: ['box', 'papers'], 'cellar-hall': ['box', 'shoes', 'boxes'], 'hobby-room': ['bottles', 'papers'], 'cages-hall': ['box', 'papers'], boathouse: ['box'] };
export const SMALL_FULL: Lists<number> = {
  shed: 0.42, garage: 0.46, kiosk: 0.36, hut: 0.36, shelter: 0.12, 'plant-hut': 0.34, boathouse: 0.4, bunker: 0.32, 'cellar-hall': 0.24, larder: 0.36, 'hobby-room': 0.28, 'boiler-room': 0.34, 'cages-hall': 0.4,
};
