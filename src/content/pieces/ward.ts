import { piece, type Piece, store } from './kit.ts';

/** Hospitals. Pale and washable, with one quiet colour: cloth in this order wherever there is any. */
const CLOTHS = ['blue 2', 'green 1', 'tile 3', 'plaster 2'] as const;
const ENAMEL = ['paint 2', 'metal 3', 'tile 3'] as const;
const STEEL = ['metal 3', 'metal 2'] as const;
export const WARD_PIECES = {
  'bed-ward': piece('bed', 0.98, 2.12, 1.06, 'room', CLOTHS, { stand: 'any', apart: 0.7 }),
  /** Its head is raised, and somebody got up in a hurry. */
  'bed-ward-up': piece('bed', 0.98, 2.12, 1.3, 'room', CLOTHS, { stand: 'any', apart: 0.7 }),
  /** Made of nothing but its frame and a bare mattress. */
  'bed-ward-bare': piece('bed', 0.98, 2.12, 0.98, 'room', CLOTHS, { stand: 'any', apart: 0.7 }),
  'cot-ward': piece('bed', 0.72, 1.3, 1.18, 'own', ['yellow 1', 'blue 2', 'green 1'], { stand: 'any', apart: 0.7 }),
  stretcher: piece('bed', 0.64, 1.95, 0.98, 'own', ['blue 1', 'green 1', 'asphalt 2'], { stand: 'any', apart: 0.7 }),
  'locker-bed': store(0.46, 0.45, 0.84, 'own', ENAMEL, { goods: 'medicine', top: 0.84 }),
  'table-over': piece('table', 0.85, 0.42, 0.92, 'own', ['wood 2', 'plaster 3'], { top: 0.92 }),
  'panel-bed': piece('light', 1.15, 0.09, 0.32, 'own', ['paint 2', 'tile 3', 'wood 2'], { hangs: 1.28 }),
  'drip-stand': piece('decor', 0.42, 0.42, 1.92, 'own', STEEL),
  'monitor-stand': piece('screen', 0.44, 0.46, 1.42, 'own', ['paint 2', 'metal 3']),
  /** Drawn along a bed, from a rail under the ceiling. */
  'curtain-ward': piece('decor', 1.9, 0.12, 1.85, 'room', CLOTHS, { hangs: 0.4, hung: true }),
  'curtain-drawn': piece('decor', 0.42, 0.16, 1.85, 'room', CLOTHS, { hangs: 0.4, hung: true }),
  'screen-fold': piece('wall', 1.5, 0.36, 1.72, 'room', CLOTHS),
  wheelchair: piece('seat', 0.64, 0.96, 0.92, 'own', ['asphalt 1', 'blue 1', 'red 0']),
  walker: piece('decor', 0.58, 0.48, 0.88, 'own', STEEL),
  'cart-red': store(0.62, 0.46, 1.06, 'own', ['red 1', 'blue 1'], { goods: 'medicine' }),
  'cart-linen': store(1.0, 0.58, 1.42, 'own', ENAMEL, { goods: 'clothes' }),
  'cart-meals': store(0.78, 0.62, 1.38, 'own', STEEL, { goods: 'food' }),
  'fridge-medicine': store(0.66, 0.62, 1.9, 'own', ['paint 2', 'metal 3'], { goods: 'medicine' }),
  'cupboard-glass': store(0.9, 0.42, 1.9, 'own', ENAMEL, { goods: 'medicine' }),
  'ticket-stand': piece('machine', 0.38, 0.34, 1.28, 'own', ['blue 1', 'tile 2', 'metal 3']),
  /** Coloured bars and arrows, without a word. */
  'board-ways': piece('decor', 1.3, 0.05, 0.9, 'own', ['paint 2', 'metal 3'], { hangs: 1.15 }),
  'rail-hand': piece('decor', 1.6, 0.09, 0.12, 'own', ['wood 2', 'tile 2', 'metal 3'], { hangs: 0.86 }),
  'gel-post': piece('decor', 0.26, 0.26, 1.2, 'own', ['paint 2', 'metal 3']),

  'xray-table': piece('machine', 2.2, 0.95, 2.25, 'own', ['paint 2', 'tile 3'], { stand: 'front' }),
  'xray-stand': piece('machine', 0.72, 0.42, 1.95, 'own', ['paint 2', 'tile 3'], { stand: 'front' }),
  'screen-lead': piece('wall', 1.2, 0.1, 2.02, 'own', ['metal 3', 'tile 3', 'blue 2']),
  'light-box': piece('light', 1.25, 0.07, 0.56, 'own', ['metal 3', 'paint 2'], { hangs: 1.2 }),
  'desk-scan': piece('table', 1.5, 0.72, 1.24, 'own', ['paint 2', 'tile 3'], { stand: 'front' }),

  'table-theatre': piece('bed', 0.62, 2.0, 0.98, 'own', ['green 0', 'blue 1', 'asphalt 1'], { stand: 'any' }),
  'lamp-theatre': piece('light', 1.5, 0.8, 0.72, 'own', ['paint 2', 'metal 3'], { hangs: 2.02, hung: true }),
  'machine-breath': piece('machine', 0.68, 0.66, 1.52, 'own', ['paint 2', 'blue 2']),
  'table-tools': store(1.15, 0.52, 0.96, 'own', ['green 1', 'blue 1'], { goods: 'medicine', stand: 'any' }),
  'sink-scrub': piece('sink', 1.5, 0.56, 1.45, 'own', STEEL, { stand: 'front' }),

  'bench-lab': store(1.6, 0.72, 0.92, 'own', ['paint 2', 'tile 3', 'blue 2'], { goods: 'medicine', top: 0.92 }),
  'bench-flasks': store(1.6, 0.72, 1.52, 'own', ['paint 2', 'tile 3', 'blue 2'], { goods: 'medicine' }),
  'hood-lab': piece('machine', 1.4, 0.82, 2.2, 'own', ['paint 2', 'metal 3'], { stand: 'front' }),
  microscope: piece('decor', 0.24, 0.28, 0.4, 'own', ['paint 2', 'asphalt 1'], { small: true }),
  flasks: piece('decor', 0.38, 0.18, 0.24, 'own', ['water 3', 'red 1', 'yellow 1'], { small: true }),
  centrifuge: piece('machine', 0.42, 0.44, 0.34, 'own', ['paint 2', 'tile 3'], { small: true }),

  'drawers-cold': store(1.5, 0.95, 2.1, 'own', STEEL, { goods: 'none' }),
  'table-steel-long': piece('table', 0.78, 2.1, 0.92, 'own', STEEL, { stand: 'any' }),
  'washer-hall': piece('machine', 1.15, 1.1, 1.82, 'own', STEEL, { stand: 'front' }),
  'press-roll': piece('machine', 2.2, 0.9, 1.22, 'own', ['paint 2', 'tile 3'], { stand: 'front' }),
  'cart-sacks': store(1.0, 0.6, 1.08, 'own', ['metal 3'], { goods: 'clothes', stand: 'any' }),

  'bars-walk': piece('decor', 2.6, 0.74, 0.95, 'own', ['wood 2', 'metal 3'], { stand: 'any' }),
  'ball-large': piece('decor', 0.65, 0.65, 0.65, 'own', ['blue 2', 'green 1', 'red 1']),
} as const satisfies Record<string, Piece>;
