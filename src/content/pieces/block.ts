import { PAINTED, piece, type Piece, STEEL, store, WOOD } from './kit.ts';

/** What a block has for everybody who lives in it: laundry, bicycles, lockers, plant and a room to meet. */
export const BLOCK_PIECES = {
  'washer-coin': piece('machine', 0.7, 0.72, 1.1, 'own', ['paint 2', 'metal 3', 'tile 3'], { stand: 'front', holds: true, goods: 'clothes', top: 1.1 }),
  'dryer-stack': piece('machine', 0.76, 0.75, 1.85, 'own', ['paint 2', 'metal 3', 'tile 3'], { stand: 'front', holds: true, goods: 'clothes' }),
  'table-folding': piece('table', 1.6, 0.75, 0.86, 'wood', WOOD, { stand: 'any', top: 0.86 }),
  'laundry-cart': store(0.8, 0.55, 0.85, 'own', ['metal 3', 'blue 2'], { stand: 'any', goods: 'clothes' }),
  'drinks-machine': store(0.98, 0.72, 1.85, 'own', ['red 1', 'blue 1', 'paint 2'], { goods: 'drink' }),
  'bike-rack': piece('decor', 1.9, 1.75, 1.06, 'own', ['red 1', 'blue 1', 'metal 2', 'green 1'], { stand: 'any' }),
  cage: store(1.2, 1, 2, 'own', STEEL, { goods: 'home' }),
  'water-tank': piece('decor', 1.6, 1.6, 1.95, 'own', ['tile 3', 'metal 3', 'blue 2']),
  pump: piece('machine', 1.1, 0.6, 0.95, 'own', ['blue 1', 'green 0', 'red 1']),
  'switch-board': piece('machine', 0.9, 0.35, 1.9, 'own', ['metal 2', 'tile 2', 'paint 1'], { stand: 'front' }),
  pipes: piece('decor', 1.5, 0.18, 0.55, 'own', ['metal 3', 'red 1', 'blue 2'], { hangs: 1.95 }),
  'bin-large': store(1.2, 0.8, 1.2, 'own', ['green 0', 'metal 1', 'blue 1', 'earth 2'], { goods: 'none', stand: 'any' }),
  'bins-sorted': store(1.25, 0.45, 0.95, 'own', ['metal 3', 'paint 1'], { goods: 'none' }),
  'table-tennis': piece('table', 2.74, 1.52, 0.76, 'own', ['blue 1', 'green 0'], { stand: 'any' }),
  'chairs-stacked': piece('seat', 0.5, 0.6, 1.35, 'paint', PAINTED),
  // Under a block that stands open.
  'table-chess': piece('table', 1.9, 1.9, 0.76, 'room', ['tile 2', 'brick 3', 'green 1', 'blue 2'], { stand: 'any' }),
  'bench-block': piece('seat', 1.8, 0.48, 0.46, 'room', ['tile 2', 'brick 3', 'green 1', 'blue 2']),
  'board-block': piece('decor', 1.9, 0.16, 2, 'own', ['blue 1', 'green 0', 'red 1', 'metal 2'], { stand: 'front' }),
  'column-block': piece('wall', 0.55, 0.55, 2.98, 'room', ['plaster 3', 'tile 3', 'plaster 2', 'concrete 3']),
} as const satisfies Record<string, Piece>;
