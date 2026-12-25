import { piece, type Piece, store } from './kit.ts';

/** Where children learn, from the ones who nap at noon to those in lecture halls. */
const TOPS = ['wood 2', 'plaster 3', 'paint 2', 'tile 3'] as const;
const BRIGHT = ['blue 2', 'red 1', 'yellow 1', 'green 1'] as const;
const GREYS = ['metal 2', 'metal 3', 'tile 2', 'blue 1', 'green 1'] as const;
export const SCHOOL_PIECES = {
  // Classrooms.
  'desk-pupil': piece('table', 0.6, 0.45, 0.74, 'own', TOPS, { top: 0.74 }),
  'desk-pupil-small': piece('table', 0.6, 0.45, 0.62, 'own', TOPS, { top: 0.62 }),
  'desk-pair': piece('table', 1.25, 0.5, 0.74, 'own', TOPS, { top: 0.74 }),
  'chair-pupil': piece('seat', 0.4, 0.42, 0.8, 'own', ['wood 2', 'blue 1', 'green 1', 'plaster 2']),
  'chair-pupil-small': piece('seat', 0.34, 0.36, 0.62, 'own', BRIGHT),
  'desk-teacher': piece('table', 1.4, 0.65, 0.76, 'own', ['wood 1', 'wood 2', 'metal 2'], { stand: 'any', holds: true, goods: 'records', top: 0.76 }),
  lectern: piece('decor', 0.6, 0.5, 1.16, 'own', ['wood 1', 'wood 2', 'metal 1']),
  blackboard: piece('decor', 3, 0.09, 1.2, 'own', ['wood 2', 'metal 3'], { hangs: 0.82 }),
  'blackboard-small': piece('decor', 1.8, 0.09, 1.1, 'own', ['wood 2', 'metal 3'], { hangs: 0.86 }),
  'work-pupils': piece('decor', 1.7, 0.04, 0.95, 'own', ['earth 3', 'blue 1', 'green 1'], { hangs: 1 }),
  cubbies: store(1.2, 0.4, 1.12, 'own', ['wood 2', 'plaster 3', 'paint 2'], { goods: 'clothes', top: 1.12 }),
  'shoes-cubby': store(1.2, 0.36, 1.3, 'own', ['wood 2', 'metal 3', 'plaster 2'], { goods: 'clothes' }),
  'locker-school': store(0.94, 0.42, 1.8, 'own', GREYS, { goods: 'clothes' }),
  'coats-school': store(1.4, 0.26, 0.9, 'own', ['wood 2', 'blue 1', 'paint 2'], { goods: 'clothes', hangs: 0.62, stand: null }),
  'globe': piece('decor', 0.28, 0.28, 0.4, 'own', ['blue 2', 'water 3'], { small: true }),
  'trophies': store(1.2, 0.4, 1.86, 'own', ['wood 1', 'metal 2'], { goods: 'home' }),
  // Science, art and music.
  'bench-science': piece('table', 2.4, 0.75, 1.2, 'own', ['asphalt 1', 'paint 2', 'tile 2'], { stand: 'any', holds: true, goods: 'tools' }),
  'stool-lab': piece('seat', 0.34, 0.34, 0.6, 'own', ['wood 2', 'wood 1', 'metal 2']),
  skeleton: piece('decor', 0.5, 0.5, 1.8, 'own', ['asphalt 1', 'metal 2']),
  'table-art': piece('table', 1.5, 0.9, 0.76, 'own', ['wood 2', 'plaster 3'], { stand: 'any', top: 0.76 }),
  'rack-drying': store(0.8, 0.6, 1.65, 'own', ['metal 3', 'wood 2'], { goods: 'home' }),
  kiln: piece('machine', 0.8, 0.8, 1.2, 'own', ['brick 2', 'metal 2'], { stand: 'front' }),
  drums: piece('decor', 1.5, 1.2, 1.2, 'own', ['red 1', 'blue 1', 'asphalt 0'], { stand: null }),
  'stand-music': piece('decor', 0.46, 0.4, 1.24, 'own', ['asphalt 1', 'metal 2']),
  'case-strings': piece('decor', 0.5, 0.42, 1.3, 'own', ['wood 1', 'red 0']),
  // Books and screens.
  'shelf-library': store(1, 0.6, 1.62, 'own', ['wood 2', 'metal 3', 'wood 1', 'plaster 2'], { goods: 'books', stand: 'any' }),
  'desk-issue': piece('counter', 2, 0.8, 1.08, 'own', ['wood 2', 'plaster 3', 'wood 1'], { stand: 'any', holds: true, goods: 'books' }),
  'table-read': piece('table', 1.8, 0.95, 0.74, 'own', TOPS, { stand: 'any', top: 0.74 }),
  'cart-books': store(0.8, 0.42, 1.02, 'own', ['metal 3', 'red 1', 'wood 2'], { goods: 'books' }),
  'desk-screens': piece('table', 1.5, 0.65, 1.2, 'own', ['plaster 3', 'paint 2', 'wood 2'], { stand: 'any', holds: true, goods: 'electronics' }),
  'row-lecture': piece('seat', 2.4, 0.95, 0.82, 'own', ['wood 2', 'wood 1', 'blue 1']),
  // The gym and the hall.
  'mat-fall': piece('decor', 2, 1.25, 0.3, 'own', ['blue 1', 'green 1', 'red 1']),
  'bars-wall': piece('decor', 1, 0.16, 2.4, 'own', ['wood 2', 'plaster 3'], { hangs: 0.04 }),
  horse: piece('decor', 1.5, 0.6, 1.16, 'own', ['wood 2', 'earth 2']),
  hoop: piece('decor', 1.3, 0.62, 0.9, 'own', ['paint 2', 'metal 3'], { hangs: 2.02 }),
  /** Painted on the floor. */
  'court-lines': piece('decor', 12, 7, 0.02, 'own', ['paint 2', 'blue 1', 'red 1'], { flat: true }),
  'court-small': piece('decor', 8.4, 5.4, 0.02, 'own', ['paint 2', 'blue 1', 'red 1'], { flat: true }),
  'bench-gym': piece('seat', 2.6, 0.28, 0.32, 'own', ['wood 2', 'plaster 3']),
  'stage-block': piece('decor', 2, 1, 0.5, 'own', ['wood 1', 'wood 2']),
  // To eat.
  'counter-trays': piece('counter', 2, 0.85, 1.34, 'own', ['metal 3', 'paint 2', 'tile 3'], { stand: 'front', holds: true, goods: 'food' }),
  'table-canteen': piece('table', 1.8, 1.5, 0.74, 'own', ['paint 2', 'blue 2', 'green 1', 'wood 2'], { stand: 'any', top: 0.74 }),
  // The smallest.
  'table-low': piece('table', 1.1, 1.1, 0.5, 'own', ['yellow 1', 'blue 2', 'wood 2', 'green 1'], { stand: 'any', top: 0.5 }),
  'mat-nap': piece('decor', 0.62, 1.3, 0.05, 'own', BRIGHT, { flat: true }),
  'rug-play': piece('decor', 2.4, 1.8, 0.02, 'own', ['blue 1', 'red 1', 'yellow 1'], { flat: true }),
  'toilet-low': piece('toilet', 0.34, 0.52, 0.52, 'own', ['paint 2', 'plaster 3']),
  'basin-low': piece('sink', 1.2, 0.42, 0.72, 'own', ['paint 2', 'tile 3'], { stand: 'front' }),
  'house-play': piece('decor', 1.2, 1.1, 1.35, 'own', ['red 1', 'yellow 1', 'blue 2']),
  slide: piece('decor', 0.6, 1.7, 1.15, 'own', BRIGHT),
  blocks: store(0.8, 0.6, 0.5, 'own', ['wood 2', 'plaster 3'], { goods: 'home' }),
} as const satisfies Record<string, Piece>;
