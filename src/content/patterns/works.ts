import type { PieceId } from '../furniture.ts';
import type { Ranks } from '../ranks.ts';
import { type Makes, MAKES, NEEDS_TO_MAKE, type Stores, STORES } from '../works.ts';
import { back, centred, counters, g, instead, may, maybe, one, type Part, type Pattern, type Role, row, run, single, table } from './kit.ts';

/** Industry: halls full of racks, of machines, of cars, of animals, and the few rooms beside them. */
type Lists<T> = Partial<Record<Role, T>>;
const all = <T>(list: readonly string[], of: (name: string) => T): Lists<T> => Object.fromEntries(list.map((n) => [n, of(n)])) as Lists<T>;

const place = (on: PieceId | null = 'computer'): Part[] => [{ piece: 'desk-office', u: 0, v: 0.35, turn: 0 }, ...(on ? [may({ piece: on, u: 0.1, v: 0.22, turn: 0, y: 0.74 })] : []), may({ piece: 'chair-office', u: 0.24, v: 1, turn: 2 })];
/** A machine with somebody's stool or cart by it. */
const at = (id: PieceId, ...more: Part[]): Part[] => centred([{ piece: id, u: 0, v: 0, turn: 0 }, ...more]);

const racks = (s: Stores): PieceId => `rack-${s}`;
const low = (s: Stores): PieceId => `rack-${s}-low`;
const pallet = (s: Stores): PieceId => `pallet-${s}`;
/** What else stands about where such things are kept. */
const LOOSE: Readonly<Record<Stores, readonly PieceId[]>> = {
  food: ['roll-cage', 'sacks-stack'], drink: ['crates-drinks', 'roll-cage'], building: ['stack-timber', 'stack-cement', 'stack-pipes', 'stack-bricks', 'rack-bars'], furniture: ['wardrobe-old', 'chairs-stacked', 'boxes'],
  parcels: ['roll-cage', 'roll-cage', 'cart-sacks', 'boxes'], paper: ['hand-truck', 'boxes'], chemicals: ['drum-oil', 'drum-oil', 'cans-fuel'],
};
const store = (s: Stores): readonly Ranks[] => {
  const floorOf = (id: PieceId): Ranks['units'] => [back(id)];
  // Timber and pipe lie on the floor as well, long side by long side.
  const lies: readonly Ranks[] = s === 'building' ? [{ units: [single('stack-timber'), single('stack-timber'), single('stack-pipes')], aisle: 2.4, block: 12.1, cross: 3, edge: 1.4, front: 3, bay: 6.5, size: [120, 1400] }] : [];
  return [
    { units: floorOf(racks(s)), aisle: 3, block: 27.2, cross: 3.2, edge: 1.7, front: 3, bay: 6.6, gaps: 0.03, size: [240, 1e6], tall: [4.8, 99] },
    { units: floorOf(low(s)), aisle: 3, block: 21.8, cross: 3, edge: 1.5, front: 3, bay: 6, gaps: 0.04, size: [240, 1e6], tall: [0, 4.8] },
    { units: [single(low(s))], aisle: 2.4, block: 10.9, cross: 2, edge: 1.05, front: 2.4, bay: 4.4, gaps: 0.04, size: [40, 240] },
    ...lies,
  ];
};
/** Machines in lines: what stands in one, and how far the next is. */
const line = (units: Ranks['units'], more: Partial<Ranks> = {}): readonly Ranks[] => [
  { units, aisle: 1.7, block: 13, cross: 2.6, edge: 1.4, front: 2.6, bay: 6, gaps: 0.08, between: 0.7, size: [90, 1e6], ...more },
  { units, aisle: 1.3, block: 8, cross: 1.6, edge: 1, front: 1.8, bay: 3.6, gaps: 0.05, between: 0.5, size: [0, 90], ...more },
];
const belt = (...beside: PieceId[]): Part[] => centred([{ piece: 'conveyor', u: 0, v: 0, turn: 0 }, ...beside.flatMap((id, i): Part[] => [may({ piece: id, u: (i - (beside.length - 1) / 2) * 0.9, v: 0.75, turn: 2 }), may({ piece: id, u: (i - (beside.length - 1) / 2) * 0.9, v: -0.75, turn: 0 })])]);
const LINES: Readonly<Record<Makes, readonly Ranks[]>> = {
  metal: line([at('lathe'), at('lathe'), at('press-metal'), at('bench-weld')]),
  print: line([at('press-print')], { aisle: 2.2 }),
  food: [...line([belt('stool-round', 'stool-round')], { between: 0.01, aisle: 1.8, gaps: 0 }), ...line([at('vat'), at('vat'), at('oven-tunnel')])],
  garments: line([[{ piece: 'bench-sew', u: 0, v: -0.03, turn: 0 }, may({ piece: 'stool-round', u: 0, v: 0.6, turn: 2 })]], { between: 0.25, aisle: 1.2, gaps: 0.04 }),
  plastics: line([at('moulder')], { aisle: 2 }),
  electronics: [...line([[{ piece: 'bench-solder', u: 0, v: -0.03, turn: 0 }, may({ piece: 'stool-lab', u: 0, v: 0.62, turn: 2 })]], { between: 0.1, aisle: 1.3, gaps: 0.03 }), ...line([at('placer-parts'), at('placer-parts'), belt()], { between: 0.3 })],
  timber: line([at('saw-table'), at('planer'), at('saw-table'), at('saw-band')], { between: 1.1 }),
};
/** Metres of height that lorries and buses need. Under a lower ceiling a depot has vans. */
const HIGH = [3.3, 99] as const;
const VANS: Ranks = { units: [single('car-van')], aisle: 3.4, block: 60, cross: 3.4, edge: 1.1, front: 2.4, bay: 5, gaps: 0.18, between: 1.1, size: [60, 1e6], lie: 'long', tall: [0, HIGH[0]] };

export const WORKS_RANKS: Lists<readonly Ranks[]> = {
  ...Object.fromEntries(STORES.map((s) => [`racks-${s}`, store(s)])),
  ...Object.fromEntries(MAKES.map((m) => [`line-${m}`, LINES[m]])),
  'garage-hall': [
    { units: [single('car-lifted'), single('car-saloon'), single('car-lifted'), single('car-saloon'), single('car-van'), single('car-hatch'), single('car-boxy')], aisle: 3, block: 40, cross: 0.9, edge: 0.9, front: 1.8, bay: 3.2, gaps: 0.06, between: 0.6, size: [70, 1e6], most: 6, lie: 'long', inTurn: true },
    { units: [single('car-lifted'), [...single('pit-inspection'), ...single('car-saloon')], single('car-tall'), single('lift-car')], aisle: 3.2, block: 40, cross: 0.9, edge: 0.9, front: 1.8, bay: 3.2, gaps: 0.06, between: 0.6, size: [70, 1e6], most: 6, lie: 'long', inTurn: true },
  ],
  'depot-lorry': [{ units: [single('lorry')], aisle: 5, block: 60, cross: 4, edge: 1.4, front: 3, bay: 6, gaps: 0.18, between: 1.4, size: [120, 1e6], lie: 'long', tall: HIGH }, VANS],
  'depot-bus': [{ units: [single('bus')], aisle: 5, block: 60, cross: 4, edge: 1.3, front: 3, bay: 6, gaps: 0.18, between: 1.3, size: [120, 1e6], lie: 'long', tall: HIGH }, VANS],
  barn: [{ units: [back('stall-cow')], aisle: 2.2, block: 14.2, cross: 2.2, edge: 1.1, front: 2.4, bay: 5, gaps: 0.05, size: [60, 1e6] }],
  glasshouse: [
    { units: [single('bench-plants'), single('bench-plants'), single('bench-seedlings')], aisle: 0.95, block: 9.7, cross: 1.2, edge: 0.9, front: 1.8, bay: 4, size: [30, 1e6] },
    { units: [single('bench-seedlings'), single('bench-plants')], aisle: 1, block: 12.1, cross: 1.4, edge: 0.9, front: 1.8, bay: 4, size: [30, 1e6] },
  ],
};

const HALL_WALLS = [maybe('blank', one('board-safety')), maybe('blank', one('extinguisher'))];
const RACKED = (s: Stores): readonly Pattern[] => {
  const [first = 'boxes', second = first] = LOOSE[s];
  const goods = [maybe('wall', row(pallet(s), pallet(s)), one(pallet(s))), maybe('wall', one(pallet(s)))];
  return [
    { name: 'just come in', groups: [maybe('bay', loads(s, 3), loads(s, 2)), maybe('bay', [{ piece: 'lines-floor', u: 0, v: 3.4, turn: 0 }]), maybe('wall', one('charger')), maybe('middle', single('forklift')), ...goods, maybe('wall', one(first)), maybe('blank', one('board-shifts')), ...HALL_WALLS] },
    { name: 'to be sent off', groups: [maybe('wall', one('charger')), maybe('blank', one('post-guard')), maybe('middle', single('forklift')), maybe('middle', single('wrapper')), ...goods, maybe('wall', one(second)), maybe('wall', one('pallets-empty')), ...HALL_WALLS] },
    { name: 'half done', groups: [maybe('middle', single('forklift')), maybe('wall', one('charger')), maybe('middle', single(pallet(s))), ...goods, maybe('wall', one(first)), maybe('corner', one('jack-pallet')), maybe('corner', one('cart-cleaner')), ...HALL_WALLS] },
  ];
};
/** Pallets set down behind a door for lorries, with the way in between them. */
function loads(s: Stores, n: number): Part[] {
  return [-1, 1].flatMap((side) => Array.from({ length: n }, (_, i): Part => ({ piece: pallet(s), u: side * 2.35, v: 2.1 + i * 1.35, turn: 1, ...(i > 0 ? { may: true } : {}) })));
}
const LINED = (m: Makes): readonly Pattern[] => {
  const s = NEEDS_TO_MAKE[m];
  const own: Readonly<Record<Makes, readonly PieceId[]>> = { metal: ['bin-scrap', 'rack-bars', 'stack-steel'], print: ['guillotine', 'pallet-paper'], food: ['vat', 'sink-steel', 'pallets-empty'], garments: ['rack-cloth', 'garment-rail', 'table-cutting'], plastics: ['pallet-chemicals', 'bin-scrap'], electronics: ['wall-parts', 'cabinet-high'], timber: ['stack-timber', 'bin-scrap'] };
  const [first = 'bin-scrap', second = first, third = first] = own[m];
  return [
    { name: 'a shift just over', groups: [maybe('wall', one(first)), maybe('wall', one('compressor')), maybe('blank', one('panel-control')), maybe('wall', one(pallet(s))), maybe('wall', one(second)), maybe('blank', one('board-shifts')), maybe('wall', one('tool-bench')), ...HALL_WALLS] },
    { name: 'waiting for parts', groups: [maybe('wall', one(second)), maybe('wall', one(second)), maybe('blank', one('panel-control')), maybe('wall', one(third)), maybe('wall', one('tool-chest')), maybe('middle', single('jack-pallet')), maybe('wall', one(pallet(s))), ...HALL_WALLS] },
    { name: 'a large order', groups: [maybe('wall', row(pallet(s), pallet(s)), one(pallet(s))), maybe('wall', one(first)), maybe('wall', one(third)), maybe('blank', one('panel-control')), maybe('blank', one('panel-control')), maybe('corner', one('cart-cleaner')), maybe('blank', one('board-shifts')), ...HALL_WALLS] },
  ];
};
/** What waits to be used, or to be sent. */
const KEPT = (s: Stores): readonly Pattern[] => {
  const [first = 'boxes', second = first] = LOOSE[s];
  return [
    { name: 'racked', groups: [maybe('blank', ...run(low(s), 3)), maybe('facing', ...run(low(s), 2)), g('wall', one(pallet(s)), one(first)), maybe('wall', one(first)), maybe('corner', one('jack-pallet'))] },
    { name: 'set down', groups: [g('wall', ...run(pallet(s), 4)), maybe('wall', ...run(pallet(s), 3)), maybe('wall', one(first)), maybe('blank', one(low(s))), maybe('corner', one('hand-truck'))] },
    { name: 'counted', groups: [g('wall', ...run(pallet(s), 3)), maybe('wall', one(second)), maybe('blank', ...run(low(s), 2)), maybe('wall', place('papers')), maybe('corner', one('scales'))] },
  ];
};
/** In a garage too small for two cars side by side. */
const LEFT = instead('middle', 'engine', single('car-lifted'), single('car-hatch'), single('car-boxy'), single('lift-car'));
const LORRIES: readonly Pattern[] = [
  { name: 'home for the night', groups: [maybe('wall', one('tool-bench')), maybe('wall', one('rack-tyres')), maybe('blank', one('board-keys')), maybe('middle', single('brush-wash')), maybe('wall', one('compressor')), maybe('wall', one('drum-oil')), maybe('corner', one('cones')), maybe('blank', one('ladder-wall')), ...HALL_WALLS] },
  { name: 'being washed', groups: [maybe('middle', single('brush-wash')), maybe('middle', single('brush-wash')), maybe('blank', one('reel-hose')), maybe('wall', one('rack-tyres')), maybe('wall', one('tool-chest')), maybe('corner', one('cones')), maybe('wall', one('bin-scrap')), ...HALL_WALLS] },
  { name: 'something leaks', groups: [maybe('wall', one('tool-bench')), maybe('blank', one('tool-wall')), maybe('wall', one('drum-oil')), maybe('wall', one('drum-oil')), maybe('wall', one('rack-tyres')), maybe('blank', one('board-keys')), maybe('corner', one('jack-pallet')), ...HALL_WALLS] },
];

export const WORKS_PATTERNS: Lists<readonly Pattern[]> = {
  ...Object.fromEntries(STORES.flatMap((s) => [[`racks-${s}`, RACKED(s)], [`kept-${s}`, KEPT(s)]])),
  ...Object.fromEntries(MAKES.map((m) => [`line-${m}`, LINED(m)])),
  'garage-hall': [
    { name: 'tyres and a bench', groups: [LEFT, maybe('blank', ...run('rack-tyres', 2)), maybe('wall', one('tool-bench')), maybe('wall', one('changer-tyres')), maybe('wall', one('tool-chest')), maybe('wall', one('compressor')), maybe('blank', one('tool-wall')), maybe('wall', one('drum-oil')), maybe('corner', one('crane-engine')), ...HALL_WALLS] },
    { name: 'an engine out', groups: [LEFT, maybe('wall', one('tool-bench')), maybe('blank', one('tool-wall')), maybe('middle', single('crane-engine')), maybe('wall', one('tool-chest')), maybe('blank', one('rack-tyres')), maybe('wall', one('drum-oil')), maybe('wall', one('drum-oil')), maybe('blank', ...run('wall-parts', 2)), ...HALL_WALLS] },
    { name: 'busy with tyres', groups: [LEFT, maybe('blank', ...run('rack-tyres', 3)), maybe('wall', one('changer-tyres')), maybe('wall', one('changer-tyres')), maybe('wall', one('compressor')), maybe('wall', one('tool-bench')), maybe('corner', one('cones')), maybe('blank', one('wall-parts')), ...HALL_WALLS] },
  ],
  'depot-lorry': LORRIES,
  'depot-bus': LORRIES,
  barn: [
    { name: 'hay to the roof', groups: [maybe('wall', ...run('bales-hay', 3)), maybe('wall', ...run('bales-hay', 2)), maybe('wall', one('trough')), maybe('wall', one('trough')), maybe('blank', one('garden-tools')), maybe('corner', one('hand-truck')), maybe('middle', single('tractor'))] },
    { name: 'the tractor inside', groups: [g('middle', single('tractor'), single('bales-hay')), maybe('wall', ...run('bales-hay', 2)), maybe('wall', one('trough')), maybe('wall', one('sacks-stack')), maybe('blank', one('garden-tools')), maybe('wall', one('tool-bench'))] },
    { name: 'feeding time', groups: [maybe('wall', ...run('trough', 2)), maybe('wall', ...run('trough', 2)), maybe('wall', one('bales-hay')), maybe('wall', one('sacks-stack')), maybe('wall', one('sacks-stack')), maybe('blank', one('garden-tools')), maybe('corner', one('drum-oil'))] },
  ],
  glasshouse: [
    { name: 'in rows', groups: [maybe('wall', one('bench-seedlings')), maybe('blank', one('garden-tools')), maybe('wall', one('sacks-stack')), maybe('corner', one('hand-truck')), maybe('corner', one('drum-oil'))] },
    { name: 'potting', groups: [maybe('wall', one('table-folding')), maybe('wall', one('sacks-stack')), maybe('blank', one('shelf-metal')), maybe('blank', one('garden-tools')), maybe('corner', one('planter'))] },
    { name: 'just watered', groups: [maybe('blank', one('reel-hose')), maybe('wall', one('bench-plants')), maybe('corner', one('plant-tall')), maybe('wall', one('water-tank')), maybe('blank', one('garden-tools'))] },
  ],
  'tank-hall': [
    { name: 'a ladder and a hatch', groups: [g('blank', one('ladder-tank')), g('blank', one('hatch-tank')), maybe('corner', one('drum-oil')), maybe('blank', one('board-safety'))] },
    { name: 'measured', groups: [g('blank', one('hatch-tank')), g('blank', one('ladder-tank')), maybe('wall', one('pump')), maybe('blank', one('board-safety'))] },
    { name: 'pumped empty', groups: [g('blank', one('ladder-tank')), g('wall', one('pump')), g('blank', one('hatch-tank')), maybe('blank', one('switch-board')), maybe('blank', one('pipes'))] },
  ],

  'works-office': [
    { name: 'two at their desks', groups: [g('wall', place(), one('desk')), maybe('wall', place('papers')), maybe('blank', ...run('cabinet-high', 2)), maybe('wall', one('chair-metal')), maybe('corner', one('water-cooler')), maybe('blank', one('board-shifts'))] },
    { name: 'papers from every lorry', groups: [g('wall', place('papers'), one('desk')), maybe('blank', ...run('wall-files', 2)), maybe('wall', one('copier')), maybe('wall', place()), maybe('blank', one('board-shifts')), maybe('corner', one('coat-stand'))] },
    { name: 'the one in charge', groups: [g('blank', [{ piece: 'desk-boss', u: 0, v: 1.42, turn: 2 }, may({ piece: 'chair-boss', u: 0, v: 0.56, turn: 0 }), may({ piece: 'chair-metal', u: 0.4, v: 2.15, turn: 2 })], place(), one('desk')), maybe('wall', place()), maybe('blank', one('cabinet-high')), maybe('blank', one('board-shifts')), maybe('corner', one('plant-tall'))] },
  ],
  drivers: [
    { name: 'sign here', groups: [g('blank', ...counters('desk-high', 1, { back: ['cabinet-high'], gap: 0.9 }), one('desk-high'), one('desk')), g('wall', one('chairs-row'), one('chair-metal')), maybe('blank', one('drinks-machine')), maybe('blank', one('map-wall'))] },
    { name: 'waiting for a bay', groups: [g('wall', one('chairs-row'), one('chair-metal')), g('blank', ...counters('desk-high', 1, { gap: 0.9 }), one('desk-high'), one('desk')), maybe('blank', one('drinks-machine')), maybe('corner', one('bin-twin')), maybe('blank', one('board-shifts'))] },
    { name: 'coffee for the road', groups: [g('blank', one('drinks-machine')), g('wall', one('desk-high'), one('desk')), g('wall', table('table-two', 'chair-metal', [1, 0, 1, 1]), one('chair-metal')), maybe('blank', one('map-wall')), maybe('corner', one('water-cooler'))] },
  ],
  cage: [
    { name: 'locked away', groups: [g('blank', ...run('wall-cartons', 5)), maybe('blank', ...run('wall-cartons', 4)), maybe('blank', one('safe')), maybe('corner', one('roll-cage'))] },
    { name: 'behind mesh', groups: [g('blank', ...run('cage', 3)), maybe('middle', row('fence-mesh', 'fence-mesh')), maybe('blank', ...run('wall-appliances', 3)), maybe('corner', one('roll-cage')), maybe('wall', one('desk'))] },
    { name: 'counted twice', groups: [g('blank', ...run('wall-appliances', 3)), maybe('blank', ...run('wall-cartons', 3)), maybe('wall', place('papers')), maybe('corner', one('scales'))] },
  ],
  toolroom: [
    { name: 'every tool in its place', groups: [g('blank', one('tool-wall')), g('wall', one('tool-bench')), maybe('blank', ...run('wall-tools', 3)), maybe('wall', one('tool-chest')), maybe('blank', one('wall-parts'))] },
    { name: 'over a counter', groups: [g('blank', ...counters('desk-high', 1, { back: ['wall-tools', 'wall-parts'], gap: 0.9 }), one('tool-bench')), maybe('blank', ...run('wall-parts', 2)), maybe('wall', one('tool-chest')), maybe('blank', one('tool-wall'))] },
    { name: 'being sharpened', groups: [g('wall', one('tool-bench')), g('wall', one('tool-bench'), one('tool-chest')), maybe('blank', ...run('wall-parts', 3)), maybe('wall', one('saw-band')), maybe('blank', one('tool-wall'))] },
  ],
  quality: [
    { name: 'one of every hundred', groups: [g('wall', one('bench-lab'), one('table-folding')), maybe('blank', one('cupboard-glass')), maybe('wall', place()), maybe('blank', one('wall-files')), maybe('corner', one('scales'))] },
    { name: 'measured and weighed', groups: [g('wall', one('bench-flasks'), one('table-folding')), maybe('corner', one('scales')), maybe('blank', ...run('wall-parts', 2)), maybe('wall', place('papers')), maybe('blank', one('notice'))] },
    { name: 'what came back', groups: [g('wall', one('table-folding'), one('bench-lab')), maybe('wall', one('table-folding')), maybe('blank', ...run('wall-cartons', 3)), maybe('wall', place()), maybe('corner', one('boxes'))] },
  ],
  'front-office': [
    { name: 'your car will be ready at five', groups: [g('blank', ...counters('desk-front', 1, { back: ['cabinet-low'], gap: 0.9 }), one('desk-front'), one('desk')), g('wall', ...run('chairs-row', 1), one('chair-metal')), maybe('blank', one('drinks-machine')), maybe('blank', one('board-keys')), maybe('corner', one('plant-tall'))] },
    { name: 'magazines from last year', groups: [g('wall', one('chairs-row'), one('chair-metal')), g('blank', place(), one('desk')), maybe('wall', one('table-coffee')), maybe('blank', one('board-keys')), maybe('corner', one('water-cooler')), maybe('blank', one('television'))] },
    { name: 'the price of tyres', groups: [g('blank', one('desk-front'), one('desk')), g('wall', one('sofa-two'), one('chair-metal')), maybe('blank', one('rack-tyres')), maybe('blank', one('board-keys')), maybe('corner', one('coat-stand'))] },
  ],
  'oil-store': [
    { name: 'drums', groups: [g('wall', ...run('drum-oil', 3)), maybe('blank', one('cans-fuel')), maybe('blank', one('board-safety'))] },
    { name: 'cans', groups: [g('blank', one('cans-fuel'), one('drum-oil')), maybe('wall', ...run('drum-oil', 2)), maybe('corner', one('mop'))] },
    { name: 'some of each', groups: [g('wall', one('drum-oil')), maybe('blank', one('cans-fuel')), maybe('blank', one('wall-paint')), maybe('wall', one('drum-oil'))] },
  ],
  'fuel-store': [
    { name: 'a tank and a pump', groups: [g('wall', one('tank-fuel'), one('drum-oil')), g('wall', one('pump-fuel')), maybe('wall', ...run('drum-oil', 3)), maybe('blank', one('board-safety'))] },
    { name: 'two pumps', groups: [g('wall', one('pump-fuel')), maybe('wall', one('pump-fuel')), maybe('wall', one('tank-fuel')), maybe('blank', ...run('cans-fuel', 2)), maybe('blank', one('board-safety'))] },
    { name: 'drums to spare', groups: [g('wall', ...run('drum-oil', 4)), g('wall', one('pump-fuel'), one('drum-oil')), maybe('blank', one('cans-fuel')), maybe('wall', one('tank-fuel')), maybe('blank', one('extinguisher'))] },
  ],
  'duty-room': [
    { name: 'who drives what', groups: [g('wall', place(), one('desk')), maybe('blank', one('board-keys')), maybe('blank', one('board-shifts')), maybe('wall', one('sofa-two')), maybe('blank', ...run('locker', 2)), maybe('corner', one('water-cooler'))] },
    { name: 'the radio is on', groups: [g('wall', [{ piece: 'desk-radio', u: 0, v: 0.41, turn: 0 }, may({ piece: 'chair-office', u: 0, v: 1.12, turn: 2 })], place(), one('desk')), maybe('blank', one('map-wall')), maybe('blank', one('board-keys')), maybe('middle', table('table-dine', 'chair-metal', [2, 2, 0, 0])), maybe('blank', ...run('locker', 2))] },
    { name: 'between two tours', groups: [g('wall', place('papers'), one('desk')), g('middle', table('table-dine', 'chair-metal', [2, 2, 0, 0]), table('table-two', 'chair-metal', [1, 1, 0, 0]), single('chair-metal')), maybe('blank', one('drinks-machine')), maybe('blank', one('board-keys')), maybe('blank', one('board-shifts'))] },
  ],
  'feed-store': [
    { name: 'sacks', groups: [g('wall', ...run('sacks-stack', 3)), maybe('wall', ...run('sacks-stack', 2)), maybe('corner', one('hand-truck')), maybe('blank', one('garden-tools')), maybe('corner', one('scales'))] },
    { name: 'bales', groups: [g('wall', ...run('bales-hay', 2), one('sacks-stack')), maybe('wall', one('sacks-stack')), maybe('blank', one('garden-tools')), maybe('corner', one('drum-oil'))] },
    { name: 'a bit of everything', groups: [g('wall', one('sacks-stack')), maybe('wall', one('bales-hay')), maybe('blank', one('shelf-metal')), maybe('blank', one('garden-tools')), maybe('wall', one('sacks-stack'))] },
  ],
};

export const WORKS_NEEDS: Lists<readonly (readonly PieceId[])[]> = {
  ...Object.fromEntries(STORES.flatMap((s) => [[`racks-${s}`, [[low(s), pallet(s)]]], [`kept-${s}`, [[pallet(s), ...LOOSE[s].slice(0, 1), 'boxes']]]])),
  ...all(MAKES.map((m) => `line-${m}`), () => [['panel-control', 'tool-bench', 'compressor']]),
  'garage-hall': [['tool-bench', 'tool-chest', 'rack-tyres']], 'tank-hall': [['hatch-tank']], barn: [['trough', 'sacks-stack']], glasshouse: [['bench-seedlings', 'sacks-stack', 'planter']],
  'works-office': [['desk-office', 'desk', 'table-small'], ['chair-office', 'chair-metal']], drivers: [['chairs-row', 'chair-metal']], cage: [['wall-cartons', 'shelf-metal', 'boxes']], toolroom: [['tool-bench', 'table-folding']], quality: [['bench-lab', 'table-folding']],
  'front-office': [['chairs-row', 'chair-metal']], 'oil-store': [['drum-oil', 'cans-fuel']], 'fuel-store': [['drum-oil']], 'duty-room': [['desk-office', 'desk', 'table-small'], ['chair-office', 'chair-metal']], 'feed-store': [['sacks-stack', 'boxes']],
};
export const WORKS_EXTRAS: Lists<readonly PieceId[]> = {
  ...Object.fromEntries(STORES.flatMap((s) => [[`racks-${s}`, [pallet(s), ...LOOSE[s], 'pallets-empty', pallet(s), 'jack-pallet']], [`kept-${s}`, [low(s), pallet(s), ...LOOSE[s], 'pallets-empty']]])),
  ...Object.fromEntries(MAKES.map((m) => [`line-${m}`, [pallet(NEEDS_TO_MAKE[m]), 'tool-chest', 'panel-control', 'bin-scrap', 'cabinet-high', 'roll-cage', 'pallets-empty', 'wall-parts']])),
  'garage-hall': ['rack-tyres', 'wall-parts', 'tool-chest', 'drum-oil', 'compressor', 'wall-tools', 'locker', 'cones'], 'depot-lorry': ['rack-tyres', 'drum-oil', 'locker', 'wall-parts', 'cones', 'bin-scrap'], 'depot-bus': ['rack-tyres', 'drum-oil', 'locker', 'wall-parts', 'cones', 'bin-large'],
  barn: ['bales-hay', 'trough', 'sacks-stack', 'garden-tools', 'boxes'], glasshouse: ['sacks-stack', 'planter', 'shelf-metal', 'bench-seedlings', 'plant-tall'],
  'works-office': ['filing-cabinet', 'cabinet-high', 'chair-metal', 'plant', 'copier', 'coat-stand'], drivers: ['chair-metal', 'plant', 'cabinet-high', 'water-cooler'], cage: ['wall-cartons', 'wall-appliances', 'boxes', 'roll-cage'], toolroom: ['wall-tools', 'wall-parts', 'tool-chest', 'locker'], quality: ['wall-files', 'cabinet-high', 'boxes', 'stool-lab'],
  'front-office': ['chair-metal', 'plant', 'filing-cabinet', 'water-cooler'], 'oil-store': ['drum-oil', 'cans-fuel'], 'fuel-store': ['drum-oil', 'cans-fuel', 'cones'], 'duty-room': ['locker', 'chair-metal', 'filing-cabinet', 'plant', 'water-cooler'], 'feed-store': ['sacks-stack', 'bales-hay', 'boxes', 'shelf-metal'],
};
export const WORKS_ON_WALLS: Lists<readonly PieceId[]> = {
  ...all([...STORES.map((s) => `racks-${s}`), ...MAKES.map((m) => `line-${m}`), 'depot-lorry', 'depot-bus'], (): PieceId[] => ['board-safety', 'clock', 'pipes', 'extinguisher', 'notice', 'ladder-wall']),
  'garage-hall': ['calendar', 'clock', 'board-safety', 'pipes', 'poster'], 'tank-hall': ['pipes'], barn: ['ladder-wall', 'lamp-wall'], 'works-office': ['clock', 'calendar', 'map-wall', 'notice'], drivers: ['clock', 'notice', 'poster'], toolroom: ['clock', 'calendar', 'board-safety'], quality: ['clock', 'notice', 'poster'],
  'front-office': ['clock', 'poster', 'calendar', 'picture'], 'oil-store': ['board-safety'], 'fuel-store': ['board-safety', 'pipes'], 'duty-room': ['clock', 'map-wall', 'calendar', 'notice'], 'feed-store': ['calendar'], cage: ['notice', 'clock'],
};
export const WORKS_ON_TOP: Lists<readonly PieceId[]> = { 'works-office': ['papers', 'phone-desk', 'books', 'kettle'], drivers: ['papers', 'glasses'], 'front-office': ['papers', 'phone-desk', 'vase'], 'duty-room': ['papers', 'radio', 'kettle', 'glasses'], quality: ['papers', 'flasks'], toolroom: ['papers', 'radio'] };
export const WORKS_ABOUT: Lists<readonly PieceId[]> = {
  ...all(STORES.map((s) => `racks-${s}`), (): PieceId[] => ['box', 'papers', 'box']), ...all(MAKES.map((m) => `line-${m}`), (): PieceId[] => ['box', 'papers']), ...all(STORES.map((s) => `kept-${s}`), (): PieceId[] => ['box', 'papers']),
  'garage-hall': ['box', 'papers', 'shoes'], 'depot-lorry': ['box'], 'depot-bus': ['papers', 'bags'], barn: ['box'], cage: ['box'], toolroom: ['box'], 'works-office': ['papers', 'bags'], 'duty-room': ['bags', 'papers'],
};
export const WORKS_FULL: Lists<number> = {
  ...all(STORES.map((s) => `racks-${s}`), () => 0.34), ...all(STORES.map((s) => `kept-${s}`), () => 0.4), ...all(MAKES.map((m) => `line-${m}`), () => 0.3),
  'garage-hall': 0.42, 'depot-lorry': 0.4, 'depot-bus': 0.4, barn: 0.4, glasshouse: 0.42, 'tank-hall': 0.08, 'works-office': 0.32, drivers: 0.28, cage: 0.4, toolroom: 0.38, quality: 0.34, 'front-office': 0.28, 'oil-store': 0.36, 'fuel-store': 0.3, 'duty-room': 0.3, 'feed-store': 0.38,
};
