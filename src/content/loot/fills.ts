import type { Goods } from '../goods.ts';
import type { Role } from '../patterns.ts';
import type { ThingId } from '../things.ts';
import type { Trade } from '../trades.ts';
import { draws, type Fill } from './kit.ts';
import type { PoolId } from './pools.ts';

/** Fills may ask for the `stock` of whoever's room it is: what they sell, or what such a house keeps. */
type From = PoolId | 'stock';
type Of = Fill<From>;
type Rare = readonly (readonly [id: ThingId, share: number])[];
const fill = (text: string, { empty = 0.05, rare = [], times = 1 }: { empty?: number; rare?: Rare; times?: number } = {}): Of => ({ draws: draws<From>(text), empty, rare, times });

/** What a trade has the most of behind its shop, and on plain shelves in it. */
export const STOCK: Readonly<Partial<Record<Trade | 'school' | 'hotel' | 'mall' | 'works' | 'terminal' | 'parking' | 'public' | 'small' | 'below', PoolId>>> = {
  convenience: 'snacks', grocery: 'dry', pharmacy: 'shopMedicine', hardware: 'shopTools', clothes: 'shopClothes', electronics: 'shopElectronics', books: 'shopBooks', beauty: 'beauty', sports: 'shopSports', gifts: 'gifts', homeware: 'shopHome', hobby: 'shopToys', second_hand: 'secondHand', pet: 'petShop',
  salon: 'beauty', laundry: 'linen', bank: 'paper', gym: 'lockers', post: 'parcels', restaurant: 'restaurantDry', noodles: 'restaurantDry', cafe: 'cafe', bar: 'cellar', fast_food: 'restaurantDry', bakery: 'bread', clinic: 'clinic', hospital: 'clinic', police: 'paper', fire: 'engine', office: 'paper', department: 'shopClothes',
  school: 'paper', hotel: 'linen', mall: 'parcels', works: 'parcels', terminal: 'parcels', parking: 'cleaners', public: 'paper', small: 'kept', below: 'junk',
};

/** In a home, by the room, for boxes and shelves that could hold anything. */
export const KEPT_AT_HOME: Readonly<Partial<Record<Role, PoolId>>> = { kitchen: 'pantry', bath: 'cleaning', wc: 'cleaning', child: 'toys', bedroom: 'drawers', study: 'books', utility: 'cleaning', cellar: 'kept', store: 'kept', closet: 'junk', balcony: 'garden' };

const HOME_RARE: Rare = [['family-photo', 0.05], ['cash-notes', 0.05], ['torch', 0.02]];
const HIDDEN: Rare = [['cash-notes', 0.09], ['gold-ring', 0.04], ['necklace', 0.03], ['earrings', 0.04], ['wedding-ring', 0.015], ['passport', 0.06], ['gold-watch', 0.006], ['family-photo', 0.05], ['diary', 0.03], ['pistol', 0.003], ['revolver', 0.0012], ['pistol-ammo', 0.003]];
const STICKS: Rare = [['motorcycle-helmet', 0.012], ['crossbow', 0.0002], ['crossbow-bolts', 0.0002], ['crutch', 0.004], ['baseball-bat', 0.012], ['golf-club', 0.006], ['cricket-bat', 0.004], ['hockey-stick', 0.003], ['shotgun', 0.0012], ['hunting-rifle', 0.0016], ['shotgun-shells', 0.0012], ['rifle-ammo', 0.0016], ['bow', 0.0004]];
const DESK_RARE: Rare = [['cash-notes', 0.03], ['key-card', 0.05], ['wallet', 0.012], ['house-key', 0.01], ['family-photo', 0.015], ['photo-frame', 0.05], ['pocket-knife', 0.004]];

/** By the piece itself. */
const BY_PIECE: Readonly<Record<string, Of>> = {
  // Kitchens.
  fridge: fill('fridge 3-6* + fruit 0-1 + freezer 0-2', { empty: 0.03, rare: [['insulin-pen', 0.01]] }),
  'fridge-small': fill('fridge 1-3 + drinks 0-1', { empty: 0.1 }),
  minibar: fill('drinks 1-3 + alcohol 0-1 + snacks 0-1'),
  worktop: fill('kitchenTools 0-2 + pantry 0-2* + dishes 0-1', { empty: 0.12, rare: [['first-aid-kit', 0.004]] }),
  'wall-cupboard': fill('dishes 0-2* + pantry 0-2*', { empty: 0.08 }),
  island: fill('pans 0-1 + pantry 0-2* + kitchenTools 0-2', { empty: 0.08 }),
  'sink-unit': fill('cleaning 1-3', { empty: 0.08 }),
  'sink-small': fill('cleaning 0-2', { empty: 0.2 }),
  hob: fill('pans 0-2', { empty: 0.2 }),
  'gas-stove': fill('pans 1-2'),
  microwave: fill('fridge 0-1', { empty: 0.75 }),
  'dish-shelf': fill('dishes 2-4'),
  trolley: fill('kitchenTools 0-2 + fruit 0-1', { empty: 0.2 }),
  dresser: fill('dishes 2-4 + oddments 0-2', { rare: HOME_RARE }),
  'water-jugs': { draws: [], rare: [['water-container', 1]], empty: 0 },
  'tins-stack': fill('tins 2-3', { empty: 0 }),
  // Living rooms and bedrooms.
  sideboard: fill('oddments 1-3 + dishes 0-1 + alcohol 0-1', { rare: [...HOME_RARE, ['photo-frame', 0.12], ['music-box', 0.01], ['medal', 0.012]] }),
  cabinet: fill('oddments 1-3 + books 0-1', { rare: [...HOME_RARE, ['photo-frame', 0.1], ['medal', 0.012]] }),
  bookcase: fill('books 2-3 + oddments 0-1', { rare: [['diary', 0.02], ['family-photo', 0.05], ['photo-frame', 0.12], ['folded-map', 0.04]] }),
  'bookcase-low': fill('books 1-3', { rare: [['diary', 0.012], ['photo-frame', 0.1], ['family-photo', 0.04]] }),
  'shelf-wall': fill('books 1-2 + oddments 0-1', { rare: [['photo-frame', 0.12], ['teddy-bear', 0.02]] }),
  television: fill('media 0-2', { empty: 0.25 }),
  console: fill('hallTable 1-3', { rare: [['key-ring', 0.05], ['house-key', 0.09], ['car-key', 0.05], ['wallet', 0.02]] }),
  'phone-table': fill('hallTable 1-3', { rare: [['house-key', 0.09], ['key-ring', 0.05], ['car-key', 0.05], ['wallet', 0.02]] }),
  desk: fill('desk 2-4', { rare: [...DESK_RARE, ['passport', 0.04], ['family-photo', 0.04]] }),
  'desk-wide': fill('desk 2-5', { rare: [...DESK_RARE, ['passport', 0.04]] }),
  wardrobe: fill('wardrobe 3-6* + linen 0-1', { rare: [...STICKS, ['cash-notes', 0.02], ['suitcase', 0.04], ['rucksack', 0.05], ['holdall', 0.03], ['school-bag', 0.02], ['hiking-rucksack', 0.008], ['handbag', 0.05]] }),
  'drawers-tall': fill('drawers 2-4', { rare: HIDDEN }),
  drawers: fill('drawers 2-4', { rare: HIDDEN }),
  bedside: fill('bedside 1-2', { empty: 0.1, rare: [...HIDDEN, ['torch', 0.03]] }),
  'toy-box': fill('toys 2-5', { rare: [['child-drawing', 0.25]] }),
  'coat-stand': fill('coats 1-3', { empty: 0.05, rare: [['wallet', 0.02], ['house-key', 0.03], ['cash-notes', 0.03]] }),
  'coat-hooks': fill('coats 1-3', { rare: [['house-key', 0.06], ['key-ring', 0.03], ['wallet', 0.015]] }),
  'coat-hung': fill('coats 1-1', { empty: 0, rare: [['house-key', 0.04], ['cash-notes', 0.05], ['coins', 0.12], ['cigarettes', 0.04], ['lighter', 0.03]] }),
  'hat-stand': fill('coats 1-2'),
  'shoe-rack': fill('shoes 1-3*'),
  'shoe-cabinet': fill('shoes 2-4*'),
  'laundry-basket': fill('dirty 1-4', { empty: 0.15 }),
  washer: fill('dirty 0-2', { empty: 0.5 }),
  'washer-tower': fill('dirty 0-2', { empty: 0.5 }),
  'school-bag': fill('school 2-4', { empty: 0, rare: [['school-bag', 1], ['child-drawing', 0.12], ['house-key', 0.06]] }),
  'bags-shop': fill('groceries 1-3 + wardrobe 0-1', { empty: 0, rare: [['plastic-bag', 1]] }),
  suitcase: fill('wardrobe 1-3 + bathroom 0-2', { empty: 0.35, rare: [['suitcase', 1], ['passport', 0.05]] }),
  'suitcase-open': fill('wardrobe 2-4 + bathroom 1-2', { empty: 0, rare: [['suitcase', 1], ['passport', 0.12], ['family-photo', 0.1], ['cash-notes', 0.12]] }),
  // Bathrooms.
  'basin-cabinet': fill('bathroom 1-3 + homeMedicine 0-1 + cleaning 0-1'),
  'cabinet-mirror': fill('homeMedicine 1-3 + bathroom 0-1'),
  'basin-bowl': fill('bathroom 1-2'),
  'shelf-bath': fill('bathroom 1-2 + homeMedicine 0-1'),
  'medicine-cupboard': fill('clinic 2-4', { rare: [['antibiotics', 0.15]] }),
  'first-aid': { draws: draws('homeMedicine 0-1'), rare: [['first-aid-kit', 0.72]], empty: 0.05 },
  // What stands in blocks and cellars.
  'letter-boxes': fill('letters 2-6', { empty: 0.05, rare: [['key-ring', 0.01]] }),
  cage: fill('junk 1-4 + kept 0-2', { empty: 0.15, rare: [...STICKS, ['petrol-can', 0.006], ['tent', 0.03], ['hiking-rucksack', 0.012], ['water-filter', 0.004], ['generator', 0.0015]] }),
  'garden-tools': fill('garden 2-4', { empty: 0 }),
  parcels: fill('parcels 1-3', { empty: 0 }),
  // Offices.
  'filing-cabinet': fill('files 1-3', { rare: [['spirits-bottle', 0.02], ['cash-notes', 0.01], ['chocolate-bar', 0.03]] }),
  'cabinet-low': fill('files 0-2 + paper 0-1', { empty: 0.15, rare: [['spirits-bottle', 0.008], ['umbrella', 0.02]] }),
  'cabinet-high': fill('files 1-3 + paper 0-1', { empty: 0.1 }),
  pedestal: fill('officeDesk 1-3', { empty: 0.12, rare: DESK_RARE }),
  'bookcase-law': fill('books 2-4', { rare: [['photo-frame', 0.05], ['medal', 0.01]] }),
  'pantry-run': fill('officePantry 2-4', { rare: [['water-drum', 0.35]] }),
  'mail-slots': fill('letters 2-5'),
  'rolls-plans': fill('files 1-1', { rare: [['folded-map', 0.08]] }),
  'desk-boss': fill('officeDesk 1-3', { rare: [...DESK_RARE, ['spirits-bottle', 0.08], ['gold-watch', 0.004], ['photo-frame', 0.15]] }),
  'cart-cleaner': fill('cleaners 3-6', { empty: 0 }),
  'desk-guard': fill('officeDesk 1-2', { rare: [['torch', 0.35], ['walkie-talkie', 0.25], ['key-ring', 0.3], ['police-baton', 0.03], ['pepper-spray', 0.04]] }),
  'snacks-machine': fill('snacks 4-6', { empty: 0 }),
  'drinks-machine': fill('vending 4-6', { empty: 0 }),
  'machine-ice': fill('drinks 0-1', { empty: 0.6 }),
  'server-rack': fill('electronics 0-2', { empty: 0.4 }),
  'desk-screens': fill('electronics 0-1 + officeDesk 0-1', { empty: 0.35 }),
  locker: fill('lockers 1-3', { empty: 0.3, rare: [['wallet', 0.02], ['house-key', 0.04], ['holdall', 0.05], ['padlock', 0.04]] }),
  'locker-school': fill('schoolLocker 1-3', { empty: 0.22, rare: [['baseball-bat', 0.006], ['padlock', 0.05]] }),
  'lockers-coin': fill('lockers 0-2', { empty: 0.45, rare: [['suitcase', 0.06], ['rucksack', 0.06], ['holdall', 0.04]] }),
  'coats-school': fill('coats 1-3', { rare: [['school-bag', 0.3], ['lunch-box', 0.2]] }),
  cubbies: fill('school 1-3 + shoes 0-1', { rare: [['child-drawing', 0.2], ['school-bag', 0.2]] }),
  'shoes-cubby': fill('shoes 1-4'),
  'desk-teacher': fill('officeDesk 1-3', { rare: [['school-report', 0.6], ['child-drawing', 0.08], ['whistle', 0.05]] }),
  'bench-science': fill('science 1-3'),
  trophies: { draws: draws('oddments 0-1'), rare: [['medal', 0.7]], empty: 0 },
  blocks: fill('toys 1-2'),
  'shelf-library': fill('shopBooks 3-5'),
  'counter-trays': fill('meals 1-3 + dishes 1-3'),
  'cart-meals': fill('meals 2-4'),
  // Hotels.
  'wardrobe-room': fill('linen 0-2 + wardrobe 0-2', { empty: 0.25, rare: [['suitcase', 0.06], ['umbrella', 0.1]] }),
  'robe-hook': fill('linen 1-1'),
  'desk-room': fill('hallTable 0-2', { empty: 0.3, rare: [['passport', 0.03], ['cash-notes', 0.03]] }),
  'bedside-lamp': fill('bedside 0-1', { empty: 0.5 }),
  'safe-small': fill('vault 0-2', { empty: 0.6 }),
  buffet: fill('meals 2-4 + dishes 1-2'),
  'cart-rooms': fill('linen 2-4 + cleaners 2-3', { empty: 0 }),
  'desk-grand': fill('officeDesk 1-3', { rare: [['key-card', 0.6], ['cash-notes', 0.15], ['key-ring', 0.15]] }),
  'table-laid': fill('dishes 2-4', { empty: 0 }),
  // Money.
  safe: fill('vault 1-4', { empty: 0.05 }),
  'cash-machine': fill('vault 1-1'),
  'bank-counter': fill('bank 2-3 + paper 0-1'),
  'case-coins': fill('bank 1-2', { rare: [['medal', 0.3]] }),
  'box-offerings': fill('till 1-1'),
  'machine-ticket': fill('till 1-1', { empty: 0.15 }),
  'machine-topup': fill('till 1-1', { empty: 0.15 }),
  'machine-pay': fill('till 1-1', { empty: 0.15 }),
  // Those who come when one calls.
  'rack-guns': fill('guns 2-3', { empty: 0.05 }),
  'cupboard-rounds': fill('rounds 2-4'),
  'rack-shields': { draws: draws('police 0-1'), rare: [['riot-shield', 1]], empty: 0 },
  'rail-vests': { draws: draws('uniforms 1-2'), rare: [['police-vest', 1]], empty: 0 },
  'shelf-evidence': fill('evidence 1-3', { empty: 0.1 }),
  'rack-gear': fill('firemen 3-5', { empty: 0 }),
  'rack-hoses': fill('engine 1-3'),
  'rack-air': { draws: draws('firemen 0-1'), rare: [['gas-mask', 0.8]], empty: 0.05 },
  'shelf-lost': fill('lost 3-6', { empty: 0 }),
  // Works and sheds.
  'tool-chest': fill('tools 3-6', { empty: 0.03 }),
  'tool-bench': fill('tools 2-5'),
  'tool-wall': fill('tools 3-5 + heavyTools 0-2', { empty: 0 }),
  'board-key': { draws: draws('hallTable 0-1'), rare: [['key-ring', 0.8], ['car-key', 0.35], ['padlock-key', 0.4]], empty: 0 },
  forklift: fill('heavyTools 0-1', { empty: 0.7 }),
  'bin-scrap': fill('metal 1-2'),
  'drum-oil': fill('fuel 0-1', { empty: 0.45 }),
  mower: { draws: [], rare: [['petrol-can', 0.15], ['work-gloves', 0.2]], empty: 0 },
  'cans-fuel': fill('fuel 2-3', { empty: 0 }),
  'tank-fuel': fill('fuel 1-2'),
  'tank-heating': fill('fuel 0-1', { empty: 0.4 }),
  'pump-fuel': { draws: [], rare: [['petrol-can', 0.3], ['gloves-box', 0.4]], empty: 0 },
  'generator-large': fill('fuel 0-1', { empty: 0.5 }),
  'rack-tyres': fill('garage 1-2'),
  'stack-timber': fill('timber 1-2', { empty: 0 }),
  'timber-rack': fill('timber 1-3', { empty: 0 }),
  'nail-table': fill('tools 1-3 + timber 0-1'),
  'stack-steel': fill('metal 1-2', { empty: 0 }),
  'stack-pipes': { draws: draws('metal 0-1'), rare: [['metal-pipe', 1]], empty: 0 },
  'rack-bars': fill('metal 1-3', { empty: 0 }),
  'stack-cement': { draws: [], rare: [['sandbag', 1]], empty: 0 },
  'stack-bricks': fill('building 1-1', { empty: 0.5 }),
  'bench-solder': fill('electronics 1-3 + tools 1-2'),
  'bench-weld': fill('tools 1-3 + metal 0-1'),
  'bench-plants': fill('farm 1-3'),
  'bench-seedlings': fill('farm 1-3'),
  'bales-hay': fill('hay 0-1', { empty: 0.7 }),
  trough: fill('hay 0-1', { empty: 0.8 }),
  'shelf-garden': fill('garden 3-5'),
  'rack-oars': fill('kept 0-1 + heavyTools 0-1', { rare: [['rope', 0.4]] }),
  'vests-life': fill('uniforms 0-1', { rare: [['whistle', 0.5]] }),
  'rack-bottles': fill('cellar 2-3'),
  'table-offerings': fill('offerings 2-4', { empty: 0 }),
  'crate-art': fill('junk 0-1', { empty: 0.5 }),
  trunk: fill('wardrobe 1-3 + junk 0-1'),
  'mirror-bulbs': fill('beauty 1-3'),
  'mirror-station': fill('beauty 1-3'),
  'salon-trolley': fill('beauty 1-3', { rare: [['scissors', 0.5]] }),
  'cart-linen': fill('linen 2-4'),
  'cart-sacks': fill('dirty 2-4'),
  'laundry-cart': fill('dirty 1-3'),
  'garment-rail': fill('wardrobe 2-4'),
  'rack-towels': fill('linen 2-3'),
  'rack-cloth': fill('linen 1-2'),
  'locker-bed': fill('bedside 1-2 + homeMedicine 0-1', { rare: [['photo-frame', 0.06], ['wallet', 0.03]] }),
  'fridge-medicine': { draws: draws('behindCounter 2-4'), rare: [['insulin-pen', 0.6]], empty: 0 },
  'bar-home': fill('alcohol 2-4', { empty: 0 }),
  'back-bar': fill('cellar 2-4', { empty: 0 }),
  'bar-counter': fill('alcohol 1-3 + dishes 0-1'),
  'sale-bin': fill('stock 2-3', { empty: 0 }),
  capsules: { draws: [], rare: [['toy-car', 0.8], ['coins', 0.4]], empty: 0 },
  'cards-spinner': { draws: draws('papers 0-1'), rare: [['postcard', 1]], empty: 0 },
  'counter-jewels': fill('jewels 2-3', { empty: 0 }),
  'plinth-bags': fill('shopBags 2-3', { empty: 0 }),
  bags: fill('shopBags 2-3', { empty: 0 }),
  'rack-papers': fill('papers 2-4', { empty: 0 }),
  'stack-books': fill('shopBooks 1-2', { empty: 0 }),
  'fruit-stand': fill('greens 3-5', { empty: 0 }),
  'greens-stand': fill('greens 3-5', { empty: 0 }),
  chiller: fill('chilled 4-6', { empty: 0 }),
  'chiller-open': fill('chilled 4-6', { empty: 0 }),
  'freezer-chest': fill('frozen 3-4', { empty: 0 }),
  'freezer-ice': fill('frozen 2-3', { empty: 0 }),
  'fridge-steel': fill('restaurantCold 3-5'),
  'cold-rack': fill('restaurantCold 3-5'),
  'meat-rail': fill('restaurantCold 1-2'),
  'crates-drinks': fill('drinks 1-3', { empty: 0.05 }),
  'pet-beds': fill('petShop 1-2'),
  'sewing-table': { draws: draws('oddments 0-1'), rare: [['sewing-kit', 1], ['scissors', 0.6]], empty: 0 },
  'kiosk-phones': fill('shopElectronics 3-4', { empty: 0 }),
  'kiosk-juice': fill('greens 1-2 + drinks 2-3', { empty: 0 }),
  'counter-kiosk': fill('snacks 2-4 + papers 1-2', { empty: 0, rare: [['cigarettes', 0.9], ['tobacco', 0.6]] }),
  'counter-phones': fill('shopElectronics 2-3', { empty: 0 }),
  'counter-tickets': fill('till 1-2 + paper 0-1'),
  checkout: fill('till 1-2 + snacks 0-1', { empty: 0, rare: [['cigarettes', 0.3]] }),
  tractor: fill('garage 0-1', { empty: 0.4, rare: [['petrol-can', 0.05], ['diesel-can', 0.12]] }),
};

/** By how its name begins or ends, looked at in this order when the piece itself is not in the list above. */
const BY_NAME: readonly (readonly [RegExp, Of])[] = [
  [/^(shelf|wall)-tins$/, fill('tins 4-6 + dry 0-2', { empty: 0 })],
  [/^(shelf|wall)-(cartons|cubes)$/, fill('stock 1-3', { empty: 0.05 })],
  [/^(shelf|wall)-(files|paper|mobile)$/, fill('files 1-3 + paper 0-1')],
  [/^(shelf|wall)-novels$/, fill('shopBooks 2-4')],
  [/^(shelf|wall)-(magazines)$/, fill('papers 3-5', { empty: 0 })],
  [/^(shelf|wall)-linen$/, fill('shopLinen 2-3')],
  [/^(shelf|wall)-ceramics$/, fill('shopHome 2-4')],
  [/^(shelf|wall)-cups$/, fill('dishes 2-4')],
  [/^(shelf|wall)-household$/, fill('household 3-5', { empty: 0 })],
  [/^(shelf|wall)-shoes$/, fill('shopShoes 2-4', { empty: 0 })],
  [/^(shelf|wall)-toys$/, fill('shopToys 3-4', { empty: 0 })],
  [/^(shelf|wall)-kits$/, fill('shopToys 2-3 + instruments 0-1', { empty: 0 })],
  [/^(shelf|wall)-(metal)$/, fill('stock 1-3')],
  [/^(shelf|wall)-parts$/, fill('shopTools 3-5', { empty: 0 })],
  [/^(shelf|wall)-tools$/, fill('shopTools 4-6', { empty: 0 })],
  [/^(shelf|wall)-paint$/, fill('shopPaint 2-3', { empty: 0 })],
  [/^(shelf|wall)-sacks$/, fill('dry 2-3 + petShop 0-1', { empty: 0 })],
  [/^(shelf|wall)-cosmetics$/, fill('beauty 3-5', { empty: 0 })],
  [/^(shelf|wall)-media$/, fill('shopElectronics 1-2 + shopBooks 0-1', { empty: 0 })],
  [/^(shelf|wall)-medicine$/, fill('shopMedicine 4-6', { empty: 0 })],
  [/^(shelf|wall)-folded$/, fill('shopClothes 3-4', { empty: 0 })],
  [/^(shelf|wall)-gifts$/, fill('gifts 3-5', { empty: 0 })],
  [/^(shelf|wall)-appliances$/, fill('appliances 2-4', { empty: 0 })],
  [/^(shelf|wall)-bread$/, fill('bread 1-3', { empty: 0 })],
  [/^(shelf|wall)-drinks$/, fill('drinks 4-6', { empty: 0 })],
  [/^(shelf|wall)-spirits$/, fill('cellar 3-4', { empty: 0 })],
  [/^(shelf|wall)-snacks$/, fill('snacks 4-6', { empty: 0 })],
  [/^(shelf|wall)-jars$/, fill('dry 2-4', { empty: 0 })],
  [/^(gadget|screen)-wall$/, fill('shopElectronics 3-4', { empty: 0 })],
  [/^(sport-wall|ball-cage|boards|weights-rack)$/, fill('shopSports 1-3')],
  [/^gift-table$/, fill('gifts 2-4', { empty: 0 })],
  [/^book-table$/, fill('shopBooks 2-3', { empty: 0 })],
  [/^(rail|table-folded|table-shoes)/, fill('shopClothes 2-4', { empty: 0 })],
  [/^bread-/, fill('bread 2-3', { empty: 0 })],
  [/beauty/, fill('beauty 3-5', { empty: 0 })],
  [/^case-/, fill('stock 1-2')],
  [/^rack-food/, fill('dry 3-5 + tins 1-2 + drinks 1-2', { empty: 0, times: 6 })],
  [/^pallet-food/, fill('dry 1-3 + tins 1-2', { empty: 0, times: 4 })],
  [/^rack-drink/, fill('drinks 3-5 + cellar 1-2', { empty: 0, times: 6 })],
  [/^pallet-drink/, fill('drinks 1-2 + cellar 0-1', { empty: 0, times: 4 })],
  [/^rack-chemicals/, fill('chemicals 3-5', { empty: 0, times: 4 })],
  [/^pallet-chemicals/, fill('chemicals 1-2', { empty: 0, times: 3 })],
  [/^rack-building/, fill('building 3-5 + timber 0-1', { empty: 0, times: 4 })],
  [/^pallet-building/, fill('building 1-2', { empty: 0, times: 3 })],
  [/^(rack|pallet)-furniture/, fill('timber 0-1 + shopLinen 0-1', { empty: 0.3, times: 2 })],
  [/^(rack|pallet)-paper/, fill('files 1-2 + paper 1-2 + papers 0-1', { empty: 0, times: 4 })],
  [/^rack-/, fill('parcels 5-8', { empty: 0.03, times: 3 })],
  [/^pallet-/, fill('parcels 2-4', { empty: 0.05, times: 2 })],
  [/^(pallet|roll-cage)$/, fill('stock 2-3', { empty: 0.05 })],
  [/^(box|boxes|bins-sorted|bin-large)$/, fill('stock 1-3', { empty: 0.15 })],
  [/^car-/, fill('garage 0-2 + car 0-2', { empty: 0.2 })],
  [/^(lorry|bus)$/, fill('car 1-3', { rare: [['first-aid-kit', 0.4], ['diesel-can', 0.1]] })],
  [/^engine-/, fill('engine 6-9', { empty: 0 })],
  [/^desk-(office|corner|high-work|calls)|^bench-(four|six)$/, fill('officeDesk 1-3', { empty: 0.12, rare: DESK_RARE })],
  [/^(desk-|counter-civic|post-counter)/, fill('officeDesk 1-2 + paper 0-1', { empty: 0.1, rare: DESK_RARE })],
  [/^(washer|dryer)/, fill('dirty 0-2', { empty: 0.6 })],
  [/^(cafe-)/, fill('cafe 1-3')],
  [/till/, fill('till 1-2', { empty: 0.05, rare: [['cigarettes', 0.08]] })],
  [/^(soda-fountain|fast-counter|stall-counter|counter-trays)/, fill('restaurantDry 0-1 + dishes 1-2')],
  [/^steel-table$/, fill('chefs 1-3')],
  [/^cart-books$/, fill('shopBooks 1-2')],
  [/^cart-/, fill('clinic 1-3')],
  [/^rack-samples$/, fill('stock 1-2')],
  [/^counter-plain$/, fill('till 0-1 + paper 0-1 + stock 0-1', { empty: 0.1 })],
  [/^(cupboard-glass|trolley-steel|table-tools)$/, fill('clinic 2-4', { rare: [['crutch', 0.12]] })],
  [/^bench-(lab|flasks)$/, fill('science 1-3 + clinic 0-1')],
  [/^(kiosk-sweets)$/, fill('snacks 3-4', { empty: 0 })],
  [/^vat$/, fill('drinks 0-1', { empty: 0.5 })],
  [/^oven-tunnel$/, fill('bread 1-2')],
  [/^table-cutting$/, fill('linen 1-2 + instruments 0-1', { rare: [['scissors', 0.9]] })],
  [/^placer-parts$/, fill('electronics 1-2')],
  [/^bin-picture-books$/, fill('books 1-2')],
  [/^sacks-stack$/, fill('restaurantDry 1-2')],
];

/** What is in a kind of goods when nothing nearer is known. */
const BY_GOODS: Readonly<Record<Exclude<Goods, 'none'>, Of>> = {
  food: fill('pantry 2-4'), drink: fill('drinks 1-3'), medicine: fill('clinic 2-4'), tools: fill('tools 2-4'), clothes: fill('wardrobe 2-4'), books: fill('books 2-4'), electronics: fill('electronics 1-3'), home: fill('oddments 1-3'), money: fill('till 1-2'), weapons: fill('police 1-3'), records: fill('files 1-3'), fuel: fill('fuel 1-2'), materials: fill('building 1-3'),
};

/** Some rooms make something else of the same piece. */
const BY_ROLE: Readonly<Partial<Record<Role, Readonly<Record<string, Of>>>>> = {
  galley: { worktop: fill('chefs 1-3'), 'wall-cupboard': fill('restaurantDry 1-2 + chefs 0-1'), fridge: fill('restaurantCold 3-5'), 'fridge-small': fill('restaurantCold 1-3'), hob: fill('chefs 1-2'), 'sink-unit': fill('cleaners 1-3') },
  // Behind the counter of a chemist's lies what is not on its shelves.
  dispensary: { 'shelf-medicine': fill('behindCounter 3-5', { empty: 0 }), 'wall-medicine': fill('behindCounter 3-5', { empty: 0 }), 'medicine-cupboard': fill('behindCounter 3-5', { empty: 0 }) },
  medicines: { 'shelf-medicine': fill('behindCounter 3-5', { empty: 0 }), 'wall-medicine': fill('behindCounter 3-5', { empty: 0 }), 'medicine-cupboard': fill('behindCounter 3-5', { empty: 0 }) },
  child: { wardrobe: fill('wardrobe 2-4 + toys 0-1'), desk: fill('school 2-4', { rare: [['child-drawing', 0.3]] }), bookcase: fill('books 1-3 + toys 1-2', { rare: [['child-drawing', 0.15]] }), 'bookcase-low': fill('books 1-2 + toys 1-2', { rare: [['child-drawing', 0.15]] }) },
};

/** Where nothing is for sale, what stands in shops holds little. */
const NOT_SOLD: Readonly<Record<string, Of>> = {
  bags: fill('shopBags 0-1', { rare: [['tote-bag', 0.5], ['plastic-bag', 0.5]] }),
  'shelf-cartons': fill('stock 1-2', { empty: 0.1 }), 'shelf-cubes': fill('stock 1-2', { empty: 0.1 }), 'shelf-metal': fill('stock 1-3', { empty: 0.05 }), 'shelf-novels': fill('books 2-3'), 'shelf-files': fill('desk 1-2 + files 0-1'),
};

/** Pieces of the same thing in another state: the bed that is not made, the screen that was left on. */
const SAME: readonly (readonly [RegExp, string])[] = [[/-(ajar|undone|on)$/, ''], [/^television.*$/, 'television'], [/^wardrobe-(old|wide)$/, 'wardrobe'], [/^bed-.*$/, 'none']];
const plain = (piece: string): string => SAME.reduce((name, [is, to]) => (is.test(name) ? name.replace(is, to) : name), piece);

/** What a piece is filled with, by itself, by its room, and else by its goods. Null for what holds nothing. */
export function fillOf(piece: string, goods: Goods, role: Role | null, sold = false): Of | null {
  if (goods === 'none') return null;
  const name = plain(piece);
  return (role && BY_ROLE[role]?.[name]) || (!sold && NOT_SOLD[name]) || (BY_PIECE[name] ?? BY_NAME.find(([is]) => is.test(name))?.[1] ?? BY_GOODS[goods]);
}
/** Whether a piece has a line of its own, for the test that keeps new ones from being forgotten. */
export const isNamed = (piece: string): boolean => plain(piece) in BY_PIECE || BY_NAME.some(([is]) => is.test(plain(piece)));

/** A parked car has two places to look. */
export const CAR_FILLS = {
  boot: fill('car 1-3', { empty: 0.15, rare: [['petrol-can', 0.02], ['suitcase', 0.03], ['baseball-bat', 0.004], ['crowbar', 0.01]] }),
  glove: fill('glovebox 1-4', { empty: 0.08, rare: [['car-key', 0.02], ['cash-notes', 0.02], ['pistol', 0.002], ['lock-picks', 0.001]] }),
} as const;
export type CarPart = keyof typeof CAR_FILLS;

/** What will be locked once there are locks (step 5): with a key or a card, or so that it takes tools and time. Until then everything opens. */
export const LOCKS: readonly (readonly [RegExp, 'key' | 'strong'])[] = [
  [/^(safe|safe-small|cash-machine|rack-guns|cupboard-rounds|vault)$/, 'strong'],
  [/^(locker|lockers-coin|locker-school|letter-boxes|cage|filing-cabinet|cabinet-high|medicine-cupboard|fridge-medicine|cart-red|case-|counter-jewels|shelf-evidence|rack-shields|tool-chest|server-rack|desk-boss|pedestal|board-key|box-offerings|machine-|drinks-machine|snacks-machine|capsules|car-|lorry|bus|engine-|tank-fuel|.*till.*|checkout)/, 'key'],
];
export const lockOf = (piece: string): 'key' | 'strong' | null => LOCKS.find(([is]) => is.test(piece))?.[1] ?? null;
