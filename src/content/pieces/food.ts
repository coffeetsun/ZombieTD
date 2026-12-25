import { piece, type Piece, store } from './kit.ts';

/** Where people eat and drink, and the kitchens behind. */
const WOODS = ['wood 2', 'wood 1', 'plaster 2', 'paint 2', 'earth 3', 'asphalt 1'] as const;
const SEATS = ['red 0', 'brick 2', 'green 0', 'blue 0', 'earth 2', 'asphalt 1'] as const;
const STEELS = ['metal 3', 'metal 2'] as const;
const BARS = ['wood 1', 'wood 2', 'asphalt 1', 'red 0', 'green 0', 'plaster 2'] as const;

export const FOOD_PIECES = {
  'table-two': piece('table', 0.68, 0.68, 0.74, 'own', WOODS, { top: 0.74 }),
  'table-dine': piece('table', 1.2, 0.72, 0.74, 'own', WOODS, { stand: 'any', top: 0.74 }),
  'table-cloth': piece('table', 1, 1, 0.75, 'own', ['paint 2', 'red 1', 'plaster 3', 'blue 2'], { top: 0.75 }),
  'table-bistro': piece('table', 0.64, 0.64, 0.74, 'own', ['paint 2', 'asphalt 1', 'tile 2'], { top: 0.74 }),
  'table-long': piece('table', 2.2, 0.8, 0.75, 'own', WOODS, { stand: 'any', top: 0.75 }),
  'table-high': piece('table', 0.62, 0.62, 1.06, 'own', BARS, { top: 1.06 }),
  'table-grill': piece('table', 1.2, 0.8, 0.76, 'own', ['wood 1', 'asphalt 1'], { stand: 'any' }),
  'chair-dine': piece('seat', 0.42, 0.46, 0.86, 'own', WOODS),
  'chair-metal': piece('seat', 0.42, 0.46, 0.8, 'own', ['metal 3', 'red 1', 'yellow 1', 'green 1', 'paint 2']),
  'chair-pad': piece('seat', 0.46, 0.48, 0.88, 'own', SEATS),
  'stool-bar': piece('seat', 0.36, 0.36, 0.76, 'own', BARS),
  'stool-round': piece('seat', 0.34, 0.34, 0.46, 'own', SEATS),
  booth: piece('seat', 1.25, 0.62, 1.12, 'own', SEATS),

  'bar-counter': piece('counter', 1.5, 0.62, 1.08, 'own', BARS, { stand: 'any', holds: true, goods: 'drink', top: 1.08 }),
  'back-bar': store(1.5, 0.38, 2.12, 'own', ['wood 1', 'wood 0', 'asphalt 1', 'wood 2'], { goods: 'drink' }),
  'noodle-counter': piece('counter', 1.5, 0.55, 1.2, 'own', ['wood 2', 'wood 1', 'red 0', 'plaster 2'], { stand: 'any' }),
  'board-lean': piece('table', 1.5, 0.36, 0.9, 'own', BARS, { stand: 'any', top: 0.9 }),
  'cafe-counter': piece('counter', 1.5, 0.72, 1.28, 'own', ['wood 2', 'paint 2', 'green 0', 'blue 1', 'plaster 2', 'asphalt 1'], { stand: 'front', holds: true, goods: 'food' }),
  'cafe-till': piece('till', 1.0, 0.72, 1.28, 'own', ['wood 2', 'paint 2', 'green 0', 'blue 1', 'plaster 2', 'asphalt 1'], { stand: 'front', holds: true, goods: 'money' }),
  'bread-case': store(1.4, 0.75, 1.3, 'own', ['wood 2', 'plaster 2', 'paint 2'], { goods: 'food' }),
  'bread-island': store(1.4, 0.9, 0.95, 'own', ['wood 2', 'plaster 2', 'wood 1'], { goods: 'food', stand: 'any', show: true }),
  'tray-stand': piece('decor', 0.5, 0.45, 1.05, 'own', ['wood 2', 'metal 3']),
  'fast-counter': piece('till', 1.5, 0.72, 1.32, 'own', ['red 1', 'yellow 1', 'metal 2', 'green 0'], { stand: 'front', holds: true, goods: 'money' }),
  'order-post': piece('machine', 0.5, 0.36, 1.72, 'own', ['paint 2', 'asphalt 0', 'red 1'], { stand: 'front' }),
  'tray-bin': piece('decor', 0.56, 0.52, 1.22, 'own', ['wood 1', 'red 1', 'green 0', 'metal 2']),
  'soda-fountain': store(0.95, 0.65, 1.55, 'own', ['metal 3', 'red 1'], { goods: 'drink' }),

  'menu-board': piece('light', 1.6, 0.06, 0.62, 'own', ['asphalt 0', 'wood 0', 'red 0', 'green 0'], { hangs: 1.72 }),
  'menu-strips': piece('decor', 1.25, 0.03, 0.62, 'own', ['plaster 3', 'yellow 1'], { hangs: 1.5 }),
  chalkboard: piece('decor', 0.8, 0.04, 1.05, 'own', ['wood 1', 'wood 2'], { hangs: 1.05 }),
  'lantern-red': piece('light', 0.34, 0.34, 0.5, 'own', ['red 1', 'paint 2'], { hangs: 1.85, hung: true }),
  'lamp-shade': piece('light', 0.42, 0.42, 0.42, 'own', ['asphalt 0', 'red 1', 'green 0', 'yellow 1', 'metal 3'], { hangs: 1.8, hung: true }),
  noren: piece('decor', 1.1, 0.04, 0.6, 'own', ['blue 0', 'red 1', 'earth 1'], { hangs: 1.55 }),
  'fish-lucky': piece('decor', 0.9, 0.42, 1.3, 'own', ['wood 0', 'red 0'], { stand: null }),
  jukebox: piece('machine', 0.82, 0.62, 1.5, 'own', ['red 0', 'wood 1', 'blue 0'], { stand: 'front' }),
  darts: piece('decor', 0.6, 0.08, 0.6, 'own', ['asphalt 0', 'wood 0'], { hangs: 1.35 }),
  'pool-table': piece('table', 2.4, 1.3, 0.82, 'own', ['wood 1', 'wood 0'], { stand: 'any' }),
  'arcade': piece('machine', 0.7, 0.85, 1.78, 'own', ['blue 1', 'red 1', 'asphalt 0'], { stand: 'front' }),
  condiments: piece('decor', 0.26, 0.14, 0.2, 'own', ['wood 1', 'red 1'], { small: true }),
  bowls: piece('decor', 0.36, 0.3, 0.1, 'own', ['red 1', 'paint 2', 'blue 1'], { small: true }),
  glasses: piece('decor', 0.3, 0.2, 0.16, 'own', ['glass 4', 'warmLight 1'], { small: true }),
  'tap-tower': piece('decor', 0.4, 0.2, 0.42, 'own', ['metal 3', 'warmLight 1'], { small: true }),
  'coffee-machine': piece('decor', 0.72, 0.5, 0.46, 'own', ['metal 3', 'red 1', 'asphalt 1'], { small: true }),

  // Kitchens.
  range: piece('cooker', 1.2, 0.8, 0.95, 'own', STEELS, { stand: 'front' }),
  'range-hood': piece('decor', 1.3, 0.8, 0.5, 'own', STEELS, { hangs: 1.8 }),
  'noodle-boiler': piece('cooker', 0.65, 0.7, 1.05, 'own', STEELS, { stand: 'front' }),
  fryer: piece('cooker', 0.5, 0.75, 1.08, 'own', STEELS, { stand: 'front' }),
  griddle: piece('cooker', 0.95, 0.75, 1.08, 'own', STEELS, { stand: 'front' }),
  'deck-oven': piece('cooker', 1.35, 0.95, 1.72, 'own', STEELS, { stand: 'front' }),
  'steel-table': piece('table', 1.3, 0.7, 0.9, 'own', STEELS, { stand: 'front', holds: true, goods: 'food', top: 0.9 }),
  'sink-steel': piece('sink', 1.2, 0.7, 1.2, 'own', STEELS, { stand: 'front' }),
  'fridge-steel': piece('fridge', 1.2, 0.8, 1.96, 'own', STEELS, { stand: 'front', holds: true, goods: 'food' }),
  dishwasher: piece('machine', 0.64, 0.7, 1.46, 'own', STEELS, { stand: 'front' }),
  'dish-shelf': store(1.2, 0.34, 0.62, 'own', STEELS, { hangs: 1.32, goods: 'home' }),
  mixer: piece('machine', 0.6, 0.62, 1.32, 'own', ['paint 2', 'metal 3', 'red 1'], { stand: 'front' }),
  'bread-rack': store(0.62, 0.7, 1.75, 'own', STEELS, { goods: 'food', stand: 'any' }),
  'stock-pot': piece('decor', 0.42, 0.42, 0.42, 'own', STEELS, { small: true }),
} as const satisfies Record<string, Piece>;
