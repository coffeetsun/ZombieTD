import type { Kind } from './kinds.ts';

/** How one kind of wall is built up. Each names a tile one bay wide (3 m) and one storey high. */
export const WALL_PARTS = ['ground', 'door', 'upper', 'odd', 'side', 'top', 'blank'] as const;
export type WallPart = (typeof WALL_PARTS)[number];

export const STYLES = [
  'flats-slab',
  'flats-tiled',
  'flats-render',
  'flats-shophouse',
  'house-siding',
  'house-brick',
  'house-render',
  'office-glass',
  'office-banded',
  'office-stone',
  'pencil-tiled',
  'pencil-panel',
  'pencil-brick',
  'mall-panel',
  'mall-glass',
  'hospital',
  'school',
  'police',
  'industrial-sheet',
  'industrial-block',
  'hotel-tiled',
  'hotel-panel',
  'station',
  'public-stone',
  'public-brick',
  'parking',
  'misc',
] as const;
export type StyleId = (typeof STYLES)[number];

/** Whether a style's own door has two leaves. */
export const hasWideDoor = (style: StyleId): boolean => /^(flats-slab|flats-tiled|flats-shophouse|office-|mall-|hospital|school|police|hotel-|station|public-)/.test(style);

/** What a shop shows to the street. Each has an open tile, and one for a bay with a door. */
export const FRONTS = ['front-glass', 'front-shutter', 'front-awning', 'front-stall'] as const;
export type FrontId = (typeof FRONTS)[number];

export const GROUNDS = [
  'asphalt-a',
  'asphalt-b',
  'asphalt-c',
  'asphalt-centre',
  'asphalt-edge',
  'zebra',
  'pavement-a',
  'pavement-b',
  'kerb',
  'path',
  'steps',
  'grass-a',
  'grass-b',
  'grass-c',
  'earth',
  'yard-a',
  'yard-b',
  'paved-a',
  'paved-b',
  'ballast',
  'rail',
  'water-a',
  'water-b',
  'deck',
  'roof-gravel',
  'roof-sheet',
  'roof-slab',
  'roof-tile-a',
  'roof-tile-b',
  'floor',
  'field-rows',
  'field-grain',
  'canvas',
  'render',
] as const;
export type GroundId = (typeof GROUNDS)[number];

/** Pictures for the things in the streets. Each holds many small ones, or a shape with nothing around it. */
export const THINGS = ['car', 'leaf', 'needle', 'bark', 'things', 'cards', 'blades', 'roofs'] as const;
export type ThingId = (typeof THINGS)[number];

/** Doors that a style or a front does not have a picture of its own for. `front-glass-single` counts as a front. */
export const DOORS = ['front-glass-single', 'flats-slab-single', 'flats-tiled-single', 'flats-shophouse-single', 'police-single', 'door-single', 'door-double', 'door-back', 'door-bay', 'door-slide-two', 'door-slide-three'] as const;
export type DoorId = (typeof DOORS)[number];

/** Which texels of a door's tile are the door: across from `from` to `to`, below row `top`. Around it is the plain wall of its building. */
export const DOOR_BOX: Partial<Record<DoorId, { from: number; to: number; top: number }>> = {
  'door-single': { from: 31, to: 66, top: 24 },
  'door-double': { from: 16, to: 80, top: 24 },
  'door-back': { from: 31, to: 66, top: 27 },
  'door-bay': { from: 0, to: 96, top: 0 },
  'door-slide-two': { from: 0, to: 96, top: 8 },
  'door-slide-three': { from: 0, to: 96, top: 8 },
};

/** A strip of glass as high as a hall of one room, cut out of its own tile: around it is the plain wall of its building, from `from` to `to`. */
export const HALL_GLASS = { id: 'hall-glass', from: 24, to: 72 } as const;

/** The gap that cars go down through to a deck below ground. */
export const RAMP_GATE = 'ramp-gate';

export type SurfaceId = typeof HALL_GLASS.id | typeof RAMP_GATE | `${StyleId}-${WallPart}` | `${FrontId}-open` | `${FrontId}-shut` | DoorId | GroundId | ThingId;

/** Every tile, in the order of its layers. */
export const SURFACES: readonly SurfaceId[] = [
  ...STYLES.flatMap((style) => WALL_PARTS.map((part): SurfaceId => `${style}-${part}`)),
  ...FRONTS.flatMap((front): SurfaceId[] => [`${front}-open`, `${front}-shut`]),
  ...DOORS,
  ...GROUNDS,
  ...THINGS,
  HALL_GLASS.id,
  RAMP_GATE,
];

const LAYERS = new Map(SURFACES.map((id, i) => [id, i]));

/** Which layer of the stack of tiles this one is. */
export const tileIndex = (id: SurfaceId): number => LAYERS.get(id) as number;

/** The styles that a kind of building may have. */
export const STYLES_OF: Record<Kind, readonly StyleId[]> = {
  flats: ['flats-slab', 'flats-tiled', 'flats-render', 'flats-shophouse'],
  house: ['house-siding', 'house-brick', 'house-render'],
  supermarket: ['industrial-block', 'mall-panel', 'pencil-panel'],
  shop: ['pencil-tiled', 'pencil-panel', 'pencil-brick', 'flats-shophouse', 'office-banded'],
  food: ['pencil-brick', 'pencil-tiled', 'flats-shophouse', 'pencil-panel'],
  mall: ['mall-panel', 'mall-glass', 'office-banded'],
  hospital: ['hospital'],
  school: ['school'],
  office: ['office-glass', 'office-banded', 'office-stone', 'pencil-tiled'],
  police_fire: ['police'],
  industrial: ['industrial-sheet', 'industrial-block'],
  hotel: ['hotel-tiled', 'hotel-panel', 'office-stone'],
  station: ['station', 'mall-panel'],
  public: ['public-stone', 'public-brick', 'hospital'],
  parking: ['parking'],
  misc: ['misc', 'industrial-block', 'industrial-sheet'],
};

/**
 * What is inside buildings has a stack of tiles of its own, because the city's is nearly full. A later step may add to
 * the end of this list. Walls are one storey high like those outside, and their rows 8 to 23 are plain wall as well.
 */
export const INSIDE_WALLS = ['wall-plaster', 'wall-paper', 'wall-paint', 'wall-block', 'wall-blue', 'wall-green', 'wall-rose', 'wall-white', 'wall-flowers', 'wall-stripes', 'wall-tiles', 'wall-tiles-green', 'wall-tiles-blue', 'wall-board', 'wall-dark', 'wall-brick', 'wall-slats', 'wall-red', 'wall-teal', 'wall-yellow', 'wall-navy', 'wall-pink', 'wall-kitchen', 'wall-steel'] as const;
export const INSIDE_FLOORS = ['floor-concrete', 'floor-boards', 'floor-tile', 'floor-carpet', 'floor-lino', 'floor-boards-dark', 'floor-boards-pale', 'floor-parquet', 'floor-carpet-red', 'floor-carpet-sand', 'floor-lino-brown', 'floor-check', 'floor-small-tiles', 'floor-straw', 'floor-white', 'floor-dark-tiles', 'floor-terrazzo', 'floor-polished', 'floor-rubber', 'floor-red-tiles', 'floor-hex'] as const;
export const INSIDE_THINGS = ['tread', 'stair-side', 'lift-door', 'lift-wall', 'lift-floor', 'door-leaf', 'frame', 'pane', 'handrail'] as const;
/** The faces of furniture lie side by side in these: `src/art/furniture/pictures.ts` packs them. */
export const THING_TILES = ['thing-1', 'thing-2', 'thing-3', 'thing-4', 'thing-5', 'thing-6', 'thing-7', 'thing-8', 'thing-9', 'thing-10', 'thing-11', 'thing-12', 'thing-13', 'thing-14', 'thing-15', 'thing-16', 'thing-17', 'thing-18', 'thing-19', 'thing-20', 'thing-21', 'thing-22', 'thing-23', 'thing-24', 'thing-25', 'thing-26', 'thing-27', 'thing-28', 'thing-29', 'thing-30', 'thing-31', 'thing-32', 'thing-33', 'thing-34', 'thing-35', 'thing-36', 'thing-37', 'thing-38', 'thing-39', 'thing-40', 'thing-41', 'thing-42', 'thing-43', 'thing-44', 'thing-45', 'thing-46', 'thing-47', 'thing-48', 'thing-49', 'thing-50', 'thing-51', 'thing-52', 'thing-53', 'thing-54', 'thing-55', 'thing-56', 'thing-57', 'thing-58', 'thing-59', 'thing-60', 'thing-61', 'thing-62', 'thing-63', 'thing-64', 'thing-65', 'thing-66', 'thing-67', 'thing-68', 'thing-69', 'thing-70', 'thing-71', 'thing-72', 'thing-73', 'thing-74', 'thing-75', 'thing-76', 'thing-77', 'thing-78', 'thing-79', 'thing-80', 'thing-81', 'thing-82', 'thing-83', 'thing-84', 'thing-85', 'thing-86', 'thing-87', 'thing-88', 'thing-89', 'thing-90', 'thing-91', 'thing-92', 'thing-93', 'thing-94', 'thing-95', 'thing-96', 'thing-97', 'thing-98', 'thing-99', 'thing-100', 'thing-101', 'thing-102', 'thing-103', 'thing-104', 'thing-105', 'thing-106', 'thing-107', 'thing-108', 'thing-109', 'thing-110', 'thing-111', 'thing-112', 'thing-113', 'thing-114', 'thing-115'] as const;
/** What years do to a wall and a floor, laid over any other tile: see `WEAR` in `src/art/surfaces/inside.ts`. */
export const INSIDE_WEAR = ['wear-wall-a', 'wear-wall-b', 'wear-floor-a', 'wear-floor-b'] as const;
/** The outside and the inside of a train's car: `src/art/surfaces/trains.ts`. */
export const TRAIN_TILES = ['train-side', 'train-inner', 'train-end', 'train-door', 'train-front', 'train-parts'] as const;
export type TrainTile = (typeof TRAIN_TILES)[number];
export type ThingTile = (typeof THING_TILES)[number];
export type InsideWall = (typeof INSIDE_WALLS)[number];
export type InsideFloor = (typeof INSIDE_FLOORS)[number];
export type InsideId = InsideWall | InsideFloor | (typeof INSIDE_THINGS)[number] | ThingTile | (typeof INSIDE_WEAR)[number] | TrainTile;
export const INSIDES: readonly InsideId[] = [...INSIDE_WALLS, ...INSIDE_FLOORS, ...INSIDE_THINGS, ...THING_TILES, ...INSIDE_WEAR, ...TRAIN_TILES];

const INSIDE_LAYERS = new Map(INSIDES.map((id, i) => [id, i]));
/** Which layer of the inside's stack this tile is. */
export const insideIndex = (id: InsideId): number => INSIDE_LAYERS.get(id) as number;

/** The door in the picture of a wall with one: across from `from` to `to`, below row `top`. Its leaves swing in play. */
export const leavesOf = (tile: SurfaceId, width: number): { from: number; to: number; top: number } =>
  tile === 'door-bay' ? { from: 5, to: 91, top: 7 } : tile.startsWith('door-slide') ? { from: 3, to: 93, top: 18 } : width > 1 ? { from: 19, to: 77, top: 29 } : { from: 34, to: 63, top: 29 };
