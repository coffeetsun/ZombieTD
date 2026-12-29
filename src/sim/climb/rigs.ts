import { z } from 'zod';
import { type Air, AirSchema, ClimbSchema } from './climb.ts';
import type { Rig } from './ways.ts';

/** What a save has of climbing: where in the air somebody is, and what they left in the world to climb by. */
export interface Rigs {
  /** The climb they are on and how far along it, or the roof they stand on. Null for whoever has a floor or the ground under them. */
  air: Air | null;
  /** Ladders that stand and ropes that hang. */
  rigs: Rig[];
  /** Broken panes that something was laid over, by their names. */
  padded: string[];
  /** Pieces of furniture that a ladder was taken from, as `place piece@spot`. */
  taken: string[];
}
const Point = z.tuple([z.number(), z.number(), z.number()]);
export const RigsSchema: z.ZodType<Rigs> = z.object({
  air: AirSchema.nullable(),
  rigs: z.array(z.object({ kind: z.enum(['ladder', 'rope']), climb: ClimbSchema, foot: Point, top: Point, tied: Point.nullable(), ropes: z.number().int().min(0) })),
  padded: z.array(z.string()),
  taken: z.array(z.string()),
}) as z.ZodType<Rigs>;
export const noRigs = (): Rigs => ({ air: null, rigs: [], padded: [], taken: [] });
