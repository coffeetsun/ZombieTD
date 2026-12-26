import type { PieceId } from '../furniture.ts';
import { back, counters, g, may, maybe, one, type Part, type Pattern, type Role, row, run, single, table, with_ } from './kit.ts';

/** Offices and practices, and the rooms behind shops where nobody buys anything. */

/** A desk with a chair and what one works at. The chair stands a little aside, so that somebody else gets to the drawers. */
const place = (chair: PieceId = 'chair-office'): Part[] => [{ piece: 'desk-office', u: 0, v: 0.35, turn: 0 }, may({ piece: 'computer', u: 0.12, v: 0.22, turn: 0, y: 0.74 }), may({ piece: chair, u: 0.24, v: 1, turn: 2 })];
/** Four desks together, two against two, with a screen between them. */
const four: Part[] = [-0.704, 0.704].flatMap((u): Part[] => [
  { piece: 'desk-office', u, v: 0.38, turn: 0 }, { piece: 'desk-office', u, v: -0.38, turn: 2 },
  may({ piece: 'computer', u: u + 0.1, v: 0.24, turn: 0, y: 0.74 }), may({ piece: 'computer', u: u - 0.1, v: -0.24, turn: 2, y: 0.74 }),
  may({ piece: 'chair-office', u: u + 0.24, v: 1.03, turn: 2 }), may({ piece: 'chair-office', u: u - 0.24, v: -1.03, turn: 0 }),
]);
const pair: Part[] = [{ piece: 'desk-office', u: 0, v: 0.38, turn: 0 }, { piece: 'desk-office', u: 0, v: -0.38, turn: 2 }, may({ piece: 'computer', u: 0.1, v: 0.24, turn: 0, y: 0.74 }), may({ piece: 'computer', u: -0.1, v: -0.24, turn: 2, y: 0.74 }), may({ piece: 'chair-office', u: 0.24, v: 1.03, turn: 2 }), may({ piece: 'chair-office', u: -0.24, v: -1.03, turn: 0 })];
const reception = (n: number, behind: PieceId | null = null): Part[][] => counters('desk-front', n, { ...(behind ? { back: [behind] } : {}), gap: 1 });
/** A doctor's desk at the wall with a chair for whoever comes. */
const doctor: Part[] = [{ piece: 'desk-office', u: 0, v: 0.35, turn: 0 }, may({ piece: 'computer', u: 0.2, v: 0.22, turn: 0, y: 0.74 }), may({ piece: 'chair-office', u: 0.24, v: 1, turn: 2 }), may({ piece: 'chair-pad', u: -1.02, v: 0.5, turn: 3 })];
const couch: Part[] = [{ piece: 'couch', u: 0, v: 0.34, turn: 1 }];

export const WORK_PATTERNS: Partial<Record<Role, readonly Pattern[]>> = {
  office: [
    { name: 'desks in fours', groups: [g('blank', ...run('filing-cabinet', 5)), maybe('blank', one('copier')), maybe('corner', one('water-cooler')), maybe('door', ...reception(1)), maybe('corner', one('plant-tall'))], rows: { units: [four], aisle: 1, end: 0.9 }, fill: [four, pair] },
    { name: 'at the window', groups: [g('glass', with_(place(), ...place().map((p) => ({ ...p, u: p.u + 1.5 }))), place()), maybe('wall', place()), g('blank', ...run('wall-files', 4)), maybe('blank', one('copier')), maybe('corner', one('plant-tall'))], rows: { units: [pair], aisle: 1, end: 0.9 }, fill: [pair] },
    { name: 'rows with dividers', groups: [maybe('door', ...reception(1)), g('blank', ...run('wall-files', 3)), maybe('blank', one('whiteboard')), maybe('blank', one('copier')), maybe('corner', one('water-cooler'))], rows: { units: [with_(pair, may({ piece: 'divider', u: -0.8, v: 0.75, turn: 1 }), may({ piece: 'divider', u: -0.8, v: -0.75, turn: 1 }))], aisle: 1, end: 0.9, lie: 'across' }, fill: [pair] },
    { name: 'one long table', groups: [g('middle', table('table-meeting', 'chair-office', [3, 3, 0, 0]), table('table-long', 'chair-office', [2, 2, 0, 0])), maybe('wall', one('sofa-two')), g('blank', row('bookcase', 'bookcase-low?')), maybe('wall', place()), maybe('blank', one('whiteboard')), maybe('corner', one('plant-tall')), maybe('corner', one('water-cooler'))], fill: [four, pair] },
    { name: 'two and their papers', size: [0, 60], groups: [g('wall', place()), maybe('wall', place()), g('blank', ...run('wall-files', 3)), maybe('blank', row('filing-cabinet', 'filing-cabinet', 'copier?')), maybe('wall', one('sofa-two')), maybe('corner', one('coat-stand'))] },
  ],

  meeting: [
    { name: 'round the table', groups: [g('middle', table('table-meeting', 'chair-office', [3, 3, 1, 1]), table('table-dine', 'chair-office', [2, 2, 0, 0]), table('table-round', 'chair-office', [1, 1, 1, 1])), maybe('blank', one('whiteboard')), maybe('blank', one('television')), maybe('corner', one('plant-tall'))] },
    { name: 'before a screen', groups: [g('blank', one('television')), g('middle', table('table-meeting', 'chair-pad', [3, 3, 0, 1]), table('table-dine', 'chair-pad', [2, 2, 0, 0])), maybe('blank', one('sideboard')), maybe('blank', one('whiteboard'))] },
    { name: 'sofas', groups: [g('wall', [{ piece: 'sofa-two', u: 0, v: 0.45, turn: 0 }, { piece: 'table-coffee', u: 0, v: 1.5, turn: 0 }, may({ piece: 'armchair', u: 1.2, v: 1.5, turn: 1 })], one('sofa-two')), maybe('blank', one('whiteboard')), maybe('blank', one('bookcase-low')), maybe('corner', one('plant-tall'))] },
  ],

  'back-office': [
    { name: 'a desk and a safe', groups: [g('wall', place(), one('desk')), maybe('corner', one('safe')), maybe('blank', row('filing-cabinet', 'filing-cabinet?')), maybe('blank', one('wall-files')), maybe('blank', one('notice'))] },
    { name: 'files', groups: [g('blank', row('wall-files', 'wall-files', 'wall-files?'), one('wall-files')), g('wall', place(), one('desk')), maybe('corner', one('coat-stand')), maybe('blank', one('copier'))] },
    { name: 'half a store', groups: [g('blank', row('filing-cabinet', 'filing-cabinet?')), g('wall', place('chair'), one('desk')), maybe('blank', one('wall-cartons')), maybe('corner', one('boxes')), maybe('corner', one('safe'))] },
  ],

  staffroom: [
    { name: 'lockers and a table', groups: [g('blank', ...run('locker', 4)), g('middle', table('table-dine', 'chair-metal', [2, 2, 0, 0]), table('table-two', 'chair-metal', [1, 1, 0, 0])), maybe('blank', row('fridge', 'worktop', 'sink-unit?')), maybe('blank', one('notice')), maybe('corner', one('water-cooler'))] },
    { name: 'a kitchen to sit in', groups: [g('blank', row('fridge', 'sink-unit', 'worktop', 'hob?'), row('fridge', 'sink-small')), g('wall', table('table-dine', 'chair-metal', [2, 0, 1, 1]), table('table-two', 'chair-metal', [0, 0, 1, 1])), maybe('blank', ...run('locker', 3)), maybe('wall', one('sofa-two')), maybe('corner', one('bin-kitchen'))] },
    { name: 'a sofa for the night', groups: [g('wall', one('sofa-three'), one('sofa-two')), g('blank', ...run('locker', 3)), maybe('corner', one('television-old')), maybe('blank', row('fridge-small', 'sink-small')), maybe('blank', one('notice')), maybe('corner', one('drinks-machine'))] },
  ],

  changing: [
    { name: 'lockers and benches', groups: [g('blank', ...run('locker', 5)), maybe('blank', ...run('locker', 4)), maybe('corner', one('shower')), maybe('corner', one('shower')), maybe('wall', one('bench-locker'))], rows: { units: [single('bench-locker')], aisle: 0.85, end: 0.7 } },
    { name: 'showers', groups: [g('blank', ...run('shower', 4)), g('blank', ...run('locker', 4)), maybe('wall', one('bench-locker')), maybe('blank', row('basin', 'basin?'))], rows: { units: [single('bench-locker')], aisle: 0.9, end: 0.7, most: 1 } },
  ],

  toilet: [
    { name: 'the plain one', size: [0, 12], groups: [g('blank', one('toilet')), g('blank', one('basin'), one('basin-small')), maybe('corner', one('bin-paper')), maybe('corner', one('mop'))] },
    { name: 'with a cupboard', size: [0, 12], groups: [g('blank', one('basin-cabinet'), one('basin-small')), g('blank', one('toilet')), maybe('corner', one('plant')), maybe('corner', one('bin-paper'))] },
    { name: 'a row of doors', size: [12, 999], groups: [g('blank', stalls(6), stalls(5), stalls(4), stalls(3), stalls(2)), g('blank', row('basin', 'basin', 'basin', 'basin?', 'basin?'), row('basin', 'basin')), maybe('blank', urinals(5), urinals(4), urinals(3)), maybe('blank', stalls(4), stalls(3), stalls(2)), maybe('corner', one('bin-paper')), maybe('corner', one('mop')), maybe('corner', one('radiator'))] },
    { name: 'both sides', size: [12, 999], groups: [g('blank', stalls(5), stalls(4), stalls(3), stalls(2)), maybe('facing', stalls(5), stalls(4), stalls(3), stalls(2)), g('blank', row('basin', 'basin', 'basin', 'basin?'), row('basin', 'basin')), maybe('blank', urinals(4), urinals(3)), maybe('corner', one('bin-paper'))] },
    { name: 'for more than one', size: [5, 15], groups: [g('blank', stalls(2), one('toilet')), g('blank', row('basin', 'basin?')), maybe('blank', urinals(3), urinals(2)), maybe('corner', one('bin-paper'))] },
    { name: 'basins in a row', size: [6, 15], groups: [g('blank', row('basin', 'basin', 'basin?')), g('blank', stalls(3), stalls(2), one('toilet')), maybe('blank', urinals(2)), maybe('corner', one('mop'))] },
  ],

  stock: [
    { name: 'shelf after shelf', groups: [g('blank', ...run('wall-cartons', 7)), maybe('blank', ...run('wall-cartons', 5)), maybe('corner', one('hand-truck')), maybe('corner', one('boxes'))], rows: { units: [back('wall-cartons'), back('shelf-cartons')], aisle: 1.15, end: 1 } },
    { name: 'pallets', groups: [g('wall', row('pallet', 'pallet?'), one('wall-cartons')), g('blank', ...run('wall-cartons', 5)), maybe('corner', one('hand-truck')), maybe('corner', one('roll-cage'))], rows: { units: [single('pallet')], aisle: 1.2, end: 1.1 } },
    { name: 'half unpacked', groups: [g('blank', ...run('wall-cartons', 4)), maybe('wall', one('boxes')), maybe('wall', row('box', 'boxes?')), maybe('blank', one('table-folding')), maybe('corner', one('roll-cage')), maybe('corner', one('mop'))], rows: { units: [single('roll-cage'), back('wall-cartons')], aisle: 1.1, end: 1 } },
  ],

  clinic: [
    { name: 'seats facing the desk', groups: [g('blank', ...reception(2, 'wall-files'), one('desk-front')), g('wall', ...run('chairs-row', 3)), maybe('wall', ...run('chairs-row', 2)), maybe('corner', one('water-cooler')), maybe('corner', one('plant-tall')), maybe('wall', one('shelf-magazines'))], rows: { units: [single('chairs-row')], aisle: 0.9, end: 0.8, most: 3 } },
    { name: 'the family doctor', groups: [g('blank', ...reception(1, 'filing-cabinet'), one('desk-front')), g('wall', row('chair-pad', 'chair-pad', 'chair-pad', 'chair-pad?')), maybe('wall', row('chair-pad', 'chair-pad', 'side-table?')), maybe('corner', one('toy-box')), maybe('corner', one('plant-tall')), maybe('corner', one('fish-tank'))] },
    { name: 'new and bright', groups: [g('door', ...reception(1), one('desk-front')), g('wall', one('sofa-three'), one('sofa-two')), maybe('wall', one('sofa-two')), maybe('wall', ...run('chairs-row', 2)), maybe('blank', one('screen-info')), maybe('corner', one('plant-tall')), maybe('corner', one('water-cooler'))] },
    { name: 'teeth', groups: [g('blank', ...reception(1, 'medicine-cupboard'), one('desk-front')), maybe('blank', [{ piece: 'dentist-chair', u: 0, v: 1.05, turn: 0 }]), g('wall', ...run('chairs-row', 2), one('chair-pad')), maybe('wall', one('shelf-magazines')), maybe('corner', one('plant-tall'))] },
  ],

  consult: [
    { name: 'desk and couch', groups: [g('wall', doctor, place()), g('corner', couch, one('couch')), maybe('blank', one('basin')), maybe('blank', one('medicine-cupboard')), maybe('blank', one('eye-chart')), maybe('corner', one('scales'))] },
    { name: 'couch at the window', groups: [g('glass', couch), g('blank', doctor, place()), maybe('blank', one('basin')), maybe('corner', one('trolley-steel')), maybe('blank', one('filing-cabinet')), maybe('blank', one('eye-chart'))] },
    { name: 'a chair that tips', groups: [g('middle', single('dentist-chair')), g('blank', row('worktop', 'sink-small', 'worktop?'), one('basin')), maybe('blank', one('medicine-cupboard')), maybe('wall', place())] },
    { name: 'to talk', groups: [g('wall', doctor), g('wall', row('armchair', 'side-table?')), g('corner', couch, one('couch')), maybe('blank', one('bookcase')), maybe('blank', one('basin-small')), maybe('corner', one('plant-tall'))] },
  ],

  treat: [
    { name: 'couch and cupboards', groups: [g('wall', couch, one('couch')), g('blank', row('medicine-cupboard', 'medicine-cupboard?')), g('blank', one('sink-unit'), one('basin')), maybe('wall', one('trolley-steel')), maybe('corner', one('scales'))] },
    { name: 'two couches', size: [12, 99], groups: [g('wall', couch), g('wall', couch), g('blank', one('medicine-cupboard')), g('blank', one('basin')), maybe('corner', one('trolley-steel')), maybe('corner', one('trolley-steel'))] },
    { name: 'under the lamp', groups: [g('middle', single('dentist-chair')), g('blank', row('worktop', 'sink-unit', 'worktop?'), one('basin')), g('blank', one('medicine-cupboard')), maybe('corner', one('trolley-steel'))] },
  ],

  passage: [
    { name: 'letters and a plant', groups: [maybe('blank', one('letter-boxes')), maybe('corner', one('plant-tall')), maybe('corner', one('extinguisher'))] },
    { name: 'what stands in the way', groups: [maybe('corner', one('boxes')), maybe('blank', one('notice')), maybe('corner', one('extinguisher')), maybe('corner', one('umbrella-stand'))] },
    { name: 'swept', groups: [maybe('corner', one('extinguisher')), maybe('blank', one('notice')), maybe('blank', one('radiator'))] },
  ],
};

/** Toilets side by side, with a screen between them. */
function stalls(n: number): Part[] {
  return Array.from({ length: n }, (_, i): Part[] => {
    const u = (i - (n - 1) / 2) * 0.98;
    return [{ piece: 'toilet', u, v: 0.34, turn: 0 }, ...(i > 0 ? [may({ piece: 'stall', u: u - 0.49, v: 0.62, turn: 1 })] : [])];
  }).flat();
}
function urinals(n: number): Part[] {
  return Array.from({ length: n }, (_, i): Part => ({ piece: 'urinal', u: (i - (n - 1) / 2) * 0.72, v: 0.17, turn: 0 }));
}

export const WORK_NEEDS: Partial<Record<Role, readonly (readonly PieceId[])[]>> = {
  office: [['desk-office', 'desk']], meeting: [['table-meeting', 'table-dine', 'table-round', 'table-coffee'], ['chair-metal', 'chair-pad', 'chair-office', 'chair-dine', 'sofa-two', 'armchair']], 'back-office': [['desk-office', 'desk', 'table-small']], staffroom: [['locker', 'wall-cartons']], changing: [['locker', 'wall-cartons']],
  toilet: [['toilet'], ['basin', 'basin-small']], stock: [['wall-cartons', 'shelf-cartons', 'boxes']], clinic: [['desk-front']], consult: [['couch'], ['desk-office', 'desk']], treat: [['couch', 'dentist-chair'], ['medicine-cupboard']],
};
export const WORK_TIGHT: Partial<Record<Role, readonly (readonly Part[])[]>> = {
  toilet: [row('toilet', 'basin'), row('toilet', 'basin-small'), row('basin-small', 'toilet')],
};
export const WORK_EXTRAS: Partial<Record<Role, readonly PieceId[]>> = {
  office: ['filing-cabinet', 'wall-files', 'copier', 'plant-tall', 'water-cooler', 'bookcase', 'sofa-two', 'desk-office', 'coat-stand', 'shelf-files', 'filing-cabinet', 'locker'],
  meeting: ['plant-tall', 'bookcase-low', 'sideboard', 'water-cooler'],
  'back-office': ['filing-cabinet', 'wall-files', 'boxes', 'coat-stand', 'safe'],
  staffroom: ['locker', 'plant', 'boxes', 'sofa-two', 'drinks-machine'],
  changing: ['locker', 'bench-locker', 'basin', 'laundry-basket'],
  stock: ['wall-cartons', 'boxes', 'roll-cage', 'pallet', 'wall-cartons', 'box', 'hand-truck'],
  clinic: ['chairs-row', 'plant-tall', 'water-cooler', 'shelf-magazines', 'chair-pad', 'medicine-cupboard', 'toy-box'],
  consult: ['medicine-cupboard', 'filing-cabinet', 'chair-pad', 'scales', 'basin', 'plant', 'coat-stand', 'trolley-steel', 'bookcase', 'cabinet-low', 'screen-fold', 'bin-paper'],
  treat: ['medicine-cupboard', 'trolley-steel', 'wall-linen', 'chair-pad', 'scales'],
  passage: ['extinguisher', 'plant', 'boxes'],
};
export const WORK_ON_WALLS: Partial<Record<Role, readonly PieceId[]>> = {
  office: ['whiteboard', 'clock', 'calendar', 'picture', 'map-wall', 'notice'], meeting: ['whiteboard', 'picture', 'clock', 'map-wall'], 'back-office': ['notice', 'calendar', 'clock'], staffroom: ['notice', 'clock', 'calendar', 'poster'],
  clinic: ['picture', 'screen-info', 'notice', 'poster', 'clock'], consult: ['eye-chart', 'calendar', 'picture', 'poster'], treat: ['eye-chart', 'clock', 'notice'], stock: ['notice', 'clock'], passage: ['notice', 'picture', 'pipes'], changing: ['mirror', 'clock', 'notice'],
};
export const WORK_ON_TOP: Partial<Record<Role, readonly PieceId[]>> = { office: ['papers', 'books', 'papers', 'plant-small', 'lamp-table'], meeting: ['papers', 'glasses', 'papers'], 'back-office': ['papers', 'radio', 'books'], staffroom: ['dishes', 'papers', 'bottles', 'kettle'], consult: ['papers', 'books'], treat: ['bottles'] };
export const WORK_ABOUT: Partial<Record<Role, readonly PieceId[]>> = { stock: ['box', 'boxes', 'papers', 'crates-drinks'], 'back-office': ['papers', 'box'], office: ['papers', 'box', 'bin-paper'], staffroom: ['bags', 'papers', 'shoes'], passage: ['papers', 'box'], changing: ['clothes', 'shoes', 'bags'] };

/** What waits behind a shop, besides cartons: what it sells. */
export const STOCK_OF: Readonly<Record<string, readonly PieceId[]>> = {
  convenience: ['wall-snacks', 'crates-drinks', 'wall-tins', 'crates-drinks'], grocery: ['crates-drinks', 'pallet', 'roll-cage', 'wall-tins', 'roll-cage'], pharmacy: ['wall-medicine', 'medicine-cupboard', 'wall-medicine'], hardware: ['wall-paint', 'wall-tools', 'sacks-stack', 'timber-rack'],
  clothes: ['garment-rail', 'wall-folded', 'rail-straight', 'wall-shoes'], electronics: ['wall-appliances', 'wall-media', 'wall-appliances'], books: ['wall-novels', 'wall-magazines', 'book-table'], beauty: ['wall-cosmetics', 'wall-cosmetics'], sports: ['wall-shoes', 'garment-rail', 'boards'],
  gifts: ['wall-gifts', 'wall-toys'], homeware: ['wall-ceramics', 'wall-linen'], hobby: ['wall-kits', 'wall-paper'], second_hand: ['garment-rail', 'wall-novels', 'wardrobe-old'], pet: ['wall-sacks', 'wall-sacks'], salon: ['wall-cosmetics', 'wall-linen'], laundry: ['garment-rail', 'wall-linen'],
  restaurant: ['crates-drinks', 'wall-tins', 'sacks-stack'], noodles: ['sacks-stack', 'wall-cups', 'crates-drinks'], cafe: ['wall-drinks', 'crates-drinks', 'sacks-stack'], bar: ['crates-drinks', 'wall-spirits', 'crates-drinks'], fast_food: ['wall-cups', 'crates-drinks'], bakery: ['sacks-stack', 'bread-rack'],
  gym: ['wall-linen', 'wall-drinks'], clinic: ['medicine-cupboard', 'wall-medicine'], post: ['wall-cartons', 'roll-cage'],
  department: ['garment-rail', 'wall-folded', 'wall-cosmetics', 'wall-shoes', 'wall-ceramics', 'wall-linen', 'dummy', 'boxes'], mall: ['wall-household', 'wall-paper', 'chairs-stacked', 'ladders', 'boxes', 'cones'],
  hotel: ['rack-towels', 'wall-linen', 'chairs-stacked', 'crates-drinks', 'wall-household', 'bed-ward-bare', 'boxes'],
  school: ['wall-paper', 'wall-novels', 'chairs-stacked', 'wall-files', 'ball-cage', 'wall-household', 'cart-books'], office: ['wall-paper', 'wall-files', 'cabinet-high', 'boxes', 'wall-household'],
  small: ['boxes', 'shelf-metal', 'cones', 'ladders', 'crates-drinks'], below: ['boxes', 'shelf-metal', 'wall-household', 'chairs-stacked', 'ladders', 'crate-art', 'cones'],
  public: ['chairs-stacked', 'wall-paper', 'boxes', 'wall-household', 'ladders', 'cabinet-high', 'cart-cleaner'],
  terminal: ['wall-household', 'wall-paper', 'cones', 'trolleys', 'boxes', 'cart-cleaner', 'ladders'], parking: ['cones', 'wall-household', 'ladders', 'boxes', 'drum-oil'],
  works: ['wall-household', 'wall-paper', 'boxes', 'cabinet-high', 'cones', 'ladders'],
  hospital: ['wall-linen', 'wall-household', 'wall-medicine', 'cart-linen', 'bed-ward-bare', 'wheelchair', 'wall-files', 'chairs-stacked'], police: ['shelf-evidence', 'wall-files', 'filing-cabinet', 'cones', 'bike-police'], fire: ['rack-hoses', 'wall-parts', 'cones', 'rack-air', 'generator', 'wall-tools'],
};
