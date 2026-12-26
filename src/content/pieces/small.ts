import { BRIGHT, piece, type Piece, store, WOOD } from './kit.ts';

/** Sheds, kiosks and huts, and what stands under houses: old, useful and mostly forgotten. */
const TIN = ['green 0', 'metal 2', 'tile 2', 'blue 0'] as const;
export const SMALL_PIECES = {
  mower: piece('machine', 0.6, 1.25, 1, 'own', ['red 1', 'green 1', 'yellow 1'], { stand: 'any', holds: true, goods: 'fuel' }),
  wheelbarrow: piece('decor', 0.65, 1.35, 0.72, 'own', ['green 0', 'red 1', 'metal 2']),
  'pots-stacked': piece('decor', 0.6, 0.42, 0.62, 'own', ['brick 2', 'brick 3']),
  'shelf-garden': store(1, 0.36, 1.7, 'own', WOOD, { goods: 'tools' }),
  sledge: piece('decor', 0.5, 0.2, 1.15, 'own', ['wood 2', 'red 1']),
  'counter-kiosk': piece('counter', 1.6, 0.62, 1.34, 'own', BRIGHT, { stand: 'front', holds: true, goods: 'food' }),
  'rack-papers': store(0.95, 0.4, 1.45, 'own', ['metal 2', 'red 1', 'blue 1'], { goods: 'books' }),
  'board-key': store(0.55, 0.12, 0.72, 'own', ['metal 3', 'tile 2'], { hangs: 1.15, goods: 'tools' }),
  transformer: piece('machine', 1.9, 1.3, 2.05, 'own', ['tile 2', 'green 0', 'metal 2'], { stand: 'any' }),
  'pump-large': piece('machine', 1.6, 0.9, 1.25, 'own', ['blue 1', 'green 1', 'red 1'], { stand: 'any' }),
  boat: piece('decor', 1.5, 4.4, 1.35, 'own', ['blue 1', 'red 1', 'green 1', 'paint 2']),
  'boat-short': piece('decor', 1.15, 2.5, 1.2, 'own', ['blue 1', 'red 1', 'green 1', 'paint 2']),
  'rack-oars': store(1.5, 0.3, 2.1, 'own', WOOD, { goods: 'home' }),
  'vests-life': store(1.3, 0.3, 1.55, 'own', ['metal 2', 'wood 2'], { goods: 'home' }),
  sandbags: piece('decor', 1.6, 0.72, 0.86, 'own', ['plaster 1', 'earth 3', 'green 0']),
  'bunk-iron': piece('bed', 0.85, 1.95, 1.65, 'own', ['metal 1', 'green 0'], { stand: 'any' }),
  // Below ground.
  /** The number of the flat that a cage belongs to. */
  'figure-cage': piece('decor', 0.1, 0.02, 0.14, 'own', Array.from({ length: 10 }, () => 'asphalt 0'), { hangs: 1.62, hung: true }),
  'shelf-jars': store(1, 0.36, 1.85, 'own', WOOD, { goods: 'food' }),
  'rack-bottles': store(1.1, 0.4, 1.7, 'own', WOOD, { goods: 'drink' }),
  'boiler-large': piece('machine', 1.1, 1.45, 1.95, 'own', ['red 1', 'blue 1', 'metal 2'], { stand: 'front' }),
  'tank-heating': piece('storage', 1.9, 0.85, 1.55, 'own', TIN, { holds: true, goods: 'fuel', stand: 'any' }),
  'generator-large': piece('machine', 2.6, 1.15, 1.75, 'own', ['yellow 1', 'green 0', 'blue 1'], { stand: 'any', holds: true, goods: 'fuel' }),
  'bar-home': piece('counter', 1.7, 0.6, 1.1, 'own', ['wood 1', 'wood 2', 'red 0'], { stand: 'any', holds: true, goods: 'drink' }),
  'railway-toy': piece('table', 2.1, 1.25, 1.05, 'own', ['green 1', 'green 0'], { stand: 'any' }),
} as const satisfies Record<string, Piece>;
