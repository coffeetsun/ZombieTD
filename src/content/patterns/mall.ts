import type { PieceId } from '../furniture.ts';
import { back, centred, counters, g, may, maybe, one, type Part, type Pattern, type Role, row, run, single, table } from './kit.ts';

/** Concourses, the food court with its stalls, and the floors of a department store. */
const KIOSKS = ['kiosk-sweets', 'kiosk-phones', 'kiosk-juice'] as const;
const benches: Part[] = centred([{ piece: 'bench-mall', u: 0, v: -0.27, turn: 2 }, { piece: 'bench-mall', u: 0, v: 0.27, turn: 0 }]);
/** Islands down the middle of a concourse, with three metres to walk on both sides. */
const islands = (between: number, ...units: Part[][]): Pattern['rows'] => ({ units, aisle: 3, end: 3, between, lie: 'long' });
const eats = (id: PieceId, sides: readonly [number, number, number, number]): Part[] => centred(table(id, 'chair-court', sides));
const TABLES = [eats('table-court', [2, 2, 0, 0]), eats('table-court-round', [1, 1, 1, 1]), eats('table-court', [2, 2, 0, 1])] as const;
const wok = (backs: readonly PieceId[]): Part[][] => [...counters('stall-counter', 2, { back: backs, gap: 0.95, end: 'stall-till', over: ['menu-pictures'] }), ...counters('stall-counter', 1, { back: backs, gap: 0.95, over: ['menu-pictures'] }), one('stall-counter')];
const pay = (at: 'blank' | 'wall' = 'blank') => maybe(at, ...counters('counter-plain', 2, { back: ['wall-folded'], end: 'till-small' }), one('till-counter'));
const fitting = maybe('corner', row('cubicle', 'cubicle', 'cubicle'), row('cubicle', 'cubicle'), one('cubicle'));
const RACKS = [single('rail-four'), single('rail-round'), single('table-folded'), single('rail-four')];

export const MALL_PATTERNS: Partial<Record<Role, readonly Pattern[]>> = {
  concourse: [
    { name: 'benches round the green', groups: [maybe('blank', one('bin-twin')), maybe('blank', one('cash-machine')), maybe('blank', one('bench-mall')), maybe('corner', one('planter-round')), maybe('blank', one('screen-post')), maybe('blank', one('bin-twin')), maybe('blank', one('bench-mall'))], rows: islands(5, single('bench-planter'), single('map-stand'), single('bench-planter'), single('bin-twin')) },
    { name: 'little shops in the middle', groups: [maybe('blank', one('capsules')), maybe('blank', one('drinks-machine')), maybe('blank', one('bin-twin')), maybe('blank', one('bench-mall')), maybe('blank', one('capsules')), maybe('corner', one('planter-round'))], rows: islands(6, single(KIOSKS[0]), benches, single(KIOSKS[1]), single('bin-twin'), single(KIOSKS[2])) },
    { name: 'something for the children', groups: [maybe('blank', one('photo-booth')), maybe('blank', one('capsules')), maybe('blank', one('bench-mall')), maybe('blank', one('bin-twin')), maybe('blank', one('bench-mall')), maybe('corner', one('planter-round'))], rows: islands(5, single('ride-rocket'), benches, single('ride-car'), single('planter-round')) },
    { name: 'screens that nobody looks at', groups: [maybe('blank', one('screen-post')), maybe('blank', one('cash-machine')), maybe('blank', one('bench-mall')), maybe('blank', one('screen-post')), maybe('blank', one('bin-twin')), maybe('blank', one('bench-mall'))], rows: islands(7, single('screen-post'), benches, single('map-stand'), single('planter-round')) },
    { name: 'under banners', groups: [maybe('blank', one('bench-mall')), maybe('blank', one('drinks-machine')), maybe('blank', one('bin-twin')), maybe('corner', one('planter-round')), maybe('blank', one('capsules'))], rows: islands(4, [{ piece: 'banner-long', u: 0, v: 0, turn: 1 }, { piece: 'planter-round', u: 0, v: 0, turn: 0 }], benches, single(KIOSKS[2]), [{ piece: 'banner-long', u: 0, v: 0, turn: 1 }, { piece: 'planter-round', u: 0, v: 0, turn: 0 }], single('bin-twin')) },
  ],
  'food-court': [
    { name: 'rows of tables', groups: [maybe('blank', ...run('tray-return', 2)), maybe('blank', one('bin-twin')), maybe('blank', one('drinks-machine')), maybe('corner', one('chair-high')), maybe('corner', one('planter-round'))], rows: { units: [TABLES[0]], aisle: 0.9, end: 1, between: 0.7 }, fill: [...TABLES] },
    { name: 'round ones and long ones', groups: [maybe('blank', one('tray-return')), maybe('wall', row('chair-high', 'chair-high?')), maybe('corner', one('planter-round')), maybe('blank', one('bin-twin'))], rows: [{ units: [TABLES[1]], aisle: 0.9, end: 1, between: 0.7, most: 2 }, { units: [TABLES[0]], aisle: 0.9, end: 1, between: 0.7 }], fill: [...TABLES] },
    { name: 'with a corner to play in', groups: [g('corner', [{ piece: 'mat-play', u: 0, v: 1.25, turn: 0 }, { piece: 'slide-small', u: -0.6, v: 1.1, turn: 0 }, may({ piece: 'blocks-soft', u: 0.6, v: 0.5, turn: 0 })], one('blocks-soft')), maybe('blank', one('tray-return')), maybe('blank', one('capsules')), maybe('corner', one('chair-high')), maybe('blank', one('bin-twin'))], rows: { units: [TABLES[0]], aisle: 0.9, end: 1, between: 0.7 }, fill: [...TABLES] },
  ],
  stall: [
    { name: 'three woks and a queue', groups: [g('across', ...wok(['wok-range', 'sink-steel'])), g('blank', one('fridge-steel'), one('sink-small')), maybe('blank', one('sacks-stack'))] },
    { name: 'noodles', groups: [g('across', ...wok(['noodle-boiler', 'noodle-boiler', 'sink-steel'])), g('blank', one('fridge-steel'), one('sink-small')), maybe('blank', one('crates-drinks')), maybe('wall', one('bread-rack'))] },
    { name: 'from the grill', groups: [g('across', ...wok(['griddle', 'fryer', 'sink-steel'])), g('blank', one('fridge-steel'), one('sink-small')), maybe('blank', one('soda-fountain')), maybe('blank', one('crates-drinks'))] },
    { name: 'something sweet', groups: [g('across', ...wok(['fridge-steel', 'wok-range'])), maybe('blank', one('soda-fountain')), g('blank', one('sink-steel'), one('sink-small')), maybe('blank', one('freezer-ice'))] },
  ],
  service: [
    { name: 'where goods come in', groups: [maybe('wall', one('roll-cage')), maybe('wall', one('hand-truck')), maybe('corner', one('extinguisher')), maybe('blank', one('boxes'))] },
    { name: 'somebody left a cart', groups: [maybe('wall', one('hand-truck')), maybe('wall', one('roll-cage')), maybe('blank', one('notice'))] },
  ],
  department: [
    { name: 'scents, then clothes', groups: [g('blank', ...counters('counter-beauty', 3, { back: ['wall-cosmetics'] }), one('counter-beauty')), g('blank', ...run('rail-wall', 6)), pay(), fitting, maybe('blank', ...run('wall-folded', 5)), maybe('blank', ...run('wall-shoes', 5)), maybe('wall', one('podium-dummies')), maybe('blank', one('mirror-stand')), maybe('corner', one('plant-tall'))], rows: [{ units: [single('island-beauty')], aisle: 1.9, end: 1.8, between: 2, most: 1, only: 4, front: 3 }, { units: [single('podium-dummies'), ...RACKS], aisle: 1.3, end: 1.2, between: 1 }] },
    { name: 'bags and shoes', groups: [g('blank', ...run('case-tall', 5)), g('blank', ...run('wall-shoes', 7)), pay(), maybe('blank', ...run('rail-wall', 6)), maybe('blank', ...run('case-tall', 4)), fitting, maybe('wall', row('armchair', 'armchair?')), maybe('corner', one('plant-tall'))], rows: [{ units: [single('plinth-bags'), single('case-glass'), single('case-glass')], aisle: 1.4, end: 1.2, between: 1, most: 2 }, { units: [single('table-shoes'), centred([{ piece: 'bench', u: 0, v: 0.2, turn: 0 }, { piece: 'bench', u: 0, v: -0.2, turn: 2 }]), single('rail-four')], aisle: 1.3, end: 1.2, between: 1 }] },
    { name: 'everything for the home', groups: [g('blank', ...run('wall-ceramics', 6)), g('blank', one('bed-double')), maybe('blank', one('bed-double')), pay(), maybe('blank', ...run('wall-linen', 6)), maybe('wall', [{ piece: 'sofa-three', u: 0, v: 0.45, turn: 0 }, may({ piece: 'table-coffee', u: 0, v: 1.55, turn: 0 }), may({ piece: 'lamp-floor', u: 1.35, v: 0.3, turn: 0 })], one('sofa-two')), maybe('blank', ...run('counter-beauty', 2)), maybe('blank', one('cabinet'))], rows: [{ units: [single('table-laid'), single('gift-table')], aisle: 1.4, end: 1.2, between: 1.1, most: 2 }, { units: [back('shelf-linen'), back('shelf-ceramics'), single('table-laid')], aisle: 1.3, end: 1.2, between: 0.05 }, { units: [single('table-folded'), single('rail-round')], aisle: 1.3, end: 1.2, between: 1 }] },
    { name: 'coats this week', groups: [g('blank', ...run('rail-wall', 7)), pay(), g('wall', one('podium-dummies')), maybe('blank', ...run('rail-wall', 6)), maybe('blank', ...counters('counter-beauty', 3, { back: ['wall-cosmetics'] })), fitting, maybe('blank', one('hat-stand')), maybe('blank', one('mirror-stand'))], rows: [{ units: [single('podium-dummies'), single('rail-straight'), single('rail-straight'), single('table-folded')], aisle: 1.3, end: 1.2, between: 0.9 }, { units: RACKS, aisle: 1.3, end: 1.2, between: 1 }] },
  ],
};

export const MALL_NEEDS: Partial<Record<Role, readonly (readonly PieceId[])[]>> = {
  'food-court': [['table-court', 'table-court-round']],
  stall: [['stall-counter', 'stall-till'], ['wok-range', 'griddle', 'noodle-boiler', 'fridge-steel'], ['sink-steel', 'sink-small']],
  department: [['till-small', 'till-counter'], ['rail-wall', 'rail-round', 'rail-four', 'wall-ceramics']],
};
export const MALL_EXTRAS: Partial<Record<Role, readonly PieceId[]>> = {
  'food-court': ['planter-round', 'bin-twin', 'chair-high', 'tray-return', 'screen-post'], stall: ['crates-drinks', 'sacks-stack', 'bin-kitchen', 'bread-rack'], department: ['mirror-stand', 'sale-stand', 'plant-tall', 'hat-stand', 'case-tall', 'bench-mall'],
};
export const MALL_ON_WALLS: Partial<Record<Role, readonly PieceId[]>> = {
  concourse: ['poster', 'clock', 'poster', 'notice'], 'food-court': ['menu-pictures', 'poster', 'clock', 'picture-wide'], stall: ['menu-pictures', 'dish-shelf', 'calendar'], department: ['mirror-long', 'picture-wide', 'sale-sign', 'mirror-long'], service: ['notice'],
};
export const MALL_ON_TOP: Partial<Record<Role, readonly PieceId[]>> = {
  'food-court': ['dishes', 'glasses', 'condiments', 'bowls'], stall: ['stock-pot', 'bowls', 'dishes'], department: ['papers'],
};
export const MALL_ABOUT: Partial<Record<Role, readonly PieceId[]>> = {
  concourse: ['papers', 'bags'], 'food-court': ['papers', 'bags'], stall: ['box', 'crates-drinks'], service: ['box', 'papers'],
};
export const MALL_FULL: Partial<Record<Role, number>> = { concourse: 0.05, 'food-court': 0.27, stall: 0.36, service: 0.06, department: 0.24 };
