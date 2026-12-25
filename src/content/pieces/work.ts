import { piece, type Piece, store } from './kit.ts';

/** Offices and practices, and the rooms of whoever works in a shop. */
const TOPS = ['plaster 3', 'wood 2', 'paint 2', 'metal 3', 'wood 1'] as const;
const GREYS = ['metal 2', 'metal 3', 'tile 2', 'paint 1', 'blue 1'] as const;
export const WORK_PIECES = {
  'desk-office': piece('table', 1.4, 0.7, 0.74, 'own', TOPS, { stand: 'front', holds: true, goods: 'records', top: 0.74 }),
  'desk-front': piece('counter', 1.7, 0.75, 1.12, 'own', ['wood 2', 'paint 2', 'plaster 2', 'blue 1', 'tile 3', 'wood 1'], { stand: 'front', holds: true, goods: 'records' }),
  'filing-cabinet': store(0.46, 0.6, 1.32, 'own', GREYS, { goods: 'records' }),
  copier: piece('machine', 0.66, 0.65, 1.12, 'own', ['paint 2', 'metal 3', 'asphalt 2'], { stand: 'front' }),
  'water-cooler': piece('decor', 0.33, 0.34, 1.3, 'own', ['paint 2', 'metal 3']),
  whiteboard: piece('decor', 1.6, 0.06, 1, 'own', ['metal 3', 'wood 2'], { hangs: 0.95 }),
  'table-meeting': piece('table', 2.2, 1.05, 0.74, 'own', TOPS, { stand: 'any', top: 0.74 }),
  divider: piece('wall', 1.4, 0.06, 1.3, 'own', ['blue 1', 'tile 2', 'plaster 2', 'green 0']),
  locker: store(0.92, 0.46, 1.86, 'own', GREYS, { goods: 'clothes' }),
  'bench-locker': piece('seat', 1.4, 0.36, 0.45, 'own', ['wood 2', 'plaster 2']),
  'chairs-row': piece('seat', 2, 0.6, 0.84, 'own', ['blue 1', 'tile 2', 'green 1', 'red 1', 'plaster 2']),
  urinal: piece('toilet', 0.38, 0.34, 0.72, 'own', ['paint 2', 'tile 3'], { hangs: 0.42 }),
  /** Between two toilets. */
  stall: piece('wall', 1.2, 0.04, 1.9, 'own', ['tile 2', 'plaster 3', 'blue 2']),
  'screen-info': piece('screen', 1.15, 0.09, 0.68, 'own', ['asphalt 0', 'metal 1'], { hangs: 1.35 }),
  'map-wall': piece('decor', 1.3, 0.03, 0.95, 'own', ['wood 1', 'metal 3'], { hangs: 1 }),

  couch: piece('bed', 0.66, 1.9, 0.78, 'own', ['blue 2', 'green 1', 'tile 3', 'plaster 3'], { stand: 'any' }),
  'medicine-cupboard': store(0.85, 0.4, 1.85, 'own', ['paint 2', 'metal 3', 'tile 3'], { goods: 'medicine' }),
  'dentist-chair': piece('seat', 0.95, 1.8, 1.75, 'own', ['blue 2', 'green 1', 'tile 3'], { stand: 'any' }),
  'trolley-steel': store(0.62, 0.42, 0.9, 'own', ['metal 3', 'paint 2'], { goods: 'medicine', stand: 'any' }),
  'eye-chart': piece('decor', 0.42, 0.04, 0.8, 'own', ['paint 2', 'metal 3'], { hangs: 1.05 }),
  scales: piece('decor', 0.36, 0.5, 1.4, 'own', ['paint 2', 'metal 3']),
} as const satisfies Record<string, Piece>;
