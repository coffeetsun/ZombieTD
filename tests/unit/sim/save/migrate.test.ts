import { noRigs } from '../../../../src/sim/climb/rigs.ts';
import type { Climb } from '../../../../src/sim/climb/climb.ts';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { err, ok } from '../../../../src/core/result.ts';
import { parseSave } from '../../../../src/sim/save/migrate.ts';
import { defaultLook, type Look } from '../../../../src/sim/person/look.ts';
import type { StoredFloor } from '../../../../src/sim/building/stored.ts';
import type { PlaceFile } from '../../../../src/sim/place/shape.ts';
import { clean, wounded } from '../../../../src/sim/body/wounds.ts';
import { freshLiving } from '../../../../src/sim/save/living.ts';
import { freshOutbreak } from '../../../../src/sim/outbreak/kept.ts';
import { beginsAt } from '../../../../src/sim/outbreak/spread.ts';
import { lookWith, startingCarry, wornIn } from '../../../../src/sim/things/carry.ts';
import { faceOfSave, sameBasics } from '../../../../src/sim/person/faceLook.ts';
import { freshVehicles } from '../../../../src/sim/vehicle/fleet.ts';
import { newSave } from '../../../../src/sim/save/shape.ts';
import { placeOf } from '../../../helpers/places.ts';
import { twoBuildings } from '../place/twoBuildings.ts';
import v0Fixture from './fixtures/v0.json' with { type: 'json' };
import v1Fixture from './fixtures/v1.json' with { type: 'json' };
import v2Fixture from './fixtures/v2.json' with { type: 'json' };
import v3Fixture from './fixtures/v3.json' with { type: 'json' };

/** What every save from before there were things gets: what its look carries, and nothing opened or put down. */
const unpacked = { carry: startingCarry(defaultLook()), thingsRule: 1, opened: {}, lying: {} };
/** What every save from before the outbreak gets: the morning it begins, with nothing touched. */
const morning = (seed: number) => ({ clock: { day: 1, minute: 480 }, outbreak: freshOutbreak(seed), doors: {}, living: freshLiving() });
/** What every save from before there were insides gets: outside, and no floor visited. */
/** Of every save from before there were locks: the buildings that somebody was in, where nothing is found locked. */
const unlockedIn = (old: object): string[] => [...new Set(Object.keys(('floors' in old ? old.floors : {}) as object).map((name) => name.replace(/:-?\d+$/, '')))];
const now = <T extends { player: object; seed: number }>(old: T) => ({ version: 17, face: faceOfSave(defaultLook(), old.seed), climbing: noRigs(), vehicles: freshVehicles(), unlocked: [], ...unpacked, ...morning(old.seed), backup: { at: 0, remind: true }, doorsRule: 1, player: { ...old.player, building: null, stair: null }, floors: {}, stairs: {} });

/** The face that a save from before there were portraits gets, by its seed and how its person looks. */
const faceIn = (old: object) => { const { person, seed } = old as { person: Look; seed: number }; return faceOfSave(person, seed); };

/** What a place from before step 10 says since: nothing. */
const lessKnown = <T extends { buildings: object[]; streets: object[]; ground: object[] }>(place: T) => ({
  ...place,
  buildings: place.buildings.map((b) => ({ ...b, roof: null })),
  streets: place.streets.map((s) => ({ ...s, use: null, oneWay: 0, tier: 0 })),
  ground: place.ground.map((g) => ({ ...g, use: null })),
  structures: [],
  spots: [],
  fences: [],
});
/** And their buildings have no sort. */
const unsorted = <T extends { place: { buildings: object[]; streets: object[]; ground: object[] } }>({ place }: T) => lessKnown({ ...place, buildings: place.buildings.map((b) => ({ ...b, sort: null })) });

test('a new save starts outside on the first morning', () => {
  const s = newSave('a', 'x', 5);
  expect(s.player).toEqual({ x: 0, z: 0, floor: 0, building: null, stair: null });
  expect(s.clock).toEqual({ day: 1, minute: 480 });
});

test('a new save parses as itself', () => {
  const s = newSave('a', 'x', 5);
  expect(parseSave(structuredClone(s))).toEqual(ok(s));
});

test('version 0 is brought up to date', () => {
  const before = structuredClone(v0Fixture);
  const r = parseSave(v0Fixture);
  expect(r).toEqual(ok({ ...before, ...now(before), person: defaultLook(), playedSeconds: 0 }));
  expect(v0Fixture).toEqual(before);
});

test('version 1, which had no place, is brought up to date', () => {
  expect(parseSave(v1Fixture)).toEqual(ok({ ...v1Fixture, ...now(v1Fixture), place: null, person: defaultLook() }));
});

test('version 2, which had nobody in it, gets the first look and keeps its place', () => {
  expect(parseSave(v2Fixture)).toEqual(ok({ ...v2Fixture, ...now(v2Fixture), place: unsorted(v2Fixture), person: defaultLook() }));
});

test('a save from before there was more to choose from loads with the same look', () => {
  const r = parseSave(structuredClone(v3Fixture));
  expect(r).toEqual(ok({ ...v3Fixture, ...now(v3Fixture), place: unsorted(v3Fixture) }));
  expect(r.ok && r.value.person).toEqual(defaultLook());
});

test('version 3, from before anybody could go in, is outside with no floor visited', () => {
  const old = { ...structuredClone(v3Fixture), player: { x: 12.5, z: -3, floor: 1, building: null } };
  const r = parseSave(old);
  // On the deck of a bridge they stay on it.
  expect(r.ok && r.value.player).toEqual({ x: 12.5, z: -3, floor: 1, building: null, stair: null });
  expect(r.ok && [r.value.floors, r.value.stairs]).toEqual([{}, {}]);
});

/** Shibuya, as saved before shops were furnished: a floor of flats and a bare ground floor with shops were visited. */
const v4 = (): Record<string, unknown> & { place: PlaceFile; floors: Record<string, StoredFloor> } => JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v4-shibuya.json.gz', import.meta.url))).toString());

test('version 4 keeps its doors, its floors and its stairs, and its points have no trade', () => {
  const old = v4();
  const r = parseSave(old);
  if (!r.ok) throw new Error(r.error);
  expect(r.value).toEqual({ ...v4(), version: 17, face: faceIn(old), climbing: noRigs(), vehicles: freshVehicles(), unlocked: unlockedIn(v4()), ...unpacked, ...morning(old.seed as number), backup: { at: 0, remind: true }, doorsRule: 1, place: lessKnown({ ...old.place, buildings: old.place.buildings.map((b) => ({ ...b, sort: null })), points: old.place.points.map((p) => ({ ...p, trade: null })) }) });
  expect(old).toEqual(v4());
  expect(newSave('a', 'x', 5).doorsRule).toBe(5);
});

/** Digbeth, as saved before works, stations and public buildings were furnished: bare floors of them and a basement were visited. */
const v5 = (): Record<string, unknown> & { place: PlaceFile; floors: Record<string, StoredFloor> } => JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v5-digbeth.json.gz', import.meta.url))).toString());

test('version 5 keeps everything, and its buildings have no sort', () => {
  const old = v5();
  const r = parseSave(old);
  if (!r.ok) throw new Error(r.error);
  expect(r.value).toEqual({ ...v5(), version: 17, face: faceIn(old), climbing: noRigs(), vehicles: freshVehicles(), unlocked: unlockedIn(v5()), ...unpacked, ...morning(old.seed as number), backup: { at: 0, remind: true }, place: lessKnown({ ...old.place, buildings: old.place.buildings.map((b) => ({ ...b, sort: null })) }) });
  expect(old).toEqual(v5());
  expect(Object.keys(old.floors).length).toBeGreaterThan(8);
});

/** Toa Payoh, as saved before more of the map was read: a place made the second way, with void decks, doors rule 3 and some visited floors. */
const v7 = (): Record<string, unknown> & { place: PlaceFile; floors: Record<string, StoredFloor>; stairs: object } => JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v7-toa-payoh.json.gz', import.meta.url))).toString());

test('version 7 keeps its place, its doors and its floors, and its place says nothing new', () => {
  const old = v7();
  const r = parseSave(old);
  if (!r.ok) throw new Error(r.error);
  expect(r.value).toEqual({ ...v7(), version: 17, face: faceIn(old), climbing: noRigs(), vehicles: freshVehicles(), unlocked: unlockedIn(v7()), ...unpacked, ...morning(old.seed as number), place: lessKnown(old.place) });
  expect([r.value.place?.formatVersion, r.value.doorsRule]).toEqual([2, 3]);
  expect(old).toEqual(v7());
  // It is the place that the second way still makes.
  expect(r.value.place).toEqual(placeOf('toa-payoh', 1, 2));
  expect(Object.keys(old.floors).length).toBeGreaterThan(8);
});

/** Levittown, as saved before there was anything to carry: a person drawn with a rucksack and a bag, in a house with some visited floors. */
const v8 = (): Record<string, unknown> & { person: Look } => JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v8-levittown.json.gz', import.meta.url))).toString());

test('version 8 keeps everything, and the person has the bags that they were drawn with and nothing else', () => {
  const old = v8();
  const r = parseSave(old);
  if (!r.ok) throw new Error(r.error);
  const bag = (id: string) => ({ id, n: 1, in: [] });
  expect(r.value).toEqual({ ...v8(), version: 17, face: faceIn(old), climbing: noRigs(), vehicles: freshVehicles(), unlocked: unlockedIn(v8()), ...morning(old.seed as number), carry: { worn: {}, hands: [], pockets: [], back: bag('rucksack'), shoulder: bag('messenger-bag'), hand: null, held: null }, thingsRule: 1, opened: {}, lying: {} });
  expect(old).toEqual(v8());
  expect(r.value.place).toEqual(placeOf('levittown', 1, 3));
  // What they wear is still told by their look.
  expect(lookWith(r.value.person, r.value.carry)).toEqual(old.person);
  expect(Object.values(wornIn(r.value.person, r.value.carry.worn)).map((s) => s.id).sort()).toEqual(['boots', 'cap', 'glasses', 'hoodie', 'trousers']);
});

test('things carried, containers opened and what lies about come back as they were', () => {
  const s = newSave('a', 'x', 5);
  s.carry = { worn: { top: 'leather-jacket' }, hands: [{ id: 'plank', n: 1 }], pockets: [{ id: 'lighter', n: 2 }], back: { id: 'rucksack', n: 1, in: [{ id: 't-shirt', n: 1, v: 203 }, { id: 'tote-bag', n: 1, in: [{ id: 'apple', n: 4 }] }] }, shoulder: null, hand: null, held: { id: 'axe', n: 1, q: 640 } };
  s.opened = { 'b:0': { 'fridge@120,-340': 1, 'desk@1,2': 0, 'bookcase@5,5': { d: { book: -2 }, bags: [{ id: 'handbag', n: 1, in: [{ id: 'pen', n: 1 }] }] } }, street: { 'boot@55,1': { all: { 'tin-beans': 3 } } } };
  s.lying = { 'b:0': [{ id: 'tin-beans', n: 3, x: 1.25, z: -3 }], street: [{ id: 'shirt', n: 1, v: 5, x: 0, z: 0 }] };
  expect(parseSave(JSON.parse(JSON.stringify(s)))).toEqual(ok(s));
  // A thing that nobody knows is no thing.
  expect(parseSave({ ...s, lying: { street: [{ id: 'dragon', n: 1, x: 0, z: 0 }] } })).toEqual(err('damaged'));
});

/** Lalibela on the evening of the third day, as saved before anybody turned: the person is upstairs in a house. */
const v9 = (): Record<string, unknown> => JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v9-lalibela.json.gz', import.meta.url))).toString());

test('version 9 opens on the morning it begins, where the person stands, with all that they had visited', () => {
  const old = v9();
  const r = parseSave(old);
  if (!r.ok) throw new Error(r.error);
  expect(old.clock).toEqual({ day: 3, minute: 1130 });
  expect(r.value).toEqual({ ...v9(), version: 17, face: faceIn(old), climbing: noRigs(), vehicles: freshVehicles(), unlocked: unlockedIn(v9()), ...morning(1), carry: { ...(v9().carry as object), held: null } });
  expect(r.value.player.building).not.toBeNull();
  expect(r.value.outbreak.began).toBe(beginsAt(1));
  expect(old).toEqual(v9());
  expect(r.value.place).toEqual(placeOf('lalibela', 1, 3));
});

/** Lalibela on the sixth day, as saved before anybody was hungry: a house was searched, doors were shut, and there is milk in their hand. */
const v10 = (): Record<string, unknown> => JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v10-lalibela.json.gz', import.meta.url))).toString());

test('version 10 goes on where it was, at its hour, with a person who is rested and fed', () => {
  const old = v10();
  const r = parseSave(old);
  if (!r.ok) throw new Error(r.error);
  expect(r.value).toEqual({ ...v10(), version: 17, face: faceIn(old), climbing: noRigs(), vehicles: freshVehicles(), unlocked: unlockedIn(v10()), living: freshLiving(), carry: { ...(v10().carry as object), held: null }, outbreak: { ...(v10().outbreak as object), dead: [], stains: [], slain: {} } });
  expect(r.value.clock).toEqual({ day: 6, minute: 860 });
  expect(old).toEqual(v10());
  expect(r.value.place).toEqual(placeOf('lalibela', 1, 3));
});

/** Lalibela on the third day, as saved before anybody could be hurt: hungry, tired, the lamp on, and ill of what they ate. */
const v11 = (): Record<string, unknown> => JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v11-lalibela.json.gz', import.meta.url))).toString());

test('version 11 goes on with the same body, whole and unpractised, with nothing in their hand and nobody put down', () => {
  const old = v11() as { living: { body: { ill: object } & object } & object; carry: object; outbreak: object };
  const r = parseSave(old);
  if (!r.ok) throw new Error(r.error);
  expect(r.value).toEqual({
    ...old, version: 17, face: faceIn(old), climbing: noRigs(), vehicles: freshVehicles(), unlocked: unlockedIn(old), carry: { ...old.carry, held: null },
    outbreak: { ...old.outbreak, dead: [], stains: [], slain: {} },
    living: { ...old.living, skills: { hands: 0, blunt: 0, blade: 0, long: 0, gun: 0, treat: 0, pick: 0, wire: 0 }, body: { ...old.living.body, ill: [{ kind: 'stomach', from: 3600, until: 5100 }], wounds: [], pills: { pain: 0, fever: 0, medicine: null } } },
  });
  expect(old).toEqual(v11());
  expect(r.value.place).toEqual(placeOf('lalibela', 1, 3));
  // One of the turned who was somewhere else was not hurt either.
  const stray = ['somebody', 0, 0, 's0,0', 3, null, [1, 2, 0], 0.5, 0, null, null];
  const again = parseSave({ ...old, outbreak: { ...old.outbreak, strays: [stray] } });
  expect(again.ok && again.value.outbreak.strays).toEqual([[...stray, 0]]);
});

/** Lalibela on the third day, as saved before there were locks: two floors of a house were visited, somebody lies in it, and there is a crowbar in their hand. */
const v12 = (): Record<string, unknown> => JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v12-lalibela.json.gz', import.meta.url))).toString());

test('version 12 goes on as it was, with nothing locked in the house that they had been in', () => {
  const old = v12() as { living: { skills: object } & object; doors: object; floors: object; carry: object };
  const r = parseSave(old);
  if (!r.ok) throw new Error(r.error);
  expect(r.value).toEqual({ ...old, version: 17, face: faceIn(old), climbing: noRigs(), vehicles: freshVehicles(), unlocked: ['a60ec2d6-41c3-4238-b9f3-43fcb104cd8b'], living: { ...old.living, skills: { ...old.living.skills, gun: 0, pick: 0, wire: 0 } } });
  expect(Object.keys(r.value.doors)).toHaveLength(4);
  expect(r.value.carry.held).toEqual({ id: 'crowbar', n: 1, q: 870 });
  expect(r.value.living.body.wounds).toHaveLength(2);
  expect(old).toEqual(v12());
  expect(r.value.place).toEqual(placeOf('lalibela', 1, 3));
});

/** The same place as saved before anything was driven, with a ladder that stands somewhere: a car's boot was emptied and its glovebox looked into, and a door is locked. */
const v15 = (): Record<string, unknown> => JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v15-lalibela.json.gz', import.meta.url))).toString());

test('version 15 goes on as it was, with every vehicle where its rule has it', () => {
  const old = v15() as { version: number; living: { skills: object } & object; opened: { street: object } };
  expect(old.version).toBe(15);
  const r = parseSave(old);
  if (!r.ok) throw new Error(r.error);
  expect(r.value).toEqual({ ...old, version: 17, face: faceIn(old), vehicles: { rule: 1, changed: {}, aboard: null, trains: {} }, living: { ...old.living, skills: { ...old.living.skills, wire: 0 } } });
  expect(Object.values(r.value.opened.street ?? {})).toEqual([1, 0]);
  expect(old).toEqual(v15());
});

/** The same a version later, before there were portraits: a woman with grey hair in a tail, glasses and earrings, a cut on her head, and a car that was moved. */
const v16 = (): Record<string, unknown> => JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v16-lalibela.json.gz', import.meta.url))).toString());

test('version 16 goes on as it was, with a face that agrees with how the person looks', () => {
  const old = v16() as { version: number; person: Look; seed: number };
  expect(old.version).toBe(16);
  const r = parseSave(old);
  if (!r.ok) throw new Error(r.error);
  expect(r.value).toEqual({ ...old, version: 17, face: r.value.face });
  expect(sameBasics(old.person, r.value.face)).toBe(true);
  expect(r.value.face).toMatchObject({ sex: 'f', tones: { skin: 5 } });
  const again = parseSave(v16());
  expect(again.ok && again.value.face).toEqual(r.value.face);
  expect(old).toEqual(v16());
});

test('vehicles that were moved, driven and hurt come back as they were', () => {
  const s = newSave('a', 'x', 5);
  s.vehicles = { rule: 1, aboard: 'car@100,200', trains: { '3:1:20:40': 211.5 }, changed: { 'car@100,200': { at: { x: 4.25, z: -3, turn: 1.234, level: 0 }, locked: false, key: 'in', wired: false, fuel: 12.4, battery: true, flat: 1, engine: 0.7, glass: 3 }, 'bicycle@5,5': { locked: true, key: 'away', wired: false, fuel: 0, battery: true, flat: 0, engine: 1, glass: 0 } } };
  expect(parseSave(JSON.parse(JSON.stringify(s)))).toEqual(ok(s));
});

/** The same house a version later: its door is locked behind them, another one's lock is ruined, and they carry a rope. */
const v13 = (): Record<string, unknown> => JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v13-lalibela.json.gz', import.meta.url))).toString());

test('version 13 goes on as it was, with their feet on the ground and nothing set to climb by', () => {
  const old = v13() as { doors: object; living: { skills: object } & object };
  const r = parseSave(old);
  if (!r.ok) throw new Error(r.error);
  expect(r.value).toEqual({ ...old, version: 17, face: faceIn(old), vehicles: freshVehicles(), living: { ...old.living, skills: { ...old.living.skills, wire: 0 } }, climbing: { air: null, rigs: [], padded: [], taken: [] } });
  expect(Object.values(r.value.doors)).toContainEqual([1, 6, 1]);
  expect(old).toEqual(v13());
});

test('somebody half way up a ladder is there again, and so is the ladder', () => {
  const s = newSave('a', 'x', 5);
  const inside = { building: 3, floor: 1, stair: null };
  const climb: Climb = { kind: 'ladder', name: 'ladder b:1:w100,200', line: [{ x: 0, y: 0, z: 0, inside: null }, { x: 0, y: 3, z: 1, inside }, { x: 0, y: 3.1, z: 2, inside }], ends: [{ x: 0, z: 0, level: 0 }, { x: 0, z: 2, level: 0, inside }], nx: 0, nz: -1 };
  s.climbing = { air: { climb, gone: 1.5 }, rigs: [{ kind: 'ladder', climb, foot: [0, 0, 0.2], top: [0, 3.2, 1], tied: null, ropes: 0 }], padded: ['b:0:w1,2'], taken: ['b:0 ladders@1,2'] };
  expect(parseSave(JSON.parse(JSON.stringify(s)))).toEqual(ok(s));
  s.climbing.air = { roof: { building: 2, solid: 0, y: 3.4 } };
  expect(parseSave(JSON.parse(JSON.stringify(s)))).toEqual(ok(s));
});

test('doors that were locked or forced come back as they were', () => {
  const s = newSave('a', 'x', 5);
  s.doors = { 'b:out:0': [3, 0], 'b:0:4': [1, 8, 1], 'b:0:5': [2, 46], 'c:0:1': [0, 0, 1] };
  s.unlocked = ['d'];
  expect(parseSave(JSON.parse(JSON.stringify(s)))).toEqual(ok(s));
});

test('wounds, skills, what is held and the dead come back as they were', () => {
  const s = newSave('a', 'x', 5);
  s.living.body = clean(wounded(wounded(s.living.body, { kind: 'bite', place: 'arm-left', deep: 0.4, luck: [0.1, 0.7] }, 500), { kind: 'deep', place: 'leg-right', deep: 0.9, luck: [0.5, 0.2] }, 520), 0, 1, 530);
  s.living.skills = { ...s.living.skills, blunt: 0.31 };
  s.outbreak.dead = [['who', 2, 1, 's1,2', 7, null, [3.5, -4, 0], 1.57, 1], ['other', 0, 0, 'b/3', 0, 1, [1, 1, 0, 5, 3], 0, 0]];
  s.outbreak.stains = [[2, 2, 0]];
  s.outbreak.slain = { 's1,2': [1, 4] };
  expect(parseSave(JSON.parse(JSON.stringify(s)))).toEqual(ok(s));
  // Only what is a weapon is held to fight with.
  expect(parseSave({ ...s, carry: { ...s.carry, held: { id: 'apple', n: 1 } } })).toEqual(err('damaged'));
});

test('a save keeps its place', () => {
  const s = { ...newSave('a', 'x', 5), place: twoBuildings() };
  expect(s.version).toBe(17);
  expect(parseSave(JSON.parse(JSON.stringify(s)))).toEqual(ok(s));
});

test('a newer version is refused', () => {
  expect(parseSave({ ...newSave('a', 'x', 5), version: 99 })).toEqual(err('from-newer-version'));
});

test('not a save', () => {
  for (const raw of [undefined, null, 3, 'x', [], {}, { version: 'one' }, { version: -1 }, { version: 0.5 }]) {
    expect(parseSave(raw)).toEqual(err('not-a-save'));
  }
});

test('damaged', () => {
  const { player: _, ...rest } = newSave('a', 'x', 5);
  expect(parseSave(rest)).toEqual(err('damaged'));
  expect(parseSave({ version: 0 })).toEqual(err('damaged'));
});

test('clock out of range is damaged', () => {
  const s = newSave('a', 'x', 5);
  s.clock.minute = 1440;
  expect(parseSave(s)).toEqual(err('damaged'));
});

test('numbers that are not numbers are damaged', () => {
  const s = newSave('a', 'x', 5);
  s.player.x = Number.NaN;
  expect(parseSave(s)).toEqual(err('damaged'));
});

test.each([[0], [1], []].map((carried) => ({ carried })))('a new game begins with the bag that its person was given: $carried', ({ carried }) => {
  const person = { ...defaultLook(), carried };
  const save = newSave('a', 'a', 1, person);
  expect(save.person).toEqual(person);
  expect(lookWith(person, save.carry).carried).toEqual(carried);
  expect([save.carry.back?.id, save.carry.shoulder?.id]).toEqual([carried[0] === 0 ? 'rucksack' : undefined, carried[0] === 1 ? 'messenger-bag' : undefined]);
});
