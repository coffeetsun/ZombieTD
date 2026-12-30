import { expect, test } from 'vitest';
import type { RawFeatures } from '../../../src/sim/place/raw.ts';
import type { Found } from '../../../src/sim/place/source.ts';
import { FIRST, type NewGameEvent, type NewGameState, step } from '../../../src/ui/newGameSteps.ts';
import { twoBuildings } from '../sim/place/twoBuildings.ts';

const station: Found = { name: 'Station', lat: 43, lon: 141, tooLarge: false };
const island: Found = { name: 'Island', lat: 43, lon: 142, tooLarge: true };
const raw: RawFeatures = { release: 'r', buildings: [], roads: [], areas: [], points: [] };
const place = twoBuildings();
const after = (...events: NewGameEvent[]): NewGameState => events.reduce(step, FIRST);

const toResults: NewGameEvent[] = [{ type: 'search', query: 'st' }, { type: 'found', found: [station, island] }];
const toPin: NewGameEvent[] = [...toResults, { type: 'pick', found: station }];
const toDownload: NewGameEvent[] = [...toPin, { type: 'map', centre: station, raw }, { type: 'here' }];
const toConfirm: NewGameEvent[] = [...toDownload, { type: 'made', place, seed: 5 }];

test('the way through', () => {
  expect(FIRST.at).toBe('search');
  expect(after(...toResults)).toMatchObject({ at: 'results', query: 'st', found: [station, island], busy: false });
  expect(after(...toPin)).toMatchObject({ at: 'pin', centre: { lat: 43, lon: 141 }, map: null, loading: true });
  expect(after(...toDownload)).toMatchObject({ at: 'downloading', centre: { lat: 43, lon: 141 }, resume: {} });
  expect(after(...toConfirm)).toMatchObject({ at: 'confirm', place, seed: 5, colourBy: 'kind' });
});

test('a search in hand is busy, and what goes wrong is said on the same screen', () => {
  expect(after({ type: 'search', query: 'x' })).toMatchObject({ at: 'search', busy: true, message: null });
  for (const problem of ['empty', 'offline', 'busy', 'failed'] as const) {
    expect(after({ type: 'search', query: 'x' }, { type: 'searchFailed', problem })).toMatchObject({ at: 'search', busy: false, message: problem, query: 'x' });
  }
});

test('a search that fails from the results keeps them', () => {
  expect(after(...toResults, { type: 'search', query: 'y' }, { type: 'searchFailed', problem: 'offline' })).toMatchObject({
    at: 'results',
    found: [station, island],
    message: 'offline',
  });
});

test('a region cannot be picked', () => {
  const results = after(...toResults);
  expect(step(results, { type: 'pick', found: island })).toBe(results);
});

test('the pin moves with the map, and asks for a new one only when far from the old', () => {
  const pin = after(...toPin, { type: 'map', centre: station, raw });
  const near = step(pin, { type: 'move', centre: { lat: 43.005, lon: 141 } });
  expect(near).toMatchObject({ centre: { lat: 43.005 }, loading: false });
  const far = step(pin, { type: 'move', centre: { lat: 43.006, lon: 141 } });
  expect(far).toMatchObject({ centre: { lat: 43.006 }, loading: true, map: { centre: { lat: 43 } } });
});

test('a pin that ran ahead of its map asks for the next one', () => {
  const ahead = after(...toPin, { type: 'move', centre: { lat: 43.02, lon: 141 } }, { type: 'map', centre: station, raw });
  expect(ahead).toMatchObject({ loading: true, map: { centre: { lat: 43 } }, centre: { lat: 43.02 } });
});

test('a small map that does not come can be asked for again, and the pin still works without it', () => {
  const failed = after(...toPin, { type: 'mapFailed', problem: 'offline' });
  expect(failed).toMatchObject({ at: 'pin', loading: false, message: 'offline' });
  expect(step(failed, { type: 'retry' })).toMatchObject({ loading: true, message: null });
  expect(step(failed, { type: 'here' }).at).toBe('downloading');
});

test('a break in the download keeps what arrived, and trying again goes on from there', () => {
  const partial = { release: 'r', buildings: [] };
  const broken = after(...toDownload, { type: 'fetchFailed', problem: 'offline', partial });
  expect(broken).toMatchObject({ at: 'problem', problem: 'offline', partial, centre: { lat: 43, lon: 141 } });
  expect(step(broken, { type: 'retry' })).toMatchObject({ at: 'downloading', resume: partial, centre: { lat: 43, lon: 141 } });
});

test('progress is kept for each theme', () => {
  const s = after(
    ...toDownload,
    { type: 'progress', progress: { theme: 'buildings', done: 1, total: 1, bytes: 10 } },
    { type: 'progress', progress: { theme: 'base', done: 1, total: 4, bytes: 30 } },
  );
  expect(s).toMatchObject({ bytes: 30, progress: { buildings: { done: 1, total: 1 }, base: { done: 1, total: 4 } } });
});

test('too few buildings goes back to the search and says so', () => {
  expect(after(...toDownload, { type: 'tooFew' })).toMatchObject({ at: 'search', message: 'too-few', query: 'st', busy: false });
});

test('after the place comes the person, and a game that could not be kept stays there', () => {
  const person = after(...toConfirm, { type: 'colour', by: 'height' }, { type: 'chosen' });
  expect(person).toMatchObject({ at: 'person', saving: false, place });
  expect(step(person, { type: 'back' })).toMatchObject({ at: 'confirm', place, colourBy: 'height' });
  const saving = step(person, { type: 'save' });
  expect(saving).toMatchObject({ at: 'person', saving: true });
  expect(step(saving, { type: 'back' })).toBe(saving);
  expect(step(saving, { type: 'saveFailed' })).toMatchObject({ at: 'person', saving: false, message: 'not-kept', place });
});

test('the colours of the map can be changed', () => {
  expect(after(...toConfirm, { type: 'colour', by: 'height' })).toMatchObject({ colourBy: 'height' });
});

test('back goes one step back', () => {
  expect(step(after(...toPin), { type: 'back' })).toMatchObject({ at: 'results', found: [station, island] });
  expect(step(after(...toDownload), { type: 'back' })).toMatchObject({ at: 'pin', centre: { lat: 43, lon: 141 } });
  expect(step(after(...toDownload, { type: 'fetchFailed', problem: 'failed', partial: {} }), { type: 'back' }).at).toBe('pin');
  expect(step(after(...toConfirm), { type: 'back' })).toMatchObject({ at: 'search', query: 'st' });
});

test('an event that makes no sense changes nothing', () => {
  const states = [FIRST, after(...toResults), after(...toPin), after(...toDownload), after(...toConfirm)];
  const senseless: Record<NewGameState['at'], NewGameEvent[]> = {
    search: [{ type: 'here' }, { type: 'retry' }, { type: 'tooFew' }, { type: 'pick', found: station }, { type: 'found', found: [station] }, { type: 'back' }],
    results: [{ type: 'here' }, { type: 'retry' }, { type: 'made', place, seed: 1 }],
    pin: [{ type: 'found', found: [] }, { type: 'made', place, seed: 1 }, { type: 'save' }],
    downloading: [{ type: 'here' }, { type: 'retry' }, { type: 'move', centre: station }, { type: 'search', query: 'x' }],
    problem: [],
    person: [],
    crowded: [],
    confirm: [{ type: 'here' }, { type: 'retry' }, { type: 'save' }, { type: 'progress', progress: { theme: 'base', done: 1, total: 1, bytes: 1 } }],
  };
  for (const state of states) for (const event of senseless[state.at]) expect(step(state, event), `${state.at} ${event.type}`).toBe(state);
});

test('a crowded place says so once before the person is made, and another one is asked again', () => {
  const crowded: NewGameEvent = { type: 'made', place, seed: 5, crowding: 'crowded' };
  const told = after(...toDownload, crowded, { type: 'colour', by: 'height' }, { type: 'chosen' });
  expect(told).toMatchObject({ at: 'crowded', crowding: 'crowded', place });
  for (const senseless of [{ type: 'chosen' }, { type: 'save' }, { type: 'retry' }] as const) expect(step(told, senseless)).toBe(told);
  const person = step(told, { type: 'stay' });
  expect(person).toMatchObject({ at: 'person', saving: false, place });
  // Whoever said that they stay is not asked again about the same place.
  const again = step(person, { type: 'back' });
  expect(again).toMatchObject({ at: 'confirm', colourBy: 'height' });
  expect(step(again, { type: 'chosen' }).at).toBe('person');
  // The other answer is a search, with what was found still there.
  const search = step(told, { type: 'back' });
  expect(search).toMatchObject({ at: 'search', query: 'st', found: [station, island] });
  const back = [...toDownload, crowded, { type: 'chosen' } as const].reduce(step, search);
  expect(back.at).toBe('crowded');
});

test('where there is little, the better pin near by is offered, and taken on a map of its own', () => {
  const better = { centre: { lat: 1, lon: 2 }, buildings: 60, metres: 900 };
  const few = after(...toDownload, { type: 'made', place, seed: 5, better });
  expect(few).toMatchObject({ at: 'confirm', better });
  expect(step(few, { type: 'better' })).toMatchObject({ at: 'pin', centre: better.centre, map: null, loading: true, query: 'st' });
  // Kept while the person is made, and gone where there is no need of it.
  expect(step(step(few, { type: 'chosen' }), { type: 'back' })).toMatchObject({ at: 'confirm', better });
  const plenty = after(...toConfirm);
  expect(step(plenty, { type: 'better' })).toBe(plenty);
  // With no building at all it is offered beside the search.
  const none = after(...toDownload, { type: 'tooFew', better });
  expect(step(none, { type: 'better' })).toMatchObject({ at: 'pin', centre: better.centre });
  expect(step(none, { type: 'search', query: 'x' })).toMatchObject({ better: null });
});
