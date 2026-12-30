import { z } from 'zod';
import { DOORS_RULE } from '../building/doors.ts';
import { defaultLook, type Look, LookSchema } from '../person/look.ts';
import { type Face, FaceSchema } from '../person/face.ts';
import { faceOfSave } from '../person/faceLook.ts';
import { StoredCoreSchema, StoredFloorSchema } from '../building/stored.ts';
import { noRigs, RigsSchema } from '../climb/rigs.ts';
import { DoorsSchema, freshOutbreak, OutbreakSchema } from '../outbreak/kept.ts';
import { freshLiving, LivingSchema } from './living.ts';
import { freshVehicles, VehiclesSchema } from '../vehicle/fleet.ts';
import { PlaceSchema } from '../place/shape.ts';
import { CarrySchema, startingCarry } from '../things/carry.ts';
import { THINGS_RULE } from '../things/contents.ts';
import { LyingSchema, OpenedSchema } from '../things/stuff.ts';

/** Raise this with every change of shape, and add a migration in migrate.ts. */
export const SAVE_VERSION = 17;

export const SaveSchema = z.object({
  version: z.literal(SAVE_VERSION),
  id: z.string().min(1),
  name: z.string(),
  seed: z.number().int().min(0).max(0xffffffff),
  /** The place file. Null only in saves from before there were places. */
  place: PlaceSchema.nullable(),
  /** Which version of the rule for doors its city was made with: `src/sim/building/doors.ts`. */
  doorsRule: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  /** How the player's person looks. */
  person: LookSchema,
  /** Their drawn face. It agrees with `person` in what the two have in common: `src/sim/person/faceLook.ts`. */
  face: FaceSchema,
  player: z.object({
    x: z.number(),
    z: z.number(),
    /** In a building its floor, from the lowest basement up; outside 1 on the deck of a bridge. */
    floor: z.number().int(),
    /** The id of the building the person is in, or null outside. */
    building: z.string().nullable(),
    /** The stair they are on, which leads up from `floor`, and where on it. */
    stair: z.object({ core: z.number().int().min(0), turn: z.number().int().min(0), landing: z.boolean() }).nullable(),
  }),
  clock: z.object({
    day: z.number().int(),
    /** Minute of the game day. */
    minute: z.number().min(0).lt(1440),
  }),
  /** Plans of the floors already visited, keyed "building:floor", and the stairs of those buildings by their ids. */
  floors: z.record(z.string(), StoredFloorSchema),
  stairs: z.record(z.string(), z.array(StoredCoreSchema)),
  /** What the person has with them. Their clothes are in `person`. */
  carry: CarrySchema,
  /** Which version of the tables for what is in cupboards it has: what follows is only the difference from what they give. */
  thingsRule: z.literal(1),
  /** Containers that were opened, by floor ("building:floor", or "street") and by the piece, each as what is different in it. */
  opened: OpenedSchema,
  /** Things that were put down, by floor. */
  lying: LyingSchema,
  /** When the outbreak begins, and what of it does not follow from the seed. */
  outbreak: OutbreakSchema,
  /** Doors that somebody opened, shut, locked, forced or broke. */
  doors: DoorsSchema,
  /** The ids of buildings that somebody was in before there were locks: nothing in them is found locked. */
  unlocked: z.array(z.string()),
  /** The person's body, their lamp, and what they did to lamps and cisterns. */
  living: LivingSchema,
  /** The climb or the roof that they are on, ladders and ropes that they set, what they laid over broken panes, and where they took a ladder from. */
  climbing: RigsSchema,
  /** Vehicles that somebody was at, the one that the person is in, and trains that were driven. What nobody touched follows from the rule that it says. */
  vehicles: VehiclesSchema,
  /** What the player changed in the world. Later parts. */
  changes: z.record(z.string(), z.unknown()),
  playedSeconds: z.number().min(0),
  /** The last time it was taken out as a file, in seconds played, and whether the player wants to be reminded. */
  backup: z.object({ at: z.number().min(0), remind: z.boolean() }),
});

export type Save = z.infer<typeof SaveSchema>;

/** A fresh save: outside at the pin, at eight in the morning of the first day, with the bag that the person was given. */
export function newSave(id: string, name: string, seed: number, person: Look = defaultLook(), face: Face = faceOfSave(person, seed)): Save {
  return {
    version: SAVE_VERSION,
    id,
    name,
    seed,
    place: null,
    doorsRule: DOORS_RULE,
    person,
    face,
    player: { x: 0, z: 0, floor: 0, building: null, stair: null },
    clock: { day: 1, minute: 480 },
    floors: {},
    stairs: {},
    carry: startingCarry(person),
    thingsRule: THINGS_RULE,
    opened: {},
    lying: {},
    outbreak: freshOutbreak(seed),
    doors: {},
    unlocked: [],
    living: freshLiving(),
    climbing: noRigs(),
    vehicles: freshVehicles(),
    changes: {},
    playedSeconds: 0,
    backup: { at: 0, remind: true },
  };
}
