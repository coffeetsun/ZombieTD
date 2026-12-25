import type { PieceId } from '../furniture.ts';
import { back, counters, deep, g, may, maybe, one, type Part, type Pattern, type Role, row, run, single, table, wide, with_ } from './kit.ts';

/** Hospitals: wards, theatres, and all that keeps them going. */

/** Beds side by side with their heads to the wall, each with its own locker, lamp and curtain. */
function beds(most: number, { bed = 'bed-ward', other = bed, curtain = 'curtain-ward', by = [] }: { bed?: PieceId; other?: PieceId; curtain?: PieceId | null; by?: readonly PieceId[] } = {}): Part[][] {
  const each = wide('bed-ward') + 1.26;
  return Array.from({ length: most }, (_, less) => {
    const n = most - less;
    return Array.from({ length: n }, (_, i): Part[] => {
      const u = (i - (n - 1) / 2) * each;
      const id = i % 2 === 0 ? bed : other;
      const aside = by[i % Math.max(1, by.length)];
      const side = wide(id) / 2;
      return [
        { piece: id, u, v: deep(id) / 2 + 0.04, turn: 0 },
        may({ piece: 'locker-bed', u: u + side + 0.29, v: 0.26, turn: 0 }),
        may({ piece: 'panel-bed', u, v: 0.05, turn: 0 }),
        ...(curtain && i + 1 < n ? [may({ piece: curtain, u: u + each / 2 + 0.06, v: 1.1, turn: 1 })] : []),
        ...(curtain && i + 1 === n ? [may({ piece: 'curtain-drawn', u: u + side + 0.4, v: 0.6, turn: 1 })] : []),
        ...(aside ? [may({ piece: aside, u: u - side - wide(aside) / 2 - 0.06, v: deep(aside) / 2 + 0.25, turn: 0 })] : []),
      ];
    }).flat();
  });
}
const desk = (n: number, behind: PieceId | null = null): Part[][] => counters('desk-front', n, { ...(behind ? { back: [behind] } : {}), gap: 1 });
const seats: Part[] = [{ piece: 'chairs-row', u: 0, v: -0.31, turn: 2 }, { piece: 'chairs-row', u: 0, v: 0.31, turn: 0 }];
const place: Part[] = [{ piece: 'desk-office', u: 0, v: 0.35, turn: 0 }, may({ piece: 'computer', u: 0.12, v: 0.22, turn: 0, y: 0.74 }), may({ piece: 'chair-office', u: 0.24, v: 1, turn: 2 })];
/** The table under its lamp, with those things around it that keep somebody alive. */
const operating = (...around: Part[]): Part[] => [{ piece: 'table-theatre', u: 0, v: 0, turn: 0 }, may({ piece: 'lamp-theatre', u: 0, v: -0.1, turn: 1 }), ...around];
const asleep: Part[] = [{ piece: 'table-steel-long', u: 0, v: 0, turn: 0 }];

export const WARD_PATTERNS: Partial<Record<Role, readonly Pattern[]>> = {
  reception: [
    { name: 'a long desk and rows of seats', groups: [g('facing', ...desk(3, 'wall-files'), ...desk(1)), maybe('blank', one('board-ways')), maybe('corner', one('ticket-stand')), maybe('wall', row('wheelchair', 'wheelchair', 'wheelchair?')), maybe('corner', one('plant-tall')), maybe('door', one('gel-post')), maybe('corner', one('drinks-machine'))], rows: { units: [seats], aisle: 1.3, end: 1.3, front: 2.6, most: 4, lie: 'across' } },
    { name: 'a desk in the middle', groups: [g('middle', [{ piece: 'desk-front', u: -0.86, v: 0.62, turn: 0 }, { piece: 'desk-front', u: 0.86, v: 0.62, turn: 0 }, may({ piece: 'chair-office', u: 0.4, v: -0.35, turn: 0 })], one('desk-front')), g('wall', ...run('chairs-row', 4)), maybe('wall', ...run('chairs-row', 3)), maybe('blank', one('screen-info')), maybe('blank', one('board-ways')), maybe('corner', one('plant-tall')), maybe('corner', one('plant-tall')), maybe('corner', one('ticket-stand')), maybe('door', one('gel-post'))], rows: { units: [seats], aisle: 1.3, end: 1.3, front: 2.6, most: 4, lie: 'across' } },
    { name: 'sofas and plants', groups: [g('blank', ...desk(2, 'filing-cabinet'), one('desk-front')), g('wall', [{ piece: 'sofa-three', u: 0, v: 0.45, turn: 0 }, may({ piece: 'table-coffee', u: 0, v: 1.45, turn: 0 })], one('sofa-two')), maybe('wall', row('armchair', 'side-table?', 'armchair')), maybe('corner', one('plant-tall')), maybe('corner', one('plant-tall')), maybe('blank', one('board-ways')), maybe('corner', one('cash-machine')), maybe('corner', one('ticket-stand')), maybe('door', one('gel-post'))], rows: { units: [seats], aisle: 1.3, end: 1.3, front: 2.4, most: 2 } },
    { name: 'beds in the hall', groups: [g('blank', ...desk(2, 'wall-files'), one('desk-front')), maybe('wall', [{ piece: 'stretcher', u: 0, v: 0.34, turn: 1 }]), maybe('wall', [{ piece: 'stretcher', u: 0, v: 0.34, turn: 1 }]), maybe('wall', row('wheelchair', 'wheelchair?')), maybe('corner', one('drip-stand')), maybe('wall', ...run('chairs-row', 2)), maybe('blank', one('board-ways'))], rows: { units: [seats], aisle: 1.3, end: 1.3, front: 2.6, most: 3, lie: 'across' } },
  ],
  waiting: [
    { name: 'rows of seats', groups: [maybe('blank', one('screen-info')), maybe('corner', one('ticket-stand')), maybe('corner', one('water-cooler')), maybe('corner', one('plant-tall')), g('wall', ...run('chairs-row', 3))], rows: { units: [seats], aisle: 1.15, end: 1, most: 4 } },
    { name: 'along the walls', groups: [g('wall', ...run('chairs-row', 4)), maybe('wall', ...run('chairs-row', 3)), maybe('wall', ...run('chairs-row', 2)), maybe('middle', single('table-coffee')), maybe('wall', one('shelf-magazines')), maybe('corner', one('drinks-machine')), maybe('corner', one('plant-tall'))] },
    { name: 'with a corner for children', groups: [g('wall', ...run('chairs-row', 3)), g('corner', one('toy-box')), maybe('middle', [{ piece: 'rug-round', u: 0, v: 0, turn: 0 }, may({ piece: 'toys', u: 0.2, v: 0.1, turn: 0 })]), maybe('wall', one('sofa-two')), maybe('blank', one('fish-tank')), maybe('wall', one('shelf-magazines')), maybe('wall', ...run('chairs-row', 2))] },
    { name: 'soft chairs', groups: [g('wall', row('chair-pad', 'chair-pad', 'chair-pad', 'side-table?', 'chair-pad', 'chair-pad'), row('chair-pad', 'chair-pad', 'chair-pad')), maybe('wall', row('chair-pad', 'chair-pad', 'chair-pad', 'chair-pad?')), maybe('corner', one('plant-tall')), maybe('blank', one('screen-info')), maybe('wall', row('wheelchair', 'wheelchair?'))], rows: { units: [seats], aisle: 1.1, end: 1, most: 2 } },
  ],
  emergency: [
    { name: 'bays with curtains', groups: [g('blank', ...beds(4, { bed: 'stretcher', by: ['monitor-stand', 'drip-stand'] })), maybe('facing', ...beds(3, { bed: 'stretcher', by: ['drip-stand', 'monitor-stand'] })), g('wall', one('cart-red')), maybe('blank', ...desk(1)), maybe('blank', row('cupboard-glass', 'cupboard-glass?')), maybe('blank', one('sink-unit')), maybe('corner', one('machine-breath'))] },
    { name: 'one table under a lamp', groups: [g('middle', operating(may({ piece: 'monitor-stand', u: -0.9, v: -0.7, turn: 0 }), may({ piece: 'table-tools', u: 1.05, v: 0.2, turn: 1 }))), g('blank', ...beds(2, { bed: 'stretcher', by: ['drip-stand'] })), maybe('wall', one('cart-red')), g('blank', row('cupboard-glass', 'cupboard-glass'), one('cupboard-glass')), maybe('blank', one('sink-unit')), maybe('blank', one('light-box'))] },
    { name: 'in a hurry', groups: [g('wall', ...beds(3, { bed: 'bed-ward-up', other: 'stretcher', by: ['drip-stand'] })), maybe('middle', single('stretcher')), maybe('wall', one('cart-red')), maybe('corner', one('wheelchair')), maybe('blank', row('cupboard-glass', 'fridge-medicine?')), maybe('blank', ...desk(1)), maybe('wall', one('screen-fold'))] },
  ],
  dispensary: [
    { name: 'drawers and a counter', groups: [g('blank', ...counters('desk-front', 1, { back: ['cupboard-glass', 'wall-medicine'], gap: 0.95 }), one('desk-front')), g('blank', ...run('wall-medicine', 4)), maybe('blank', one('fridge-medicine')), maybe('wall', one('chairs-row'))], rows: { units: [back('wall-medicine')], aisle: 1, end: 0.9, most: 2 } },
    { name: 'shelves to the ceiling', groups: [g('blank', ...run('wall-medicine', 5)), g('blank', ...run('wall-medicine', 3)), maybe('blank', one('fridge-medicine')), maybe('wall', place), maybe('corner', one('trolley-steel'))], rows: { units: [back('shelf-medicine')], aisle: 1, end: 0.9, most: 3 } },
    { name: 'cupboards that lock', groups: [g('blank', ...run('medicine-cupboard', 4)), g('wall', place, one('desk')), maybe('blank', row('fridge-medicine', 'cupboard-glass?')), maybe('corner', one('safe')), maybe('blank', one('sink-small'))] },
  ],
  medicines: [
    { name: 'behind glass', groups: [g('blank', ...run('cupboard-glass', 4)), maybe('blank', one('fridge-medicine')), maybe('blank', ...run('medicine-cupboard', 2)), maybe('corner', one('trolley-steel'))] },
    { name: 'in boxes', groups: [g('blank', ...run('wall-medicine', 4)), maybe('blank', ...run('wall-medicine', 3)), maybe('blank', one('fridge-medicine')), maybe('corner', one('hand-truck')), maybe('corner', one('box'))] },
    { name: 'locked away', groups: [g('blank', ...run('medicine-cupboard', 3)), maybe('corner', one('safe')), maybe('blank', one('fridge-medicine')), maybe('blank', one('cupboard-glass')), maybe('wall', one('cart-red'))] },
  ],
  xray: [
    { name: 'a table under the tube', groups: [g('blank', one('xray-table')), maybe('blank', one('xray-stand')), g('wall', [{ piece: 'desk-scan', u: 0, v: 0.36, turn: 0 }, may({ piece: 'chair-office', u: 0, v: 1.02, turn: 2 }), may({ piece: 'screen-lead', u: 1.0, v: 0.62, turn: 1 })], one('desk-scan')), maybe('blank', one('light-box')), maybe('corner', one('screen-fold'))] },
    { name: 'pictures on the wall', groups: [g('blank', one('light-box')), g('blank', one('xray-table')), g('wall', one('desk-scan')), maybe('blank', one('light-box')), maybe('corner', one('stretcher')), maybe('wall', row('chair-pad', 'chair-pad')), maybe('blank', one('wall-files'))] },
    { name: 'to stand before', groups: [g('blank', one('xray-stand')), maybe('blank', one('xray-table')), g('wall', one('screen-lead')), g('wall', one('desk-scan')), maybe('blank', one('light-box')), maybe('corner', one('wheelchair'))] },
  ],
  ward: [
    { name: 'two ranks of beds', groups: [g('blank', ...beds(3, { by: ['chair-pad', 'drip-stand'] })), maybe('facing', ...beds(3, { other: 'bed-ward-up', by: ['chair-pad', 'monitor-stand'] })), maybe('corner', one('basin')), maybe('corner', one('table-over')), maybe('blank', one('television')), maybe('middle', table('table-two', 'chair-pad', [1, 1, 0, 0]))] },
    { name: 'curtains drawn', groups: [g('wall', ...beds(3, { bed: 'bed-ward-up', other: 'bed-ward', by: ['drip-stand', 'monitor-stand'] })), maybe('facing', ...beds(3, { by: ['chair-pad'] })), maybe('wall', one('wheelchair')), maybe('blank', one('basin')), maybe('blank', ...run('locker', 2)), maybe('middle', single('cart-meals'))] },
    { name: 'a room of one\'s own', size: [0, 28], groups: [g('blank', ...beds(1, { by: ['monitor-stand'] })), g('wall', one('sofa-two'), one('armchair')), maybe('blank', one('television')), maybe('corner', one('plant-tall')), maybe('wall', one('table-small')), maybe('blank', one('wardrobe'))] },
    { name: 'for children', size: [18, 99], groups: [g('blank', ...beds(3, { bed: 'cot-ward', other: 'cot-ward', curtain: null, by: ['chair-pad'] })), maybe('facing', ...beds(2, { by: ['armchair'] })), maybe('corner', one('toy-box')), maybe('middle', [{ piece: 'rug-round', u: 0, v: 0, turn: 0 }, may({ piece: 'toys', u: 0, v: 0, turn: 0 })]), maybe('blank', one('shelf-cubes')), maybe('corner', one('toy-bear'))] },
    { name: 'left behind', groups: [g('wall', ...beds(3, { bed: 'bed-ward-bare', other: 'bed-ward-up', by: ['drip-stand'] })), maybe('facing', ...beds(2, { bed: 'bed-ward-up', other: 'bed-ward-bare' })), maybe('middle', single('stretcher')), maybe('wall', one('screen-fold')), maybe('corner', one('wheelchair')), maybe('corner', one('walker'))] },
    { name: 'screens and a stove', groups: [g('blank', ...beds(2, { bed: 'bed-ward', curtain: null, by: ['chair-metal'] })), maybe('facing', ...beds(2, { curtain: null, by: ['chair-metal'] })), maybe('wall', one('screen-fold')), maybe('wall', one('radiator')), maybe('middle', table('table-two', 'chair-metal', [1, 1, 0, 0])), maybe('corner', one('basin'))] },
  ],
  'ward-bath': [
    { name: 'the usual', groups: [g('blank', one('toilet')), g('blank', one('basin'), one('basin-small')), maybe('corner', one('shower'))] },
    { name: 'shower first', groups: [g('corner', one('shower')), g('blank', one('toilet')), g('blank', one('basin'), one('basin-small')), maybe('corner', one('walker'))] },
  ],
  nurses: [
    { name: 'a desk that sees it all', groups: [g('door', ...desk(2), one('desk-front')), g('blank', one('wall-files')), maybe('blank', one('whiteboard')), maybe('blank', one('fridge-medicine')), maybe('corner', one('cart-red')), maybe('blank', one('cupboard-glass'))] },
    { name: 'desks and charts', groups: [g('wall', place), g('blank', row('filing-cabinet', 'filing-cabinet', 'wall-files?'), one('filing-cabinet')), maybe('wall', one('desk-front')), maybe('blank', one('whiteboard')), maybe('corner', one('trolley-steel')), maybe('corner', one('monitor-stand'))] },
    { name: 'something hot at night', groups: [g('wall', one('desk-front')), maybe('wall', place), g('blank', row('worktop', 'sink-small', 'fridge-small?')), maybe('blank', one('cupboard-glass')), maybe('wall', one('armchair')), maybe('blank', one('whiteboard'))] },
  ],
  linen: [
    { name: 'stacked', groups: [g('blank', ...run('wall-linen', 5)), maybe('blank', ...run('wall-linen', 3)), maybe('wall', one('cart-linen')), maybe('corner', one('cart-sacks'))] },
    { name: 'on wheels', groups: [g('wall', row('cart-linen', 'cart-linen'), one('cart-linen')), g('blank', ...run('wall-linen', 3)), maybe('corner', one('cart-sacks')), maybe('blank', one('table-folding'))] },
    { name: 'with a sink', groups: [g('blank', ...run('wall-linen', 3)), g('blank', one('sink-unit'), one('sink-small')), maybe('corner', one('mop')), maybe('wall', one('cart-sacks')), maybe('blank', one('wall-household'))] },
  ],
  wash: [
    { name: 'baths', groups: [g('wall', [{ piece: 'bath', u: 0, v: 0.36, turn: 0 }], one('shower')), g('blank', one('basin')), maybe('blank', one('toilet')), maybe('corner', one('shower')), maybe('corner', one('walker')), maybe('corner', one('wheelchair'))] },
    { name: 'showers', groups: [g('blank', ...run('shower', 3)), g('blank', row('basin', 'basin?')), maybe('blank', one('toilet')), maybe('wall', one('bench-locker')), maybe('corner', one('stool'))] },
    { name: 'toilets', groups: [g('blank', row('toilet', 'toilet?')), g('blank', row('basin', 'basin', 'basin?'), one('basin')), g('corner', one('shower')), maybe('corner', one('bin-paper')), maybe('corner', one('mop'))] },
  ],
  theatre: [
    { name: 'ready', groups: [g('middle', operating(may({ piece: 'machine-breath', u: -0.95, v: -0.85, turn: 0 }), may({ piece: 'monitor-stand', u: 0.95, v: -0.8, turn: 0 }), may({ piece: 'table-tools', u: 1.15, v: 0.5, turn: 1 }), may({ piece: 'drip-stand', u: -0.75, v: 0.1, turn: 0 })), operating()), g('blank', row('cupboard-glass', 'cupboard-glass', 'cupboard-glass?'), one('cupboard-glass')), maybe('blank', one('light-box')), maybe('wall', one('cart-red')), maybe('corner', one('stool-round'))] },
    { name: 'in the middle of it', groups: [g('middle', operating(may({ piece: 'machine-breath', u: 1.0, v: -0.85, turn: 0 }), may({ piece: 'table-tools', u: -1.2, v: 0.2, turn: 3 }), may({ piece: 'table-tools', u: 1.2, v: 0.5, turn: 1 })), operating()), g('wall', [{ piece: 'stretcher', u: 0, v: 0.34, turn: 1 }], one('stretcher')), maybe('blank', ...run('cupboard-glass', 2)), maybe('blank', one('screen-info')), maybe('corner', one('drip-stand')), maybe('corner', one('monitor-stand'))] },
    { name: 'cold and bare', groups: [g('middle', operating(may({ piece: 'drip-stand', u: 0.75, v: -0.7, turn: 0 }), may({ piece: 'table-tools', u: 1.15, v: 0.3, turn: 1 })), operating()), g('blank', one('light-box')), maybe('wall', one('machine-breath')), maybe('wall', one('table-tools')), maybe('blank', one('cupboard-glass')), maybe('wall', one('cart-red'))] },
  ],
  scrub: [
    { name: 'before the work', groups: [g('blank', one('sink-scrub'), one('basin')), maybe('blank', one('wall-linen')), maybe('corner', one('cart-sacks')), maybe('corner', one('gel-post'))] },
    { name: 'gowns', groups: [g('blank', one('wall-linen'), one('shelf-linen')), g('blank', one('sink-scrub'), one('basin')), maybe('corner', one('bin-paper'))] },
  ],
  recovery: [
    { name: 'waking up', groups: [g('blank', ...beds(4, { bed: 'stretcher', other: 'bed-ward', by: ['monitor-stand'] })), maybe('facing', ...beds(3, { by: ['drip-stand', 'monitor-stand'] })), maybe('blank', ...desk(1)), maybe('wall', one('cart-red')), maybe('blank', one('cupboard-glass'))] },
    { name: 'close watch', groups: [g('blank', ...beds(3, { by: ['machine-breath', 'monitor-stand'] })), maybe('facing', ...beds(2, { by: ['machine-breath', 'drip-stand'] })), g('wall', one('desk-front')), maybe('wall', one('cart-red')), maybe('corner', one('drip-stand'))] },
    { name: 'half empty', groups: [g('wall', ...beds(3, { bed: 'bed-ward-bare', other: 'stretcher', by: ['drip-stand'] })), maybe('facing', ...beds(2, { bed: 'bed-ward-up' })), maybe('blank', ...desk(1)), maybe('corner', one('wheelchair')), maybe('blank', one('sink-unit'))] },
  ],
  laboratory: [
    { name: 'benches in rows', groups: [g('blank', row('hood-lab', 'fridge-medicine?'), one('fridge-medicine')), g('glass', ...run('bench-lab', 2)), maybe('blank', ...run('bench-flasks', 2)), maybe('blank', one('sink-unit')), maybe('corner', one('stool-round'))], rows: { units: [with_(back('bench-flasks'), may({ piece: 'stool-round', u: 0.2, v: 1.0, turn: 2 }), may({ piece: 'stool-round', u: -0.3, v: -1.0, turn: 0 }))], aisle: 0.95, end: 0.9 } },
    { name: 'along the walls', groups: [g('blank', ...run('bench-flasks', 3)), g('glass', ...run('bench-lab', 2)), maybe('blank', one('hood-lab')), maybe('wall', place), maybe('blank', row('fridge-medicine', 'cupboard-glass')), maybe('corner', one('stool-round')), maybe('middle', single('table-long'))] },
    { name: 'under glass', groups: [g('wall', [...one('bench-lab'), may({ piece: 'microscope', u: -0.35, v: 0.35, turn: 0, y: 0.92 }), may({ piece: 'microscope', u: 0.4, v: 0.35, turn: 0, y: 0.92 }), may({ piece: 'stool-round', u: -0.3, v: 1.0, turn: 2 })], one('bench-lab')), g('blank', one('hood-lab'), one('fridge-medicine')), maybe('blank', ...run('bench-flasks', 2)), maybe('blank', one('light-box')), maybe('blank', ...run('wall-files', 2)), maybe('wall', place)] },
  ],
  mortuary: [
    { name: 'cold doors', groups: [g('blank', ...run('drawers-cold', 3)), g('middle', asleep), maybe('wall', [{ piece: 'stretcher', u: 0, v: 0.34, turn: 1 }]), maybe('blank', one('sink-steel')), maybe('wall', one('desk-office'))] },
    { name: 'two tables', groups: [g('blank', ...run('drawers-cold', 2)), g('middle', [{ piece: 'table-steel-long', u: -0.95, v: 0, turn: 0 }, { piece: 'table-steel-long', u: 0.95, v: 0, turn: 0 }], asleep), g('blank', one('sink-steel')), maybe('wall', [{ piece: 'stretcher', u: 0, v: 0.34, turn: 1 }]), maybe('blank', one('cupboard-glass')), maybe('wall', one('table-tools'))] },
    { name: 'too many', groups: [g('blank', ...run('drawers-cold', 2)), g('wall', [{ piece: 'stretcher', u: 0, v: 0.34, turn: 1 }]), maybe('wall', [{ piece: 'stretcher', u: 0, v: 0.34, turn: 1 }]), maybe('wall', [{ piece: 'stretcher', u: 0, v: 0.34, turn: 1 }]), maybe('middle', asleep), maybe('blank', one('sink-steel'))] },
  ],
  washhouse: [
    { name: 'drums and a roller', groups: [g('blank', ...run('washer-hall', 4)), g('wall', one('press-roll'), one('table-folding')), maybe('wall', row('cart-sacks', 'cart-sacks?')), maybe('blank', ...run('wall-linen', 3)), maybe('middle', single('table-folding'))] },
    { name: 'carts everywhere', groups: [g('blank', ...run('washer-hall', 2)), maybe('blank', one('dryer-stack')), g('wall', row('cart-linen', 'cart-sacks', 'cart-linen?'), one('cart-sacks')), maybe('middle', single('table-folding')), maybe('blank', ...run('wall-linen', 4)), maybe('corner', one('laundry-cart'))] },
    { name: 'steam', groups: [g('blank', ...run('washer-hall', 3)), g('blank', one('press')), maybe('wall', one('press-roll')), maybe('wall', one('garment-rail')), maybe('blank', one('sink-steel')), maybe('corner', one('cart-sacks'))] },
  ],
  exercise: [
    { name: 'to walk again', groups: [g('middle', single('bars-walk'), single('mat-gym')), maybe('corner', one('ball-large')), maybe('wall', one('exercise-bike')), g('wall', [{ piece: 'couch', u: 0, v: 0.34, turn: 1 }], one('bench-locker')), maybe('wall', one('weights-rack')), maybe('corner', one('ball-large')), maybe('corner', one('walker'))] },
    { name: 'weights', groups: [g('wall', one('weights-rack')), maybe('middle', single('bench-press')), maybe('wall', ...run('treadmill', 2)), maybe('corner', one('boxing-bag')), maybe('wall', one('weight-tower')), maybe('blank', one('locker')), maybe('corner', one('water-cooler'))] },
    { name: 'mats', groups: [g('wall', one('bench-locker')), maybe('corner', one('boxing-bag')), maybe('wall', one('cross-trainer')), maybe('wall', one('weights-rack')), maybe('corner', one('ball-large'))], rows: { units: [single('mat-gym')], aisle: 0.6, end: 0.6, most: 3 } },
  ],
  hallway: [
    { name: 'beds wait along the wall', groups: [maybe('blank', [{ piece: 'stretcher', u: 0, v: 0.34, turn: 1 }]), maybe('blank', one('extinguisher')), maybe('blank', row('wheelchair')), maybe('blank', one('board-ways'))] },
    { name: 'carts', groups: [maybe('blank', one('cart-linen')), maybe('blank', one('cart-meals')), maybe('corner', one('extinguisher')), maybe('blank', one('gel-post'))] },
    { name: 'seats at the doors', groups: [maybe('blank', one('chairs-row')), maybe('blank', one('chairs-row')), maybe('blank', one('board-ways')), maybe('corner', one('plant-tall')), maybe('corner', one('extinguisher'))] },
    { name: 'clear', groups: [maybe('corner', one('extinguisher')), maybe('blank', one('board-ways')), maybe('blank', one('radiator')), maybe('blank', one('drip-stand'))] },
  ],
};

export const WARD_NEEDS: Partial<Record<Role, readonly (readonly PieceId[])[]>> = {
  reception: [['desk-front'], ['chairs-row', 'sofa-two', 'chair-pad']], waiting: [['chairs-row', 'chair-pad']], emergency: [['stretcher', 'bed-ward']], dispensary: [['wall-medicine', 'medicine-cupboard', 'cupboard-glass']], medicines: [['cupboard-glass', 'medicine-cupboard']],
  xray: [['xray-table', 'xray-stand'], ['desk-scan', 'desk-office', 'desk']], ward: [['bed-ward', 'bed-ward-up']], 'ward-bath': [['toilet'], ['basin', 'basin-small']], nurses: [['desk-front', 'desk-office', 'desk']], linen: [['wall-linen', 'shelf-linen']], wash: [['shower', 'bath'], ['basin', 'basin-small']],
  theatre: [['table-theatre'], ['cupboard-glass', 'medicine-cupboard', 'table-tools']], scrub: [['sink-scrub', 'basin']], recovery: [['stretcher', 'bed-ward']], laboratory: [['bench-lab', 'bench-flasks']], mortuary: [['drawers-cold']], washhouse: [['washer-hall', 'washer-coin']],
};
export const WARD_TIGHT: Partial<Record<Role, readonly (readonly Part[])[]>> = {
  'ward-bath': [row('toilet', 'basin'), row('toilet', 'basin-small'), row('basin-small', 'toilet')],
};
export const WARD_EXTRAS: Partial<Record<Role, readonly PieceId[]>> = {
  reception: ['chairs-row', 'plant-tall', 'wheelchair', 'ticket-stand', 'drinks-machine', 'shelf-magazines', 'cash-machine'],
  waiting: ['chairs-row', 'plant-tall', 'shelf-magazines', 'water-cooler', 'chair-pad'],
  emergency: ['cupboard-glass', 'trolley-steel', 'drip-stand', 'monitor-stand', 'cart-red', 'wall-linen', 'fridge-medicine', 'chair-pad'],
  dispensary: ['wall-medicine', 'medicine-cupboard', 'trolley-steel', 'fridge-medicine'],
  medicines: ['medicine-cupboard', 'cupboard-glass', 'trolley-steel', 'box', 'wall-medicine'],
  xray: ['wall-files', 'filing-cabinet', 'chair-pad', 'screen-fold', 'cupboard-glass'],
  ward: ['chair-pad', 'locker', 'wheelchair', 'table-over', 'drip-stand', 'walker', 'armchair', 'cart-meals'],
  nurses: ['filing-cabinet', 'cupboard-glass', 'wall-files', 'trolley-steel', 'cart-red', 'water-cooler'],
  linen: ['wall-linen', 'shelf-linen', 'cart-sacks', 'wall-household', 'mop'],
  wash: ['basin', 'laundry-basket', 'wall-linen', 'stool'],
  theatre: ['cupboard-glass', 'table-tools', 'monitor-stand', 'cart-red', 'drip-stand', 'trolley-steel', 'cart-sacks'],
  recovery: ['monitor-stand', 'cupboard-glass', 'drip-stand', 'trolley-steel', 'wall-linen', 'chair-pad'],
  laboratory: ['bench-flasks', 'bench-lab', 'fridge-medicine', 'cupboard-glass', 'wall-files', 'stool-round'],
  mortuary: ['drawers-cold', 'trolley-steel', 'locker', 'mop', 'cart-sacks'],
  washhouse: ['wall-linen', 'cart-sacks', 'cart-linen', 'wall-household', 'table-folding'],
  exercise: ['mat-gym', 'ball-large', 'weights-rack', 'bench-locker', 'exercise-bike', 'water-cooler'],
  hallway: ['extinguisher', 'plant-tall', 'wheelchair', 'cart-linen'],
};
export const WARD_ON_WALLS: Partial<Record<Role, readonly PieceId[]>> = {
  reception: ['board-ways', 'picture', 'clock', 'screen-info', 'picture-tall'], waiting: ['picture', 'notice', 'clock', 'poster', 'screen-info'], emergency: ['clock', 'light-box', 'notice'], dispensary: ['clock', 'notice', 'calendar'], medicines: ['notice'], xray: ['light-box', 'notice', 'clock'],
  ward: ['picture', 'clock', 'calendar', 'picture-tall', 'notice'], nurses: ['notice', 'clock', 'calendar', 'whiteboard'], linen: ['notice'], wash: ['mirror', 'rail-hand'], theatre: ['clock', 'light-box', 'screen-info'], scrub: ['mirror', 'clock'], recovery: ['clock', 'notice', 'light-box'],
  laboratory: ['clock', 'notice', 'calendar', 'light-box'], mortuary: ['clock', 'notice', 'pipes'], washhouse: ['pipes', 'clock', 'notice'], exercise: ['mirror', 'clock', 'poster', 'poster'], hallway: ['rail-hand', 'rail-hand', 'rail-hand', 'board-ways', 'picture', 'notice', 'rail-hand', 'picture-tall', 'rail-hand', 'clock', 'rail-hand'],
};
export const WARD_ON_TOP: Partial<Record<Role, readonly PieceId[]>> = {
  ward: ['vase', 'glasses', 'books', 'bottles', 'fruit', 'plant-small', 'papers', 'radio'], recovery: ['papers', 'glasses', 'bottles'], emergency: ['bottles', 'papers'], nurses: ['papers', 'kettle', 'papers', 'plant-small'], laboratory: ['flasks', 'microscope', 'flasks', 'centrifuge', 'papers', 'flasks'],
  dispensary: ['papers', 'bottles'], waiting: ['papers', 'books'], reception: ['papers', 'plant-small'], washhouse: ['clothes'], linen: ['clothes'], mortuary: ['papers'], xray: ['papers'],
};
export const WARD_ABOUT: Partial<Record<Role, readonly PieceId[]>> = {
  reception: ['papers', 'bags'], waiting: ['papers', 'toys', 'bags'], emergency: ['clothes', 'papers', 'shoes'], ward: ['shoes', 'papers', 'clothes', 'bags'], dispensary: ['box', 'papers'], medicines: ['box', 'papers'], laboratory: ['papers'], recovery: ['papers', 'shoes'], washhouse: ['clothes', 'clothes', 'box'], linen: ['clothes'], hallway: ['papers', 'shoes', 'papers'], theatre: ['papers'], exercise: ['shoes'],
};
