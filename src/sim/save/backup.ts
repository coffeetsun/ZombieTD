import type { Save } from './shape.ts';

/** Seconds of play after which somebody is told that their save is in one place only. */
const EVERY = 2 * 60 * 60;

/** Whether two more hours since the save was last taken out were full between one moment of play and the next. */
export const remindNow = ({ at, remind }: Save['backup'], before: number, now: number): boolean => remind && Math.floor((now - at) / EVERY) > Math.max(0, Math.floor((before - at) / EVERY));

/** Whole hours of play that are in no file. */
export const hoursSince = ({ at }: Save['backup'], now: number): number => Math.floor(Math.max(0, now - at) / 3600);
