import type { PieceId } from '../furniture.ts';
import { across, along, bed, deep, g, type Group, may, maybe, one, type Part, type Pattern, type Role, row, sitting, table, under, with_, working } from './kit.ts';

/** The rooms of homes and what a block of flats has for everybody. */

const [KITCHEN_LONG, KITCHEN, KITCHEN_SHORT, KITCHEN_LEAST] = [
  under(row('fridge', 'worktop', 'sink-unit', 'worktop', 'hob', 'worktop')),
  under(row('fridge', 'worktop', 'sink-unit', 'worktop', 'hob')),
  under(row('fridge', 'sink-unit', 'worktop', 'hob')),
  row('fridge-small', 'sink-unit', 'hob'),
];
const KITCHENETTE: Group[] = [g('blank', KITCHEN_SHORT, KITCHEN_LEAST, row('sink-unit', 'hob'))];

export const HOME_PATTERNS: Partial<Record<Role, readonly Pattern[]>> = {
  living: [
    { name: 'sofa and screen', groups: [g('blank', sitting('sofa-three', 'table-coffee', ['lamp-floor', 'plant-tall']), sitting('sofa-two', 'table-coffee', ['lamp-floor'])), g('facing', one('television')), maybe('blank', one('bookcase'))] },
    { name: 'under the glass', groups: [g('glass', sitting('sofa-three', 'table-round-low', ['side-table', 'side-table'], 'rug-round'), sitting('sofa-two', 'table-round-low', ['side-table'], 'rug-round')), g('facing', one('television')), maybe('corner', one('armchair'))] },
    { name: 'two sofas', size: [18, 99], groups: [g('wall', with_(sitting('sofa-three', 'table-coffee', ['plant-tall', null]), across('armchair', 'sofa-three', 1), across('armchair', 'sofa-three', -1))), g('facing', one('television'), one('sideboard')), maybe('wall', one('sofa-two'))] },
    { name: 'full of books', who: ['one', 'couple', 'old', 'sharers'], groups: [g('blank', row('bookcase', 'bookcase', 'bookcase?'), row('bookcase', 'bookcase-low')), g('wall', sitting('sofa-two', 'table-round-low', ['lamp-floor', null])), maybe('corner', with_(one('armchair-wing'), may({ piece: 'side-table', u: 0.65, v: 0.3, turn: 0 }))), maybe('facing', one('television-old'))] },
    { name: 'around the low table', habit: 'low', groups: [g('middle', [{ piece: 'table-heated', u: 0, v: 0, turn: 0 }, may({ piece: 'rug', u: 0, v: 0, turn: 0 }), may({ piece: 'cushion', u: 0, v: 0.78, turn: 2 }), may({ piece: 'cushion', u: 0, v: -0.78, turn: 0 }), may({ piece: 'cushion', u: 0.78, v: 0, turn: 1 }), may({ piece: 'cushion', u: -0.78, v: 0, turn: 3 })]), g('blank', one('television'), one('television-old')), maybe('wall', one('cabinet')), maybe('wall', one('drawers'))] },
    { name: 'grandmother’s room', who: ['old'], groups: [g('blank', sitting('sofa-old', 'table-coffee', ['side-table', 'lamp-floor'], 'rug')), g('facing', one('television-old')), maybe('corner', one('rocking-chair')), maybe('blank', one('cabinet')), maybe('blank', one('shrine'))] },
    { name: 'room to play', who: ['family'], groups: [g('wall', sitting('sofa-three', null, ['side-table', null], null), sitting('sofa-two', null, [null, null], null)), g('facing', one('television')), g('corner', with_(one('toy-box'), may({ piece: 'shelf-cubes', u: 0.95, v: 0.18, turn: 0 }))), maybe('middle', [{ piece: 'rug-round', u: 0, v: 0, turn: 0 }, may({ piece: 'toys', u: 0.2, v: 0.1, turn: 1 })]), maybe('wall', one('beanbag'))] },
    { name: 'music', who: ['one', 'couple', 'family', 'sharers'], groups: [g('blank', with_(one('piano'), may({ piece: 'stool', u: 0, v: 0.85, turn: 2 }))), g('wall', sitting('sofa-two', 'table-coffee', ['plant-tall', null])), maybe('corner', one('guitar')), maybe('blank', one('bookcase-low'))] },
    { name: 'sit and work', groups: [g('glass', working('desk', 'chair-office'), working('desk', 'chair')), g('blank', sitting('sofa-two', 'table-coffee', [null, 'lamp-floor']), one('sofa-two')), maybe('facing', one('television')), maybe('blank', one('bookcase'))] },
    { name: 'two armchairs', who: ['old', 'couple', 'one'], groups: [g('glass', [{ piece: 'side-table', u: 0, v: 0.35, turn: 0 }, { piece: 'armchair-wing', u: -0.68, v: 0.45, turn: 0 }, { piece: 'armchair-wing', u: 0.68, v: 0.45, turn: 0 }, may({ piece: 'rug-round', u: 0, v: 1.2, turn: 0 })]), g('facing', one('television-old'), one('television')), maybe('blank', one('sofa-old')), maybe('wall', one('sideboard'))] },
    { name: 'nothing but cushions', who: ['one', 'sharers', 'couple'], era: 'new', groups: [g('blank', one('television')), g('middle', [{ piece: 'table-round-low', u: 0, v: 0, turn: 0 }, may({ piece: 'rug-round', u: 0, v: 0, turn: 0 }), may({ piece: 'beanbag', u: 0.9, v: 0.1, turn: 1 }), may({ piece: 'beanbag', u: -0.9, v: -0.1, turn: 3 }), may({ piece: 'cushion', u: 0, v: 0.72, turn: 2 })]), maybe('wall', one('shelf-cubes')), maybe('corner', one('plant-tall'))] },
    { name: 'sofa and fish', groups: [g('blank', with_(sitting('sofa-three', 'table-coffee', [null, 'fish-tank'])), with_(sitting('sofa-two', 'table-round-low', [null, null]))), g('facing', one('television')), maybe('glass', row('plant', 'planter?', 'plant?')), maybe('corner', one('armchair'))] },
    { name: 'cushions along the walls', habit: 'low', groups: [g('wall', with_(one('seat-low'), may({ piece: 'rug', u: 0, v: 1.6, turn: 0 }), may({ piece: 'table-round-low', u: 0, v: 1.35, turn: 0 }))), maybe('blank', one('seat-low')), maybe('facing', one('television')), maybe('corner', one('pouf'))] },
  ],

  open: [
    { name: 'cushions along the walls', habit: 'low', groups: [g('wall', with_(one('seat-low'), may({ piece: 'rug', u: 0, v: 1.6, turn: 0 }), may({ piece: 'table-round-low', u: 0, v: 1.35, turn: 0 }))), maybe('blank', one('seat-low')), maybe('facing', one('television')), maybe('corner', one('pouf'))] },
    { name: 'sofa and screen', groups: [g('wall', sitting('sofa-three', 'table-coffee', ['lamp-floor', null]), sitting('sofa-two', 'table-coffee')), g('facing', one('television'))] },
    { name: 'a table for all', groups: [g('middle', table('table-six', 'chair', [2, 2, 1, 1]), table('table-four', 'chair', [2, 2, 0, 0]), table('table-round', 'chair', [1, 1, 1, 1])), g('wall', sitting('sofa-two', 'table-round-low', ['plant-tall', null])), maybe('blank', one('television'))] },
    { name: 'low living', habit: 'low', groups: [g('blank', one('television'), one('television-old')), g('middle', [{ piece: 'table-heated', u: 0, v: 0, turn: 0 }, may({ piece: 'rug', u: 0, v: 0, turn: 0 }), may({ piece: 'cushion', u: 0, v: 0.78, turn: 2 }), may({ piece: 'cushion', u: 0.78, v: 0, turn: 1 }), may({ piece: 'cushion', u: -0.78, v: 0, turn: 3 })])] },
    { name: 'corner sofa', groups: [g('corner', [{ piece: 'sofa-three', u: 0, v: 0.45, turn: 0 }, may({ piece: 'ottoman', u: 0.65, v: 1.25, turn: 0 }), may({ piece: 'table-coffee', u: -0.25, v: 1.5, turn: 0 }), may({ piece: 'rug', u: 0, v: 1.7, turn: 0 })], sitting('sofa-two', 'table-coffee')), g('facing', one('television')), maybe('blank', one('bookcase'))] },
    { name: 'eat by the light', groups: [g('glass', table('table-four', 'chair-soft', [2, 0, 1, 1]), table('table-small', 'chair', [0, 0, 1, 1])), g('blank', sitting('sofa-two', 'table-coffee', ['lamp-floor', null]), one('sofa-two')), maybe('facing', one('television')), maybe('blank', one('sideboard'))] },
    { name: 'old and full', who: ['old', 'family'], groups: [g('wall', sitting('sofa-old', 'table-coffee', [null, 'side-table'])), g('facing', one('television-old')), maybe('blank', one('cabinet')), maybe('wall', table('table-round', 'chair', [1, 0, 1, 1], 0.05))] },
  ],

  studio: [
    { name: 'bed and desk', groups: [g('corner', along('bed-single'), along('bed-iron')), g('glass', working('desk', 'chair-office'), working('desk', 'chair')), maybe('blank', one('wardrobe')), maybe('wall', one('television'))] },
    { name: 'large bed', groups: [g('blank', bed('bed-double', 'bedside', null), along('bed-low')), maybe('blank', one('wardrobe'), one('drawers')), maybe('glass', table('table-small', 'chair', [0, 0, 1, 1])), maybe('facing', one('television'))] },
    { name: 'on the floor', who: ['one', 'couple', 'sharers'], habit: 'mats', groups: [g('corner', along('futon'), one('futon')), g('middle', [{ piece: 'table-round-low', u: 0, v: 0, turn: 0 }, may({ piece: 'cushion', u: 0, v: 0.72, turn: 2 }), may({ piece: 'cushion', u: 0.72, v: 0, turn: 1 })], one('table-round-low')), maybe('blank', one('drawers')), maybe('wall', one('television-old')), maybe('wall', one('bookcase-low'))] },
    { name: 'sofa and bed', size: [20, 99], groups: [g('corner', along('bed-single')), g('wall', sitting('sofa-two', 'table-coffee', ['lamp-floor', null])), maybe('facing', one('television')), maybe('blank', one('wardrobe'))] },
    { name: 'work comes first', who: ['one', 'sharers'], groups: [g('blank', working('desk-wide', 'chair-office')), g('corner', along('bed-iron'), along('bed-single')), maybe('blank', row('bookcase', 'bookcase?')), maybe('wall', one('easel'), one('exercise-bike'))] },
    { name: 'long lived in', who: ['old', 'one', 'couple'], groups: [g('corner', along('bed-iron'), along('bed-single')), g('blank', one('wardrobe-old')), maybe('glass', [{ piece: 'armchair-wing', u: 0, v: 0.42, turn: 0 }, may({ piece: 'side-table', u: 0.62, v: 0.3, turn: 0 })]), maybe('wall', one('television-old')), maybe('wall', table('table-small', 'chair', [0, 0, 1, 1]))] },
  ],
  bedsit: [],

  bedroom: [
    { name: 'between two lamps', groups: [g('blank', bed('bed-double'), bed('bed-double', 'bedside', null), one('bed-single')), g('wall', one('wardrobe-wide'), one('wardrobe')), maybe('wall', one('drawers'))] },
    { name: 'head to the glass', groups: [g('glass', bed('bed-low', 'side-table'), bed('bed-single', 'bedside', null)), g('blank', row('wardrobe', 'wardrobe?')), maybe('wall', one('dresser'))] },
    { name: 'in the corner', groups: [g('corner', along('bed-double'), along('bed-single')), g('blank', one('wardrobe')), maybe('glass', working('desk', 'chair', 'lamp-table')), maybe('wall', one('bookcase-low'))] },
    { name: 'single and tidy', who: ['one', 'sharers', 'old'], groups: [g('corner', bed('bed-single', 'bedside', null), along('bed-single')), g('blank', one('wardrobe')), maybe('wall', one('armchair')), maybe('wall', one('drawers-tall'))] },
    { name: 'iron bed', groups: [g('corner', bed('bed-iron', null, 'side-table'), along('bed-iron')), g('blank', one('wardrobe-old')), maybe('wall', one('dresser')), maybe('wall', one('rocking-chair'))] },
    { name: 'bed and desk', who: ['one', 'sharers', 'couple'], groups: [g('corner', along('bed-single'), along('bed-iron')), g('glass', working('desk', 'chair-office'), working('desk', 'chair')), maybe('blank', row('wardrobe', 'bookcase?')), maybe('wall', one('guitar'))] },
    { name: 'futon', habit: 'mats', groups: [g('blank', one('futon'), along('futon')), g('blank', row('drawers', 'drawers?')), maybe('wall', one('lamp-paper')), maybe('corner', one('clothes-horse'))] },
    { name: 'dressing up', who: ['couple', 'one', 'family'], groups: [g('blank', bed('bed-double', 'side-table')), g('wall', with_(one('dresser'), may({ piece: 'stool', u: 0, v: 0.65, turn: 2 }))), g('blank', row('wardrobe-wide', 'drawers-tall?'), one('wardrobe'))] },
    { name: 'with a baby', who: ['family'], groups: [g('blank', bed('bed-double'), bed('bed-double', 'bedside', null)), g('wall', one('cot')), maybe('blank', one('wardrobe')), maybe('wall', one('rocking-chair'))] },
    { name: 'two old beds', who: ['old'], groups: [g('blank', [{ piece: 'bed-single', u: -0.72, v: 1, turn: 0 }, { piece: 'bed-single', u: 0.72, v: 1, turn: 0 }, may({ piece: 'bedside', u: 0, v: 0.2, turn: 0 })], one('bed-single')), g('blank', one('wardrobe-old')), maybe('wall', one('sewing-table'))] },
    { name: 'reader', groups: [g('blank', bed('bed-low', 'book-pile', 'lamp-floor'), along('bed-single')), g('blank', row('bookcase', 'bookcase?')), maybe('wall', one('wardrobe')), maybe('glass', one('armchair'))] },
    { name: 'keeps fit', who: ['one', 'couple', 'sharers'], era: 'new', groups: [g('corner', bed('bed-low', 'side-table', null), along('bed-low')), g('wall', one('exercise-bike')), maybe('blank', one('wardrobe-wide'), one('wardrobe'))] },
  ],
  child: [
    { name: 'bunk bed', groups: [g('corner', along('bed-bunk')), maybe('wall', row('toy-box', 'shelf-cubes?')), maybe('glass', working('desk', 'chair', 'books')), maybe('middle', [{ piece: 'rug-round', u: 0, v: 0, turn: 0 }, may({ piece: 'toys', u: 0.1, v: -0.1, turn: 0 })])] },
    { name: 'homework', groups: [g('corner', along('bed-single'), bed('bed-single', 'bedside', null)), g('glass', working('desk', 'chair-office', 'computer'), working('desk', 'chair', 'books')), maybe('blank', one('wardrobe')), maybe('wall', one('bookcase-low'))] },
    { name: 'floor of toys', groups: [g('corner', along('bed-single')), g('wall', row('shelf-cubes', 'toy-box?')), maybe('middle', [{ piece: 'rug', u: 0, v: 0, turn: 0 }, may({ piece: 'toys', u: 0.4, v: 0.2, turn: 0 }), may({ piece: 'toys', u: -0.5, v: -0.2, turn: 1 })]), maybe('blank', one('drawers'))] },
    { name: 'very small', groups: [g('corner', along('cot'), one('cot')), g('wall', one('drawers')), maybe('wall', one('armchair'), one('rocking-chair')), maybe('wall', one('toy-box')), maybe('middle', [{ piece: 'rug-round', u: 0, v: 0, turn: 0 }])] },
    { name: 'nearly grown', groups: [g('corner', along('bed-low'), along('bed-single')), g('wall', working('desk-wide', 'chair-office'), working('desk', 'chair-office')), maybe('wall', one('guitar')), maybe('corner', one('beanbag')), maybe('blank', one('wardrobe'))] },
  ],

  kitchen: [
    { name: 'one long run', groups: [g('blank', KITCHEN_LONG, KITCHEN, KITCHEN_SHORT), maybe('wall', table('table-small', 'chair', [0, 0, 1, 1]))] },
    { name: 'around the corner', groups: [g('corner', under(row('worktop', 'sink-unit', 'worktop')), under(row('sink-unit', 'worktop'))), g('corner', under(row('fridge', 'worktop?', 'hob')), row('fridge', 'hob'))] },
    { name: 'on both sides', groups: [g('blank', under(row('worktop', 'sink-unit', 'worktop')), under(row('sink-unit', 'worktop'))), g('facing', under(row('fridge', 'worktop', 'hob')), under(row('fridge', 'hob')))] },
    { name: 'table in the middle', size: [9, 99], groups: [g('blank', KITCHEN, KITCHEN_SHORT), g('middle', table('table-four', 'chair', [2, 2, 0, 0]), table('table-round', 'chair', [1, 1, 1, 1]), table('table-small', 'chair', [1, 1, 0, 0]))] },
    { name: 'old stove', era: 'old', groups: [g('blank', under(row('sink-unit', 'worktop', 'gas-stove')), row('sink-unit', 'gas-stove')), g('wall', one('fridge'), one('fridge-small')), g('blank', one('cabinet')), maybe('wall', table('table-small', 'stool', [0, 0, 1, 1]))] },
    { name: 'sink at the glass', groups: [g('glass', row('worktop?', 'sink-unit', 'worktop?')), g('blank', under(row('fridge', 'hob', 'worktop?'))), maybe('wall', one('trolley'))] },
    { name: 'with an island', size: [13, 99], groups: [g('blank', KITCHEN_LONG, KITCHEN), g('middle', [{ piece: 'island', u: 0, v: 0, turn: 0 }, may({ piece: 'stool', u: -0.35, v: 0.56, turn: 2 }), may({ piece: 'stool', u: 0.35, v: 0.56, turn: 2 })])] },
    { name: 'washes and cooks', groups: [g('blank', under(row('fridge', 'sink-unit', 'washer', 'hob')), under(row('washer', 'sink-unit', 'hob'))), maybe('wall', one('fridge-small')), maybe('wall', one('trolley'), one('shelf-metal'))] },
    { name: 'bits and pieces', who: ['one', 'sharers', 'old'], groups: [g('wall', row('sink-unit', 'trolley?')), g('wall', one('gas-stove')), g('wall', one('fridge-small')), maybe('wall', one('shelf-metal')), maybe('wall', table('table-small', 'stool', [0, 0, 1, 1]))] },
  ],

  bath: [
    { name: 'tub along the wall', groups: [g('corner', along('bath').map((p) => ({ ...p, turn: 0 as const, v: deep('bath') / 2 })), one('shower')), g('wall', one('basin-cabinet'), one('basin')), g('wall', one('toilet')), maybe('wall', one('laundry-basket'))] },
    { name: 'shower in the corner', groups: [g('corner', one('shower')), g('wall', one('toilet')), g('wall', one('basin'), one('basin-small')), maybe('wall', one('laundry-basket'))] },
    { name: 'side by side', groups: [g('blank', row('basin', 'toilet')), g('corner', one('shower'), one('bath'))] },
    { name: 'with the washing', groups: [g('corner', one('shower')), g('blank', row('basin-cabinet', 'washer'), row('basin', 'washer')), g('wall', one('toilet'))] },
    { name: 'old tub', era: 'old', groups: [g('blank', one('bath')), g('wall', one('basin')), g('wall', one('toilet')), maybe('wall', one('stool')), maybe('blank', one('heater'))] },
    { name: 'tub and shower', size: [6.5, 99], groups: [g('corner', one('bath')), g('corner', one('shower')), g('wall', one('basin-cabinet')), g('wall', one('toilet')), maybe('wall', one('shelf-metal'))] },
    { name: 'shower across from the door', groups: [g('across', one('shower')), g('blank', row('toilet', 'basin'), one('toilet')), maybe('wall', one('basin-cabinet'), one('basin-small')), maybe('corner', one('drawers-tall'))] },
    { name: 'wide basin', size: [4.5, 99], groups: [g('blank', row('basin-cabinet', 'drawers-tall?'), one('basin-cabinet')), g('corner', one('bath'), one('shower')), g('wall', one('toilet')), maybe('wall', one('side-table'))] },
    { name: 'a washer beside the tub', size: [5, 99], groups: [g('blank', row('bath', 'washer'), row('shower', 'washer')), g('wall', one('toilet')), g('wall', one('basin'), one('basin-small'))] },
    { name: 'little of all', groups: [g('wall', one('toilet')), g('wall', one('basin-small'), one('basin')), maybe('corner', one('shower'))] },
  ],
  wc: [
    { name: 'toilet and basin', groups: [g('wall', one('toilet')), maybe('wall', one('basin-small')), maybe('wall', one('bin-paper'))] },
    { name: 'side by side', groups: [g('wall', row('toilet', 'basin'), row('basin', 'toilet'), one('toilet')), maybe('wall', one('basin-small'))] },
  ],

  dining: [
    { name: 'six chairs', size: [9, 99], groups: [g('middle', table('table-six', 'chair', [2, 2, 1, 1]), table('table-four', 'chair', [2, 2, 0, 0])), maybe('blank', one('sideboard')), maybe('wall', one('cabinet'))] },
    { name: 'round table', groups: [g('middle', table('table-round', 'chair-soft', [1, 1, 1, 1]), table('table-small', 'chair', [1, 1, 0, 0])), maybe('blank', one('cabinet')), maybe('corner', one('plant-tall'))] },
    { name: 'against the wall', groups: [g('wall', table('table-four', 'chair', [2, 0, 1, 1]), table('table-small', 'chair', [0, 0, 1, 1])), maybe('blank', one('sideboard')), maybe('blank', one('shelf-cubes'))] },
    { name: 'bench and stools', groups: [g('wall', [{ piece: 'bench', u: 0, v: 0.18, turn: 0 }, { piece: 'table-four', u: 0, v: 0.76, turn: 0 }, may({ piece: 'stool', u: -0.3, v: 1.34, turn: 2 }), may({ piece: 'stool', u: 0.3, v: 1.34, turn: 2 })]), maybe('blank', one('drawers'))] },
  ],
  study: [
    { name: 'desk and books', groups: [g('glass', working('desk-wide', 'chair-office'), working('desk', 'chair-office')), maybe('blank', row('bookcase', 'bookcase', 'bookcase?'), one('bookcase')), maybe('corner', one('armchair'))] },
    { name: 'back to the wall', groups: [g('blank', working('desk', 'chair-office')), maybe('wall', row('bookcase-low', 'bookcase-low?')), maybe('wall', one('sofa-two')), maybe('corner', one('plant-tall'))] },
    { name: 'sewing', who: ['old', 'family', 'couple'], groups: [g('glass', with_(one('sewing-table'), may({ piece: 'chair', u: 0, v: 0.72, turn: 2 }))), maybe('blank', one('drawers')), maybe('wall', one('ironing-board')), maybe('blank', one('cabinet'))] },
    { name: 'paints', who: ['one', 'couple', 'sharers'], groups: [g('glass', one('easel')), g('wall', working('desk', 'stool', 'papers')), maybe('wall', one('shelf-metal')), maybe('wall', one('book-pile'))] },
    { name: 'spare room', groups: [g('corner', along('bed-iron'), along('bed-single'), one('sofa-two')), maybe('wall', working('desk', 'chair', 'papers')), maybe('blank', one('boxes')), maybe('wall', one('exercise-bike'))] },
  ],
  utility: [
    { name: 'washing', groups: [g('blank', row('washer', 'worktop', 'laundry-basket?'), one('washer')), maybe('wall', one('ironing-board')), maybe('wall', one('shelf-metal'))] },
    { name: 'tower', groups: [g('blank', row('washer-tower', 'shelf-metal?')), maybe('wall', one('clothes-horse')), maybe('wall', one('mop'))] },
    { name: 'everything', groups: [g('wall', one('washer')), g('wall', one('shelf-metal')), maybe('wall', one('boxes')), maybe('wall', one('bicycle')), maybe('wall', one('vacuum'))] },
  ],
  closet: [
    { name: 'shelves', groups: [g('blank', one('shelf-metal'), one('boxes'), one('box')), maybe('blank', one('vacuum')), maybe('blank', one('boxes'))] },
    { name: 'boxes', groups: [g('blank', row('boxes', 'box?'), one('box')), maybe('blank', one('mop')), maybe('blank', one('bags'))] },
    { name: 'coats', groups: [g('blank', one('wardrobe'), one('coat-hooks'), one('box')), maybe('blank', one('shoe-rack')), maybe('blank', one('vacuum'))] },
  ],

  entry: [
    { name: 'shoes and coats', groups: [maybe('door', one('shoe-rack')), maybe('blank', one('coat-hooks')), maybe('blank', one('umbrella-stand'))] },
    { name: 'tall cabinet', groups: [maybe('door', one('shoe-cabinet')), maybe('blank', one('coat-stand')), maybe('blank', one('plant'))] },
    { name: 'a place for keys', groups: [maybe('blank', one('console')), maybe('door', one('umbrella-stand')), maybe('blank', one('coat-hooks')), maybe('blank', one('bicycle'))] },
    { name: 'bench', groups: [maybe('blank', one('bench')), maybe('door', one('shoe-rack')), maybe('blank', one('coat-stand'))] },
    { name: 'too much of it', who: ['family', 'sharers'], groups: [maybe('door', one('shoe-rack')), maybe('blank', one('shoe-rack')), maybe('blank', one('bicycle')), maybe('blank', one('parcels')), maybe('blank', one('coat-hooks'))] },
  ],
  landing: [
    { name: 'books', groups: [maybe('blank', one('bookcase-low')), maybe('blank', one('plant'))] },
    { name: 'console', groups: [maybe('blank', one('console')), maybe('blank', one('coat-hooks')), maybe('glass', one('plant-tall'))] },
    { name: 'linen', groups: [maybe('blank', one('drawers')), maybe('blank', one('laundry-basket')), maybe('blank', one('vacuum'))] },
    { name: 'armchair', groups: [maybe('glass', one('armchair')), maybe('blank', one('bookcase')), maybe('blank', one('umbrella-stand'))] },
  ],
  balcony: [
    { name: 'washing', groups: [maybe('wall', one('clothes-horse')), maybe('wall', one('washer')), maybe('corner', one('plant'))] },
    { name: 'garden', groups: [maybe('wall', row('planter', 'planter?')), maybe('corner', one('plant-tall')), maybe('wall', one('planter')), maybe('corner', one('stool'))] },
    { name: 'a seat outside', groups: [maybe('wall', one('deck-chair'), one('chair')), maybe('wall', one('side-table')), maybe('corner', one('plant'))] },
    { name: 'no room elsewhere', groups: [maybe('wall', one('bicycle')), maybe('corner', one('boxes')), maybe('wall', one('mop'))] },
    { name: 'two stools', groups: [maybe('wall', [{ piece: 'table-round-low', u: 0, v: 0.38, turn: 0 }, may({ piece: 'stool', u: -0.62, v: 0.35, turn: 0 }), may({ piece: 'stool', u: 0.62, v: 0.35, turn: 0 })]), maybe('corner', one('planter'))] },
  ],
  cellar: [
    { name: 'boiler and shelves', groups: [g('blank', one('boiler')), g('blank', row('shelf-metal', 'shelf-metal', 'shelf-metal?'), one('shelf-metal')), maybe('blank', one('tool-bench')), maybe('corner', one('boxes')), maybe('blank', one('bicycle'))] },
    { name: 'workshop', groups: [g('blank', one('tool-bench')), g('blank', one('boiler')), maybe('blank', row('shelf-metal', 'boxes?', 'box?')), maybe('blank', one('washer')), maybe('corner', one('boxes'))] },
  ],

  corridor: [
    { name: 'kept clear', groups: [maybe('blank', one('extinguisher'))] },
    { name: 'plants', groups: [maybe('blank', one('extinguisher')), maybe('blank', one('plant')), maybe('blank', one('plant-tall'))] },
    { name: 'parcels', groups: [maybe('blank', one('parcels')), maybe('blank', one('extinguisher')), maybe('blank', one('umbrella-stand'))] },
    { name: 'bicycles', groups: [maybe('blank', one('bicycle')), maybe('blank', one('shoe-rack')), maybe('blank', one('extinguisher'))] },
  ],
  lobby: [
    { name: 'letters', groups: [g('blank', row('letter-boxes', 'letter-boxes', 'letter-boxes?'), row('letter-boxes', 'letter-boxes'), one('letter-boxes')), maybe('blank', one('notice')), maybe('corner', one('plant-tall')), maybe('blank', one('bench'))] },
    { name: 'letters and seats', groups: [g('blank', row('letter-boxes', 'letter-boxes'), one('letter-boxes')), maybe('blank', row('armchair', 'side-table', 'armchair')), maybe('blank', one('notice')), maybe('corner', one('plant-tall')), maybe('corner', one('extinguisher'))] },
    { name: 'letters and bicycles', groups: [g('blank', row('letter-boxes', 'letter-boxes', 'letter-boxes?'), one('letter-boxes')), maybe('blank', one('bicycle')), maybe('blank', one('bicycle')), maybe('blank', one('notice')), maybe('corner', one('bin-kitchen'))] },
  ],
  store: [
    { name: 'shelves', groups: [maybe('blank', row('shelf-metal', 'shelf-metal', 'shelf-metal?')), maybe('blank', one('shelf-metal')), maybe('corner', one('boxes')), maybe('blank', one('mop')), maybe('corner', one('box'))] },
    { name: 'forgotten things', groups: [maybe('corner', one('boxes')), maybe('blank', one('bicycle')), maybe('blank', one('wardrobe-old')), maybe('blank', one('boxes')), maybe('corner', one('book-pile'))] },
    { name: 'cleaning', groups: [maybe('blank', one('mop')), maybe('blank', one('shelf-metal')), maybe('blank', one('vacuum')), maybe('corner', one('boxes'))] },
  ],
};

/** What cooks in a room that is not only a kitchen: these are put in before anything else. */
export const KITCHENS_IN: readonly Pattern[] = [
  { name: 'short run', groups: KITCHENETTE },
  { name: 'long run', size: [24, 999], groups: [g('blank', KITCHEN_LONG, KITCHEN, KITCHEN_SHORT, KITCHEN_LEAST)] },
  { name: 'with a counter', size: [30, 999], groups: [g('blank', KITCHEN, KITCHEN_SHORT, KITCHEN_LEAST), maybe('middle', [{ piece: 'island', u: 0, v: 0, turn: 0 }, may({ piece: 'stool', u: -0.35, v: 0.56, turn: 2 }), may({ piece: 'stool', u: 0.35, v: 0.56, turn: 2 })])] },
  { name: 'around the corner', groups: [g('corner', under(row('sink-unit', 'worktop', 'hob')), row('sink-unit', 'hob')), g('wall', one('fridge'), one('fridge-small'))] },
];

const READING = [one('armchair-wing'), one('armchair')].map((c): Part[] => [...c, may({ piece: 'side-table', u: 0.66, v: 0.3, turn: 0 }), may({ piece: 'lamp-floor', u: -0.64, v: 0.25, turn: 0 }), may({ piece: 'rug-round', u: 0.1, v: 1.25, turn: 0 })]);
const EATING = [table('table-six', 'chair', [2, 2, 1, 1]), table('table-four', 'chair-soft', [2, 2, 0, 0]), table('table-round', 'chair', [1, 1, 1, 1])];
/** Freestanding: a sofa with its back to the room. */
const ISLAND = [sitting('sofa-three', 'table-coffee', ['side-table', null], 'rug'), sitting('sofa-two', 'table-round-low', [], 'rug-round')];
/** Shelves back to back, so many in a row. */
const RACKS = (n: number): Part[] => Array.from({ length: n }, (_, i): Part[] => [{ piece: 'shelf-metal', u: (i - (n - 1) / 2) * 0.91, v: 0.21, turn: 0 }, { piece: 'shelf-metal', u: (i - (n - 1) / 2) * 0.91, v: -0.21, turn: 2 }]).flat();
const PLAYING: Part[] = [{ piece: 'rug', u: 0, v: 0, turn: 0 }, may({ piece: 'toys', u: 0.4, v: 0.2, turn: 0 }), may({ piece: 'beanbag', u: -0.55, v: -0.1, turn: 2 })];

/** A second part of a room that is too large for one: a large room gets some of these after its pattern. */
export const HOME_ZONES: Partial<Record<Role, readonly Pattern[]>> = {
  living: [
    { name: 'a table', groups: [g('middle', ...EATING)] },
    { name: 'a chair to read in', groups: [g('corner', ...READING)] },
    { name: 'a place to play', who: ['family'], groups: [g('middle', PLAYING), maybe('wall', one('toy-box'))] },
    { name: 'a desk', groups: [g('glass', working('desk-wide', 'chair-office'), working('desk', 'chair'))] },
    { name: 'a piano', groups: [g('blank', with_(one('piano'), may({ piece: 'stool', u: 0, v: 0.85, turn: 2 })))] },
    { name: 'a second sofa', size: [32, 999], groups: [g('middle', ...ISLAND)] },
  ],
  open: [
    { name: 'a table', groups: [g('middle', ...EATING)] },
    { name: 'a table at the glass', groups: [g('glass', table('table-four', 'chair', [2, 0, 1, 1]), table('table-small', 'chair', [0, 0, 1, 1]))] },
    { name: 'a chair to read in', groups: [g('corner', ...READING)] },
    { name: 'a place to play', who: ['family'], groups: [g('middle', PLAYING), maybe('wall', one('toy-box'))] },
    { name: 'a desk', groups: [g('blank', working('desk', 'chair-office'))] },
    { name: 'a second sofa', size: [36, 999], groups: [g('middle', ...ISLAND)] },
  ],
  studio: [
    { name: 'a table', groups: [g('middle', table('table-round', 'chair', [1, 1, 1, 1]), table('table-small', 'chair', [1, 1, 0, 0]))] },
    { name: 'a sofa in the room', groups: [g('middle', ...ISLAND)] },
    { name: 'a chair to read in', groups: [g('corner', ...READING)] },
    { name: 'a desk', groups: [g('glass', working('desk', 'chair-office'))] },
  ],
  bedroom: [
    { name: 'a chair to read in', groups: [g('corner', ...READING)] },
    { name: 'a rug', groups: [g('middle', [{ piece: 'rug', u: 0, v: 0, turn: 0 }], [{ piece: 'rug-round', u: 0, v: 0, turn: 0 }])] },
    { name: 'a table', groups: [g('glass', table('table-small', 'chair-soft', [0, 0, 1, 1]))] },
    { name: 'a place to dress', groups: [g('wall', with_(one('dresser'), may({ piece: 'ottoman', u: 0, v: 0.75, turn: 2 })))] },
    { name: 'a desk', groups: [g('glass', working('desk', 'chair'))] },
    { name: 'a sofa', groups: [g('wall', sitting('sofa-two', 'table-round-low', [], 'rug-round'))] },
  ],
  child: [
    { name: 'a place to play', groups: [g('middle', PLAYING)] },
    { name: 'a desk', groups: [g('glass', working('desk', 'chair', 'books'))] },
    { name: 'a second bed', groups: [g('corner', along('bed-single'))] },
  ],
  dining: [
    { name: 'a chair to read in', groups: [g('corner', ...READING)] },
    { name: 'a bench', groups: [g('glass', one('bench'))] },
  ],
  store: [{ name: 'racks', groups: [g('middle', RACKS(4), RACKS(3), RACKS(2))] }],
  study: [
    { name: 'a sofa', groups: [g('wall', sitting('sofa-two', 'table-coffee'))] },
    { name: 'a table', groups: [g('middle', table('table-round', 'chair', [1, 1, 0, 0]))] },
  ],
};

/** What a room must have, whatever becomes of its pattern: the first of each list that finds a place. */
export const HOME_NEEDS: Partial<Record<Role, readonly (readonly PieceId[])[]>> = {
  bedroom: [['bed-double', 'bed-single', 'futon', 'cot']],
  child: [['bed-single', 'cot']],
  studio: [['sink-unit', 'sink-small'], ['hob', 'gas-stove'], ['fridge', 'fridge-small'], ['bed-single', 'futon']],
  bedsit: [['bed-single', 'futon']],
  kitchen: [['sink-unit', 'sink-small'], ['hob', 'gas-stove'], ['fridge', 'fridge-small']],
  open: [['sink-unit', 'sink-small'], ['hob', 'gas-stove'], ['fridge', 'fridge-small']],
  bath: [['toilet'], ['basin', 'basin-small']],
  wc: [['toilet']],
  living: [['sofa-two', 'armchair', 'chair']],
  dining: [['table-small']],
  study: [['desk', 'chair']],
  utility: [['washer', 'box']],
  closet: [['box']],
  cellar: [['boiler'], ['shelf-metal']],
};

/** The same as one tight row, for rooms so small that one after the other would not find a place. */
export const HOME_TIGHT: Partial<Record<Role, readonly (readonly Part[])[]>> = {
  kitchen: [row('fridge-small', 'sink-small', 'hob'), row('sink-small', 'hob', 'fridge-small'), row('sink-small', 'hob')],
  open: [row('fridge-small', 'sink-small', 'hob')],
  studio: [row('fridge-small', 'sink-small', 'hob')],
  bath: [row('toilet', 'basin'), row('basin-small', 'toilet')],
};

/** What else finds its way into a room that has space left, by its role: some of these, in an order of luck. */
export const HOME_EXTRAS: Partial<Record<Role, readonly PieceId[]>> = {
  living: ['bookcase', 'plant-tall', 'armchair', 'cabinet', 'sideboard', 'lamp-floor', 'shelf-cubes', 'plant', 'desk', 'bookcase-low', 'fan', 'beanbag', 'radiator', 'fish-tank'],
  open: ['bookcase', 'plant-tall', 'sideboard', 'armchair', 'cabinet', 'lamp-floor', 'table-four', 'shelf-cubes', 'bin-kitchen', 'plant', 'desk', 'radiator', 'trolley'],
  studio: ['bookcase', 'plant', 'drawers', 'coat-stand', 'lamp-floor', 'bookcase-low', 'armchair', 'bin-kitchen', 'clothes-horse', 'fan', 'shelf-cubes'],
  bedsit: ['bookcase', 'plant', 'drawers', 'lamp-floor', 'armchair', 'fan', 'television-old'],
  bedroom: ['drawers', 'bookcase', 'armchair', 'plant', 'lamp-floor', 'laundry-basket', 'chair', 'drawers-tall', 'bookcase-low', 'radiator', 'coat-stand', 'plant-tall', 'desk'],
  child: ['toy-box', 'bookcase-low', 'shelf-cubes', 'drawers', 'beanbag', 'plant', 'wardrobe'],
  kitchen: ['trolley', 'bin-kitchen', 'shelf-metal', 'plant', 'cabinet', 'table-small', 'stool', 'broom', 'bucket', 'fan', 'bins-sorted'],
  bath: ['laundry-basket', 'shelf-metal', 'stool', 'plant', 'bin-paper', 'brush-toilet', 'bucket', 'toiletries', 'stool-bath', 'rolls', 'mop', 'clothes-horse', 'drawers-tall'],
  dining: ['plant-tall', 'cabinet', 'sideboard', 'lamp-floor', 'drawers', 'radiator', 'bookcase-low'],
  study: ['bookcase', 'plant', 'lamp-floor', 'drawers', 'boxes', 'bin-paper', 'book-pile', 'armchair', 'radiator'],
  utility: ['shelf-metal', 'boxes', 'mop', 'laundry-basket', 'vacuum', 'box'],
  cellar: ['shelf-metal', 'boxes', 'bicycle', 'box', 'wardrobe-old', 'washer', 'book-pile', 'sofa-old', 'shelf-metal', 'boxes'],
  landing: ['plant', 'bookcase-low', 'radiator', 'drawers', 'armchair'],
  entry: ['plant', 'radiator', 'umbrella-stand'],
  store: ['shelf-metal', 'boxes', 'box', 'shelf-metal', 'boxes', 'bicycle'],
  lobby: ['bench', 'plant-tall', 'plant', 'bin-kitchen'],
};

/** Pictures and the like, over what stands at a wall or on a bare one. */
export const HOME_ON_WALLS: Partial<Record<Role, readonly PieceId[]>> = {
  living: ['picture', 'photos', 'picture-tall', 'clock', 'air-con', 'calendar', 'picture'],
  open: ['picture', 'photos', 'clock', 'picture-tall', 'air-con', 'calendar'],
  studio: ['poster', 'picture', 'clock', 'air-con', 'calendar', 'picture-tall'],
  bedsit: ['poster', 'picture', 'picture-tall', 'clock'],
  bedroom: ['picture', 'picture-tall', 'photos', 'poster', 'air-con'],
  child: ['poster', 'poster', 'picture', 'clock', 'picture-tall'],
  kitchen: ['clock', 'calendar', 'picture-tall'],
  dining: ['picture', 'photos', 'clock', 'picture-tall'],
  study: ['picture', 'calendar', 'clock', 'poster', 'photos'],
  landing: ['picture', 'picture-tall', 'photos'],
  entry: ['picture-tall', 'picture', 'calendar'],
};

/** What lies on tables, worktops and low cupboards. */
export const HOME_ON_TOP: Partial<Record<Role, readonly PieceId[]>> = {
  living: ['plant-small', 'books', 'vase', 'papers', 'radio', 'lamp-table', 'fruit', 'dishes'],
  open: ['kettle', 'plant-small', 'books', 'vase', 'fruit', 'papers', 'dishes', 'bottles'],
  studio: ['books', 'plant-small', 'papers', 'radio', 'dishes', 'bottles', 'lamp-table'],
  bedsit: ['books', 'plant-small', 'papers', 'radio', 'lamp-table'],
  bedroom: ['lamp-table', 'books', 'plant-small', 'vase', 'radio', 'papers'],
  child: ['toy-bear', 'books', 'lamp-table', 'papers', 'plant-small'],
  dining: ['fruit', 'vase', 'dishes', 'bottles', 'plant-small', 'papers'],
  study: ['books', 'papers', 'lamp-table', 'plant-small', 'radio'],
  utility: ['bottles', 'plant-small'],
  landing: ['vase', 'plant-small', 'books'],
  entry: ['vase', 'plant-small', 'papers'],
  balcony: ['plant-small'],
};
/** What stands on worktops. */
export const ON_WORKTOPS: readonly PieceId[] = ['microwave', 'kettle', 'rice-cooker', 'dish-rack', 'pots', 'bottles', 'fruit', 'dishes', 'plant-small'];

/** What lies about on the floor. The less tidy a home is, the more of it. */
export const HOME_ABOUT: Partial<Record<Role, readonly PieceId[]>> = {
  living: ['book-pile', 'toys', 'clothes', 'box', 'papers', 'bags'],
  open: ['book-pile', 'bags', 'clothes', 'box', 'toys', 'parcels'],
  studio: ['clothes', 'book-pile', 'shoes', 'box', 'bags', 'clothes'],
  bedsit: ['clothes', 'book-pile', 'shoes', 'box'],
  bedroom: ['clothes', 'shoes', 'book-pile', 'bags', 'laundry-basket', 'box'],
  child: ['toys', 'toys', 'clothes', 'book-pile', 'shoes'],
  kitchen: ['box', 'bags', 'bin-kitchen'],
  bath: ['clothes', 'bath-mat'],
  dining: ['box', 'bags', 'book-pile'],
  study: ['book-pile', 'box', 'boxes', 'clothes', 'papers'],
  utility: ['clothes', 'box', 'shoes'],
  entry: ['shoes', 'shoes', 'bags', 'box'],
  landing: ['clothes', 'box', 'toys'],
  cellar: ['box', 'boxes', 'book-pile'],
  store: ['box', 'box', 'boxes'],
};
