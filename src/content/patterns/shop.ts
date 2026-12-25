import type { PieceId } from '../furniture.ts';
import type { Trade } from '../trades.ts';
import { back, backs, centred, counters, g, type Group, may, maybe, mixed, one, type Part, type Pattern, type Role, row, run, single, with_ } from './kit.ts';

/** Shops that sell things, and those that do something for people. */

/** Where one pays: a counter with somebody's place behind it near the door, or a small one at the wall. */
const till = (behind: PieceId | null, at: 'door' | 'blank' | 'corner' = 'door'): Group => g(at, ...counters('till-counter', 1, { ...(behind ? { back: [behind] } : {}), gap: 0.85 }), ...counters('till-small', 1, { gap: 0.8 }), one('till-small'));
/** Things to be seen from the street. */
const window = (...ways: (readonly Part[])[]): Group => maybe('glass', ...ways);
const dummies = (...ids: PieceId[]): Part[][] => Array.from({ length: ids.length }, (_, i) => ids.slice(0, ids.length - i).map((piece, k, l): Part => ({ piece, u: (k - (l.length - 1) / 2) * 0.72, v: 0.32, turn: 0 })));
/** Lanes to pay in, a way ahead of the wall with the doors. */
const lanes = (most: number, ahead: number): Part[][] => Array.from({ length: most }, (_, less) => {
  const n = most - less;
  return Array.from({ length: n }, (_, i): Part => ({ piece: 'checkout', u: (i - (n - 1) / 2) * 2, v: ahead + 1.15, turn: 0 }));
});
const wall = (most: number, ...ids: PieceId[]): Group => maybe('blank', ...mixed(...Array.from({ length: most }, (_, i) => ids[i % ids.length] as PieceId)));

const FOOD: readonly PieceId[] = ['shelf-snacks', 'shelf-cups', 'shelf-tins', 'shelf-household'];

export const SHOP_PATTERNS: Partial<Record<Role, readonly Pattern[]>> = {
  convenience: [
    { name: 'aisles and a cold wall', groups: [till('wall-spirits'), g('blank', ...run('chiller', 5)), maybe('blank', ...run('chiller-open', 2)), wall(3, 'wall-magazines', 'wall-paper', 'wall-cosmetics'), maybe('door', one('baskets'))], rows: backs(FOOD, { aisle: 0.95, end: 0.9 }) },
    { name: 'the cold at the side', groups: [g('blank', ...run('chiller-open', 3)), till('wall-snacks'), g('blank', ...run('chiller', 3)), window(row('shelf-magazines', 'shelf-magazines', 'shelf-magazines?')), maybe('blank', one('freezer-chest')), maybe('door', one('baskets'))], rows: backs(['shelf-cups', 'shelf-snacks', 'shelf-drinks', 'shelf-household'], { lie: 'across', aisle: 0.95, end: 0.9 }) },
    { name: 'full to the ceiling', groups: [till('wall-snacks', 'blank'), wall(5, 'wall-tins', 'wall-cups', 'wall-household'), g('blank', ...run('chiller', 3)), wall(4, 'wall-drinks', 'wall-spirits'), maybe('door', one('freezer-ice')), maybe('blank', one('cash-machine'))], rows: backs(['shelf-tins', 'shelf-snacks', 'shelf-paper'], { aisle: 0.95, end: 0.9 }) },
    { name: 'ready to eat', groups: [g('blank', ...run('chiller-open', 2)), till('wall-bread'), g('blank', ...run('chiller', 4)), maybe('blank', row('soda-fountain', 'cards-spinner?')), window([{ piece: 'board-lean', u: 0, v: 0.19, turn: 0 }, may({ piece: 'stool-bar', u: -0.38, v: 0.6, turn: 2 }), may({ piece: 'stool-bar', u: 0.38, v: 0.6, turn: 2 })], one('sale-bin')), maybe('door', one('baskets'))], rows: backs(['shelf-snacks', 'shelf-bread', 'shelf-cups'], { aisle: 0.95, end: 0.9 }) },
    { name: 'the shop on the corner', groups: [till('wall-spirits', 'corner'), g('blank', ...run('chiller', 2)), window(one('fruit-stand')), wall(4, 'wall-cups', 'wall-snacks', 'wall-household', 'wall-tins'), maybe('door', one('freezer-ice')), maybe('blank', one('sacks-stack'))], rows: backs(['shelf-snacks', 'shelf-toys', 'shelf-tins'], { most: 3 }) },
    { name: 'long shelves', groups: [till('wall-paper'), g('blank', ...run('chiller', 6)), wall(5, 'wall-magazines', 'wall-cosmetics', 'wall-household', 'wall-medicine'), maybe('blank', row('cash-machine', 'freezer-ice?')), maybe('door', one('baskets'))], rows: backs(['shelf-household', 'shelf-snacks', 'shelf-cups', 'shelf-cosmetics'], { lie: 'long', aisle: 0.95, end: 0.9 }) },
  ],

  grocery: [
    { name: 'greens at the door', size: [0, 260], groups: [till('wall-spirits'), window(row('fruit-stand', 'greens-stand', 'fruit-stand?')), g('blank', ...run('chiller-open', 4)), wall(5, 'wall-tins', 'wall-household', 'wall-cups'), maybe('blank', ...run('freezer-chest', 2)), maybe('door', one('baskets'))], rows: backs(['shelf-tins', 'shelf-snacks', 'shelf-household']) },
    { name: 'the cold in the middle', size: [0, 260], groups: [till(null), g('blank', ...run('chiller-open', 3)), g('blank', ...run('chiller', 3)), window(one('greens-stand')), wall(4, 'wall-tins', 'wall-bread', 'wall-drinks'), maybe('door', one('baskets'))], rows: [backs(['freezer-chest'], { most: 1, aisle: 1.3 }), backs(['shelf-cups', 'shelf-tins', 'shelf-sacks'])] },
    { name: 'a market inside', size: [0, 260], groups: [till('wall-tins', 'blank'), wall(6, 'wall-tins', 'wall-household', 'wall-drinks'), g('blank', ...run('chiller', 3)), window(row('fruit-stand', 'greens-stand?')), maybe('blank', one('sacks-stack'))], rows: [backs(['fruit-stand', 'greens-stand'], { most: 2, aisle: 1.3 }), backs(['shelf-tins', 'shelf-snacks'])] },
    { name: 'lanes and long aisles', size: [260, 1e6], groups: [g('door', ...lanes(9, 3.4)), maybe('door', one('trolleys')), maybe('door', one('trolleys')), g('blank', ...run('chiller-open', 8)), g('blank', ...run('chiller-open', 6)), maybe('blank', ...run('chiller', 5)), maybe('blank', ...run('bread-case', 3)), wall(6, 'wall-spirits'), wall(5, 'wall-bread', 'wall-cartons')], rows: [{ units: [back('fruit-stand'), back('greens-stand')], aisle: 1.8, end: 1.8, front: 6.6, most: 2, only: 9 }, { units: [back('freezer-chest')], aisle: 1.7, end: 1.8, front: 6.6, most: 1, only: 8 }, aisles(['shelf-tins', 'shelf-snacks', 'shelf-household', 'shelf-drinks', 'shelf-cups', 'shelf-paper'])] },
    { name: 'across the hall', size: [260, 1e6], groups: [g('door', ...lanes(8, 3)), maybe('door', one('trolleys')), maybe('door', one('baskets')), g('blank', ...run('chiller', 8)), g('blank', ...run('chiller-open', 7)), maybe('blank', ...run('chiller-open', 5)), maybe('blank', ...run('cafe-counter', 3)), wall(6, 'wall-household', 'wall-cosmetics')], rows: [{ units: [back('greens-stand'), back('fruit-stand')], aisle: 1.8, end: 1.8, front: 6.2, most: 1, only: 9, lie: 'across' }, { units: [back('freezer-chest')], aisle: 1.7, end: 1.8, front: 6.2, most: 1, only: 8, lie: 'across' }, { ...aisles(['shelf-cups', 'shelf-tins', 'shelf-sacks', 'shelf-snacks', 'shelf-household', 'shelf-cosmetics']), lie: 'across' }] },
    { name: 'a warehouse', size: [1200, 1e6], groups: [g('door', ...lanes(12, 3.4)), maybe('door', one('trolleys')), maybe('door', one('trolleys')), g('blank', ...run('chiller-open', 10)), maybe('blank', ...run('chiller-open', 8)), maybe('blank', ...run('chiller', 8)), maybe('blank', ...run('pallet', 5)), wall(8, 'wall-cartons', 'wall-drinks')], rows: [{ units: [back('fruit-stand'), back('greens-stand')], aisle: 2, end: 2, front: 7, most: 2, only: 16 }, { units: [centred(back('pallet'))], aisle: 2.2, end: 2, front: 7, most: 1, only: 8 }, aisles(['shelf-tins', 'shelf-household', 'shelf-sacks', 'shelf-drinks', 'shelf-snacks'])] },
  ],

  pharmacy: [
    { name: 'the counter at the back', groups: [g('blank', ...counters('counter-plain', 3, { back: ['wall-medicine'], end: 'till-small' }), ...counters('till-counter', 1, { back: ['wall-medicine'] }), one('till-small')), wall(5, 'wall-medicine', 'wall-cosmetics', 'wall-medicine'), window(one('sale-stand')), maybe('corner', one('scales')), wall(3, 'wall-household', 'wall-medicine'), maybe('wall', one('chairs-row'))], rows: backs(['shelf-medicine', 'shelf-cosmetics', 'shelf-household']) },
    { name: 'white rows', groups: [till('wall-medicine'), wall(6, 'wall-medicine'), wall(4, 'wall-cosmetics', 'wall-household'), maybe('blank', one('chiller')), maybe('corner', one('scales'))], rows: backs(['shelf-medicine', 'shelf-medicine', 'shelf-cosmetics'], { lie: 'across' }) },
    { name: 'half a perfumery', groups: [g('blank', ...counters('counter-jewels', 2, { back: ['wall-cosmetics'], end: 'till-small' }), one('till-small')), wall(5, 'wall-cosmetics', 'wall-medicine'), g('blank', ...run('wall-medicine', 4)), window(one('sale-stand')), maybe('wall', one('mirror-stand'))], rows: backs(['shelf-cosmetics', 'shelf-medicine']) },
    { name: 'an old apothecary', groups: [g('blank', ...counters('counter-plain', 2, { back: ['medicine-cupboard'], end: 'till-small' }), one('till-small')), g('blank', ...run('medicine-cupboard', 4)), wall(4, 'wall-medicine'), maybe('wall', one('chairs-row')), maybe('corner', one('scales'))], rows: backs(['shelf-medicine', 'shelf-household'], { most: 2 }) },
  ],

  hardware: [
    { name: 'tools on the wall', groups: [till('wall-parts'), g('blank', row('tool-wall', 'tool-wall', 'tool-wall?'), one('tool-wall')), wall(4, 'wall-paint'), wall(4, 'wall-parts', 'wall-tools'), maybe('corner', one('ladders')), window(one('garden-tools')), maybe('blank', one('timber-rack'))], rows: backs(['shelf-tools', 'shelf-paint', 'shelf-parts']) },
    { name: 'timber and paint', groups: [till(null), g('blank', ...run('timber-rack', 3)), wall(5, 'wall-paint'), maybe('blank', row('tool-wall', 'tool-wall?')), maybe('blank', ...run('sacks-stack', 3)), maybe('corner', one('ladders')), maybe('corner', one('hand-truck'))], rows: backs(['shelf-paint', 'shelf-tools', 'shelf-parts'], { aisle: 1.3 }) },
    { name: 'a thousand drawers', groups: [g('blank', ...counters('counter-plain', 3, { back: ['wall-parts'], end: 'till-small' }), one('till-small')), wall(6, 'wall-parts', 'wall-parts', 'wall-tools'), maybe('blank', row('tool-wall', 'tool-wall?')), maybe('corner', one('ladders')), window(one('sale-bin'))], rows: backs(['shelf-parts', 'shelf-tools'], { lie: 'across' }) },
    { name: 'for house and garden', groups: [till('wall-tools'), g('blank', row('garden-tools', 'garden-tools', 'sacks-stack?'), one('garden-tools')), wall(4, 'wall-paint', 'wall-household'), maybe('blank', row('tool-wall', 'tool-wall?')), window(row('planter', 'planter?'))], rows: backs(['shelf-household', 'shelf-paint', 'shelf-tools']) },
  ],

  clothes: [
    { name: 'rails all around', groups: [g('blank', ...run('rail-wall', 4)), g('blank', ...run('rail-wall', 3)), till(null, 'blank'), window(...dummies('dummy', 'dummy-dress', 'dummy-coat')), g('corner', row('cubicle', 'cubicle'), one('cubicle')), maybe('blank', one('mirror-stand'))], rows: { units: [single('rail-round')], aisle: 1, end: 0.9 } },
    { name: 'one table and a few rails', groups: [g('middle', with_(single('table-folded'), may({ piece: 'dummy', u: 1.15, v: 0, turn: 0 }))), g('blank', ...run('rail-wall', 3)), till(null, 'corner'), window(...dummies('dummy-dress', 'dummy-dress')), maybe('corner', one('cubicle')), maybe('wall', one('mirror-stand')), maybe('blank', one('rail-straight'))] },
    { name: 'folded and stacked', groups: [g('blank', ...run('wall-folded', 5)), till('wall-folded', 'blank'), window(...dummies('dummy', 'dummy-coat', 'dummy')), maybe('corner', row('cubicle', 'cubicle?')), wall(3, 'wall-folded'), maybe('blank', ...run('rail-wall', 2))], rows: { units: [single('table-folded'), back('shelf-folded')], aisle: 1.1, end: 0.9 } },
    { name: 'coats and suits', groups: [g('blank', ...run('rail-wall', 5)), g('blank', ...counters('counter-plain', 1, { end: 'till-small' }), one('till-small')), window(...dummies('dummy-coat', 'dummy-coat')), maybe('corner', one('cubicle')), maybe('wall', one('mirror-stand')), maybe('wall', one('armchair-wing')), maybe('blank', one('hat-stand'))], rows: { units: [single('rail-straight')], aisle: 1, end: 0.9, lie: 'across' } },
    { name: 'shoes', groups: [g('blank', ...run('wall-shoes', 6)), g('blank', ...run('wall-shoes', 4)), till('wall-shoes', 'blank'), window(...dummies('dummy-dress', 'dummy')), maybe('wall', one('mirror-stand'))], rows: { units: [centred([{ piece: 'bench', u: 0, v: 0.2, turn: 0 }, { piece: 'bench', u: 0, v: -0.2, turn: 2 }]), back('shelf-shoes')], aisle: 1.1, end: 0.9 } },
    { name: 'racks close together', groups: [till(null), g('blank', ...run('rail-wall', 3)), g('blank', ...run('rail-wall', 4)), window(row('sale-bin', 'dummy?')), maybe('corner', one('cubicle')), maybe('blank', one('hat-stand'))], rows: { units: [single('rail-straight'), single('rail-straight'), single('sale-bin')], aisle: 0.85, end: 0.8, lie: 'long' } },
    { name: 'hats, bags and belts', groups: [g('blank', ...run('wall-gifts', 3)), g('wall', one('hat-stand')), till('wall-folded', 'blank'), g('blank', ...run('wall-shoes', 3)), window(...dummies('dummy-coat', 'dummy-dress')), maybe('middle', single('gift-table')), maybe('wall', one('hat-stand')), maybe('wall', one('mirror-stand'))] },
  ],

  electronics: [
    { name: 'a wall of screens', groups: [g('blank', ...run('screen-wall', 3)), till('wall-media', 'blank'), wall(4, 'wall-appliances'), maybe('blank', row('gadget-wall', 'gadget-wall', 'gadget-wall?')), maybe('blank', ...run('counter-phones', 2))], rows: { units: [single('phone-table')], aisle: 1.2, end: 1 } },
    { name: 'telephones on tables', groups: [g('blank', ...counters('counter-phones', 2, { back: ['wall-media'], end: 'till-small' }), one('till-small')), maybe('blank', row('gadget-wall', 'gadget-wall', 'gadget-wall?')), maybe('blank', one('screen-wall'))], rows: { units: [single('phone-table')], aisle: 1.4, end: 1.1, lie: 'across' } },
    { name: 'washing machines and kettles', size: [70, 1e6], groups: [till('wall-appliances'), g('blank', ...run('washer', 4)), g('blank', row('fridge', 'fridge', 'fridge?')), wall(7, 'wall-appliances', 'wall-media'), maybe('blank', one('screen-wall'))], rows: backs(['shelf-appliances', 'shelf-media']) },
    { name: 'parts and cables', groups: [g('blank', ...counters('counter-phones', 2, { back: ['wall-parts'], end: 'till-small' }), one('till-small')), wall(4, 'wall-parts', 'wall-media'), g('blank', row('gadget-wall', 'gadget-wall', 'gadget-wall?'), one('gadget-wall')), maybe('blank', ...run('counter-phones', 2))], rows: backs(['shelf-media', 'shelf-parts'], { aisle: 1 }) },
  ],

  books: [
    { name: 'shelves to the ceiling', groups: [g('blank', ...run('wall-novels', 7)), g('blank', ...run('wall-novels', 5)), till('wall-novels'), maybe('blank', ...run('wall-novels', 4)), window(row('shelf-magazines', 'shelf-magazines?')), maybe('wall', one('armchair-wing'))], rows: backs(['shelf-novels'], { aisle: 1 }) },
    { name: 'tables of new ones', groups: [g('blank', ...run('wall-novels', 6)), till(null), wall(4, 'wall-novels', 'wall-magazines'), window(one('cards-spinner')), maybe('corner', one('plant-tall'))], rows: { units: [single('book-table')], aisle: 1.2, end: 1 } },
    { name: 'somewhere to read', groups: [g('blank', ...run('wall-novels', 5)), g('glass', [{ piece: 'armchair-wing', u: -0.6, v: 0.45, turn: 0 }, { piece: 'side-table', u: 0.05, v: 0.35, turn: 0 }, may({ piece: 'armchair', u: 0.75, v: 0.45, turn: 0 }), may({ piece: 'rug-round', u: 0, v: 1.2, turn: 0 })], one('armchair')), till('wall-novels', 'blank'), wall(4, 'wall-novels'), maybe('middle', single('book-table'))], rows: backs(['shelf-novels'], { most: 2, aisle: 1.1 }) },
    { name: 'pictures and magazines', groups: [g('blank', ...run('wall-magazines', 5)), till('wall-media'), wall(4, 'wall-magazines', 'wall-kits'), window(row('shelf-magazines', 'cards-spinner?')), maybe('blank', one('wall-media'))], rows: backs(['shelf-magazines', 'shelf-novels']) },
  ],

  beauty: [
    { name: 'mirrors and pots', groups: [g('blank', ...run('wall-cosmetics', 5)), till('wall-cosmetics', 'blank'), g('wall', ...run('mirror-station', 2)), maybe('wall', one('stool-bar')), window(one('gift-table')), wall(4, 'wall-cosmetics')], rows: backs(['shelf-cosmetics']) },
    { name: 'a counter of scents', groups: [g('blank', ...counters('counter-jewels', 3, { back: ['wall-cosmetics'], end: 'till-small' }), one('till-small')), wall(4, 'wall-cosmetics'), maybe('wall', one('mirror-stand')), maybe('middle', single('gift-table')), maybe('corner', one('plant-tall'))] },
    { name: 'rows of colour', groups: [till(null), g('blank', ...run('wall-cosmetics', 6)), wall(4, 'wall-household', 'wall-cosmetics'), window(one('sale-stand')), maybe('wall', one('mirror-station'))], rows: backs(['shelf-cosmetics', 'shelf-gifts'], { lie: 'across' }) },
  ],

  sports: [
    { name: 'balls and rackets', groups: [g('blank', row('sport-wall', 'sport-wall', 'sport-wall?'), one('sport-wall')), till('wall-shoes', 'blank'), wall(4, 'wall-shoes'), window(row('ball-cage', 'dummy?')), maybe('blank', ...run('rail-wall', 2)), maybe('blank', one('weights-rack'))], rows: { units: [single('rail-straight'), single('rail-round')], aisle: 1, end: 0.9 } },
    { name: 'boards and boots', groups: [g('blank', row('boards', 'boards', 'boards?'), one('boards')), till(null, 'blank'), wall(5, 'wall-shoes'), window(...dummies('dummy-coat', 'dummy')), maybe('blank', one('sport-wall')), maybe('corner', one('cubicle'))], rows: { units: [back('shelf-shoes'), single('rail-straight')], aisle: 1.1, end: 0.9 } },
    { name: 'bicycles', groups: [g('blank', ...run('bike-rack', 4)), till('wall-parts', 'blank'), maybe('blank', one('tool-wall')), maybe('blank', one('tool-bench')), window(one('bicycle')), g('blank', one('wall-shoes'), one('shelf-shoes')), wall(3, 'wall-parts', 'wall-kits')], rows: { units: [single('bike-rack')], aisle: 1.3, end: 1, most: 2 } },
  ],

  gifts: [
    { name: 'tables of little things', groups: [g('blank', ...run('wall-gifts', 4)), till('wall-gifts', 'blank'), window(row('gift-table', 'cards-spinner?')), wall(3, 'wall-ceramics', 'wall-toys'), maybe('wall', one('cards-spinner'))], rows: { units: [single('gift-table')], aisle: 1.1, end: 0.9 } },
    { name: 'cards and paper', groups: [till(null), g('blank', ...run('wall-paper', 4)), g('wall', row('cards-spinner', 'cards-spinner', 'cards-spinner?'), one('cards-spinner')), wall(4, 'wall-gifts', 'wall-paper'), window(one('gift-table'))], rows: backs(['shelf-paper', 'shelf-gifts']) },
    { name: 'souvenirs to the roof', groups: [till('wall-toys'), wall(6, 'wall-gifts', 'wall-toys', 'wall-folded'), wall(4, 'wall-ceramics', 'wall-gifts'), window(row('cards-spinner', 'sale-bin?')), maybe('blank', one('hat-stand'))], rows: backs(['shelf-gifts', 'shelf-toys', 'shelf-snacks'], { aisle: 0.95 }) },
    { name: 'rings and watches', groups: [g('blank', ...counters('counter-jewels', 3, { back: ['cabinet'], end: 'till-small' }), one('till-small')), g('blank', ...run('counter-jewels', 3)), maybe('wall', one('armchair')), maybe('wall', one('mirror-stand')), maybe('corner', one('safe')), maybe('corner', one('plant-tall'))] },
  ],

  homeware: [
    { name: 'pots, plates and pans', groups: [g('blank', ...run('wall-ceramics', 5)), till(null), wall(4, 'wall-household', 'wall-ceramics'), window(one('gift-table')), maybe('blank', one('lamp-floor'))], rows: backs(['shelf-ceramics', 'shelf-household', 'shelf-linen']) },
    { name: 'a room to buy', groups: [g('wall', [{ piece: 'sofa-three', u: 0, v: 0.45, turn: 0 }, may({ piece: 'rug', u: 0, v: 1.6, turn: 0 }), may({ piece: 'table-coffee', u: 0, v: 1.55, turn: 0 }), may({ piece: 'lamp-floor', u: 1.35, v: 0.3, turn: 0 })], one('sofa-two')), till('wall-ceramics', 'blank'), g('blank', row('bookcase', 'cabinet', 'sideboard?')), maybe('glass', one('armchair')), wall(4, 'wall-linen', 'wall-ceramics'), maybe('blank', one('bed-double')), maybe('blank', one('wardrobe'))], rows: { units: [centred([{ piece: 'table-round', u: 0, v: 0, turn: 0 }, { piece: 'chair', u: 0, v: 0.72, turn: 2 }, { piece: 'chair', u: 0, v: -0.72, turn: 0 }]), single('table-six')], aisle: 1, end: 0.9, most: 3 } },
    { name: 'sheets and towels', groups: [g('blank', ...run('wall-linen', 6)), till(null, 'blank'), window(one('gift-table')), wall(4, 'wall-linen', 'wall-household'), maybe('blank', one('bed-double'))], rows: { units: [single('table-folded'), back('shelf-linen')], aisle: 1.1, end: 0.9 } },
  ],

  hobby: [
    { name: 'boxes to build', groups: [g('blank', ...run('wall-kits', 6)), till('wall-kits'), wall(4, 'wall-paint', 'wall-kits'), maybe('blank', ...run('counter-jewels', 2)), window(one('shelf-toys'))], rows: backs(['shelf-kits', 'shelf-toys']) },
    { name: 'cloth and thread', groups: [g('middle', single('counter-fabric')), g('blank', ...run('wall-folded', 5)), till('wall-parts', 'blank'), wall(4, 'wall-linen', 'wall-parts'), maybe('wall', one('sewing-table')), window(one('dummy-dress'))] },
    { name: 'paint and paper', groups: [till('wall-paper'), g('blank', ...run('wall-paper', 4)), g('blank', ...run('wall-paint', 3)), maybe('wall', one('easel')), window(one('easel')), wall(3, 'wall-magazines', 'wall-kits')], rows: backs(['shelf-paper', 'shelf-paint']) },
    { name: 'strings and keys', groups: [g('blank', row('piano', 'piano?')), till('wall-media', 'blank'), g('wall', row('guitar', 'guitar', 'guitar', 'guitar?'), one('guitar')), wall(3, 'wall-media', 'wall-paper'), maybe('wall', row('guitar', 'guitar', 'guitar?')), maybe('middle', single('piano'))] },
    { name: 'games and toys', groups: [till('wall-media'), g('blank', ...run('wall-toys', 6)), wall(4, 'wall-toys', 'wall-kits'), maybe('blank', row('arcade', 'arcade?')), window(row('shelf-toys', 'sale-bin?'))], rows: backs(['shelf-toys', 'shelf-kits', 'shelf-media']) },
  ],

  second_hand: [
    { name: 'a bit of everything', groups: [till('bookcase'), g('blank', one('wardrobe-old')), wall(3, 'wall-ceramics', 'wall-novels'), g('blank', ...run('rail-wall', 2)), maybe('wall', one('sofa-old')), window(row('rocking-chair', 'cards-spinner?')), maybe('blank', one('cabinet')), maybe('corner', one('guitar'))], rows: { units: [single('rail-straight'), single('book-table'), single('gift-table')], aisle: 0.95, end: 0.85 } },
    { name: 'clothes with a past', groups: [till(null, 'blank'), g('blank', ...run('rail-wall', 4)), wall(3, 'wall-shoes', 'wall-folded'), window(...dummies('dummy-coat', 'dummy-dress')), maybe('corner', one('cubicle')), maybe('blank', one('hat-stand'))], rows: { units: [single('rail-straight'), single('rail-round')], aisle: 0.9, end: 0.8 } },
    { name: 'old furniture', groups: [till(null, 'corner'), g('blank', row('dresser', 'cabinet', 'wardrobe-old?'), one('cabinet')), g('blank', row('sideboard', 'drawers-tall?')), window([{ piece: 'armchair-wing', u: 0, v: 0.45, turn: 0 }]), maybe('blank', one('shrine')), maybe('wall', one('piano')), maybe('corner', one('coat-stand'))], rows: { units: [single('table-round'), single('sofa-old'), single('table-six')], aisle: 0.85, end: 0.8 } },
  ],

  pet: [
    { name: 'fish', groups: [g('blank', ...run('aquaria', 5)), till('wall-sacks'), wall(4, 'wall-sacks'), maybe('blank', ...run('aquaria', 2))], rows: { units: [back('aquaria'), back('shelf-sacks')], aisle: 1.2, end: 1 } },
    { name: 'cages and baskets', groups: [g('blank', ...run('pet-cages', 4)), till(null), wall(5, 'wall-sacks', 'wall-toys'), window(row('pet-beds', 'pet-beds?')), maybe('blank', one('aquaria'))], rows: backs(['shelf-sacks', 'shelf-toys']) },
    { name: 'food by the sack', groups: [till('wall-sacks', 'blank'), wall(6, 'wall-sacks'), g('blank', row('pet-cages', 'aquaria?')), maybe('wall', row('pet-beds', 'pet-beds?')), maybe('blank', one('sacks-stack'))], rows: backs(['shelf-sacks'], { lie: 'across' }) },
  ],

  salon: [
    { name: 'chairs at the mirrors', groups: [g('blank', ...stations(5)), maybe('blank', ...stations(3)), till(null, 'door'), maybe('blank', ...run('wash-chair', 3)), maybe('glass', row('chair-pad', 'chair-pad', 'chair-pad?')), maybe('corner', one('salon-trolley'))] },
    { name: 'a barber', groups: [g('blank', ...stations(3)), till(null, 'corner'), window(row('barber-pole', 'chair-pad?')), maybe('wall', row('chair-dine', 'chair-dine', 'chair-dine?')), maybe('blank', one('wash-chair')), maybe('blank', one('coat-stand'))] },
    { name: 'mirrors in the middle', size: [30, 999], groups: [g('blank', ...run('wash-chair', 4)), till('wall-cosmetics'), maybe('wall', one('sofa-two')), maybe('blank', ...stations(3)), maybe('corner', one('plant-tall'))], rows: { units: [island()], aisle: 0.9, end: 0.8 } },
    { name: 'hands and feet', groups: [g('blank', ...run('wall-cosmetics', 2)), till(null), g('wall', manicure(3), manicure(2), manicure(1)), maybe('wall', manicure(2), manicure(1)), maybe('wall', one('armchair-wing')), maybe('corner', one('plant-tall'))] },
    { name: 'under the dryers', groups: [g('blank', ...run('dryer-chair', 4)), g('blank', ...stations(4), ...stations(1)), till('wall-cosmetics'), maybe('blank', ...run('wash-chair', 2)), maybe('corner', one('salon-trolley')), maybe('corner', one('coat-stand'))] },
    { name: 'massage', groups: [g('blank', [{ piece: 'massage-table', u: 0, v: 1, turn: 0 }], one('massage-table')), till(null), maybe('blank', [{ piece: 'massage-table', u: 0, v: 1, turn: 0 }]), g('wall', one('armchair')), maybe('blank', one('wall-linen')), maybe('corner', one('plant-tall')), maybe('corner', one('lamp-paper'))] },
  ],

  laundry: [
    { name: 'coins and drums', groups: [g('blank', ...run('washer-coin', 8)), g('blank', ...run('dryer-stack', 5)), maybe('blank', ...run('washer-coin', 6)), maybe('wall', one('table-folding')), window(row('chair-metal', 'chair-metal', 'chair-metal?')), maybe('corner', one('drinks-machine')), g('corner', one('till-small'))], rows: { units: [back('washer-coin')], aisle: 1.4, end: 1 } },
    { name: 'pressed and bagged', groups: [till('garment-rail'), g('blank', ...run('garment-rail', 3)), g('blank', ...run('press', 2)), maybe('blank', ...run('washer-coin', 3)), maybe('blank', one('wall-linen'))], rows: { units: [single('garment-rail')], aisle: 1.1, end: 1 } },
    { name: 'wash and wait', groups: [g('blank', ...run('washer-coin', 6)), till('wall-linen'), g('blank', ...run('dryer-stack', 4)), maybe('wall', one('chairs-row')), maybe('blank', one('garment-rail')), maybe('middle', single('table-folding')), maybe('corner', one('laundry-cart'))] },
  ],

  bank: [
    { name: 'windows at the back', groups: [g('blank', ...counters('bank-counter', 5, { back: ['filing-cabinet'], gap: 1.1 }), one('bank-counter')), g('door', ...run('cash-machine', 3)), maybe('wall', one('chairs-row')), maybe('wall', one('writing-desk')), maybe('corner', one('plant-tall')), maybe('door', one('ticket-post'))], rows: { units: [single('queue')], aisle: 1.2, end: 1, most: 2, lie: 'across' } },
    { name: 'advice at desks', groups: [g('blank', ...counters('bank-counter', 3, { back: ['filing-cabinet'], gap: 1.1 }), one('bank-counter')), g('wall', advice(), one('desk-office')), maybe('wall', advice()), maybe('wall', advice()), g('door', ...run('cash-machine', 2)), maybe('wall', one('sofa-two')), maybe('corner', one('plant-tall'))] },
    { name: 'machines only', groups: [g('blank', ...run('cash-machine', 6)), g('blank', ...counters('desk-front', 1, { gap: 0.9 }), one('bank-counter')), maybe('blank', ...run('cash-machine', 3)), maybe('wall', one('writing-desk')), maybe('corner', one('plant-tall'))] },
  ],

  gym: [
    { name: 'running to the window', groups: [g('glass', ...treads(6)), till(null, 'door'), g('blank', ...run('weights-rack', 2)), maybe('blank', ...run('weight-tower', 2)), maybe('corner', one('water-cooler'))], rows: { units: [single('bench-press'), single('weight-tower')], aisle: 0.9, end: 0.8 } },
    { name: 'iron', groups: [g('blank', ...run('weights-rack', 3)), g('blank', ...run('weight-tower', 3)), g('door', one('till-small')), maybe('wall', one('bench')), maybe('corner', one('boxing-bag'))], rows: { units: [single('bench-press')], aisle: 0.9, end: 0.8 } },
    { name: 'mats and bags', groups: [g('blank', one('weights-rack')), g('door', one('till-small')), maybe('corner', one('boxing-bag')), maybe('corner', one('boxing-bag')), maybe('wall', ...treads(3)), maybe('blank', one('wall-linen'))], rows: { units: [single('mat-gym')], aisle: 0.7, end: 0.6 } },
    { name: 'a bit of each', groups: [g('wall', ...treads(3)), g('door', one('till-small')), g('blank', ...run('weights-rack', 2)), maybe('wall', [{ piece: 'cross-trainer', u: -0.55, v: 0.82, turn: 0 }, { piece: 'cross-trainer', u: 0.55, v: 0.82, turn: 0 }]), maybe('middle', single('bench-press')), maybe('corner', one('water-cooler'))] },
  ],

  post: [
    { name: 'counters and parcels', groups: [g('blank', ...counters('post-counter', 4, { back: ['wall-cartons'], gap: 1 }), one('post-counter')), wall(3, 'wall-paper', 'wall-cartons'), maybe('wall', one('writing-desk')), maybe('door', one('ticket-post')), maybe('wall', one('chairs-row')), g('corner', one('till-small'))] },
    { name: 'letters and savings', groups: [g('blank', ...counters('post-counter', 2, { back: ['wall-files'], gap: 1, end: 'bank-counter' }), one('post-counter')), g('door', one('cash-machine')), maybe('wall', one('writing-desk')), maybe('wall', one('letter-boxes')), g('corner', one('till-small'))], rows: { units: [single('queue')], aisle: 1.2, end: 1, most: 1, lie: 'across' } },
    { name: 'a shelf for each parcel', groups: [till('wall-cartons', 'blank'), wall(6, 'wall-cartons'), g('blank', one('post-counter')), maybe('wall', one('writing-desk')), maybe('wall', one('letter-boxes'))], rows: backs(['shelf-cartons', 'shelf-paper'], { most: 2 }) },
  ],
};

/** Long rows of a supermarket, broken by ways across. */
function aisles(ids: readonly PieceId[]): NonNullable<Exclude<Pattern['rows'], readonly unknown[] | undefined>> {
  return { units: ids.map(back), sign: 'sign-aisle', aisle: 1.6, end: 1.7, front: 6.4, gap: 14 };
}
/** Mirrors with a chair before each. */
function stations(most: number): Part[][] {
  return Array.from({ length: most }, (_, less) => Array.from({ length: most - less }, (_, i): Part[] => {
    const u = (i - (most - less - 1) / 2) * 1.42;
    return [{ piece: 'mirror-station', u, v: 0.17, turn: 0 }, { piece: 'barber-chair', u, v: 1.32, turn: 2 }];
  }).flat());
}
/** The same back to back, in the open. */
function island(): Part[] {
  return [{ piece: 'mirror-station', u: 0, v: 0.18, turn: 0 }, { piece: 'mirror-station', u: 0, v: -0.18, turn: 2 }, may({ piece: 'barber-chair', u: 0, v: 1.36, turn: 2 }), may({ piece: 'barber-chair', u: 0, v: -1.36, turn: 0 })];
}
function manicure(n: number): Part[] {
  return Array.from({ length: n }, (_, i): Part[] => {
    const u = (i - (n - 1) / 2) * 1.3;
    return [{ piece: 'nail-table', u, v: 0.95, turn: 0 }, may({ piece: 'stool-round', u, v: 0.4, turn: 0 }), may({ piece: 'chair-pad', u, v: 1.5, turn: 2 })];
  }).flat();
}
/** A desk with somebody's chair behind it and two before it. */
function advice(): Part[] {
  return [{ piece: 'desk-office', u: 0, v: 1.35, turn: 2 }, may({ piece: 'chair-office', u: 0.24, v: 0.7, turn: 0 }), may({ piece: 'computer', u: 0.3, v: 1.35, turn: 2, y: 0.74 }), may({ piece: 'chair-pad', u: -0.35, v: 2, turn: 2 }), may({ piece: 'chair-pad', u: 0.35, v: 2, turn: 2 })];
}
/** Treadmills side by side, their heads to the wall. */
function treads(most: number): Part[][] {
  return Array.from({ length: most }, (_, less) => Array.from({ length: most - less }, (_, i): Part => ({ piece: 'treadmill', u: (i - (most - less - 1) / 2) * 1.05, v: 1.35, turn: 2 })));
}

const TILL: readonly PieceId[] = ['till-counter', 'till-small'];
export const SHOP_NEEDS: Partial<Record<Role, readonly (readonly PieceId[])[]>> = {
  convenience: [TILL, ['wall-snacks', 'shelf-snacks', 'shelf-cups']], grocery: [TILL, ['wall-tins', 'shelf-tins', 'fruit-stand']], pharmacy: [TILL, ['wall-medicine', 'shelf-medicine']], hardware: [TILL, ['wall-tools', 'shelf-tools']],
  clothes: [TILL, ['rail-wall', 'rail-straight', 'rail-round']], electronics: [TILL, ['wall-media', 'shelf-media']], books: [TILL, ['wall-novels', 'shelf-novels']], beauty: [TILL, ['wall-cosmetics', 'shelf-cosmetics']],
  sports: [TILL, ['wall-shoes', 'shelf-shoes']], gifts: [TILL, ['wall-gifts', 'shelf-gifts']], homeware: [TILL, ['wall-ceramics', 'shelf-ceramics']], hobby: [TILL, ['wall-kits', 'shelf-kits']],
  second_hand: [TILL, ['rail-wall', 'shelf-novels']], pet: [TILL, ['wall-sacks', 'shelf-sacks']],
  salon: [TILL, ['barber-chair', 'chair-pad']], laundry: [['washer-coin', 'dryer-stack'], TILL], bank: [['bank-counter', 'desk-front']], gym: [['treadmill', 'cross-trainer', 'weight-tower'], TILL], post: [['post-counter']],
};

/** What else is put up while there is space. It is what the shop sells. */
export const SHOP_EXTRAS: Partial<Record<Role, readonly PieceId[]>> = {
  convenience: ['wall-snacks', 'wall-cups', 'chiller', 'wall-household', 'wall-tins', 'shelf-snacks', 'freezer-ice', 'wall-magazines', 'chiller', 'shelf-drinks', 'shelf-spirits'],
  grocery: ['wall-tins', 'wall-household', 'chiller', 'fruit-stand', 'wall-drinks', 'freezer-chest', 'wall-snacks', 'chiller-open', 'greens-stand', 'crates-drinks'],
  pharmacy: ['wall-medicine', 'wall-cosmetics', 'shelf-medicine', 'wall-household', 'wall-medicine', 'sale-stand', 'shelf-cosmetics'],
  hardware: ['wall-tools', 'wall-paint', 'wall-parts', 'tool-wall', 'sacks-stack', 'garden-tools', 'ladders', 'shelf-paint', 'timber-rack', 'sale-bin'],
  clothes: ['rail-wall', 'rail-straight', 'rail-round', 'wall-folded', 'wall-shoes', 'dummy', 'table-folded', 'sale-bin', 'plant-tall', 'rail-wall'],
  electronics: ['wall-media', 'wall-appliances', 'gadget-wall', 'counter-phones', 'screen-wall', 'phone-table', 'sale-bin'],
  books: ['wall-novels', 'shelf-novels', 'wall-magazines', 'book-table', 'wall-novels', 'cards-spinner', 'armchair-wing', 'wall-paper'],
  beauty: ['wall-cosmetics', 'shelf-cosmetics', 'mirror-station', 'gift-table', 'plant-tall', 'sale-stand', 'wall-cosmetics'],
  sports: ['wall-shoes', 'rail-wall', 'ball-cage', 'boards', 'rail-straight', 'sport-wall', 'dummy', 'weights-rack'],
  gifts: ['wall-gifts', 'wall-toys', 'wall-ceramics', 'cards-spinner', 'gift-table', 'wall-paper', 'sale-bin', 'shelf-gifts'],
  homeware: ['wall-ceramics', 'wall-linen', 'wall-household', 'shelf-ceramics', 'lamp-floor', 'gift-table', 'cabinet', 'armchair', 'plant-tall'],
  hobby: ['wall-kits', 'wall-paper', 'wall-toys', 'shelf-kits', 'wall-magazines', 'counter-jewels', 'cards-spinner', 'wall-paint'],
  second_hand: ['wall-novels', 'rail-straight', 'cabinet', 'wall-ceramics', 'rocking-chair', 'book-table', 'dresser', 'guitar', 'sofa-old', 'boxes'],
  pet: ['wall-sacks', 'pet-cages', 'aquaria', 'pet-beds', 'wall-toys', 'shelf-sacks', 'sacks-stack'],
  salon: ['wall-cosmetics', 'salon-trolley', 'plant-tall', 'coat-stand', 'chair-pad', 'wash-chair', 'dryer-chair', 'shelf-magazines', 'plant'],
  laundry: ['washer-coin', 'dryer-stack', 'laundry-cart', 'garment-rail', 'wall-linen', 'chairs-row', 'drinks-machine'],
  bank: ['plant-tall', 'chairs-row', 'filing-cabinet', 'writing-desk', 'water-cooler', 'sofa-two', 'cash-machine', 'screen-info'],
  gym: ['weights-rack', 'cross-trainer', 'boxing-bag', 'bench', 'treadmill', 'weight-tower', 'water-cooler', 'exercise-bike', 'drinks-machine'],
  post: ['wall-cartons', 'writing-desk', 'chairs-row', 'wall-paper', 'plant-tall', 'letter-boxes', 'cash-machine'],
};
export const SHOP_ON_WALLS: Partial<Record<Role, readonly PieceId[]>> = {
  convenience: ['sale-sign', 'sale-sign', 'clock'], grocery: ['sale-sign', 'sale-sign', 'sale-sign'], pharmacy: ['sale-sign', 'calendar', 'clock'], hardware: ['sale-sign', 'calendar', 'clock'],
  clothes: ['picture-tall', 'sale-sign', 'poster', 'picture'], electronics: ['sale-sign', 'poster'], books: ['picture', 'clock', 'poster'], beauty: ['picture-tall', 'poster', 'mirror'], sports: ['poster', 'sale-sign', 'poster'],
  gifts: ['picture', 'photos', 'picture-tall'], homeware: ['picture', 'clock', 'picture-tall', 'mirror'], hobby: ['poster', 'picture', 'poster'], second_hand: ['picture', 'clock', 'photos', 'picture-tall', 'mirror'],
  pet: ['poster', 'sale-sign', 'calendar'], salon: ['picture-tall', 'poster', 'picture', 'clock'], laundry: ['notice', 'clock', 'calendar'], bank: ['screen-info', 'picture', 'clock'], gym: ['poster', 'clock', 'mirror', 'poster', 'screen-info'], post: ['notice', 'clock', 'sale-sign'],
};
export const SHOP_ON_TOP: Partial<Record<Role, readonly PieceId[]>> = { pharmacy: ['papers', 'bottles'], hardware: ['papers', 'radio'], hobby: ['papers', 'clothes'], bank: ['papers', 'books'], post: ['papers'], laundry: ['clothes', 'papers'], homeware: ['vase', 'dishes', 'plant-small'], second_hand: ['vase', 'radio', 'books'] };
export const SHOP_ABOUT: Partial<Record<Role, readonly PieceId[]>> = Object.fromEntries((['convenience', 'grocery', 'hardware', 'clothes', 'second_hand', 'hobby', 'gifts', 'homeware', 'pet', 'electronics'] as Trade[]).map((t) => [t, ['box', 'boxes', 'papers', 'crates-drinks', 'bags']]));
