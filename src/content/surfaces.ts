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
  'canvas',
  'render',
] as const;
export type GroundId = (typeof GROUNDS)[number];

/** Pictures for the things in the streets. Each holds many small ones, or a shape with nothing around it. */
export const THINGS = ['car', 'leaf', 'needle', 'bark', 'things', 'cards', 'blades'] as const;
export type ThingId = (typeof THINGS)[number];

/** Doors that a style or a front does not have a picture of its own for. `front-glass-single` counts as a front. */
export const DOORS = ['front-glass-single', 'flats-slab-single', 'flats-tiled-single', 'flats-shophouse-single', 'police-single', 'door-single', 'door-double', 'door-back', 'door-bay'] as const;
export type DoorId = (typeof DOORS)[number];

/** Which texels of a door's tile are the door: across from `from` to `to`, below row `top`. Around it is the plain wall of its building. */
export const DOOR_BOX: Partial<Record<DoorId, { from: number; to: number; top: number }>> = {
  'door-single': { from: 31, to: 66, top: 24 },
  'door-double': { from: 16, to: 80, top: 24 },
  'door-back': { from: 31, to: 66, top: 27 },
  'door-bay': { from: 0, to: 96, top: 0 },
};

export type SurfaceId = `${StyleId}-${WallPart}` | `${FrontId}-open` | `${FrontId}-shut` | DoorId | GroundId | ThingId;

/** Every tile, in the order of its layers. */
export const SURFACES: readonly SurfaceId[] = [
  ...STYLES.flatMap((style) => WALL_PARTS.map((part): SurfaceId => `${style}-${part}`)),
  ...FRONTS.flatMap((front): SurfaceId[] => [`${front}-open`, `${front}-shut`]),
  ...DOORS,
  ...GROUNDS,
  ...THINGS,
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
