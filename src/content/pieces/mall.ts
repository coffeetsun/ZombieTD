import { piece, type Piece, store } from './kit.ts';

/** What stands in the concourses of a mall, in its food court, and on the floors of a department store. */
const WOODS = ['wood 2', 'wood 1', 'plaster 2', 'metal 2'] as const;
const PALES = ['paint 2', 'plaster 3', 'metal 3', 'tile 2'] as const;
const GAY = ['red 1', 'blue 1', 'yellow 1', 'green 1'] as const;
const SHELLS = ['paint 2', 'wood 2', 'asphalt 1', 'blue 1', 'red 1'] as const;
export const MALL_PIECES = {
  // Concourses.
  'bench-mall': piece('seat', 1.9, 0.52, 0.48, 'own', WOODS),
  'bench-planter': piece('seat', 2.9, 0.96, 1.7, 'own', WOODS, { stand: 'any' }),
  'planter-round': piece('decor', 1, 1, 1.9, 'own', ['paint 2', 'concrete 2', 'earth 2', 'metal 1']),
  'bin-twin': piece('decor', 0.88, 0.42, 1.05, 'own', ['metal 2', 'wood 1', 'asphalt 1']),
  'map-stand': piece('light', 1.05, 0.34, 1.95, 'own', ['metal 1', 'asphalt 1', 'paint 2'], { stand: 'any' }),
  'screen-post': piece('light', 0.78, 0.26, 2.1, 'own', ['asphalt 0', 'metal 1', 'paint 2'], { stand: null }),
  'kiosk-sweets': piece('counter', 1.9, 0.98, 1.5, 'own', SHELLS, { stand: 'any', holds: true, goods: 'food' }),
  'kiosk-phones': piece('counter', 1.9, 0.98, 1.95, 'own', SHELLS, { stand: 'any', holds: true, goods: 'electronics' }),
  'kiosk-juice': piece('counter', 1.9, 0.98, 2.2, 'own', GAY, { stand: 'any', holds: true, goods: 'drink' }),
  'photo-booth': piece('machine', 1.7, 0.78, 1.98, 'own', ['red 1', 'asphalt 1', 'blue 1'], { stand: 'front' }),
  capsules: store(1.05, 0.46, 1.32, 'own', GAY, { goods: 'home' }),
  'ride-rocket': piece('machine', 0.72, 1.3, 1.5, 'own', GAY, { stand: 'any' }),
  'ride-car': piece('machine', 0.74, 1.2, 1.02, 'own', GAY, { stand: 'any' }),
  'mat-play': piece('decor', 2.4, 2.4, 0.03, 'own', ['green 1', 'blue 2', 'yellow 1'], { flat: true }),
  'slide-small': piece('decor', 0.7, 1.7, 1.15, 'own', GAY, { stand: 'any' }),
  'blocks-soft': piece('decor', 0.95, 0.8, 0.78, 'own', GAY),
  'banner-long': piece('decor', 0.72, 0.05, 1.5, 'own', ['red 1', 'blue 1', 'yellow 1', 'green 1', 'brick 3'], { hangs: 2.05, hung: true }),
  // The food court.
  'stall-counter': piece('counter', 1.5, 0.66, 1.34, 'own', ['red 1', 'wood 2', 'paint 2', 'green 0', 'blue 1', 'yellow 1'], { stand: 'front', holds: true, goods: 'food' }),
  'stall-till': piece('till', 0.9, 0.66, 1.3, 'own', ['red 1', 'wood 2', 'paint 2', 'green 0', 'blue 1', 'yellow 1'], { stand: 'front', holds: true, goods: 'money' }),
  'wok-range': piece('cooker', 1.3, 0.76, 1.28, 'own', ['metal 3', 'metal 1'], { stand: 'front' }),
  'menu-pictures': piece('light', 1.9, 0.07, 0.66, 'own', ['red 0', 'asphalt 0', 'green 0', 'wood 0'], { hangs: 1.78 }),
  'table-court': piece('table', 1.2, 0.72, 0.74, 'own', PALES, { stand: 'any', top: 0.74 }),
  'table-court-round': piece('table', 0.86, 0.86, 0.74, 'own', PALES, { stand: 'any', top: 0.74 }),
  'chair-court': piece('seat', 0.42, 0.46, 0.8, 'own', ['red 1', 'yellow 1', 'green 1', 'blue 1', 'paint 2', 'wood 2']),
  'chair-high': piece('seat', 0.46, 0.5, 0.96, 'own', ['wood 2', 'paint 2', 'red 1']),
  'tray-return': piece('decor', 1.5, 0.6, 1.46, 'own', ['wood 1', 'metal 2', 'paint 2'], { stand: 'front' }),
  // The department store.
  'counter-beauty': piece('counter', 1.5, 0.62, 1.42, 'own', ['paint 2', 'asphalt 0', 'brick 3', 'plaster 3'], { stand: 'front', holds: true, goods: 'home' }),
  'island-beauty': piece('counter', 1.7, 1.7, 1.55, 'own', ['paint 2', 'asphalt 0', 'brick 3', 'warmLight 1'], { stand: 'any', holds: true, goods: 'home' }),
  'case-glass': store(1.2, 0.52, 1.06, 'own', ['wood 1', 'paint 2', 'asphalt 0'], { goods: 'home', stand: 'any' }),
  'case-tall': store(0.8, 0.46, 1.96, 'own', ['wood 1', 'paint 2', 'asphalt 0'], { goods: 'home' }),
  'podium-dummies': piece('decor', 1.9, 1.15, 1.96, 'own', ['red 1', 'blue 0', 'asphalt 1', 'green 0', 'warmLight 1'], { show: true }),
  'rail-four': store(1.15, 1.15, 1.5, 'own', ['plaster 2', 'blue 1', 'asphalt 1', 'red 1', 'green 1'], { goods: 'clothes', stand: 'any' }),
  'plinth-bags': store(1.1, 1.1, 1.16, 'own', ['paint 2', 'wood 2', 'plaster 3'], { goods: 'clothes', stand: 'any', show: true }),
  'table-shoes': store(1.4, 0.8, 0.84, 'own', ['wood 2', 'paint 2', 'wood 1'], { goods: 'clothes', stand: 'any' }),
  'table-laid': piece('table', 1.7, 0.95, 1.02, 'own', ['wood 2', 'wood 1', 'paint 2'], { stand: 'any', holds: true, goods: 'home' }),
} as const satisfies Record<string, Piece>;
