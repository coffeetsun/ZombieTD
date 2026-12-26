import type { Habit } from './district.ts';
import type { PieceId } from './furniture.ts';
import type { Role, Who } from './patterns/kit.ts';

/**
 * What tells one room from the next when both are furnished alike: something else of the same size stands where a thing
 * stood (`OTHERS`), and somebody has left something (`TRACES`). It is the day before the end, so there are beds that
 * nobody made, a television that is still on and baths that were filled to be sure.
 */
export interface Other {
  piece: PieceId;
  /** How often it stands there instead. */
  share: number;
  /** Each such thing in the room is asked for by itself. */
  each?: true;
  /** Only where things are worn, and the more they are the more often. */
  worn?: true;
  /** The less tidy they are the more often. */
  loose?: true;
  era?: 'old' | 'new';
  who?: readonly Who[];
  habit?: Habit;
}
export const OTHERS: Partial<Record<PieceId, readonly Other[]>> = {
  'bed-single': [{ piece: 'bed-single-undone', share: 0.45, each: true, loose: true }],
  'bed-iron': [{ piece: 'bed-iron-undone', share: 0.45, each: true, loose: true }],
  'bed-double': [{ piece: 'bed-double-undone', share: 0.45, loose: true }],
  'bed-low': [{ piece: 'bed-low-undone', share: 0.45, loose: true }],
  'bed-hotel': [{ piece: 'bed-hotel-undone', share: 0.55 }],
  'bed-hotel-single': [{ piece: 'bed-hotel-single-undone', share: 0.5, each: true }],
  'bed-king': [{ piece: 'bed-king-undone', share: 0.55 }],
  television: [{ piece: 'television-on', share: 0.2 }],
  'television-old': [{ piece: 'television-old-on', share: 0.22 }],
  'television-wall': [{ piece: 'television-wall-on', share: 0.24 }],
  'sofa-two': [{ piece: 'sofa-two-throw', share: 0.35 }],
  'sofa-three': [{ piece: 'sofa-three-throw', share: 0.35 }],
  chair: [{ piece: 'chair-mended', share: 0.3, each: true, worn: true }, { piece: 'chair-cushion', share: 0.25 }],
  'table-four': [{ piece: 'table-four-cloth', share: 0.35 }],
  'table-round': [{ piece: 'table-round-cloth', share: 0.35 }],
  'table-small': [{ piece: 'table-small-cloth', share: 0.3 }],
  'table-dine': [{ piece: 'table-dine-cloth', share: 0.45 }],
  'table-two': [{ piece: 'table-two-cloth', share: 0.4 }],
  wardrobe: [{ piece: 'wardrobe-ajar', share: 0.35, loose: true }],
  drawers: [{ piece: 'drawers-ajar', share: 0.3, loose: true }],
  toilet: [{ piece: 'toilet-box', share: 0.45, era: 'new' }, { piece: 'toilet-cover', share: 0.35, era: 'old' }],
  basin: [{ piece: 'basin-legs', share: 0.4 }],
  'basin-cabinet': [{ piece: 'basin-bowl', share: 0.4, era: 'new' }],
  bath: [{ piece: 'bath-full', share: 0.28 }, { piece: 'bath-feet', share: 0.4, era: 'old' }],
  shower: [{ piece: 'shower-door', share: 0.5, era: 'new' }, { piece: 'shower-tiled', share: 0.35 }],
  rug: [{ piece: 'rug-woven', share: 0.9, habit: 'woven' }],
};

export interface Trace {
  name: string;
  who?: readonly Who[];
  /** On tables, worktops and low cupboards. */
  tops?: readonly PieceId[];
  /** Anywhere on the floor. */
  floor?: readonly PieceId[];
  /** Along a wall or in a corner. */
  corners?: readonly PieceId[];
  walls?: readonly PieceId[];
  /** On all other tables of the room, and nothing else is there: what the whole class had out. */
  every?: readonly PieceId[];
  /** Only where things are worn. */
  worn?: true;
  /** Nobody was here today: beds are made. */
  empty?: true;
}

const ALONE: readonly Who[] = ['one', 'sharers'];
const TWO: readonly Who[] = ['couple', 'one'];
const YOUNG: readonly Who[] = ['family'];
const AGED: readonly Who[] = ['old'];

const LIVES: readonly Trace[] = [
  { name: 'works at the table', who: ALONE, tops: ['laptop', 'cup', 'papers', 'takeaway'], corners: ['coat-stand'] },
  { name: 'cans and a game', who: ALONE, tops: ['cans', 'takeaway', 'game-board', 'cans'], floor: ['skateboard'] },
  { name: 'keeps fit', who: ['one', 'couple', 'sharers'], tops: ['cup', 'fruit', 'camera'], floor: ['mat-yoga', 'dumbbells'] },
  { name: 'has a cat', who: ['one', 'couple', 'old', 'family'], tops: ['cup', 'newspaper'], floor: ['bowls-pet'], corners: ['tree-cat'] },
  { name: 'has a dog', tops: ['cups', 'photo-stand'], floor: ['bowls-pet'], corners: ['basket-pet'] },
  { name: 'two cups', who: TWO, tops: ['cups', 'laptop', 'photo-stand', 'flowers-paper'], walls: ['shelf-wall'] },
  { name: 'back from the shops', tops: ['groceries', 'groceries', 'newspaper'], corners: ['bags-shop', 'water-jugs'] },
  { name: 'has heard something', tops: ['radio', 'cup', 'newspaper'], corners: ['tins-stack', 'water-jugs'] },
  { name: 'homework', who: YOUNG, tops: ['homework', 'lunch-box', 'cups', 'toy-cars'], floor: ['toys'], corners: ['school-bag'], walls: ['drawings'] },
  { name: 'a small child', who: YOUNG, tops: ['toy-cars', 'toy-bear', 'cups'], floor: ['toys'], corners: ['pushchair'], walls: ['photos'] },
  { name: 'a birthday', who: ['family', 'couple', 'old'], tops: ['cake', 'cards-wishes', 'cups', 'flowers-paper'], walls: ['garland'] },
  { name: 'rode home', who: ['family', 'sharers'], tops: ['cans', 'homework'], corners: ['scooter', 'school-bag'] },
  { name: 'knits', who: AGED, tops: ['knitting', 'pills', 'photo-stand', 'cup'], floor: ['slippers'], walls: ['photos'] },
  { name: 'reads the paper', who: AGED, tops: ['newspaper', 'pills', 'cup', 'photo-stand'], floor: ['slippers'], walls: ['certificates'] },
  { name: 'plays by themselves', who: ['old', 'one'], tops: ['game-board', 'cup', 'tissues'], walls: ['shelf-wall'] },
];
/** Where one eats: somebody got up in the middle of it. */
const EATS: readonly Trace[] = [
  { name: 'a meal half laid', tops: ['meal-one', 'meal-one', 'cups', 'pan-table'] },
  { name: 'bowls on the table', tops: ['meal-bowls', 'pan-table', 'meal-bowls'] },
  { name: 'breakfast still there', tops: ['cups', 'board-bread', 'jars', 'newspaper'] },
  { name: 'cleared and wiped', tops: ['fruit'], walls: ['shelf-wall'] },
  { name: 'homework before supper', who: YOUNG, tops: ['homework', 'lunch-box', 'cups'], corners: ['school-bag'], walls: ['drawings'] },
  { name: 'something to celebrate', tops: ['cake', 'cups', 'cards-wishes'], walls: ['garland'] },
  { name: 'bills', tops: ['papers', 'cup', 'laptop', 'pills'] },
  { name: 'bought too much', tops: ['groceries', 'groceries', 'jars'], corners: ['tins-stack', 'water-jugs'] },
];
const COOKS: readonly Trace[] = [
  { name: 'in the middle of cooking', tops: ['board-bread', 'pan-table', 'jars', 'cup'] },
  { name: 'back from the shops', tops: ['groceries', 'groceries', 'jars'], corners: ['water-jugs'] },
  { name: 'never cooks', who: ['one', 'sharers', 'couple'], tops: ['takeaway', 'cans', 'toaster'] },
  { name: 'bakes', who: ['family', 'old', 'couple'], tops: ['cake', 'board-bread', 'jars', 'jars'], walls: ['shelf-wall'] },
  { name: 'breakfast', tops: ['toaster', 'cups', 'jars', 'board-bread'] },
  { name: 'lunch for school', who: YOUNG, tops: ['lunch-box', 'lunch-box', 'board-bread'], walls: ['drawings'] },
  { name: 'has laid in stores', tops: ['jars', 'groceries'], corners: ['tins-stack', 'water-jugs'] },
  { name: 'feeds somebody', tops: ['cup', 'jars'], floor: ['bowls-pet'] },
  { name: 'medicine with meals', who: AGED, tops: ['pills', 'cup', 'jars', 'newspaper'] },
  { name: 'something drips', who: ['old', 'sharers', 'one'], worn: true, tops: ['dishes', 'cups'], corners: ['bucket', 'broom'] },
];
const SLEEPS: readonly Trace[] = [
  { name: 'reads in bed', tops: ['books', 'cup', 'photo-stand'], floor: ['slippers'] },
  { name: 'was packing', tops: ['camera', 'papers'], corners: ['suitcase-open'], floor: ['clothes'] },
  { name: 'has a cold', tops: ['tissues', 'pills', 'cup'], floor: ['slippers'] },
  { name: 'getting dressed', who: ['one', 'couple', 'family'], tops: ['perfumes', 'photo-stand'], corners: ['bags-shop'], walls: ['coat-hung'] },
  { name: 'laptop in bed', who: ['one', 'sharers', 'couple'], tops: ['laptop', 'cans'], floor: ['clothes'], walls: ['pennants'] },
  { name: 'sport on Sundays', who: ['one', 'sharers', 'couple', 'family'], tops: ['award', 'cup'], floor: ['dumbbells'], walls: ['jersey'] },
  { name: 'too warm at night', tops: ['fan-desk', 'cup'], floor: ['slippers'] },
  { name: 'keeps letters', who: ['old', 'couple', 'one'], tops: ['photo-stand', 'papers', 'photo-stand'], walls: ['shelf-wall'] },
  { name: 'for the grandchildren', who: AGED, tops: ['toy-bear', 'photo-stand', 'pills'], walls: ['drawings'] },
  { name: 'stretches', who: ['one', 'couple', 'sharers'], tops: ['cup'], floor: ['mat-yoga'] },
];
const CHILD: readonly Trace[] = [
  { name: 'cars', tops: ['toy-cars', 'toy-cars', 'cup'], floor: ['toys'], walls: ['drawings'] },
  { name: 'homework not done', tops: ['homework', 'homework', 'lunch-box'], corners: ['school-bag'], walls: ['chart-stars'] },
  { name: 'a team', tops: ['award', 'cans'], floor: ['skateboard'], walls: ['jersey', 'pennants'] },
  { name: 'bears', tops: ['toy-bear', 'toy-bear', 'toy-duck'], corners: ['basket-pet'], walls: ['drawings'] },
  { name: 'a birthday last week', tops: ['cards-wishes', 'toy-cars'], corners: ['bags-shop'], walls: ['garland'] },
  { name: 'seeds in cups', tops: ['sprouts', 'homework'], corners: ['scooter'], walls: ['chart-stars'] },
  { name: 'plays at night', tops: ['laptop', 'cans', 'homework'], floor: ['clothes'], walls: ['pennants'] },
];
const WASHES: readonly Trace[] = [
  { name: 'bottles along the tub', corners: ['toiletries', 'rolls'], floor: ['scales-bath'], walls: ['hooks-towel'] },
  { name: 'a stool to wash on', corners: ['stool-bath', 'bucket'], walls: ['shelf-bath'] },
  { name: 'everything in its place', corners: ['brush-toilet'], walls: ['shelf-bath'] },
  { name: 'three children', who: YOUNG, corners: ['stool-bath', 'toiletries', 'laundry-basket'], floor: ['toys'], walls: ['hooks-towel', 'hooks-towel'] },
  { name: 'has laid in paper', corners: ['rolls', 'rolls', 'brush-toilet'], walls: ['calendar'] },
  { name: 'water in every pail', corners: ['bucket', 'bucket', 'water-jugs'] },
  { name: 'weighs themselves', who: ['one', 'couple', 'sharers'], corners: ['brush-toilet'], floor: ['scales-bath'], walls: ['coat-hung'] },
  { name: 'warms it first', who: ['old', 'one'], corners: ['heater-fan', 'stool-bath'], walls: ['shelf-bath'] },
  { name: 'a plant that likes it wet', corners: ['plant', 'brush-toilet'], walls: ['picture-tall'] },
  { name: 'washing in a pail', corners: ['bucket', 'laundry-basket', 'mop'] },
  { name: 'papers to read there', corners: ['book-pile', 'rolls'], floor: ['slippers'], walls: ['poster'] },
  { name: 'shared by three', who: ['sharers', 'family'], corners: ['toiletries', 'toiletries', 'bin-paper'], walls: ['shelf-bath', 'hooks-towel'] },
];
const COMES_IN: readonly Trace[] = [
  { name: 'wet umbrella', corners: ['umbrella-wet'], walls: ['coat-hung'] },
  { name: 'pushchair', who: YOUNG, corners: ['pushchair', 'scooter'], walls: ['coat-hung'] },
  { name: 'ready to go', corners: ['bags-shop', 'suitcase'], walls: ['coat-hung'] },
  { name: 'school tomorrow', who: YOUNG, corners: ['school-bag', 'school-bag'], walls: ['coat-hung', 'drawings'] },
  { name: 'board at the door', who: ['one', 'sharers'], floor: ['skateboard'], walls: ['coat-hung'] },
  { name: 'just swept', corners: ['broom'], walls: ['mirror-round'] },
  { name: 'somebody visits', floor: ['shoes-row'], walls: ['coat-hung', 'coat-hung'] },
];
const STUDIES: readonly Trace[] = [
  { name: 'writes', tops: ['laptop', 'cup', 'papers'], walls: ['certificates'] },
  { name: 'models', tops: ['toy-cars', 'award', 'camera'], walls: ['shelf-wall'] },
  { name: 'the household books', tops: ['papers', 'papers', 'cup'], corners: ['boxes'], walls: ['calendar'] },
  { name: 'music and letters', tops: ['radio', 'photo-stand', 'cup'], corners: ['guitar'] },
  { name: 'takes photographs', tops: ['camera', 'laptop'], walls: ['photos', 'photos'] },
  { name: 'always cold in here', tops: ['flask-tea', 'tissues'], corners: ['heater-fan'], walls: ['coat-hung'] },
];

/** Those who sleep in a hotel. */
const GUESTS: readonly Trace[] = [
  { name: 'up and out early', tops: ['cup', 'newspaper'], floor: ['slippers'], corners: ['suitcase-open'], walls: ['coat-hung'] },
  { name: 'shopping all day', tops: ['camera', 'takeaway', 'perfumes'], corners: ['bags-shop', 'bags-shop'], floor: ['shoes'] },
  { name: 'here on business', tops: ['laptop', 'papers', 'cup'], corners: ['suitcase', 'bin-paper'], walls: ['coat-hung'] },
  { name: 'a birthday', tops: ['cake', 'bucket-ice', 'flowers-paper'], walls: ['garland'] },
  { name: 'with a child', tops: ['toy-bear', 'toy-cars'], corners: ['pushchair'], floor: ['toys'] },
  { name: 'ill in bed', tops: ['pills', 'tissues', 'flask-tea'], floor: ['slippers'], corners: ['tray-left'] },
  { name: 'nobody yet', tops: ['tray-tea', 'cards-wishes'], empty: true },
  { name: 'two weeks already', tops: ['jars', 'books', 'fruit'], corners: ['laundry-basket', 'plant'], walls: ['photos'] },
  { name: 'here to play', tops: ['cans', 'award'], corners: ['golf-bag'], floor: ['shoes', 'mat-yoga'] },
  { name: 'left in a hurry', tops: ['papers'], corners: ['suitcase-open', 'suitcase'], floor: ['clothes', 'clothes'] },
  { name: 'caught in the rain', tops: ['cups', 'tissues'], corners: ['umbrella-wet'], floor: ['shoes-row'], walls: ['coat-hung'] },
  { name: 'packed and ready', tops: ['newspaper', 'cup'], corners: ['suitcase', 'suitcase', 'bags-shop'], empty: true },
  { name: 'eats in the room', tops: ['takeaway', 'cans', 'meal-one'], corners: ['tray-left', 'water-jugs'] },
];
const GUEST_BATH: readonly Trace[] = [
  { name: 'washing in the tub', corners: ['bucket', 'laundry-basket'], floor: ['slippers'], walls: ['hooks-towel'] },
  { name: 'a row of bottles', corners: ['toiletries', 'toiletries'], walls: ['shelf-bath'] },
  { name: 'untouched', corners: ['rolls'] },
  { name: 'weighed after supper', floor: ['scales-bath', 'slippers'], corners: ['bin-paper'], walls: ['robe-hook'] },
  { name: 'wet floor', floor: ['clothes', 'bath-mat'], corners: ['stool-bath'], walls: ['hooks-towel'] },
  { name: 'spare rolls', corners: ['rolls', 'brush-toilet'], walls: ['mirror-round'] },
];

const CLASS: readonly Trace[] = [
  { name: 'geography', tops: ['globe'], every: ['books', 'papers', 'books'], walls: ['map-wall', 'pennants'], corners: ['rolls-plans'] },
  { name: 'growing things', tops: ['sprouts', 'sprouts', 'sprouts'], every: ['papers', 'cup'], walls: ['drawings'], corners: ['bucket', 'plant-tall'] },
  { name: 'somebody’s birthday', tops: ['cake', 'cards-wishes'], every: ['cups', 'papers', 'cup'], walls: ['garland', 'garland'], corners: ['bags-shop'] },
  { name: 'what we drew', tops: ['jars', 'toy-cars'], every: ['papers', 'papers', 'jars'], walls: ['drawings', 'drawings', 'drawings'], corners: ['easel'] },
  { name: 'stars for homework', tops: ['award'], every: ['homework'], walls: ['chart-stars', 'certificates'], corners: ['school-bag'] },
  { name: 'bodies', tops: ['model-body'], every: ['books', 'homework'], walls: ['chart-body', 'chart-body'], corners: ['skeleton'] },
  { name: 'it rained at break', tops: ['tissues'], every: ['lunch-box', 'game-board', 'cards-wishes'], walls: ['coat-hung', 'coat-hung', 'coat-hung'], corners: ['umbrella-wet'], floor: ['shoes-row'] },
  { name: 'a corner to read', tops: ['toy-bear'], every: ['books'], corners: ['beanbag', 'pouf', 'bookcase-low'], walls: ['chart-stars'] },
  { name: 'sports day', tops: ['award', 'award'], every: ['cans', 'papers'], walls: ['pennants', 'jersey', 'pennants'], corners: ['boxes'] },
  { name: 'lunch was here', tops: ['fruit'], every: ['lunch-box', 'lunch-box', 'cans'], corners: ['school-bag', 'school-bag', 'bin-paper'] },
  { name: 'just swept', tops: ['plant-small'], every: [], corners: ['broom', 'bucket', 'chairs-stacked'], walls: ['calendar'] },
  { name: 'a test tomorrow', tops: ['cup'], every: ['papers'], walls: ['clock', 'chart-stars'], corners: ['boxes', 'book-pile'] },
];

const DESK: readonly Trace[] = [
  { name: 'late again', tops: ['takeaway', 'cup', 'laptop'], walls: ['coat-hung'] },
  { name: 'waters the plants', tops: ['plant-small', 'sprouts', 'plant-small'], corners: ['plant-tall', 'plant'] },
  { name: 'three children', tops: ['photo-stand', 'toy-cars', 'lunch-box'], walls: ['drawings', 'photos'] },
  { name: 'moved in yesterday', tops: ['papers'], corners: ['boxes', 'boxes', 'box'] },
  { name: 'runs at lunch', tops: ['award', 'cans'], floor: ['shoes', 'dumbbells'], walls: ['jersey'] },
  { name: 'always cold', tops: ['flask-tea', 'tissues', 'cup'], corners: ['heater-fan'], walls: ['coat-hung'] },
  { name: 'always hot', tops: ['fan-desk', 'cans'], corners: ['fan', 'water-jugs'] },
  { name: 'won something', tops: ['award', 'photo-stand', 'award'], walls: ['certificates'] },
  { name: 'snacks', tops: ['lunch-box', 'jars', 'fruit', 'cup'], corners: ['bin-paper'] },
  { name: 'cake for everybody', tops: ['cake', 'cards-wishes', 'cups'], walls: ['garland'] },
  { name: 'throws nothing away', tops: ['papers', 'books'], floor: ['book-pile', 'papers'], corners: ['boxes', 'book-pile'] },
  { name: 'away today', tops: ['plant-small'], walls: ['calendar'] },
  { name: 'came by board', tops: ['laptop', 'cans'], floor: ['skateboard'], walls: ['pennants'] },
];
const OWN_OFFICE: readonly Trace[] = [
  { name: 'golf on Fridays', tops: ['award', 'photo-stand'], corners: ['golf-bag'], walls: ['certificates'] },
  { name: 'something to drink', tops: ['bucket-ice', 'glasses', 'newspaper'], walls: ['picture-tall'] },
  { name: 'all the diplomas', tops: ['award', 'books'], walls: ['certificates', 'certificates'] },
  { name: 'flowers from a client', tops: ['flowers-paper', 'cards-wishes', 'vase'], walls: ['mirror-round'] },
  { name: 'was at sea', tops: ['camera', 'photo-stand'], walls: ['photos', 'map-wall'] },
  { name: 'plays to think', tops: ['game-board', 'cup'], corners: ['plant-tall'], walls: ['clock'] },
  { name: 'packs for a trip', tops: ['laptop', 'newspaper'], corners: ['suitcase-open', 'suitcase'], walls: ['coat-hung'] },
];
const DOCTOR: readonly Trace[] = [
  { name: 'bones', tops: ['model-body', 'papers'], walls: ['chart-body', 'chart-body'], corners: ['skeleton'] },
  { name: 'for children', tops: ['toy-bear', 'toy-cars', 'cups'], walls: ['drawings', 'chart-stars'], floor: ['toys'] },
  { name: 'half the town has a cold', tops: ['tissues', 'pills', 'tissues'], corners: ['gel-post', 'bin-paper'], walls: ['notice'] },
  { name: 'many diplomas', tops: ['award', 'books'], walls: ['certificates', 'certificates'] },
  { name: 'thank you', tops: ['flowers-paper', 'cards-wishes', 'cake'], walls: ['drawings'] },
  { name: 'nothing is put away', tops: ['papers', 'papers', 'cup'], corners: ['boxes', 'book-pile'], floor: ['papers'] },
  { name: 'eats at the desk', tops: ['lunch-box', 'cup', 'newspaper'], corners: ['plant'], walls: ['coat-hung'] },
  { name: 'measures everything', tops: ['model-body'], corners: ['gel-post'], floor: ['scales-bath'], walls: ['chart-body', 'clock'] },
];
const ILL: readonly Trace[] = [
  { name: 'visited today', tops: ['flowers-paper', 'cards-wishes', 'fruit'], corners: ['bags-shop'] },
  { name: 'nobody came', tops: ['newspaper', 'cup'], floor: ['slippers'] },
  { name: 'here for weeks', tops: ['knitting', 'photo-stand', 'jars'], floor: ['slippers'], corners: ['plant'] },
  { name: 'a grandchild drew it', tops: ['toy-bear', 'cards-wishes'], walls: ['drawings'] },
  { name: 'going home', tops: ['cards-wishes'], corners: ['suitcase-open', 'suitcase'], walls: ['coat-hung'] },
  { name: 'plays cards', tops: ['game-board', 'cups', 'tissues'], floor: ['slippers'] },
];
const TILL: readonly Trace[] = [
  { name: 'tea behind the till', tops: ['flask-tea', 'cup', 'newspaper'] },
  { name: 'something new came in', tops: ['cards-wishes'], corners: ['boxes', 'box'] },
  { name: 'a fan by the till', tops: ['fan-desk', 'cans'], corners: ['fan'] },
  { name: 'open ten years', tops: ['flowers-paper', 'photo-stand'], walls: ['garland', 'certificates'] },
  { name: 'about to close', tops: ['papers'], corners: ['broom', 'bucket'], floor: ['box'] },
  { name: 'lunch in between', tops: ['lunch-box', 'meal-one', 'cup'], walls: ['calendar'] },
  { name: 'cold in the morning', tops: ['cup', 'tissues'], corners: ['heater-fan'], walls: ['coat-hung'] },
  { name: 'the owner’s dog', tops: ['photo-stand'], floor: ['bowls-pet'], corners: ['basket-pet'] },
  { name: 'a child waits here', tops: ['homework', 'toy-cars'], corners: ['school-bag', 'stool'], walls: ['drawings'] },
  { name: 'sold out of water', tops: ['newspaper', 'radio'], corners: ['tins-stack'], floor: ['papers'] },
];
/** Where people eat and drink. What lies on the tables says how the evening went. */
const TABLES: readonly Trace[] = [
  { name: 'nobody has cleared', tops: ['newspaper'], every: ['dishes', 'glasses', 'meal-one', 'dishes'], corners: ['tray-stand'] },
  { name: 'laid for the evening', tops: ['flowers-paper'], every: ['meal-one', 'glasses'], walls: ['mirror-round'] },
  { name: 'wiped down', tops: ['tissues'], every: [], corners: ['bucket', 'mop', 'broom'] },
  { name: 'a party in the corner', tops: ['cake', 'cards-wishes', 'bucket-ice'], every: ['glasses', 'cans', 'dishes'], walls: ['garland', 'garland'] },
  { name: 'the team won', tops: ['award', 'award'], every: ['cans', 'glasses', 'bowls'], walls: ['jersey', 'pennants', 'pennants'] },
  { name: 'tea and a paper', tops: ['flask-tea'], every: ['cup', 'newspaper', 'cups'], walls: ['photos', 'calendar'] },
  { name: 'bowls still warm', tops: ['pan-table', 'pan-table'], every: ['meal-bowls', 'cups', 'bowls'], walls: ['calendar'] },
  { name: 'people with laptops', tops: ['plant-small'], every: ['laptop', 'cup', 'papers', 'cup'], corners: ['plant-tall'] },
  { name: 'games on Tuesdays', tops: ['radio'], every: ['game-board', 'cans', 'glasses'], walls: ['shelf-wall', 'poster'] },
  { name: 'takes orders to go', tops: ['takeaway', 'takeaway'], every: ['condiments', 'tissues'], corners: ['boxes', 'water-jugs'] },
];
const BACK: readonly Trace[] = [
  { name: 'somebody’s lunch', tops: ['lunch-box', 'cups', 'newspaper'], walls: ['coat-hung'] },
  { name: 'just mopped', corners: ['bucket', 'mop', 'broom'], tops: ['cup'] },
  { name: 'boxes everywhere', corners: ['boxes', 'box'], floor: ['box'], tops: ['papers'] },
  { name: 'a birthday', tops: ['cake', 'cups', 'cards-wishes'], walls: ['garland'] },
  { name: 'everybody is cold', corners: ['heater-fan'], tops: ['flask-tea', 'tissues'], walls: ['coat-hung', 'coat-hung'] },
];
const PUBLIC_TOILET: readonly Trace[] = [
  { name: 'being cleaned', corners: ['bucket', 'mop', 'cones'] },
  { name: 'out of paper', corners: ['bin-paper'], floor: ['papers'] },
  { name: 'filled up', corners: ['rolls', 'rolls', 'brush-toilet'] },
];

/** What somebody has left in a room, by what it is. A room takes one of them, and the room beside it another. */
export const TRACES: Partial<Record<Role, readonly Trace[]>> = {
  living: LIVES, open: [...LIVES, ...EATS], studio: LIVES, bedsit: LIVES, dining: EATS, kitchen: COOKS, bedroom: SLEEPS, child: CHILD, bath: WASHES, entry: COMES_IN, study: STUDIES,
  'room-single': GUESTS, 'room-double': GUESTS, 'room-twin': GUESTS, 'room-family': GUESTS, suite: GUESTS, 'hotel-bath': GUEST_BATH,
  classroom: CLASS, 'class-small': CLASS, art: CLASS, science: CLASS,
  cell: DESK, manager: [...DESK, ...OWN_OFFICE], partner: [...OWN_OFFICE, ...DESK], office: DESK, 'back-office': DESK, staffroom: BACK, pantry: BACK, mess: BACK, bunks: SLEEPS,
  consult: DOCTOR, ward: ILL, nurses: BACK, toilet: PUBLIC_TOILET,
};
/** The same for the room of a shop that people come into. */
export const SHOP_TRACES: readonly Trace[] = TILL;
export const TABLE_TRACES: readonly Trace[] = TABLES;
/** The trades that have tables. */
export const WITH_TABLES: ReadonlySet<Role> = new Set<Role>(['restaurant', 'bar', 'cafe', 'noodles', 'fast_food', 'bakery']);
