import { BRIGHT, CLOTH, piece, type Piece, store, WOOD } from './kit.ts';

/** Where a town prays, reads, looks at old things, watches plays, trains and waits for a paper with a stamp. */
const DARK_WOOD = ['wood 1', 'wood 0', 'earth 2'] as const;
const SEATS = ['red 1', 'blue 1', 'green 1', 'earth 2'] as const;
const STONE = ['concrete 3', 'plaster 3', 'tile 3'] as const;
export const PUBLIC_PIECES = {
  // Places of worship: plain, as each faith furnishes its own.
  pew: piece('seat', 2.4, 0.5, 0.92, 'wood', WOOD),
  'pew-short': piece('seat', 1.3, 0.5, 0.92, 'wood', WOOD),
  'table-altar': piece('table', 2, 0.85, 1.42, 'own', ['paint 2', 'red 1', 'green 1', 'blue 1'], { stand: 'any' }),
  'cross-wall': piece('decor', 1.1, 0.07, 1.75, 'own', DARK_WOOD, { hangs: 1.35, show: true }),
  'panels-altar': piece('decor', 2.9, 0.32, 2.7, 'own', DARK_WOOD, { show: true }),
  font: piece('decor', 0.8, 0.8, 1, 'own', STONE),
  'stand-candles': piece('decor', 0.95, 0.4, 1.3, 'own', ['metal 1', 'yellow 0']),
  organ: piece('machine', 1.9, 1.15, 2.5, 'own', DARK_WOOD, { stand: null }),
  /** Where scrolls are kept, behind a curtain. */
  ark: piece('decor', 2, 0.65, 2.65, 'own', DARK_WOOD, { show: true }),
  'desk-reading': piece('decor', 1.6, 1.3, 1.25, 'own', DARK_WOOD),
  niche: piece('decor', 2, 0.3, 2.75, 'own', ['green 1', 'blue 1', 'tile 2'], { show: true }),
  'steps-pulpit': piece('decor', 0.95, 2.3, 2.3, 'own', DARK_WOOD, { show: true }),
  'rug-prayer': piece('decor', 0.72, 1.24, 0.02, 'own', ['red 0', 'green 0', 'blue 0'], { flat: true }),
  'taps-row': piece('sink', 1.8, 0.9, 1.05, 'own', ['tile 2', 'tile 3', 'glass 2'], { stand: 'front' }),
  'altar-temple': piece('decor', 2.9, 0.95, 2.5, 'own', ['red 0', 'wood 0'], { show: true }),
  'table-offerings': piece('table', 1.9, 0.75, 1.12, 'own', ['red 1', 'wood 1'], { stand: 'any', holds: true, goods: 'food' }),
  'cushion-kneel': piece('seat', 0.56, 0.56, 0.14, 'own', ['yellow 0', 'red 1', 'earth 2']),
  'bell-bowl': piece('decor', 0.62, 0.62, 0.82, 'own', ['yellow 0', 'metal 1']),
  'burner-incense': piece('decor', 0.8, 0.8, 1.05, 'own', ['metal 0', 'metal 1']),
  'house-shrine': piece('decor', 1.5, 0.8, 1.9, 'own', ['wood 2', 'wood 1'], { show: true }),
  'box-offerings': store(1.05, 0.5, 0.62, 'own', ['wood 1', 'wood 2'], { goods: 'money' }),
  // Books.
  'stack-books': store(1, 0.62, 2.05, 'own', ['metal 2', 'wood 2', 'tile 2'], { goods: 'books', stand: null }),
  'bin-picture-books': store(1.2, 0.7, 0.66, 'own', BRIGHT, { goods: 'books', stand: null }),
  // Old things and fine things.
  'case-show': store(1.2, 0.8, 1.66, 'own', ['ink 0', 'wood 1', 'paint 2'], { goods: 'home', stand: 'any' }),
  'case-coins': store(1.5, 0.75, 0.98, 'own', ['wood 1', 'ink 0', 'paint 2'], { goods: 'money', stand: 'any' }),
  'plinth-vase': piece('decor', 0.6, 0.6, 1.72, 'own', ['paint 2', 'concrete 3', 'plaster 3']),
  'plinth-stone': piece('decor', 0.95, 0.95, 2.2, 'own', ['concrete 3', 'plaster 3', 'metal 1']),
  'bones-beast': piece('decor', 4.4, 1.7, 2.5, 'own', ['plaster 3', 'plaster 2']),
  'painting-large': piece('decor', 1.9, 0.06, 1.25, 'own', ['wood 1', 'yellow 0', 'wood 0', 'ink 0'], { hangs: 1.05 }),
  'painting-tall': piece('decor', 0.95, 0.06, 1.3, 'own', ['yellow 0', 'wood 1', 'ink 0'], { hangs: 1.02 }),
  'post-label': piece('decor', 0.42, 0.34, 1.05, 'own', ['metal 1', 'ink 0']),
  'crate-art': store(1.5, 0.45, 1.45, 'own', ['plaster 1', 'wood 2'], { goods: 'home' }),
  // A stage and who looks at it.
  'seats-row': piece('seat', 2.4, 0.66, 0.95, 'own', SEATS),
  'stage-wide': piece('decor', 9, 4.2, 3.4, 'own', SEATS, { show: true }),
  'stage-small': piece('decor', 4.8, 2.6, 2.6, 'own', SEATS, { show: true }),
  'screen-film': piece('decor', 8.4, 0.9, 3.9, 'own', ['red 0', 'ink 0'], { show: true }),
  projector: piece('machine', 0.7, 1.15, 1.55, 'own', ['metal 0', 'metal 1'], { stand: 'any' }),
  'mirror-bulbs': piece('table', 1.3, 0.5, 1.75, 'own', ['paint 2', 'wood 2', 'red 1'], { stand: 'front', holds: true, goods: 'clothes' }),
  scenery: piece('decor', 2.4, 0.5, 2.3, 'own', ['wood 2', 'plaster 2']),
  trunk: store(1, 0.56, 0.6, 'own', ['wood 1', 'green 0', 'blue 0'], { goods: 'clothes' }),
  'stand-rows': piece('seat', 3, 1.65, 1.3, 'own', ['wood 2', 'blue 1', 'red 1']),
  // A town and its papers.
  'bench-judge': piece('counter', 4.4, 1.2, 1.7, 'own', DARK_WOOD, { stand: null, show: true }),
  dock: piece('decor', 1.7, 1.3, 1.15, 'own', DARK_WOOD, { show: true }),
  'desk-council': piece('table', 1.8, 0.62, 0.95, 'wood', WOOD),
  'counter-civic': piece('counter', 1.5, 0.75, 1.85, 'own', ['wood 2', 'tile 2', 'blue 1'], { stand: 'front', holds: true, goods: 'records' }),
  'table-fold': piece('table', 1.8, 0.75, 0.74, 'own', ['wood 2', 'paint 2', 'plaster 2']),
  'mats-rolled': piece('decor', 1.2, 0.6, 0.9, 'cloth', CLOTH),
} as const satisfies Record<string, Piece>;
