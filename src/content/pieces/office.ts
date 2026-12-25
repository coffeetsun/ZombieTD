import { piece, type Piece, store } from './kit.ts';

/** Where firms work: desks by the row, and what tells a lawyer's rooms from a drawing office. */
const TOPS = ['plaster 3', 'wood 2', 'paint 2', 'metal 3', 'wood 1'] as const;
const GREYS = ['metal 2', 'metal 3', 'tile 2', 'paint 1', 'blue 1'] as const;
const DARK = ['wood 1', 'wood 0', 'brick 1'] as const;
const SEATS = ['asphalt 1', 'blue 1', 'green 0', 'red 0', 'tile 1'] as const;
export const OFFICE_PIECES = {
  // To work at.
  'bench-four': piece('table', 2.8, 1.5, 1.14, 'own', TOPS, { stand: 'any', holds: true, goods: 'records' }),
  'bench-six': piece('table', 4.2, 1.5, 1.14, 'own', TOPS, { stand: 'any', holds: true, goods: 'records' }),
  'desk-corner': piece('table', 1.6, 1.5, 0.74, 'own', TOPS, { stand: 'any', holds: true, goods: 'records', top: 0.74 }),
  'desk-boss': piece('table', 1.8, 0.86, 0.77, 'own', DARK, { stand: 'any', holds: true, goods: 'records', top: 0.77 }),
  'desk-high-work': piece('table', 1.4, 0.7, 1.08, 'own', TOPS, { stand: 'any', holds: true, goods: 'records', top: 1.08 }),
  'desk-calls': piece('table', 1.2, 0.78, 1.36, 'own', ['blue 1', 'green 1', 'yellow 1', 'tile 2'], { stand: 'any', holds: true, goods: 'records' }),
  'desk-guard': piece('table', 1.7, 0.8, 1.42, 'own', ['metal 2', 'tile 2', 'paint 1'], { stand: 'any', holds: true, goods: 'records' }),
  'chair-task': piece('seat', 0.56, 0.56, 1, 'own', SEATS),
  'chair-boss': piece('seat', 0.66, 0.68, 1.22, 'own', ['asphalt 0', 'brick 1', 'earth 1']),
  pedestal: store(0.42, 0.52, 0.58, 'own', GREYS, { goods: 'records', stand: null, top: 0.58 }),
  'monitor-two': piece('screen', 0.98, 0.24, 0.46, 'own', ['asphalt 1', 'metal 2'], { small: true }),
  'phone-desk': piece('decor', 0.24, 0.22, 0.12, 'own', ['asphalt 1', 'paint 2'], { small: true }),
  headset: piece('decor', 0.2, 0.18, 0.26, 'own', ['asphalt 1', 'metal 2'], { small: true }),
  // Machines.
  'printer-large': piece('machine', 1.15, 0.72, 1.16, 'own', ['paint 2', 'metal 3', 'asphalt 2'], { stand: 'front' }),
  plotter: piece('machine', 1.6, 0.72, 1.14, 'own', ['paint 2', 'asphalt 2', 'metal 3'], { stand: 'front' }),
  shredder: piece('machine', 0.42, 0.34, 0.66, 'own', ['asphalt 1', 'metal 2']),
  'server-rack': piece('machine', 0.66, 0.96, 2.05, 'own', ['asphalt 0', 'asphalt 1', 'metal 1'], { stand: 'front', holds: true, goods: 'electronics' }),
  'cool-unit': piece('machine', 1.1, 0.7, 1.9, 'own', ['paint 2', 'metal 3', 'tile 3'], { stand: 'front' }),
  // Papers.
  'cabinet-low': store(0.95, 0.45, 0.74, 'own', GREYS, { goods: 'records', top: 0.74 }),
  'cabinet-high': store(0.95, 0.45, 1.95, 'own', GREYS, { goods: 'records' }),
  'shelf-mobile': store(1, 0.86, 2.12, 'own', ['metal 3', 'green 0', 'blue 1', 'tile 2'], { goods: 'records' }),
  'mail-slots': store(1.2, 0.4, 1.86, 'own', ['wood 2', 'metal 3', 'plaster 2'], { goods: 'records' }),
  'bookcase-law': store(1, 0.36, 2.2, 'own', DARK, { goods: 'records' }),
  // To meet.
  'table-meet-four': piece('table', 1.4, 0.95, 0.74, 'own', TOPS, { stand: 'any', top: 0.74 }),
  'table-meet-eight': piece('table', 2.8, 1.15, 0.74, 'own', TOPS, { stand: 'any', top: 0.74 }),
  'table-meet-long': piece('table', 4.6, 1.3, 0.74, 'own', TOPS, { stand: 'any', top: 0.74 }),
  'table-board': piece('table', 5.2, 1.5, 0.76, 'own', DARK, { stand: 'any', top: 0.76 }),
  'chart-flip': piece('decor', 0.72, 0.6, 1.82, 'own', ['paint 2', 'metal 3']),
  'screen-wall-wide': piece('screen', 1.7, 0.09, 1, 'own', ['asphalt 0', 'asphalt 1'], { hangs: 0.95 }),
  'box-phone': piece('decor', 1.08, 1.05, 2.12, 'own', ['blue 0', 'green 0', 'red 0', 'asphalt 1'], { stand: 'front' }),
  // To rest.
  'sofa-block': piece('seat', 1.9, 0.82, 0.72, 'own', SEATS),
  'seat-block': piece('seat', 0.78, 0.8, 0.72, 'own', SEATS),
  'pantry-run': piece('counter', 1.9, 0.62, 1.4, 'own', ['paint 2', 'plaster 3', 'wood 2', 'tile 2'], { stand: 'front', holds: true, goods: 'food' }),
  'snacks-machine': store(0.96, 0.8, 1.85, 'own', ['asphalt 1', 'red 1', 'blue 1'], { goods: 'food' }),
  'planter-row': piece('decor', 1.4, 0.36, 1.16, 'own', ['paint 2', 'asphalt 1', 'wood 2']),
  // The lobby.
  'desk-lobby': piece('counter', 2.8, 0.95, 1.14, 'own', ['wood 2', 'plaster 3', 'asphalt 1', 'wood 1', 'tile 3'], { stand: 'any', holds: true, goods: 'records' }),
  turnstile: piece('machine', 0.3, 1.3, 1.02, 'own', ['metal 3', 'metal 1'], {}),
  'board-tenants': piece('light', 1.1, 0.07, 1.5, 'own', ['asphalt 0', 'metal 1', 'wood 0'], { hangs: 0.6 }),
  'first-aid': store(0.42, 0.18, 0.42, 'own', ['paint 2', 'green 1'], { goods: 'medicine', hangs: 1.25, stand: null }),
  // Of one kind of firm only.
  'panel-wood': piece('decor', 1.25, 0.04, 2.1, 'own', DARK, { hangs: 0.06 }),
  'table-drawing': piece('table', 1.5, 0.95, 1.18, 'own', ['plaster 3', 'wood 2', 'paint 2'], { stand: 'any' }),
  'table-model': piece('table', 1.4, 1.4, 1.42, 'own', ['paint 2', 'wood 2', 'asphalt 1'], { stand: 'any' }),
  'rack-samples': store(1.1, 0.42, 1.72, 'own', ['wood 2', 'metal 3', 'paint 2'], { goods: 'home' }),
  'rolls-plans': store(0.7, 0.4, 1.02, 'own', ['wood 2', 'metal 3'], { goods: 'records' }),
  'board-pins': piece('decor', 2, 0.05, 1.2, 'own', ['earth 3', 'metal 3', 'blue 1'], { hangs: 0.85 }),
  'football-table': piece('table', 1.4, 0.76, 0.9, 'own', ['wood 1', 'blue 1', 'green 0'], { stand: 'any' }),
  'cart-cleaner': store(0.62, 1.05, 1.1, 'own', ['blue 1', 'yellow 1', 'green 1'], { goods: 'home', stand: 'any' }),
  'bike-one': piece('decor', 1.7, 0.42, 1.04, 'own', ['red 1', 'blue 1', 'metal 2', 'green 1', 'asphalt 1']),
} as const satisfies Record<string, Piece>;
