import { z } from 'zod';
import { KINDS } from '../../content/kinds.ts';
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
});

const StreetSchema = z.object({
  pts: Line,
  cls: z.enum(['main', 'street', 'lane', 'footpath', 'steps', 'rail']),
  width: z.number().positive(),
  level: z.enum(['ground', 'bridge', 'tunnel']),
});

const GroundSchema = z.object({ rings: Rings, cls: z.enum(['water', 'green', 'paved', 'rail', 'field', 'wood']) });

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
  formatVersion: z.union([z.literal(1), z.literal(2)]),
  centre: z.object({ lat: z.number(), lon: z.number() }),
  radius: z.number().positive(),
  source: z.object({ name: z.literal('overture'), release: z.string() }),
  buildings: z.array(BuildingSchema),
  streets: z.array(StreetSchema),
  ground: z.array(GroundSchema),
  points: z.array(PointSchema),
});

export type PlaceFile = z.infer<typeof PlaceSchema>;
export type Building = PlaceFile['buildings'][number];
export type Street = PlaceFile['streets'][number];
export type Ground = PlaceFile['ground'][number];
export type PlacePoint = PlaceFile['points'][number];
