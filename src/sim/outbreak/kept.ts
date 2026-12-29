import { z } from 'zod';
import { STORIES } from '../../content/outbreak.ts';
import { PARTS } from '../../content/people.ts';
import { WARDROBES } from '../../content/wear.ts';
import type { KeptDoors } from '../building/shutting.ts';
import type { Spot } from '../city/levels.ts';
import { STATES } from '../zombie/body.ts';
import type { Stray } from '../zombie/crowd.ts';
import type { Fallen, KeptDead } from './dead.ts';
import type { KeptHomes } from './homes.ts';
import { beginsAt, SPREAD_RULE, type SpreadRule } from './spread.ts';

/**
 * What a save keeps of the outbreak. Who turned where follows again from the seed and the hour, so only this is kept:
 * when it began, those who are not where the counts have them, counts that a noise moved, doors that were touched, homes
 * that the person has been in, and those who were put down.
 */

const int = z.number().int();
/** Where: x, z and level, and in a building its place in the list and the floor. */
const SpotSchema = z.union([z.tuple([z.number(), z.number(), z.union([z.literal(0), z.literal(1)])]), z.tuple([z.number(), z.number(), z.literal(0), int.min(0), int])]);
const StraySchema = z.tuple([
  /** Who they are, what they wear by its place in the list, and whether they are old. */
  z.string(), int.min(0).lt(WARDROBES.length), z.union([z.literal(0), z.literal(1)]),
  /** Which count they are of, and the how-manieth there. */
  z.string(), int.min(0),
  /** What they were there, by its place in the list. */
  int.min(0).lt(PARTS.length).nullable(),
  SpotSchema, z.number(),
  /** What they are about, where they want to go, and how many seconds ago they knew of somebody. */
  int.min(0).lt(STATES.length), SpotSchema.nullable(), z.number().min(0).nullable(),
  /** How much harm they have taken. */
  z.number().min(0),
]);
const DeadSchema = z.tuple([
  /** Who they were, what they wore, whether they were old, which count they were of and what they were there: as above. */
  z.string(), int.min(0).lt(WARDROBES.length), z.union([z.literal(0), z.literal(1)]), z.string(), int.min(0), int.min(0).lt(PARTS.length).nullable(),
  /** Where their feet are, the way to their head as an angle, and whether they lie on their back. */
  SpotSchema, z.number(), z.union([z.literal(0), z.literal(1)]),
]);
export const OutbreakSchema = z.object({
  /** The version of the rule and its tables: 1 in saves from before there were people on trains. */
  rule: z.union([z.literal(1), z.literal(2)]),
  /** Minutes from the first midnight. */
  began: z.number().min(0),
  strays: z.array(StraySchema),
  shifts: z.record(z.string(), int),
  /** Homes that the person has been in, by the name of the floor and their number: who of the floor's count was in it, and its story. */
  homes: z.record(z.string(), z.tuple([z.array(int.min(0)), int.min(0).lt(STORIES.length)])),
  /** Those of a count who have to wait until nobody looks. */
  waiting: z.record(z.string(), z.array(int.min(0))),
  /** Those who were put down, where only a stain is left of others, and who of each count those were. */
  dead: z.array(DeadSchema),
  stains: z.array(SpotSchema),
  slain: z.record(z.string(), z.array(int.min(0))),
});
const DoorState = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
/** By a door's name: 0 shut, 1 open, 2 broken for good, 3 locked, how many blows it has taken, and a 1 when its lock is ruined. */
export const DoorsSchema: z.ZodType<KeptDoors> = z.record(z.string(), z.union([z.tuple([DoorState, int.min(0)]), z.tuple([DoorState, int.min(0), z.literal(1)])]));

export type StoredOutbreak = z.infer<typeof OutbreakSchema>;

/** The outbreak of a game that has not begun. */
export const freshOutbreak = (seed: number): StoredOutbreak => ({ rule: SPREAD_RULE, began: beginsAt(seed), strays: [], shifts: {}, homes: {}, waiting: {}, dead: [], stains: [], slain: {} });

const cm = (v: number): number => Math.round(v * 100) / 100;
type StoredSpot = z.infer<typeof SpotSchema>;
const packSpot = ({ x, z: south, level, inside }: Spot): StoredSpot => (inside ? [cm(x), cm(south), 0, inside.building, inside.floor] : [cm(x), cm(south), level]);
const unpackSpot = ([x, south, level, building, floor]: StoredSpot): Spot => ({ x, z: south, level, ...(building === undefined || floor === undefined ? {} : { inside: { building, floor, stair: null } }) });

export interface Remembered {
  rule: SpreadRule;
  began: number;
  strays: readonly Stray[];
  shifts: ReadonlyMap<string, number>;
  doors: KeptDoors;
  homes: KeptHomes;
  waiting: Readonly<Record<string, readonly number[]>>;
  dead: KeptDead;
}

export function packOutbreak({ rule, began, strays, shifts, homes, waiting, dead }: Omit<Remembered, 'doors'>): StoredOutbreak {
  return {
    rule,
    began,
    strays: strays.map((s) => [
      s.who.id, WARDROBES.indexOf(s.who.wardrobe), s.who.old ? 1 : 0, s.origin.from, s.origin.nth, s.part === null ? null : PARTS.indexOf(s.part),
      packSpot(s.at), cm(Math.atan2(s.hz, s.hx)), STATES.indexOf(s.state), s.after && packSpot(s.after), s.knew === null ? null : Math.round(Math.max(0, s.knew)), Math.round(s.taken ?? 0),
    ]),
    shifts: Object.fromEntries([...shifts].filter(([, n]) => n !== 0)),
    homes,
    waiting: Object.fromEntries(Object.entries(waiting).map(([from, list]) => [from, [...list]])),
    dead: dead.lying.map((d) => [d.who.id, WARDROBES.indexOf(d.who.wardrobe), d.who.old ? 1 : 0, d.origin.from, d.origin.nth, d.part === null ? null : PARTS.indexOf(d.part), packSpot(d.at), cm(Math.atan2(d.hz, d.hx)), d.up ? 1 : 0]),
    stains: dead.stains.map(packSpot),
    slain: onlyStains(dead),
  };
}

/** Whoever lies there says by themselves which count they are out of. */
function onlyStains({ lying, slain }: KeptDead): Record<string, number[]> {
  const there = new Set(lying.map(({ origin }) => `${origin.from}/${origin.nth}`));
  return Object.fromEntries(Object.entries(slain).flatMap(([from, list]) => {
    const rest = list.filter((nth) => !there.has(`${from}/${nth}`));
    return rest.length > 0 ? [[from, rest] as const] : [];
  }));
}

export function unpackOutbreak({ rule, began, strays, shifts, homes, waiting, dead, stains, slain }: StoredOutbreak, doors: KeptDoors): Remembered {
  return {
    rule,
    began,
    strays: strays.map(([id, wardrobe, old, from, nth, part, at, angle, state, after, knew, taken]): Stray => ({
      who: { id, wardrobe: WARDROBES[wardrobe] as (typeof WARDROBES)[number], old: old === 1 },
      origin: { from, nth },
      part: part === null ? null : (PARTS[part] as (typeof PARTS)[number]),
      at: unpackSpot(at),
      hx: Math.cos(angle),
      hz: Math.sin(angle),
      state: STATES[state] as (typeof STATES)[number],
      after: after && unpackSpot(after),
      knew,
      ...(taken > 0 ? { taken } : {}),
    })),
    shifts: new Map(Object.entries(shifts)),
    doors,
    homes,
    waiting,
    dead: {
      lying: dead.map(([id, wardrobe, old, from, nth, part, at, angle, up]): Fallen => ({
        who: { id, wardrobe: WARDROBES[wardrobe] as (typeof WARDROBES)[number], old: old === 1 },
        origin: { from, nth },
        part: part === null ? null : (PARTS[part] as (typeof PARTS)[number]),
        at: unpackSpot(at),
        hx: Math.cos(angle),
        hz: Math.sin(angle),
        up: up === 1,
        since: -Infinity,
      })),
      stains: stains.map(unpackSpot),
      slain,
    },
  };
}
