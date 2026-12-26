import { piece, type Piece, store } from './kit.ts';

/** Stations and car parks: glass and steel that thousands of people go past, and paint on concrete. */
const RAIL = ['blue 1', 'green 1', 'red 1', 'yellow 1'] as const;
const GREY = ['metal 3', 'tile 2', 'paint 2'] as const;
const PAINT = ['paint 2', 'yellow 1'] as const;
export const TERMINAL_PIECES = {
  // One goes through beside it; a row of these is the line of gates.
  'gate-ticket': piece('machine', 0.28, 1.5, 1.05, 'own', RAIL),
  'fence-glass': piece('wall', 2.4, 0.06, 1.15, 'own', GREY),
  'machine-ticket': piece('till', 0.95, 0.6, 1.86, 'own', RAIL, { stand: 'front', holds: true, goods: 'money' }),
  'machine-topup': piece('till', 0.55, 0.42, 1.55, 'own', RAIL, { stand: 'front', holds: true, goods: 'money' }),
  'counter-tickets': piece('counter', 1.6, 0.8, 2.12, 'own', ['wood 2', 'tile 2', 'blue 1'], { stand: 'front', holds: true, goods: 'money' }),
  /** Lines of lights and no word: where a train goes, and from which platform. */
  'board-departures': piece('decor', 3, 0.2, 1.05, 'own', ['asphalt 0', 'blue 0'], { hangs: 2.4, hung: true }),
  'board-platform': piece('decor', 1.6, 0.14, 0.42, 'own', ['blue 1', 'green 1', 'yellow 1'], { hangs: 2.45, hung: true }),
  'clock-hall': piece('decor', 0.62, 0.2, 0.62, 'own', ['asphalt 0', 'metal 3'], { hangs: 2.5, hung: true }),
  'map-lines': piece('decor', 1.8, 0.05, 1.1, 'own', ['metal 3', 'blue 1'], { hangs: 0.85 }),
  'lockers-coin': store(1.4, 0.55, 1.9, 'own', ['warmLight 0', 'blue 1', 'tile 2'], { goods: 'clothes' }),
  'bench-station': piece('seat', 1.9, 0.6, 0.85, 'own', ['wood 2', 'blue 1', 'metal 2', 'green 1']),
  'desk-info': piece('counter', 1.9, 1.9, 1.12, 'own', RAIL, { stand: 'any', holds: true, goods: 'records' }),
  /** The way down to the trains, with a chain across. */
  'stairs-closed': piece('decor', 2.6, 4.4, 1.1, 'own', ['metal 3', 'metal 2']),
  'post-bay': piece('decor', 0.6, 0.18, 2.35, 'own', RAIL),
  'desk-control': piece('table', 2.4, 1, 1.35, 'own', ['tile 2', 'metal 2'], { stand: 'any', holds: true, goods: 'electronics' }),
  'shelf-lost': store(1.2, 0.5, 1.95, 'own', ['metal 2', 'wood 2', 'tile 2'], { goods: 'home' }),
  // Car parks. Paint first.
  'bay-lines': piece('decor', 2.5, 5, 0.012, 'own', PAINT, { flat: true }),
  'figure-floor': piece('decor', 0.26, 0.46, 0.014, 'own', Array.from({ length: 10 }, () => 'paint 2'), { flat: true }),
  'arrow-lane': piece('decor', 0.8, 2.4, 0.012, 'own', PAINT, { flat: true }),
  'column-deck': piece('wall', 0.5, 0.5, 2.7, 'own', ['yellow 1', 'blue 1', 'red 1']),
  'lamp-tube': piece('light', 1.5, 0.16, 0.1, 'own', ['metal 3', 'paint 2'], { hangs: 2.55, hung: true }),
  'booth-park': piece('decor', 1.8, 1.5, 2.3, 'own', ['blue 1', 'green 1', 'tile 2']),
  'barrier-up': piece('decor', 0.34, 0.34, 2.6, 'own', ['yellow 1', 'warmLight 0']),
  /** The way up to the next deck, and on the top one the head of the way down. */
  'ramp-car': piece('decor', 12.4, 3.6, 2.5, 'own', ['concrete 3', 'concrete 2']),
  'ramp-end': piece('decor', 12.4, 3.6, 1.1, 'own', ['concrete 3', 'concrete 2']),
  'machine-pay': piece('till', 0.7, 0.5, 1.72, 'own', ['yellow 1', 'blue 1', 'green 1'], { stand: 'front', holds: true, goods: 'money' }),
  sweeper: piece('engine', 1.05, 1.7, 1.45, 'own', ['green 1', 'yellow 1', 'blue 1'], { stand: 'any' }),
  'post-charge': piece('machine', 0.4, 0.3, 1.5, 'own', ['paint 2', 'green 1', 'blue 2'], { stand: 'front' }),
  'mirror-dome': piece('decor', 0.62, 0.26, 0.62, 'own', ['yellow 1', 'warmLight 0'], { hangs: 1.9 }),
} as const satisfies Record<string, Piece>;
