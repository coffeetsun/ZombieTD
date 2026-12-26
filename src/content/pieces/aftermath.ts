import { piece, type Piece } from './kit.ts';

/** What lies about since the morning it began. All of it is lower than a step, and nobody walks around it but for a chair. */
const lies = (wide: number, deep: number, high: number, finishes: readonly string[]): Piece => piece('decor', wide, deep, high, 'own', finishes, { flat: true });
export const AFTERMATH_PIECES = {
  /** Dried and dark. */
  'stain-pool': lies(1.12, 0.94, 0.012, ['red 0', 'brick 0', 'brick 1']),
  'stain-drops': lies(0.75, 0.75, 0.012, ['red 0', 'brick 0', 'brick 1']),
  /** Somebody was dragged, or dragged themselves. */
  'stain-smear': lies(0.56, 1.5, 0.012, ['red 0', 'brick 0']),
  'stain-steps': lies(0.44, 1.5, 0.012, ['red 0', 'brick 0']),
  'papers-strewn': lies(0.94, 0.82, 0.012, ['paint 2', 'plaster 3']),
  'glass-strewn': lies(0.94, 0.75, 0.012, ['glass 3', 'glass 4']),
  'coffee-spilt': lies(0.62, 0.5, 0.09, ['paint 2', 'plaster 3']),
  'shoe-lost': lies(0.3, 0.13, 0.1, ['asphalt 1', 'red 1', 'paint 1', 'blue 1']),
  'phone-lost': lies(0.14, 0.09, 0.015, ['asphalt 0', 'paint 2']),
  'cap-lost': lies(0.26, 0.22, 0.1, ['red 1', 'blue 1', 'asphalt 1', 'yellow 1']),
  'bag-lost': lies(0.44, 0.3, 0.17, ['wood 2', 'asphalt 1', 'red 0', 'blue 1']),
  'shopping-lost': lies(0.9, 0.7, 0.16, ['paint 2', 'green 1']),
  'chair-fallen': lies(0.46, 0.9, 0.46, ['wood 2', 'wood 1', 'plaster 2']),
} as const satisfies Record<string, Piece>;
export type AftermathId = keyof typeof AFTERMATH_PIECES;
