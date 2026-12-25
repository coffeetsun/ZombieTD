/**
 * Everything that stands, lies or hangs in rooms. Sizes are metres: how wide it is, how deep from its back to its
 * front, and how high. A piece is drawn once and worn in one of its finishes: colours of the palette, by ramp and step.
 */
export type Is = 'bed' | 'storage' | 'seat' | 'table' | 'cooker' | 'fridge' | 'sink' | 'toilet' | 'bath' | 'screen' | 'light' | 'decor';

/** What a home chooses its colours for, so that its things go together. `own` is chosen piece by piece. */
export type Wears = 'wood' | 'cloth' | 'paint' | 'own';

export interface Piece {
  size: readonly [wide: number, deep: number, high: number];
  is: Is;
  /** There can be things in it. Later parts of the game search these. */
  holds: boolean;
  /** Where somebody has to be able to stand to use it: right before it, on any side of it, or nowhere. */
  stand: 'front' | 'any' | null;
  wears: Wears;
  /** Colours of the palette: a ramp and a place in it. */
  finishes: readonly string[];
  /** Metres over the floor, for what hangs on a wall. */
  hangs?: number;
  /** Small things can lie on it, at this height. */
  top?: number;
  /** It lies flat on the floor, and other things may stand on it. */
  flat?: boolean;
  /** It is small enough to lie on something else. */
  small?: boolean;
  /** It hangs before glass, as only curtains do. */
  drape?: boolean;
}

const WOOD = ['wood 2', 'wood 1', 'plaster 2', 'earth 3'] as const;
const PAINTED = ['paint 2', 'tile 2', 'plaster 3', 'metal 2'] as const;
const CLOTH = ['blue 1', 'red 1', 'green 1', 'plaster 2', 'glass 2', 'yellow 1'] as const;
const PALE = ['paint 2', 'tile 3', 'plaster 3'] as const;
const STEEL = ['metal 3', 'metal 1'] as const;
const BRIGHT = ['red 1', 'blue 2', 'yellow 1', 'green 1'] as const;

type More = Partial<Pick<Piece, 'stand' | 'holds' | 'hangs' | 'top' | 'flat' | 'small' | 'drape'>>;
const piece = (is: Is, wide: number, deep: number, high: number, wears: Wears, finishes: readonly string[], more: More = {}): Piece => ({ size: [wide, deep, high], is, holds: false, stand: null, wears, finishes, ...more });
const store = (wide: number, deep: number, high: number, wears: Wears, finishes: readonly string[], more: More = {}): Piece => piece('storage', wide, deep, high, wears, finishes, { holds: true, stand: 'front', ...more });

export const FURNITURE = {
  // To sleep in.
  'bed-single': piece('bed', 0.9, 2, 0.9, 'cloth', CLOTH, { stand: 'any', holds: true }),
  'bed-iron': piece('bed', 0.9, 2, 0.95, 'cloth', CLOTH, { stand: 'any', holds: true }),
  'bed-double': piece('bed', 1.5, 2, 0.95, 'cloth', CLOTH, { stand: 'any', holds: true }),
  'bed-low': piece('bed', 1.5, 2, 0.5, 'cloth', CLOTH, { stand: 'any', holds: true }),
  'bed-bunk': piece('bed', 1, 2.05, 1.65, 'cloth', CLOTH, { stand: 'any', holds: true }),
  cot: piece('bed', 0.65, 1.25, 0.95, 'wood', WOOD, { stand: 'any' }),
  futon: piece('bed', 1, 2, 0.16, 'cloth', CLOTH, { stand: 'any' }),

  // To keep things in.
  wardrobe: store(1, 0.6, 2, 'wood', WOOD),
  'wardrobe-wide': store(1.6, 0.6, 2.05, 'paint', PAINTED),
  'wardrobe-old': store(1.1, 0.58, 1.95, 'own', ['wood 1', 'wood 0', 'brick 1']),
  drawers: store(0.8, 0.45, 0.85, 'wood', WOOD, { top: 0.85 }),
  'drawers-tall': store(0.6, 0.45, 1.2, 'paint', PAINTED, { top: 1.2 }),
  bedside: store(0.42, 0.4, 0.5, 'wood', WOOD, { top: 0.5, stand: null }),
  bookcase: store(0.8, 0.3, 1.9, 'wood', WOOD),
  'bookcase-low': store(1, 0.32, 0.85, 'wood', WOOD, { top: 0.85 }),
  'shelf-cubes': store(1.1, 0.35, 1.12, 'paint', PAINTED, { top: 1.12 }),
  'shelf-metal': store(0.9, 0.4, 1.8, 'own', STEEL),
  cabinet: store(0.9, 0.4, 1.75, 'wood', WOOD),
  sideboard: store(1.4, 0.42, 0.8, 'wood', WOOD, { top: 0.8 }),
  'shoe-rack': store(0.7, 0.3, 0.55, 'own', ['metal 2', 'wood 2', 'paint 2'], { top: 0.55 }),
  'shoe-cabinet': store(0.8, 0.35, 1, 'paint', PAINTED, { top: 1 }),
  'toy-box': store(0.7, 0.4, 0.42, 'own', BRIGHT),
  boxes: store(0.6, 0.5, 0.9, 'own', ['earth 3', 'earth 2', 'plaster 2']),
  box: store(0.45, 0.4, 0.35, 'own', ['earth 3', 'plaster 2', 'blue 2']),
  dresser: store(0.9, 0.42, 1.45, 'wood', WOOD),
  'coat-stand': piece('storage', 0.45, 0.45, 1.75, 'cloth', CLOTH, { holds: true, stand: 'any' }),
  'coat-hooks': store(0.8, 0.22, 0.85, 'cloth', CLOTH, { hangs: 0.95 }),
  'letter-boxes': store(1.2, 0.3, 1.5, 'own', ['metal 2', 'metal 3', 'green 0', 'blue 1']),
  'tool-bench': store(1.4, 0.6, 1.5, 'own', ['wood 1', 'metal 1']),
  washer: store(0.6, 0.6, 0.86, 'own', PALE, { top: 0.86 }),
  'washer-tower': store(0.6, 0.6, 1.72, 'own', PALE),
  'laundry-basket': store(0.42, 0.42, 0.55, 'own', ['plaster 2', 'blue 2', 'paint 2'], { stand: 'any' }),
  bags: store(0.45, 0.35, 0.36, 'cloth', CLOTH, { stand: 'any' }),

  // To sit on.
  'sofa-two': piece('seat', 1.5, 0.9, 0.82, 'cloth', CLOTH),
  'sofa-three': piece('seat', 2.1, 0.9, 0.8, 'cloth', CLOTH),
  'sofa-old': piece('seat', 1.8, 0.9, 0.95, 'own', ['brick 2', 'earth 2', 'leaf 2']),
  ottoman: piece('seat', 0.7, 0.55, 0.42, 'cloth', CLOTH),
  armchair: piece('seat', 0.8, 0.82, 0.85, 'cloth', CLOTH),
  'armchair-wing': piece('seat', 0.76, 0.8, 1.08, 'own', ['brick 2', 'green 0', 'earth 2']),
  'rocking-chair': piece('seat', 0.6, 0.85, 1.02, 'wood', WOOD),
  beanbag: piece('seat', 0.8, 0.8, 0.6, 'own', BRIGHT),
  chair: piece('seat', 0.42, 0.45, 0.86, 'wood', WOOD),
  'chair-soft': piece('seat', 0.46, 0.5, 0.84, 'cloth', CLOTH),
  'chair-office': piece('seat', 0.55, 0.55, 0.98, 'own', ['asphalt 1', 'blue 1', 'metal 1']),
  stool: piece('seat', 0.34, 0.34, 0.45, 'own', ['red 1', 'blue 2', 'wood 2', 'paint 2']),
  bench: piece('seat', 1.1, 0.35, 0.45, 'wood', WOOD),
  cushion: piece('seat', 0.52, 0.52, 0.1, 'cloth', CLOTH, { flat: true }),
  'deck-chair': piece('seat', 0.6, 1.2, 0.85, 'own', BRIGHT),

  // To put things on.
  'table-coffee': piece('table', 1, 0.52, 0.42, 'wood', WOOD, { top: 0.42, stand: 'any' }),
  'table-round-low': piece('table', 0.76, 0.76, 0.42, 'wood', WOOD, { top: 0.42, stand: 'any' }),
  'table-heated': piece('table', 0.95, 0.95, 0.4, 'cloth', CLOTH, { top: 0.4, stand: 'any' }),
  'table-four': piece('table', 1.2, 0.75, 0.75, 'wood', WOOD, { top: 0.75, stand: 'any' }),
  'table-six': piece('table', 1.7, 0.85, 0.75, 'wood', WOOD, { top: 0.75, stand: 'any' }),
  'table-round': piece('table', 0.95, 0.95, 0.75, 'wood', WOOD, { top: 0.75, stand: 'any' }),
  'table-small': piece('table', 0.7, 0.65, 0.75, 'wood', WOOD, { top: 0.75, stand: 'any' }),
  'side-table': piece('table', 0.42, 0.42, 0.5, 'wood', WOOD, { top: 0.5 }),
  console: piece('table', 0.9, 0.3, 0.8, 'wood', WOOD, { top: 0.8, stand: 'any', holds: true }),
  desk: piece('table', 1.1, 0.56, 0.75, 'wood', WOOD, { top: 0.75, stand: 'any', holds: true }),
  'desk-wide': piece('table', 1.4, 0.65, 0.75, 'paint', PAINTED, { top: 0.75, stand: 'any', holds: true }),
  'sewing-table': piece('table', 0.9, 0.45, 1, 'own', ['wood 1', 'wood 2'], { stand: 'any', holds: true }),
  'ironing-board': piece('table', 1.25, 0.36, 0.9, 'own', ['blue 2', 'plaster 3', 'red 1']),
  trolley: store(0.52, 0.38, 0.8, 'own', ['metal 3', 'paint 2', 'green 1'], { top: 0.8, stand: 'any' }),

  // Kitchens.
  worktop: store(0.6, 0.6, 0.9, 'paint', PAINTED, { top: 0.9 }),
  'sink-unit': piece('sink', 0.8, 0.6, 0.9, 'paint', PAINTED, { stand: 'front', holds: true }),
  'sink-small': piece('sink', 0.5, 0.55, 0.9, 'paint', PAINTED, { stand: 'front', holds: true }),
  hob: piece('cooker', 0.6, 0.6, 0.9, 'own', ['metal 3', 'paint 2', 'asphalt 1'], { stand: 'front', holds: true }),
  'gas-stove': piece('cooker', 0.6, 0.55, 0.88, 'own', ['metal 3', 'green 0', 'paint 1'], { stand: 'front', holds: true }),
  fridge: piece('fridge', 0.6, 0.65, 1.8, 'own', ['paint 2', 'metal 3', 'red 1', 'tile 3'], { stand: 'front', holds: true }),
  'fridge-small': piece('fridge', 0.5, 0.55, 0.88, 'own', ['paint 2', 'metal 3', 'tile 3'], { stand: 'front', holds: true, top: 0.88 }),
  island: store(1.3, 0.65, 0.9, 'paint', PAINTED, { top: 0.9, stand: 'any' }),
  'wall-cupboard': store(0.6, 0.33, 0.6, 'paint', PAINTED, { hangs: 1.4, stand: null }),
  hood: piece('decor', 0.6, 0.42, 0.42, 'own', STEEL, { hangs: 1.5 }),
  microwave: piece('cooker', 0.46, 0.32, 0.27, 'own', ['paint 2', 'asphalt 1', 'metal 3'], { small: true, holds: true }),
  'rice-cooker': piece('decor', 0.26, 0.26, 0.24, 'own', ['paint 2', 'red 1', 'metal 3'], { small: true }),
  kettle: piece('decor', 0.2, 0.18, 0.24, 'own', ['metal 3', 'red 1', 'blue 2'], { small: true }),
  pots: piece('decor', 0.4, 0.28, 0.2, 'own', ['metal 1', 'red 1', 'metal 3'], { small: true }),
  'dish-rack': piece('decor', 0.42, 0.3, 0.24, 'own', ['paint 2', 'tile 3'], { small: true }),
  bottles: piece('decor', 0.3, 0.16, 0.28, 'own', ['green 1', 'warmLight 0', 'glass 3'], { small: true }),
  dishes: piece('decor', 0.4, 0.3, 0.08, 'own', ['paint 2', 'blue 2', 'tile 3'], { small: true }),
  fruit: piece('decor', 0.28, 0.28, 0.14, 'own', ['yellow 1', 'red 1', 'warmLight 1'], { small: true }),
  'bin-kitchen': piece('decor', 0.32, 0.32, 0.6, 'own', ['metal 2', 'green 1', 'paint 1']),

  // Bathrooms.
  toilet: piece('toilet', 0.38, 0.68, 0.8, 'own', PALE, { stand: 'front' }),
  basin: piece('sink', 0.5, 0.42, 0.86, 'own', PALE, { stand: 'front' }),
  'basin-cabinet': piece('sink', 0.7, 0.46, 0.88, 'paint', PAINTED, { stand: 'front', holds: true }),
  'basin-small': piece('sink', 0.36, 0.26, 0.86, 'own', PALE, { stand: 'front' }),
  bath: piece('bath', 1.7, 0.7, 0.58, 'own', PALE, { stand: 'front' }),
  shower: piece('bath', 0.85, 0.85, 1.95, 'own', PALE, { stand: 'front' }),
  mirror: piece('decor', 0.5, 0.04, 0.65, 'own', ['metal 3', 'wood 2'], { hangs: 1.1 }),
  'towel-rail': piece('decor', 0.56, 0.1, 0.7, 'cloth', CLOTH, { hangs: 0.75 }),
  heater: piece('decor', 0.46, 0.3, 0.6, 'own', PALE, { hangs: 1.5 }),
  'bath-mat': piece('decor', 0.7, 0.45, 0.02, 'cloth', CLOTH, { flat: true }),

  // Screens and light.
  television: piece('screen', 1.3, 0.4, 1.2, 'wood', WOOD, { holds: true }),
  'television-old': piece('screen', 0.8, 0.5, 1.1, 'own', ['wood 1', 'wood 2'], { holds: true }),
  computer: piece('screen', 0.55, 0.34, 0.46, 'own', ['asphalt 1', 'paint 2'], { small: true }),
  radio: piece('screen', 0.3, 0.14, 0.2, 'own', ['wood 2', 'red 1', 'metal 3'], { small: true }),
  'lamp-floor': piece('light', 0.38, 0.38, 1.55, 'own', ['plaster 3', 'yellow 1', 'red 1']),
  'lamp-paper': piece('light', 0.34, 0.34, 0.62, 'own', ['paint 2', 'plaster 3']),
  'lamp-table': piece('light', 0.24, 0.24, 0.42, 'own', ['plaster 3', 'blue 2', 'green 1', 'red 1'], { small: true }),

  // What makes a room somebody's.
  rug: piece('decor', 2, 1.4, 0.015, 'cloth', CLOTH, { flat: true }),
  'rug-round': piece('decor', 1.5, 1.5, 0.015, 'cloth', CLOTH, { flat: true }),
  'rug-long': piece('decor', 0.7, 1.8, 0.015, 'cloth', CLOTH, { flat: true }),
  doormat: piece('decor', 0.7, 0.42, 0.02, 'own', ['earth 2', 'green 0', 'red 0', 'asphalt 2'], { flat: true }),
  curtain: piece('decor', 0.42, 0.12, 2.15, 'cloth', CLOTH, { hangs: 0.08, drape: true }),
  'curtain-slim': piece('decor', 0.24, 0.1, 2.15, 'cloth', CLOTH, { hangs: 0.08, drape: true }),
  picture: piece('decor', 0.7, 0.03, 0.5, 'own', ['blue 2', 'leaf 3', 'red 1', 'warmLight 0'], { hangs: 1.35 }),
  'picture-tall': piece('decor', 0.42, 0.03, 0.62, 'own', ['water 2', 'plaster 2', 'green 1', 'brick 2'], { hangs: 1.3 }),
  photos: piece('decor', 0.9, 0.03, 0.6, 'own', ['wood 1', 'paint 2', 'metal 1'], { hangs: 1.25 }),
  poster: piece('decor', 0.6, 0.02, 0.85, 'own', ['red 1', 'blue 1', 'yellow 1', 'asphalt 1'], { hangs: 1.1 }),
  clock: piece('decor', 0.32, 0.05, 0.32, 'own', ['paint 2', 'wood 2', 'red 1'], { hangs: 1.75 }),
  'air-con': piece('decor', 0.82, 0.22, 0.28, 'own', PALE, { hangs: 2.15 }),
  calendar: piece('decor', 0.32, 0.02, 0.46, 'own', ['red 1', 'green 1'], { hangs: 1.35 }),
  'plant-tall': piece('decor', 0.45, 0.45, 1.35, 'own', ['brick 3', 'paint 1', 'blue 1']),
  plant: piece('decor', 0.34, 0.34, 0.7, 'own', ['brick 3', 'paint 1', 'green 1']),
  'plant-small': piece('decor', 0.2, 0.2, 0.3, 'own', ['brick 3', 'paint 2', 'blue 2'], { small: true }),
  vase: piece('decor', 0.18, 0.18, 0.38, 'own', ['blue 2', 'paint 2', 'red 1'], { small: true }),
  books: piece('decor', 0.32, 0.24, 0.16, 'own', ['red 1', 'blue 1', 'green 1'], { small: true }),
  papers: piece('decor', 0.4, 0.3, 0.05, 'own', ['paint 2', 'plaster 3'], { small: true }),
  toys: piece('decor', 0.6, 0.5, 0.14, 'own', BRIGHT, { flat: true }),
  'toy-bear': piece('decor', 0.3, 0.26, 0.36, 'own', ['earth 3', 'plaster 3', 'red 1'], { small: true }),
  shoes: piece('decor', 0.5, 0.3, 0.1, 'own', ['asphalt 1', 'red 1', 'paint 1', 'wood 1'], { flat: true }),
  clothes: piece('decor', 0.6, 0.5, 0.12, 'own', CLOTH, { flat: true }),
  'book-pile': piece('decor', 0.36, 0.3, 0.32, 'own', ['red 1', 'blue 1', 'earth 3']),
  'clothes-horse': piece('decor', 1.2, 0.55, 1.05, 'own', ['paint 2', 'metal 3']),
  bicycle: piece('decor', 1.65, 0.5, 1.02, 'own', ['red 1', 'blue 1', 'metal 2', 'green 1']),
  'bin-paper': piece('decor', 0.26, 0.26, 0.32, 'own', ['metal 1', 'blue 2', 'wood 2']),
  'umbrella-stand': piece('decor', 0.26, 0.26, 0.8, 'own', ['blue 1', 'red 1', 'asphalt 1']),
  fan: piece('decor', 0.42, 0.36, 1.15, 'own', ['paint 2', 'blue 2', 'metal 3']),
  radiator: piece('decor', 0.9, 0.12, 0.62, 'own', PALE),
  guitar: piece('decor', 0.4, 0.32, 1.02, 'own', ['wood 2', 'red 1', 'asphalt 0']),
  piano: piece('decor', 1.45, 0.6, 1.2, 'own', ['asphalt 0', 'wood 0', 'wood 1'], { stand: 'front', top: 1.2 }),
  'fish-tank': piece('decor', 0.8, 0.38, 1.15, 'own', ['wood 1', 'asphalt 1']),
  shrine: piece('decor', 0.7, 0.42, 1.55, 'own', ['red 0', 'wood 1']),
  'exercise-bike': piece('decor', 0.5, 1.05, 1.15, 'own', ['asphalt 1', 'red 1', 'paint 2']),
  easel: piece('decor', 0.65, 0.6, 1.6, 'own', ['blue 2', 'warmLight 1', 'leaf 3']),
  vacuum: piece('decor', 0.32, 0.4, 1.1, 'own', ['red 1', 'blue 1', 'metal 2']),
  mop: piece('decor', 0.36, 0.36, 1.25, 'own', ['blue 2', 'red 1', 'green 1']),
  boiler: piece('decor', 0.55, 0.55, 1.7, 'own', ['paint 1', 'metal 2']),
  planter: piece('decor', 0.8, 0.28, 0.62, 'own', ['brick 3', 'paint 1', 'green 0']),
  notice: piece('decor', 1, 0.05, 0.75, 'own', ['earth 3', 'green 0', 'blue 1'], { hangs: 1.15 }),
  extinguisher: piece('decor', 0.18, 0.18, 0.52, 'own', ['red 1']),
  parcels: store(0.55, 0.42, 0.5, 'own', ['earth 3', 'plaster 2'], { stand: 'any' }),
  /** One figure of the number beside a flat's door. Its finish is the figure. */
  figure: piece('decor', 0.1, 0.02, 0.14, 'own', Array.from({ length: 10 }, () => 'asphalt 0'), { hangs: 1.5 }),
} as const satisfies Record<string, Piece>;

export type PieceId = keyof typeof FURNITURE;
export const PIECES = Object.keys(FURNITURE) as PieceId[];
export const pieceOf = (id: string): Piece => FURNITURE[id as PieceId];

/** Metres. Up to here a thing is stepped over, and from here up it hangs over people's shoulders. */
export const [STEPS_OVER, OVERHEAD] = [0.18, 1.3];
/** Whether somebody has to walk around it. */
export const stops = (p: Piece, y = p.hangs ?? 0): boolean => !p.flat && y < 0.5 && y + p.size[2] > STEPS_OVER;
