import { z } from 'zod';
import { KINDS } from '../../content/kinds.ts';
import { FENCES, AREA_USES, ROOFS, SPOTS, STREET_USES, STRUCTURES } from '../../content/mapped.ts';
import { SORTS } from '../../content/sorts.ts';
import { TRADES } from '../../content/trades.ts';

/**
 * The game's own description of a place, made once and kept in the save.
 * Metres on a flat plane around the pin: x east, z south. Lists of points are flat: [x0, z0, x1, z1, ...].
 */
const Metres = z.number();
const Line = z.array(Metres).min(4).refine((r) => r.length % 2 === 0, 'half a point');
/** A closed ring. The first point is not repeated at the end. */
const Ring = Line.min(6);
/** The first ring is the outline, the rest are holes. */
const Rings = z.array(Ring).min(1);

/** What a survivor cannot do without. */
export const NEEDS = ['food', 'medicine', 'tools'] as const;
export type Need = (typeof NEEDS)[number];

const BuildingSchema = z.object({
  id: z.string().min(1),
  rings: Rings,
  /** When there are any, they are the whole solid and `rings` is only the main outline. Both heights are above ground. */
  parts: z.array(z.object({ rings: Rings, base: z.number().min(0), height: z.number().positive() })),
  height: z.number().positive(),
  heightFrom: z.enum(['real', 'floors', 'guessed']),
  /** The height of each floor above ground, from the bottom. They add up to `height`. */
  floors: z.array(z.number().positive()).min(1),
  basements: z.number().int().min(0),
  kind: z.enum(KINDS),
  kindFrom: z.enum(['data', 'shops', 'guessed', 'essential']),
  /** What the map says that it really is, where it says more than the kind. Null in saves from before there were sorts: ask `sortOf`. */
  sort: z.enum(SORTS).nullable(),
  name: z.string().nullable(),
  /** Indexes into the place's `points`. */
  shops: z.array(z.number().int().min(0)),
  /** The roof that the map says it has. Null where it says nothing, and in places made before step 10. */
  roof: z.enum(ROOFS).nullable(),
});

const StreetSchema = z.object({
  pts: Line,
  cls: z.enum(['main', 'street', 'lane', 'footpath', 'steps', 'rail']),
  width: z.number().positive(),
  level: z.enum(['ground', 'bridge', 'tunnel']),
  /** What it is for. Null for an ordinary street, and where nobody asked: in places made before step 10, as all that follows. */
  use: z.enum(STREET_USES).nullable(),
  /** 1 when cars go only along its line, -1 only against it, 0 both ways or unknown. */
  oneWay: z.union([z.literal(1), z.literal(-1), z.literal(0)]),
  /** Which of the decks over each other it is, from 1. 0 where the map says nothing, and on the ground. */
  tier: z.number().int().min(0),
});

const GroundSchema = z.object({
  rings: Rings,
  cls: z.enum(['water', 'green', 'paved', 'rail', 'field', 'wood']),
  /** What it is, more closely. Null where the map says no more, and in places made before step 10. */
  use: z.enum(AREA_USES).nullable(),
});

/** What stands there and is no building: the deck of a footbridge, a roof on posts, a tank. Both heights are above ground. */
const StructureSchema = z.object({ cls: z.enum(STRUCTURES), rings: Rings, base: z.number().min(0), height: z.number().positive() });

/** Something small that the map knows the spot of. */
const SpotSchema = z.object({ x: Metres, z: Metres, cls: z.enum(SPOTS) });

const FenceSchema = z.object({ pts: Line, cls: z.enum(FENCES) });

const PointSchema = z.object({
  x: Metres,
  z: Metres,
  cls: z.enum(['tree', 'shop', 'service']),
  kind: z.enum(KINDS).nullable(),
  /** The need it meets, if any. A pharmacy and a tool shop are both of kind `shop`. */
  gives: z.enum(NEEDS).nullable(),
  /** What it really is. Null for trees, and in saves from before there were trades: ask `tradeOf`. */
  trade: z.enum(TRADES).nullable(),
  name: z.string().nullable(),
  /** Index of the building it is in. */
  building: z.number().int().min(0).nullable(),
});

export const PlaceSchema = z.object({
  /** Which way of making it was used: see `makePlace`. Places from before it had a second one stay as they are. */
  formatVersion: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  centre: z.object({ lat: z.number(), lon: z.number() }),
  radius: z.number().positive(),
  source: z.object({ name: z.literal('overture'), release: z.string() }),
  buildings: z.array(BuildingSchema),
  streets: z.array(StreetSchema),
  ground: z.array(GroundSchema),
  points: z.array(PointSchema),
  /** These three are empty in places made before step 10. */
  structures: z.array(StructureSchema),
  spots: z.array(SpotSchema),
  fences: z.array(FenceSchema),
});

export type PlaceFile = z.infer<typeof PlaceSchema>;
export type Building = PlaceFile['buildings'][number];
export type Street = PlaceFile['streets'][number];
export type Ground = PlaceFile['ground'][number];
export type PlacePoint = PlaceFile['points'][number];
export type Structure = PlaceFile['structures'][number];
export type MapSpot = PlaceFile['spots'][number];
export type Fence = PlaceFile['fences'][number];
