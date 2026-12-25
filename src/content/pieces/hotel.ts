import { piece, type Piece, store } from './kit.ts';

/** Where people sleep away from home, from a guesthouse to a tower. */
const WOODS = ['wood 1', 'wood 2', 'plaster 2', 'wood 0'] as const;
const CLOTHS = ['blue 1', 'red 1', 'green 1', 'earth 2', 'plaster 2'] as const;
export const HOTEL_PIECES = {
  // Rooms.
  'bed-hotel': piece('bed', 1.6, 2.12, 1.25, 'own', CLOTHS, { stand: 'any', holds: true, goods: 'none' }),
  'bed-hotel-single': piece('bed', 1.1, 2.12, 1.25, 'own', CLOTHS, { stand: 'any', holds: true, goods: 'none' }),
  'bed-king': piece('bed', 2, 2.2, 1.5, 'own', CLOTHS, { stand: 'any', holds: true, goods: 'none' }),
  'bedside-lamp': store(0.48, 0.42, 1.02, 'own', WOODS, { goods: 'home', stand: null }),
  'desk-room': piece('table', 1.3, 0.5, 0.76, 'own', WOODS, { stand: 'any', holds: true, goods: 'records', top: 0.76 }),
  'rack-luggage': piece('decor', 0.85, 0.48, 0.5, 'own', WOODS),
  suitcase: store(0.5, 0.3, 0.7, 'own', ['blue 1', 'red 1', 'metal 1', 'earth 2', 'yellow 1'], { goods: 'clothes', stand: null }),
  minibar: store(0.52, 0.5, 0.86, 'own', WOODS, { goods: 'drink', top: 0.86 }),
  'wardrobe-room': store(1.05, 0.6, 2.1, 'own', WOODS, { goods: 'clothes' }),
  'safe-small': store(0.42, 0.38, 0.62, 'own', ['metal 1', 'asphalt 1'], { goods: 'money', stand: null }),
  'television-wall': piece('screen', 1.15, 0.07, 0.68, 'own', ['asphalt 0', 'asphalt 1'], { hangs: 1.02 }),
  'mirror-long': piece('decor', 0.5, 0.04, 1.5, 'own', WOODS, { hangs: 0.3 }),
  'picture-wide': piece('decor', 1.3, 0.03, 0.62, 'own', ['wood 1', 'wood 2', 'metal 3', 'yellow 1'], { hangs: 1.32 }),
  'lamp-wall': piece('light', 0.2, 0.16, 0.32, 'own', ['yellow 1', 'metal 3', 'wood 1'], { hangs: 1.5 }),
  'phone-room': piece('decor', 0.22, 0.2, 0.12, 'own', ['paint 2', 'asphalt 1', 'red 0'], { small: true }),
  'tray-tea': piece('decor', 0.42, 0.3, 0.2, 'own', ['wood 1', 'metal 3'], { small: true }),
  'tray-left': piece('decor', 0.48, 0.36, 0.12, 'own', ['metal 3', 'wood 1']),
  // The bathroom.
  vanity: piece('sink', 0.95, 0.5, 0.88, 'own', ['wood 1', 'paint 2', 'asphalt 1'], { stand: 'front' }),
  'shower-glass': piece('bath', 0.88, 0.88, 2.02, 'own', ['paint 2', 'metal 3'], { stand: 'front' }),
  'robe-hook': store(0.5, 0.16, 1.25, 'own', ['paint 2', 'blue 2', 'plaster 3'], { goods: 'clothes', hangs: 0.6, stand: null }),
  // The lobby.
  'desk-grand': piece('counter', 3.2, 0.95, 1.16, 'own', ['wood 1', 'plaster 3', 'asphalt 0', 'wood 0'], { stand: 'any', holds: true, goods: 'money' }),
  'rack-keys': piece('decor', 1.5, 0.14, 0.95, 'own', WOODS, { hangs: 1.15 }),
  'cart-luggage': piece('decor', 1.1, 0.62, 1.8, 'own', ['yellow 1', 'metal 3']),
  'table-vase': piece('table', 1.15, 1.15, 1.5, 'own', WOODS, { stand: 'any' }),
  'rug-grand': piece('decor', 3.2, 2.2, 0.02, 'own', ['red 1', 'blue 1', 'green 0', 'earth 2'], { flat: true }),
  chandelier: piece('light', 1.2, 1.2, 0.75, 'own', ['yellow 1', 'metal 3'], { hangs: 2.45, hung: true }),
  // Breakfast.
  buffet: piece('counter', 2.2, 0.85, 1.32, 'own', ['wood 1', 'plaster 3', 'wood 2'], { stand: 'any', holds: true, goods: 'food' }),
  // Behind the scenes.
  'cart-rooms': store(1.25, 0.56, 1.25, 'own', ['blue 1', 'earth 2', 'green 1'], { goods: 'home' }),
  'rack-towels': store(0.95, 0.42, 1.7, 'own', ['metal 3', 'wood 2'], { goods: 'home' }),
  'machine-ice': store(0.78, 0.74, 1.72, 'own', ['metal 3', 'paint 2'], { goods: 'drink' }),
  // The pool.
  'pool-long': piece('decor', 9, 4.2, 0.03, 'own', ['paint 2', 'tile 3'], { flat: true }),
  'pool-short': piece('decor', 5.4, 3, 0.03, 'own', ['paint 2', 'tile 3'], { flat: true }),
  lounger: piece('seat', 0.66, 1.9, 0.7, 'own', ['paint 2', 'wood 2', 'blue 2']),
  'rail-pool': piece('decor', 0.6, 0.5, 0.9, 'own', ['metal 3', 'metal 2']),
} as const satisfies Record<string, Piece>;
