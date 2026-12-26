import { piece, type Piece, store } from './kit.ts';

/** Police and fire stations: painted steel, and things that are used hard. */
const PAINT = ['metal 2', 'tile 2', 'green 0', 'asphalt 3'] as const;
const DARK = ['metal 1', 'asphalt 2', 'green 0'] as const;
const ENGINE = ['red 1', 'red 1', 'red 1', 'yellow 1'] as const;
export const STATION_PIECES = {
  /** The front of a cell, and its door, which stands open. */
  'bars-cell': piece('wall', 1.1, 0.07, 2.25, 'own', DARK),
  'bars-open': piece('wall', 0.82, 0.07, 2.25, 'own', DARK),
  'wall-cell': piece('wall', 1.15, 0.12, 2.25, 'own', ['plaster 2', 'tile 3', 'paint 1']),
  'bunk-cell': piece('bed', 0.74, 1.95, 0.6, 'own', ['blue 1', 'asphalt 2', 'green 0'], { stand: 'any' }),
  'toilet-steel': piece('toilet', 0.4, 0.56, 0.92, 'own', ['metal 3', 'metal 2'], { stand: 'front' }),
  'bench-wait': piece('seat', 1.8, 0.5, 0.86, 'own', ['wood 2', 'wood 1', 'metal 2']),
  'rack-guns': store(1.15, 0.42, 1.95, 'own', DARK, { goods: 'weapons' }),
  'cupboard-rounds': store(0.7, 0.45, 1.3, 'own', PAINT, { goods: 'weapons' }),
  'rail-vests': store(1.3, 0.5, 1.75, 'own', ['metal 1', 'metal 2'], { goods: 'clothes' }),
  'rack-shields': store(0.95, 0.5, 1.3, 'own', ['metal 1', 'metal 2'], { goods: 'weapons' }),
  'shelf-evidence': store(1.0, 0.46, 1.92, 'own', PAINT, { goods: 'records' }),
  'desk-radio': piece('table', 1.7, 0.82, 1.38, 'own', ['metal 2', 'tile 2', 'paint 1'], { stand: 'front' }),
  /** Photos, notes and a thread from one to the next. */
  'board-cases': piece('decor', 1.6, 0.05, 1.05, 'own', ['wood 2', 'metal 3'], { hangs: 0.95 }),
  /** Whoever stands behind it sees in. */
  'mirror-wide': piece('decor', 1.6, 0.05, 0.9, 'own', ['asphalt 1', 'metal 2'], { hangs: 1 }),
  'table-bolted': piece('table', 1.1, 0.7, 0.76, 'own', ['metal 3', 'metal 2'], { stand: 'any' }),
  'desk-high': piece('counter', 1.8, 0.82, 1.24, 'own', ['wood 1', 'wood 2', 'blue 0', 'tile 2'], { stand: 'front', holds: true, goods: 'records' }),
  'post-measure': piece('decor', 0.9, 0.04, 1.9, 'own', ['paint 2', 'plaster 3'], { hangs: 0.15 }),
  'flag-pole': piece('decor', 0.4, 0.4, 1.95, 'own', ['blue 1', 'green 1', 'red 1'], { show: true }),
  'bike-police': piece('decor', 1.65, 0.5, 1.02, 'own', ['paint 2', 'blue 1']),

  'engine-fire': piece('engine', 2.45, 7.7, 3.05, 'own', ENGINE, { holds: true, goods: 'tools', stand: 'any', show: true }),
  'engine-short': piece('engine', 2.2, 5.9, 2.72, 'own', ENGINE, { holds: true, goods: 'tools', stand: 'any', show: true }),
  'engine-small': piece('engine', 1.72, 4.3, 2.12, 'own', ENGINE, { holds: true, goods: 'tools', stand: 'any', show: true }),
  'rack-gear': store(1.5, 0.55, 2.02, 'own', ['red 1', 'metal 2', 'metal 1'], { goods: 'clothes' }),
  'rack-hoses': store(1.25, 0.55, 1.85, 'own', ['red 1', 'metal 2', 'yellow 1'], { goods: 'tools' }),
  'rack-air': store(1.1, 0.46, 1.12, 'own', ['metal 2', 'red 1'], { goods: 'tools' }),
  'reel-hose': piece('decor', 0.72, 0.3, 0.78, 'own', ['red 1', 'red 0'], { hangs: 0.75 }),
  'ladder-wall': piece('decor', 2.7, 0.14, 0.5, 'own', ['metal 3', 'wood 2'], { hangs: 1.45 }),
  generator: piece('machine', 0.85, 0.58, 0.72, 'own', ['red 1', 'yellow 1', 'green 0']),
  cones: piece('decor', 0.4, 0.4, 0.78, 'own', ['warmLight 0', 'red 1']),
  /** Down it goes to the hall. */
  'pole-slide': piece('decor', 0.8, 0.8, 2.5, 'own', ['metal 3', 'yellow 1']),
  'boots-row': piece('decor', 1.2, 0.34, 0.36, 'own', ['asphalt 1', 'yellow 0']),
  'tool-chest': store(0.8, 0.48, 1.05, 'own', ['red 1', 'blue 1', 'metal 1'], { goods: 'tools' }),
  'lamp-alarm': piece('light', 0.32, 0.2, 0.32, 'own', ['red 1', 'red 0'], { hangs: 2.05 }),
} as const satisfies Record<string, Piece>;
