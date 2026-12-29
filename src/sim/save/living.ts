import { z } from 'zod';
import { type Body, BodySchema, freshBody } from '../body/body.ts';
import { freshSkills, type Skills } from '../fight/blow.ts';

/** What a save keeps of the days: the body, and what was done to lamps and cisterns. When power and water fail follows from the seed. */
export interface Living {
  body: Body;
  /** What they got better at by doing it, from 0 to 1. */
  skills: Skills;
  /** Whether the lamp that they carry is on. */
  torch: boolean;
  /** Lamps of rooms that somebody switched, by floor and by room. */
  switched: Record<string, Record<string, 0 | 1>>;
  /** Millilitres taken out of what nothing runs into any more, by floor and by piece. */
  drawn: Record<string, Record<string, number>>;
}

const Practised = z.number().min(0).max(1);
export const LivingSchema: z.ZodType<Living> = z.object({
  body: BodySchema,
  skills: z.object({ hands: Practised, blunt: Practised, blade: Practised, long: Practised, gun: Practised, treat: Practised, pick: Practised, wire: Practised }),
  torch: z.boolean(),
  switched: z.record(z.string(), z.record(z.string(), z.union([z.literal(0), z.literal(1)]))),
  drawn: z.record(z.string(), z.record(z.string(), z.number().min(0))),
});

/** Rested and fed, with nothing touched. */
export const freshLiving = (): Living => ({ body: freshBody(), skills: freshSkills(), torch: false, switched: {}, drawn: {} });
