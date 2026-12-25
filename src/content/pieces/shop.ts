import { piece, type Piece, store } from './kit.ts';

/** What shops have besides their shelves, and what those who do something for people work with. */
const GARMENTS = ['blue 1', 'red 1', 'green 1', 'plaster 2', 'asphalt 1', 'yellow 1'] as const;
const FRONTS = ['paint 2', 'wood 2', 'tile 2', 'metal 2', 'blue 1', 'plaster 2', 'wood 1', 'red 1'] as const;
/** Each colour twice: a finish is also what lies in it. */
const COOL = ['paint 2', 'paint 2', 'metal 3', 'metal 3', 'asphalt 2', 'asphalt 2'] as const;
const STEELS = ['metal 3', 'metal 2'] as const;

export const SHOP_PIECES = {
  // Where one pays.
  'till-counter': piece('till', 1.3, 0.62, 1.22, 'own', FRONTS, { stand: 'front', holds: true, goods: 'money' }),
  'till-small': piece('till', 0.8, 0.5, 1.2, 'own', FRONTS, { stand: 'front', holds: true, goods: 'money' }),
  checkout: piece('till', 1.05, 2.3, 1.3, 'own', ['paint 2', 'metal 3', 'green 1', 'red 1'], { stand: 'any', holds: true, goods: 'money' }),
  'counter-plain': piece('counter', 1.2, 0.6, 1.0, 'own', FRONTS, { stand: 'front', holds: true, goods: 'home', top: 1 }),
  'counter-phones': piece('counter', 1.2, 0.52, 0.98, 'own', ['paint 2', 'asphalt 1', 'metal 3'], { stand: 'front', holds: true, goods: 'electronics', top: 0.98 }),
  'counter-jewels': piece('counter', 1.2, 0.52, 0.98, 'own', ['wood 1', 'paint 2', 'asphalt 0'], { stand: 'front', holds: true, goods: 'home', top: 0.98 }),
  'counter-fabric': piece('counter', 1.8, 0.85, 0.9, 'own', ['wood 2', 'plaster 2'], { stand: 'any' }),
  baskets: piece('decor', 0.46, 0.36, 0.62, 'own', ['red 1', 'blue 1', 'green 1', 'yellow 1'], {}),
  trolleys: piece('decor', 0.6, 1.75, 1.02, 'own', ['metal 3', 'red 1', 'green 1']),
  queue: piece('decor', 1.6, 0.32, 0.96, 'own', ['blue 0', 'red 0', 'asphalt 1']),

  // Cold.
  chiller: store(1.2, 0.68, 2, 'own', COOL, { goods: 'drink' }),
  'chiller-open': store(1.9, 0.82, 1.98, 'own', COOL, { goods: 'food' }),
  'freezer-chest': store(1.6, 0.8, 0.88, 'own', COOL, { goods: 'food', stand: 'any' }),
  'freezer-ice': store(0.82, 0.64, 0.92, 'own', ['blue 2', 'paint 2', 'red 1'], { goods: 'food' }),
  'fruit-stand': store(1.3, 0.92, 0.98, 'own', ['wood 2', 'green 0', 'plaster 2'], { goods: 'food' }),
  'greens-stand': store(1.3, 0.92, 0.98, 'own', ['wood 2', 'green 0', 'plaster 2'], { goods: 'food' }),
  /** Its finish is its number, less one. */
  'sign-aisle': piece('decor', 0.95, 0.06, 0.42, 'own', Array.from({ length: 9 }, () => 'green 1'), { hangs: 2.05, hung: true }),
  'sale-sign': piece('decor', 0.62, 0.02, 0.86, 'own', ['red 1', 'yellow 1', 'blue 1', 'paint 2'], { hangs: 1.15 }),
  'sale-stand': piece('decor', 0.5, 0.42, 1.15, 'own', ['red 1', 'yellow 1', 'blue 1', 'paint 2'], { show: true }),
  'sale-bin': store(0.9, 0.7, 0.82, 'own', ['metal 3', 'red 1', 'yellow 1'], { goods: 'home', stand: 'any', show: true }),

  // Clothes.
  'rail-straight': store(1.35, 0.52, 1.46, 'own', GARMENTS, { goods: 'clothes', stand: 'any' }),
  'rail-round': store(0.98, 0.98, 1.36, 'own', GARMENTS, { goods: 'clothes', stand: 'any' }),
  'rail-wall': store(1.5, 0.45, 2, 'own', GARMENTS, { goods: 'clothes' }),
  'table-folded': store(1.4, 0.85, 0.94, 'own', ['wood 2', 'paint 2', 'plaster 2', 'wood 1'], { goods: 'clothes', stand: 'any' }),
  dummy: piece('decor', 0.52, 0.42, 1.8, 'own', GARMENTS, { show: true }),
  'dummy-dress': piece('decor', 0.56, 0.5, 1.78, 'own', ['red 1', 'blue 2', 'plaster 3', 'green 1', 'warmLight 1', 'asphalt 1'], { show: true }),
  'dummy-coat': piece('decor', 0.56, 0.42, 1.82, 'own', ['earth 2', 'asphalt 1', 'blue 0', 'brick 2', 'plaster 1', 'green 0'], { show: true }),
  cubicle: piece('decor', 1.05, 1.05, 2.08, 'own', ['red 1', 'blue 1', 'plaster 3', 'green 1', 'asphalt 1'], { stand: 'front' }),
  'mirror-stand': piece('decor', 0.6, 0.36, 1.72, 'own', ['wood 1', 'metal 3', 'asphalt 0']),
  'hat-stand': store(0.55, 0.55, 1.72, 'own', ['wood 1', 'metal 2'], { goods: 'clothes', stand: 'any' }),

  // Books, gifts and cards.
  'book-table': store(1.3, 0.85, 0.92, 'own', ['wood 2', 'wood 1', 'plaster 2'], { goods: 'books', stand: 'any' }),
  'cards-spinner': store(0.5, 0.5, 1.68, 'own', ['metal 3', 'paint 2', 'wood 1'], { goods: 'home', stand: 'any', show: true }),
  'gift-table': store(1.2, 0.8, 0.98, 'own', ['plaster 2', 'wood 2', 'paint 2'], { goods: 'home', stand: 'any', show: true }),

  // Tools.
  'tool-wall': store(1.25, 0.16, 1.5, 'own', ['plaster 2', 'metal 3', 'paint 1'], { goods: 'tools', hangs: 0.62 }),
  'timber-rack': store(1.3, 0.62, 2.3, 'own', ['metal 1', 'red 1', 'blue 1'], { goods: 'tools' }),
  ladders: piece('decor', 0.9, 0.3, 2.1, 'own', ['metal 3', 'yellow 1']),
  'sacks-stack': store(1.1, 0.7, 0.75, 'own', ['plaster 3', 'paint 1', 'earth 3'], { goods: 'tools', stand: 'any' }),
  'garden-tools': store(0.8, 0.45, 1.5, 'own', ['green 0', 'wood 1'], { goods: 'tools' }),

  // Electronics.
  'screen-wall': store(1.7, 0.36, 1.95, 'own', ['asphalt 0', 'metal 1', 'paint 2'], { goods: 'electronics' }),
  'phone-table': store(1.5, 0.78, 0.92, 'own', ['paint 2', 'wood 2', 'plaster 3'], { goods: 'electronics', stand: 'any' }),
  'gadget-wall': store(1.25, 0.16, 1.5, 'own', ['paint 2', 'metal 1', 'blue 1'], { goods: 'electronics', hangs: 0.62 }),

  // Sport.
  'ball-cage': store(0.8, 0.8, 1.2, 'own', STEELS, { goods: 'home', stand: 'any', show: true }),
  'sport-wall': store(1.25, 0.2, 1.6, 'own', ['plaster 2', 'blue 1', 'paint 2'], { goods: 'home', hangs: 0.55 }),
  boards: store(1.1, 0.42, 1.9, 'own', ['wood 1', 'metal 2'], { goods: 'home' }),

  // Animals.
  aquaria: piece('decor', 1.25, 0.5, 1.72, 'own', ['asphalt 1', 'wood 1', 'metal 1'], { stand: 'front' }),
  'pet-cages': piece('decor', 1.1, 0.62, 1.6, 'own', ['metal 3', 'paint 2', 'wood 2'], { stand: 'front' }),
  'pet-beds': store(0.9, 0.7, 0.72, 'own', ['blue 1', 'red 1', 'plaster 2'], { goods: 'home', stand: 'any' }),

  // Hair and nails.
  'barber-chair': piece('seat', 0.66, 0.95, 1.12, 'own', ['red 0', 'asphalt 1', 'brick 2', 'green 0', 'plaster 1'], { stand: 'any' }),
  'mirror-station': piece('counter', 1.05, 0.34, 1.95, 'own', ['wood 1', 'paint 2', 'asphalt 0', 'plaster 2'], { holds: true, goods: 'home' }),
  'wash-chair': piece('sink', 0.7, 1.35, 1.0, 'own', ['asphalt 1', 'red 0', 'brick 2'], { stand: 'any' }),
  'dryer-chair': piece('seat', 0.7, 0.78, 1.55, 'own', ['asphalt 1', 'red 0', 'blue 1'], { stand: 'any' }),
  'nail-table': piece('table', 0.95, 0.5, 0.95, 'own', ['paint 2', 'plaster 3', 'brick 3'], { stand: 'any', holds: true, goods: 'home' }),
  'salon-trolley': store(0.4, 0.36, 0.9, 'own', ['metal 3', 'red 1', 'asphalt 1'], { goods: 'home', stand: 'any' }),
  'barber-pole': piece('light', 0.26, 0.26, 1.35, 'own', ['paint 2', 'metal 3'], { show: true }),
  'massage-table': piece('bed', 0.75, 1.95, 0.72, 'own', ['blue 2', 'plaster 3', 'green 1'], { stand: 'any' }),

  // Washing for others.
  'garment-rail': store(1.7, 0.6, 1.95, 'own', ['metal 3', 'paint 2'], { goods: 'clothes' }),
  press: piece('machine', 1.25, 0.72, 1.2, 'own', ['paint 2', 'tile 3', 'metal 3'], { stand: 'front' }),

  // To keep fit.
  treadmill: piece('machine', 0.8, 1.8, 1.4, 'own', ['metal 3', 'paint 2', 'red 1'], { stand: 'any' }),
  'cross-trainer': piece('machine', 0.65, 1.6, 1.65, 'own', ['metal 3', 'paint 2', 'red 1'], { stand: 'any' }),
  'weights-rack': store(1.6, 0.55, 1.05, 'own', ['metal 3', 'paint 1', 'red 1'], { goods: 'home' }),
  'bench-press': piece('machine', 1.5, 1.6, 1.25, 'own', ['metal 3', 'red 1', 'blue 1'], { stand: 'any' }),
  'weight-tower': piece('machine', 1.15, 1.2, 2.1, 'own', ['metal 3', 'red 1', 'blue 1'], { stand: 'any' }),
  'mat-gym': piece('decor', 0.65, 1.8, 0.03, 'own', ['blue 1', 'green 1', 'red 0', 'asphalt 1'], { flat: true }),
  'boxing-bag': piece('decor', 0.7, 0.7, 2.05, 'own', ['red 1', 'blue 1', 'brick 2'], { stand: 'any' }),

  // Money and post.
  'bank-counter': piece('counter', 1.5, 0.72, 2, 'own', ['wood 2', 'plaster 2', 'blue 1'], { stand: 'front', holds: true, goods: 'money' }),
  'cash-machine': store(0.82, 0.8, 1.92, 'own', ['blue 1', 'metal 2', 'green 1'], { goods: 'money' }),
  safe: store(0.85, 0.75, 1.4, 'own', ['metal 1', 'green 0', 'asphalt 1'], { goods: 'money' }),
  'ticket-post': piece('machine', 0.36, 0.34, 1.32, 'own', ['blue 1', 'metal 3', 'red 1'], { stand: 'front' }),
  'post-counter': piece('counter', 1.5, 0.66, 1.4, 'own', ['red 1', 'plaster 2', 'wood 2'], { stand: 'front', holds: true, goods: 'records' }),
  'writing-desk': piece('table', 1.2, 0.5, 1.1, 'own', ['wood 2', 'paint 2'], { stand: 'any', top: 1.02 }),

  // Behind the shop.
  pallet: store(1.2, 1, 1.42, 'own', ['earth 3', 'plaster 2'], { goods: 'home', stand: 'any' }),
  'roll-cage': store(0.82, 0.72, 1.72, 'own', ['metal 3', 'metal 1'], { goods: 'food', stand: 'any' }),
  'hand-truck': piece('decor', 0.52, 0.5, 1.22, 'own', ['red 1', 'blue 1', 'metal 2']),
  'crates-drinks': store(0.5, 0.38, 1.0, 'own', ['yellow 1', 'red 1', 'blue 1'], { goods: 'drink', stand: 'any' }),
  'cold-rack': store(1.2, 0.5, 1.9, 'own', STEELS, { goods: 'food' }),
  'meat-rail': store(1.5, 0.6, 2.1, 'own', STEELS, { goods: 'food', stand: 'any' }),
} as const satisfies Record<string, Piece>;
