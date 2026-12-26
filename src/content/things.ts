import { BAGS, CLOTHES } from './things/clothes.ts';
import { DRINK, FOOD, FRESH } from './things/food.ts';
import type { Thing } from './things/kit.ts';
import { MEDICINE } from './things/medicine.ts';
import { FUEL, HOUSEHOLD, KEYS, POWER, STORIES, TRADE } from './things/rest.ts';
import { TOOLS, WEAPONS } from './things/tools.ts';

export type { Bag, Garment, Slot, Tag, Thing } from './things/kit.ts';

/** Every kind of thing there is, by subject, as `docs/art/things-brief.md` lists them. */
export const SUBJECTS = { food: FOOD, fresh: FRESH, drink: DRINK, medicine: MEDICINE, tools: TOOLS, weapons: WEAPONS, clothes: CLOTHES, bags: BAGS, power: POWER, fuel: FUEL, trade: TRADE, keys: KEYS, stories: STORIES, household: HOUSEHOLD } as const;
export type Subject = keyof typeof SUBJECTS;

const ALL = { ...FOOD, ...FRESH, ...DRINK, ...MEDICINE, ...TOOLS, ...WEAPONS, ...CLOTHES, ...BAGS, ...POWER, ...FUEL, ...TRADE, ...KEYS, ...STORIES, ...HOUSEHOLD } as const;
/** Saves name things by these. None is ever taken out. */
export type ThingId = keyof typeof ALL;
export const THINGS: Readonly<Record<ThingId, Thing>> = ALL;
export const THING_IDS = Object.keys(ALL) as ThingId[];

export const isThing = (id: string): id is ThingId => Object.hasOwn(ALL, id);
export const subjectOf = (id: ThingId): Subject => (Object.keys(SUBJECTS) as Subject[]).find((s) => id in SUBJECTS[s]) as Subject;
