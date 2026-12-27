import { err, type Result } from '../../core/result.ts';
import { parseSave, type SaveProblem } from './migrate.ts';
import type { Save } from './shape.ts';

/**
 * The save of the last sleep, kept beside the running one. It leaves out what the running one has in any case: the place,
 * which never changes, and the floors that were visited, of which a later save only ever has more. Only their names are written.
 */
export type Morning = Omit<Save, 'place' | 'floors' | 'stairs'> & { place: null; floors: string[]; stairs: string[] };

export const morningOf = (save: Save): Morning => ({ ...save, place: null, floors: Object.keys(save.floors), stairs: Object.keys(save.stairs) });

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const only = (all: unknown, names: unknown): Record<string, unknown> => (isObject(all) && Array.isArray(names) ? Object.fromEntries(names.flatMap((n: unknown) => (typeof n === 'string' && n in all ? [[n, all[n]]] : []))) : {});

/** Makes it whole again out of the running save as it is stored, whichever version either has. How long was played, and what was taken out as a file, does not go back. */
export function wholeMorning(morning: unknown, running: unknown): Result<Save, SaveProblem> {
  if (!isObject(morning) || !isObject(running)) return err('not-a-save');
  const { playedSeconds, backup } = running;
  return parseSave({ ...morning, id: running.id, name: running.name, place: running.place, floors: only(running.floors, morning.floors), stairs: only(running.stairs, morning.stairs), ...(typeof playedSeconds === 'number' ? { playedSeconds } : {}), ...(isObject(backup) ? { backup } : {}) });
}
