import { err, ok, type Result } from '../../core/result.ts';
import { NO_PILLS } from '../body/wounds.ts';
import { freshSkills } from '../fight/blow.ts';
import { noRigs } from '../climb/rigs.ts';
import { freshOutbreak } from '../outbreak/kept.ts';
import { faceOfSave } from '../person/faceLook.ts';
import { defaultLook, type Look, LookSchema } from '../person/look.ts';
import { startingCarry } from '../things/carry.ts';
import { freshVehicles } from '../vehicle/fleet.ts';
import { freshLiving } from './living.ts';
import { SAVE_VERSION, SaveSchema, type Save } from './shape.ts';

export type SaveProblem = 'not-a-save' | 'damaged' | 'from-newer-version';

interface Migration {
  /** The version this one reads. It gives back the next version. */
  from: number;
  run(old: object): object;
}

/**
 * The morning that the game goes back to lies beside its save without the place, and with only the names of its floors
 * and stairs (`morning.ts`). It is made whole from the running save, which was brought up to date before, and then goes
 * through these as well: a migration that changes `place`, `floors` or `stairs` must leave alone what has the new shape.
 */
const MIGRATIONS: readonly Migration[] = [
  { from: 0, run: (old) => ({ ...old, version: 1, floors: {}, playedSeconds: 0 }) },
  // `place` was always null before it had a shape.
  { from: 1, run: (old) => ({ ...old, version: 2 }) },
  // `person` was always null before people had a look.
  { from: 2, run: (old) => ({ ...old, version: 3, person: defaultLook() }) },
  // Nobody could go into a building before there were insides.
  { from: 3, run: (old) => ({ ...old, version: 4, player: { ...('player' in old && typeof old.player === 'object' ? old.player : {}), building: null, stair: null }, floors: {}, stairs: {} }) },
  // Every city until then was made with the first rule for doors, and its points had no trade: `tradeOf` works it out.
  { from: 4, run: (old) => ({ ...old, version: 5, doorsRule: 1, ...('place' in old ? { place: withTrades(old.place) } : {}) }) },
  // Nobody had asked yet what a building of a broad kind really is: `sortOf` works it out.
  { from: 5, run: (old) => ({ ...old, version: 6, ...('place' in old ? { place: withSorts(old.place) } : {}) }) },
  // Nobody was reminded yet to take a game out as a file. Its city keeps its doors, and its place is not touched.
  { from: 6, run: (old) => ({ ...old, version: 7, backup: { at: 0, remind: true } }) },
  // Until step 10 less of the map was read. The place stays as it was made: it only says so.
  { from: 7, run: (old) => ({ ...old, version: 8, ...('place' in old ? { place: withLessOfTheMap(old.place) } : {}) }) },
  // Nothing could be carried, opened or put down before there were things. Whoever was drawn with a bag has one.
  { from: 8, run: (old) => ({ ...old, version: 9, carry: carryOf(old), thingsRule: 1, opened: {}, lying: {} }) },
  // Nothing had happened yet. It opens at eight in the morning of the day it begins, with the person where they stand.
  { from: 9, run: (old) => ({ ...old, version: 10, clock: { day: 1, minute: 480 }, outbreak: freshOutbreak(seedOf(old)), doors: {} }) },
  // Nobody was hungry, thirsty or tired before. They are well, on the day and at the hour that it is there.
  { from: 10, run: (old) => ({ ...old, version: 11, living: freshLiving() }) },
  // Nobody could be hurt or put down before there was fighting, and nobody had anything in their hand for it.
  { from: 11, run: (old) => ({ ...old, version: 12, ...('living' in old ? { living: withWounds(old.living) } : {}), ...('carry' in old && isObject(old.carry) ? { carry: { held: null, ...old.carry } } : {}), ...('outbreak' in old ? { outbreak: withDead(old.outbreak) } : {}) }) },
  // No door had a lock before: buildings that somebody was in stay as they were found. Nobody had picked one or shot.
  { from: 12, run: (old) => ({ ...old, version: 13, unlocked: visitedIn(old), ...('living' in old ? { living: withSkills(old.living) } : {}) }) },
  { from: 13, run: (old) => ({ ...old, version: 14 }) },
  // Everybody had a floor or the ground under them before there was climbing, and nobody had left a ladder or a rope anywhere.
  { from: 14, run: (old) => ({ ...old, version: 15, climbing: noRigs() }) },
  // Nothing was ridden or driven before: every vehicle stands where its rule has it, and nobody had wired one.
  { from: 15, run: (old) => ({ ...old, version: 16, vehicles: freshVehicles(), ...('living' in old ? { living: withSkills(old.living) } : {}) }) },
  // Nobody had a drawn face before. One is found by the seed that agrees with how they look, which does not change.
  { from: 16, run: (old) => ({ ...old, version: 17, face: faceOfSave(lookOf(old), seedOf(old)) }) },
];

const seedOf = (old: object): number => ('seed' in old && typeof old.seed === 'number' ? old.seed : 0);
const isObject = (v: unknown): v is object => typeof v === 'object' && v !== null;
const withTrades = (place: unknown): unknown =>
  isObject(place) && 'points' in place && Array.isArray(place.points) ? { ...place, points: place.points.map((p: unknown) => (isObject(p) ? { ...p, trade: null } : p)) } : place;
const withSorts = (place: unknown): unknown =>
  isObject(place) && 'buildings' in place && Array.isArray(place.buildings) ? { ...place, buildings: place.buildings.map((b: unknown) => (isObject(b) ? { ...b, sort: null } : b)) } : place;

const lookOf = (old: object): Look => {
  const look = LookSchema.safeParse('person' in old ? old.person : null);
  return look.success ? look.data : defaultLook();
};
const carryOf = (old: object): unknown => startingCarry(lookOf(old));
const withWounds = (living: unknown): unknown => {
  if (!isObject(living) || !('body' in living) || !isObject(living.body)) return living;
  const ill = 'ill' in living.body ? living.body.ill : null;
  return { skills: freshSkills(), ...living, body: { wounds: [], pills: NO_PILLS, ...living.body, ill: Array.isArray(ill) ? ill : ill === null ? [] : [ill] } };
};
/** The buildings whose floors a save knows, by `floorName`. */
const visitedIn = (old: object): string[] => ('floors' in old && isObject(old.floors) ? [...new Set(Object.keys(old.floors).map((name) => name.slice(0, name.lastIndexOf(':'))))] : []);
const withSkills = (living: unknown): unknown => (isObject(living) && 'skills' in living && isObject(living.skills) ? { ...living, skills: { ...freshSkills(), ...living.skills } } : living);
const withDead = (outbreak: unknown): unknown =>
  isObject(outbreak) && 'strays' in outbreak && Array.isArray(outbreak.strays) ? { dead: [], stains: [], slain: {}, ...outbreak, strays: outbreak.strays.map((s: unknown) => (Array.isArray(s) && s.length === STRAY_BEFORE ? [...s, 0] : s)) } : outbreak;
/** So much was known of a stray before one could be struck. */
const STRAY_BEFORE = 11;
const each = (list: unknown, more: object): unknown => (Array.isArray(list) ? list.map((o: unknown) => (isObject(o) ? { ...o, ...more } : o)) : list);
const withLessOfTheMap = (place: unknown): unknown =>
  isObject(place) && 'buildings' in place && 'streets' in place && 'ground' in place
    ? { ...place, buildings: each(place.buildings, { roof: null }), streets: each(place.streets, { use: null, oneWay: 0, tier: 0 }), ground: each(place.ground, { use: null }), structures: [], spots: [], fences: [] }
    : place;

/** Reads a save of this version or older. Never changes what it is given. */
export function parseSave(raw: unknown): Result<Save, SaveProblem> {
  if (typeof raw !== 'object' || raw === null || !('version' in raw)) return err('not-a-save');
  const { version } = raw;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 0) return err('not-a-save');
  if (version > SAVE_VERSION) return err('from-newer-version');
  let current: object = raw;
  for (const migration of MIGRATIONS) {
    if (migration.from >= version) current = migration.run(current);
  }
  const parsed = SaveSchema.safeParse(current);
  return parsed.success ? ok(parsed.data) : err('damaged');
}
