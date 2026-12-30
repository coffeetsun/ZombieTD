import { noRigs } from '../../../src/sim/climb/rigs.ts';
import { IDBDatabase as FakeDatabase, IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { gunzipSync } from 'node:zlib';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { err, ok } from '../../../src/core/result.ts';
import { type ListedSave, openSaves, type SaveStore } from '../../../src/game/saves.ts';
import { faceOfSave } from '../../../src/sim/person/faceLook.ts';
import { defaultLook } from '../../../src/sim/person/look.ts';
import { freshLiving } from '../../../src/sim/save/living.ts';
import { freshOutbreak } from '../../../src/sim/outbreak/kept.ts';
import { startingCarry } from '../../../src/sim/things/carry.ts';
import { newSave, SAVE_VERSION, type Save } from '../../../src/sim/save/shape.ts';
import { toFile } from '../../../src/sim/save/file.ts';
import { createSqueezer } from '../../../src/game/squeeze.ts';
import type { PlaceFile } from '../../../src/sim/place/shape.ts';
import { twoBuildings } from '../sim/place/twoBuildings.ts';
import v0Fixture from '../sim/save/fixtures/v0.json' with { type: 'json' };

afterEach(() => vi.restoreAllMocks());

const saveA = newSave('a', 'first', 5);

/** Puts something straight into the database, as an older or newer game would have left it. */
async function putRaw(factory: IDBFactory, record: unknown): Promise<void> {
  const db = await new Promise<IDBDatabase>((resolve) => {
    const request = factory.open('moshi');
    request.onsuccess = () => resolve(request.result as unknown as IDBDatabase);
  });
  const tx = db.transaction('saves', 'readwrite');
  tx.objectStore('saves').put(record);
  await new Promise((resolve) => (tx.oncomplete = resolve));
  db.close();
}

async function listOf(store: SaveStore): Promise<ListedSave[]> {
  const r = await store.list();
  if (!r.ok) throw new Error('the list could not be read');
  return r.value;
}

async function exported(store: SaveStore, id: string): Promise<Uint8Array> {
  const r = await store.exportFile(id);
  if (!r.ok) throw new Error('nothing to export');
  return r.value;
}
/** What is in such a file, whoever may read it. */
const inside = (file: Uint8Array): unknown => JSON.parse(gunzipSync(file.slice(20)).toString());

test('write, list, load', async () => {
  const factory = new IDBFactory();
  const store = await openSaves(factory);
  expect(store.usable).toBe(true);
  expect(await listOf(store)).toEqual([]);
  expect(await store.write(saveA, 111)).toEqual(ok(undefined));
  expect(await listOf(store)).toEqual([{ id: 'a', name: 'first', day: 1, playedSeconds: 0, savedAt: 111 }]);
  expect(await store.load('a')).toEqual(ok(saveA));
  // and it is still there the next time the game opens
  expect(await (await openSaves(factory)).load('a')).toEqual(ok(saveA));
});

test('writing again replaces the copy', async () => {
  const store = await openSaves(new IDBFactory());
  await store.write(saveA, 1);
  await store.write({ ...saveA, playedSeconds: 60 }, 2);
  expect(await listOf(store)).toEqual([{ id: 'a', name: 'first', day: 1, playedSeconds: 60, savedAt: 2 }]);
});

/** It was a file a moment ago, so nobody has to be reminded to make one. */
const justOut = (save: Save): Save => ({ ...save, backup: { ...save.backup, at: save.playedSeconds } });

test('a save taken out and put back into another browser is the same, under its own id', async () => {
  const store = await openSaves(new IDBFactory());
  const played = { ...withPlace, playedSeconds: 900, player: { ...withPlace.player, x: 3.5, floor: 1 } };
  await store.write(played, 1);
  const file = await exported(store, 'a');
  const other = await openSaves(new IDBFactory());
  expect(await other.importFile(file, 'b', 2)).toEqual(ok(justOut(played)));
  expect(await other.load('a')).toEqual(ok(justOut(played)));
  expect(await listOf(other)).toEqual([{ id: 'a', name: 'first', day: 1, playedSeconds: 900, savedAt: 2 }]);
});

test('put back where it still is, it gets a new id and the old one stays as it is', async () => {
  const store = await openSaves(new IDBFactory());
  await store.write(withPlace, 1);
  const file = await exported(store, 'a');
  await store.write({ ...withPlace, playedSeconds: 77 }, 2);
  expect(await store.importFile(file, 'b', 3)).toEqual(ok(justOut({ ...withPlace, id: 'b' })));
  expect(await store.load('a')).toEqual(ok({ ...withPlace, playedSeconds: 77 }));
  expect(await store.load('b')).toEqual(ok(justOut({ ...withPlace, id: 'b' })));
  // Both can be played on, and a save that is gone can come back under its id.
  expect(await store.write({ ...withPlace, id: 'b', playedSeconds: 5 }, 4)).toEqual(ok(undefined));
  await store.remove('a');
  expect(await store.importFile(file, 'c', 5)).toEqual(ok(justOut(withPlace)));
});

test('a file that is refused changes nothing', async () => {
  const store = await openSaves(new IDBFactory());
  await store.write(saveA, 1);
  const before = await listOf(store);
  const file = await exported(store, 'a');
  const newer = await openSaves(new IDBFactory()).then(async (s) => {
    await s.write({ ...saveA, version: SAVE_VERSION + 1 } as unknown as Save, 1);
    return exported(s, 'a');
  });
  const cases: [Uint8Array, string][] = [
    [new TextEncoder().encode('hello'), 'not-a-save'],
    [file.slice(0, -20), 'damaged'],
    [newer, 'from-newer-version'],
  ];
  for (const [bad, problem] of cases) {
    expect(await store.importFile(bad, 'b', 2)).toEqual(err(problem));
    expect(await listOf(store)).toEqual(before);
  }
  expect(await store.load('a')).toEqual(ok(saveA));
});

test('an old file as text is brought up to date on import', async () => {
  const store = await openSaves(new IDBFactory());
  const r = await store.importFile(new TextEncoder().encode(JSON.stringify({ game: 'moshi', version: 0, save: { ...v0Fixture, id: 'b' } })), 'c', 2);
  expect(r).toEqual(ok({ ...v0Fixture, id: 'b', version: SAVE_VERSION, vehicles: { rule: 1, changed: {}, aboard: null, trains: {} }, carry: startingCarry(defaultLook()), thingsRule: 1, opened: {}, lying: {}, clock: { day: 1, minute: 480 }, outbreak: freshOutbreak(v0Fixture.seed), doors: {}, unlocked: [], climbing: noRigs(), living: freshLiving(), backup: { at: 0, remind: true }, doorsRule: 1, player: { ...v0Fixture.player, building: null, stair: null }, person: defaultLook(), face: faceOfSave(defaultLook(), v0Fixture.seed), floors: {}, stairs: {}, playedSeconds: 0 }));
});

test('that a save was taken out is written down, and its place in the list stays', async () => {
  const store = await openSaves(new IDBFactory());
  await store.write({ ...withPlace, playedSeconds: 7300 }, 1);
  await store.tookOut('a');
  expect(await store.load('a')).toEqual(ok(justOut({ ...withPlace, playedSeconds: 7300 })));
  expect((await listOf(store))[0]?.savedAt).toBe(1);
  // Nor does it stand in the way of whoever plays on.
  expect(await store.write({ ...withPlace, playedSeconds: 7400 }, 2)).toEqual(ok(undefined));
  await store.tookOut('nobody');
  expect((await listOf(store)).length).toBe(1);
});

test('loading an old save writes the new shape back and keeps its time', async () => {
  const factory = new IDBFactory();
  const store = await openSaves(factory);
  await putRaw(factory, { id: 'old', savedAt: 7, save: v0Fixture });
  expect((await listOf(store))[0]).toMatchObject({ id: 'old', day: 3, playedSeconds: 0, savedAt: 7 });
  expect((await store.load('old')).ok).toBe(true);
  expect(inside(await exported(store, 'old'))).toMatchObject({ version: SAVE_VERSION, floors: {} });
  expect((await listOf(store))[0]?.savedAt).toBe(7);
});

test('a save that cannot be read is still listed, refused on load, and can be exported', async () => {
  const factory = new IDBFactory();
  const store = await openSaves(factory);
  await putRaw(factory, { id: 'n', savedAt: 7, save: { ...saveA, id: 'n', version: 99 } });
  await putRaw(factory, { id: 'x', savedAt: 8, save: 'junk' });
  expect((await listOf(store)).map((s) => s.id).sort()).toEqual(['n', 'x']);
  expect(await store.load('n')).toEqual(err('from-newer-version'));
  expect(await store.load('x')).toEqual(err('not-a-save'));
  expect(inside(await exported(store, 'n'))).toMatchObject({ version: 99 });
});

test('an unknown id is missing', async () => {
  const store = await openSaves(new IDBFactory());
  expect(await store.load('zzz')).toEqual(err('missing'));
  expect(await store.exportFile('zzz')).toEqual(err('missing'));
});

test('remove then list is empty', async () => {
  const store = await openSaves(new IDBFactory());
  await store.write(saveA, 1);
  await store.remove('a');
  expect(await listOf(store)).toEqual([]);
});

test('a failed write leaves the old copy', async () => {
  const store = await openSaves(new IDBFactory());
  await store.write(saveA, 1);
  const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
    throw new Error('disk full');
  });
  expect(await store.write({ ...saveA, playedSeconds: 99 }, 2)).toEqual(err('storage-failed'));
  put.mockRestore();
  expect(await store.load('a')).toEqual(ok(saveA));
});

test('a write cut off after the record went in leaves the old copy', async () => {
  const store = await openSaves(new IDBFactory());
  await store.write(saveA, 1);
  const real = IDBObjectStore.prototype.put;
  const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value: unknown) {
    const request = real.call(this, value);
    request.onsuccess = () => this.transaction.abort();
    return request;
  });
  expect(await store.write({ ...saveA, playedSeconds: 99 }, 2)).toEqual(err('storage-failed'));
  put.mockRestore();
  expect(await store.load('a')).toEqual(ok(saveA));
  expect((await listOf(store))[0]?.savedAt).toBe(1);
});

test('a connection the browser dropped in the background is opened again', async () => {
  const factory = new IDBFactory();
  const opened: IDBDatabase[] = [];
  const realOpen = factory.open.bind(factory);
  vi.spyOn(factory, 'open').mockImplementation((...args) => {
    const request = realOpen(...args);
    request.addEventListener('success', () => opened.push(request.result as unknown as IDBDatabase));
    return request;
  });
  const store = await openSaves(factory);
  await store.write(saveA, 1);
  for (const db of opened) db.close();
  expect(await store.write({ ...saveA, playedSeconds: 5 }, 2)).toEqual(ok(undefined));
  expect(await store.load('a')).toEqual(ok({ ...saveA, playedSeconds: 5 }));
});

test('storage that throws on open is not usable, and nothing else throws', async () => {
  const store = await openSaves({
    open() {
      throw new Error('denied');
    },
  } as unknown as IDBFactory);
  expect(store.usable).toBe(false);
  expect(await listOf(store)).toEqual([]);
  expect(await store.write(saveA, 1)).toEqual(err('storage-failed'));
  expect(await store.load('a')).toEqual(err('missing'));
  expect(await store.exportFile('a')).toEqual(err('missing'));
  const file = await toFile(saveA, createSqueezer());
  expect(await store.importFile(file, 'b', 1)).toEqual(err('storage-failed'));
  await store.remove('a');
});

test('no storage at all is not usable', async () => {
  expect((await openSaves()).usable).toBe(false);
});

test('a list or a save that cannot be read is said so, not shown as gone, and can be tried again', async () => {
  const store = await openSaves(new IDBFactory());
  await store.write(saveA, 1);
  const broken = () => {
    throw new Error('connection lost');
  };
  vi.spyOn(IDBObjectStore.prototype, 'getAll').mockImplementation(broken);
  vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementation(broken);
  expect(await store.list()).toEqual(err('storage-failed'));
  expect(await store.load('a')).toEqual(err('storage-failed'));
  expect(await store.exportFile('a')).toEqual(err('storage-failed'));
  vi.restoreAllMocks();
  expect((await listOf(store)).map((l) => l.id)).toEqual(['a']);
  expect(await store.load('a')).toEqual(ok(saveA));
});

test('storage that never answers is not usable, rather than waited for', async () => {
  vi.useFakeTimers();
  try {
    const opening = openSaves({ open: () => ({}) } as unknown as IDBFactory);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await Promise.race([opening.then((s) => s.usable), Promise.resolve().then(() => 'waiting')])).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});

/** A transaction that takes the request and then does only what it is told. */
function deafTransaction(after: (tx: IDBTransaction) => void = () => {}): () => IDBTransaction {
  return () => {
    const request = () => ({ result: undefined });
    const tx = {
      error: null,
      objectStore: () => ({ put: request, get: request, getAll: request, delete: request }),
      abort() {},
    } as unknown as IDBTransaction;
    queueMicrotask(() => after(tx));
    return tx;
  };
}

test('a transaction that neither completes nor aborts is a failure, not a wait, and the next try works', async () => {
  const store = await openSaves(new IDBFactory());
  await store.write(saveA, 1);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    const transaction = vi.spyOn(FakeDatabase.prototype, 'transaction').mockImplementation(deafTransaction() as never);
    const answers = Promise.all([store.write(saveA, 2), store.list(), store.load('a'), store.exportFile('a'), store.remove('a')]);
    await vi.advanceTimersByTimeAsync(5_000);
    const failed = err('storage-failed');
    expect(await Promise.race([answers, new Promise((resolve) => setImmediate(() => resolve('waiting')))])).toEqual([
      failed,
      failed,
      failed,
      failed,
      undefined,
    ]);
    transaction.mockRestore();
  } finally {
    vi.useRealTimers();
  }
  expect(await store.load('a')).toEqual(ok(saveA));
});

test('a transaction that only reports an error is a failure at once', async () => {
  const store = await openSaves(new IDBFactory());
  vi.spyOn(FakeDatabase.prototype, 'transaction').mockImplementation(
    deafTransaction((tx) => tx.onerror?.(new Event('error'))) as never,
  );
  expect(await store.write(saveA, 1)).toEqual(err('storage-failed'));
});

test('storage that was slow at the start is tried again when there is something to keep', async () => {
  const factory = new IDBFactory();
  const real = factory.open.bind(factory);
  vi.spyOn(factory, 'open').mockImplementationOnce(() => ({}) as never).mockImplementation(real);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const opening = openSaves(factory);
  await vi.advanceTimersByTimeAsync(5_000);
  vi.useRealTimers();
  const store = await opening;
  expect(store.usable).toBe(false);
  expect(await store.write(saveA, 1)).toEqual(ok(undefined));
  expect(store.usable).toBe(true);
  expect((await listOf(store)).map((l) => l.id)).toEqual(['a']);
});

test('settings are kept beside the saves and never listed with them', async () => {
  const factory = new IDBFactory();
  const store = await openSaves(factory);
  expect(await store.readSetting('quality')).toBeNull();
  await store.writeSetting('quality', 'low');
  expect(await store.readSetting('quality')).toBe('low');
  expect(await listOf(store)).toEqual([]);
  expect(await (await openSaves(factory)).readSetting('quality')).toBe('low');
});

test('saves from before there were settings are still there', async () => {
  const factory = new IDBFactory();
  await new Promise<void>((resolve) => {
    const request = factory.open('moshi', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('saves', { keyPath: 'id' });
    request.onsuccess = () => {
      request.result.close();
      resolve();
    };
  });
  await putRaw(factory, { id: 'a', savedAt: 1, save: saveA });
  const store = await openSaves(factory);
  expect(await store.load('a')).toEqual(ok(saveA));
  await store.writeSetting('quality', 'high');
  expect(await store.readSetting('quality')).toBe('high');
});

test('without storage a setting is simply not kept', async () => {
  const store = await openSaves();
  await store.writeSetting('quality', 'low');
  expect(await store.readSetting('quality')).toBeNull();
});

/** What lies in one store of the database, by its keys. */
async function rawOf(factory: IDBFactory, store: string): Promise<Record<string, any>> {
  const db = await new Promise<IDBDatabase>((resolve) => {
    const request = factory.open('moshi');
    request.onsuccess = () => resolve(request.result as unknown as IDBDatabase);
  });
  const from = db.transaction(store).objectStore(store);
  const [keys, values] = [from.getAllKeys(), from.getAll()];
  await new Promise((resolve) => (values.onsuccess = resolve));
  db.close();
  return Object.fromEntries(keys.result.map((k, i) => [String(k), values.result[i]]));
}
const placeA: PlaceFile = twoBuildings();
const withPlace = { ...saveA, place: placeA };

test('a tab never writes over what another one has written since', async () => {
  const factory = new IDBFactory();
  const [one, two] = [await openSaves(factory), await openSaves(factory)];
  await one.write(withPlace, 1);
  await two.load('a');
  await two.write({ ...withPlace, playedSeconds: 500 }, 2);
  expect(await one.write({ ...withPlace, playedSeconds: 3 }, 3)).toEqual(err('changed-elsewhere'));
  expect(await one.write({ ...withPlace, playedSeconds: 4 }, 4)).toEqual(err('changed-elsewhere'));
  expect(await two.load('a')).toEqual(ok({ ...withPlace, playedSeconds: 500 }));
  // Whoever reads it again goes on from there.
  await one.load('a');
  expect(await one.write({ ...withPlace, playedSeconds: 600 }, 5)).toEqual(ok(undefined));
  expect(await two.write({ ...withPlace, playedSeconds: 501 }, 6)).toEqual(err('changed-elsewhere'));
});

test('two writes of one tab right after each other are both its own', async () => {
  const store = await openSaves(new IDBFactory());
  await store.write(saveA, 1);
  expect(await Promise.all([2, 3, 4].map((t) => store.write({ ...saveA, playedSeconds: t }, t)))).toEqual([ok(undefined), ok(undefined), ok(undefined)]);
  expect(await store.load('a')).toEqual(ok({ ...saveA, playedSeconds: 4 }));
});

test('the place of a save is written once, and always comes back with it', async () => {
  const factory = new IDBFactory();
  const store = await openSaves(factory);
  const put = vi.spyOn(IDBObjectStore.prototype, 'put');
  await store.write(withPlace, 1);
  expect(put).toHaveBeenCalledTimes(2);
  await store.write({ ...withPlace, playedSeconds: 9 }, 2);
  expect(put).toHaveBeenCalledTimes(3);
  const later = await openSaves(factory);
  const read = await later.load('a');
  expect(read).toEqual(ok({ ...withPlace, playedSeconds: 9 }));
  put.mockClear();
  await later.write({ ...(read.ok ? read.value : saveA), playedSeconds: 10 }, 3);
  expect(put).toHaveBeenCalledTimes(1);
  expect((await rawOf(factory, 'saves')).a).toMatchObject({ apart: true, save: { place: null, playedSeconds: 10 } });
  expect(inside(await exported(later, 'a'))).toEqual({ ...withPlace, playedSeconds: 10 });
  await later.remove('a');
  expect([await rawOf(factory, 'saves'), await rawOf(factory, 'places')]).toEqual([{}, {}]);
});

test('a save that was kept in one piece is read, and its place is put apart by the next write', async () => {
  const factory = new IDBFactory();
  await new Promise<void>((resolve) => {
    const request = factory.open('moshi', 2);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('saves', { keyPath: 'id' });
      request.result.createObjectStore('settings');
    };
    request.onsuccess = () => {
      request.result.close();
      resolve();
    };
  });
  await putRaw(factory, { id: 'a', savedAt: 1, save: withPlace });
  const store = await openSaves(factory);
  expect(await store.load('a')).toEqual(ok(withPlace));
  expect(await store.write({ ...withPlace, playedSeconds: 1 }, 2)).toEqual(ok(undefined));
  expect((await rawOf(factory, 'places')).a).toEqual(placeA);
  expect(await (await openSaves(factory)).load('a')).toEqual(ok({ ...withPlace, playedSeconds: 1 }));
});

test('a save deleted in another tab while it is played is whole again after the next write', async () => {
  const factory = new IDBFactory();
  const [one, two] = [await openSaves(factory), await openSaves(factory)];
  await one.write(withPlace, 1);
  await two.remove('a');
  expect(await one.write({ ...withPlace, playedSeconds: 2 }, 2)).toEqual(ok(undefined));
  expect(await two.load('a')).toEqual(ok({ ...withPlace, playedSeconds: 2 }));
});

test('a save whose place is gone is damaged, not one without a place', async () => {
  const factory = new IDBFactory();
  const store = await openSaves(factory);
  await putRaw(factory, { id: 'a', savedAt: 1, apart: true, save: saveA });
  expect(await store.load('a')).toEqual(err('damaged'));
});

/** A factory that notes every connection it gave out. */
function counted(): { factory: IDBFactory; opened: IDBDatabase[]; closed: () => number } {
  const factory = new IDBFactory();
  const opened: IDBDatabase[] = [];
  let closed = 0;
  const real = factory.open.bind(factory);
  vi.spyOn(factory, 'open').mockImplementation((...args) => {
    const request = real(...args);
    request.addEventListener('success', () => {
      const db = request.result as unknown as IDBDatabase;
      opened.push(db);
      const close = db.close.bind(db);
      db.close = () => {
        closed++;
        close();
      };
    });
    return request;
  });
  return { factory, opened, closed: () => closed };
}

test('there is one connection at a time, and none is left open', async () => {
  const { factory, opened, closed } = counted();
  const store = await openSaves(factory);
  await store.write(saveA, 1);
  // The browser dropped it: everybody who asks at once shares the next one.
  opened[0]?.close();
  await Promise.all([store.list(), store.load('a'), store.writeSetting('quality', 'low'), store.writeSetting('x', 'y'), store.write({ ...saveA, playedSeconds: 1 }, 2)]);
  expect(opened).toHaveLength(2);
  expect(closed()).toBeGreaterThanOrEqual(1);
  expect(await store.readSetting('quality')).toBe('low');
});

test('storage that did not answer at the start is said so, not shown as a list with nothing in it, and trying again reads it', async () => {
  const factory = new IDBFactory();
  await (await openSaves(factory)).write(saveA, 1);
  const real = factory.open.bind(factory);
  vi.spyOn(factory, 'open').mockImplementationOnce(() => ({}) as never).mockImplementation(real);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const opening = openSaves(factory);
  await vi.advanceTimersByTimeAsync(5_000);
  const store = await opening;
  // The title is not kept waiting a second time.
  expect(await store.list()).toEqual(err('storage-failed'));
  vi.useRealTimers();
  expect((await listOf(store)).map((l) => l.id)).toEqual(['a']);
  expect(store.usable).toBe(true);
});

test('storage that failed at the start is a failure for a save too, not a save that is gone', async () => {
  const factory = new IDBFactory();
  await (await openSaves(factory)).write(saveA, 1);
  const real = factory.open.bind(factory);
  const failing = () => {
    const request: { onerror?: () => void; error: Error } = { error: new Error('lost') };
    queueMicrotask(() => request.onerror?.());
    return request as never;
  };
  vi.spyOn(factory, 'open').mockImplementationOnce(failing).mockImplementationOnce(failing).mockImplementation(real);
  const store = await openSaves(factory);
  expect(await store.load('a')).toEqual(err('storage-failed'));
  expect(await store.load('a')).toEqual(ok(saveA));
});

test('the browser is asked once to keep our storage, after the first save', async () => {
  let asked = 0;
  const persist = async (): Promise<boolean> => ++asked > 0;
  const store = await openSaves(new IDBFactory(), { persist });
  await store.writeSetting('quality', 'low');
  expect(asked).toBe(0);
  await store.write(saveA, 1);
  await store.write(saveA, 2);
  expect(asked).toBe(1);
  // One that throws or is not there does no harm.
  const throwing = { persist: () => { throw new Error('no'); } };
  expect(await (await openSaves(new IDBFactory(), throwing)).write(saveA, 1)).toEqual(ok(undefined));
  expect(await (await openSaves(new IDBFactory(), {})).write(saveA, 1)).toEqual(ok(undefined));
});

describe('the morning that a game goes back to', () => {
  const floors = { 'b:0': { rule: 'house', version: 1, fellBack: false, uses: [], data: 'aaaa' }, 'b:1': { rule: 'house', version: 1, fellBack: false, uses: [], data: 'bbbb' } };
  const early: Save = { ...withPlace, clock: { day: 2, minute: 400 }, floors: { 'b:0': floors['b:0'] as Save['floors'][string] }, playedSeconds: 100 };
  const late: Save = { ...early, clock: { day: 3, minute: 900 }, floors, playedSeconds: 5000, living: { ...early.living, body: { ...early.living.body, water: -5000 } }, backup: { at: 4000, remind: true } };

  test('it is kept beside the running save, stays as it was, and comes back whole', async () => {
    const store = await openSaves(new IDBFactory());
    expect(await store.write(early, 1)).toEqual(ok(undefined));
    expect(await store.morningAt('a')).toEqual(ok(null));
    expect(await store.loadMorning('a')).toEqual(err('missing'));
    await store.write(early, 2, true);
    await store.write(late, 3);
    expect(await store.morningAt('a')).toEqual(ok({ day: 2, minute: 400 }));
    // What was played and taken out as a file does not go back.
    expect(await store.loadMorning('a')).toEqual(ok({ ...early, playedSeconds: 5000, backup: late.backup }));
    expect(await store.load('a')).toEqual(ok(late));
    await store.remove('a');
    expect(await store.morningAt('a')).toEqual(ok(null));
  });

  test('it goes out with the file and comes back with it, under another id too', async () => {
    const store = await openSaves(new IDBFactory());
    await store.write(early, 1, true);
    await store.write(late, 2);
    const file = await store.exportFile('a');
    if (!file.ok) throw new Error('no file');
    const other = await openSaves(new IDBFactory());
    await other.importFile(file.value, 'c', 5);
    expect(await other.morningAt('a')).toEqual(ok({ day: 2, minute: 400 }));
    const again = await other.importFile(file.value, 'c', 6);
    expect(again.ok && again.value.id).toBe('c');
    const back = await other.loadMorning('c');
    expect(back.ok && [back.value.id, back.value.clock, Object.keys(back.value.floors), back.value.place]).toEqual(['c', early.clock, ['b:0'], early.place]);
  });
});

test('a morning that cannot be read just now is not the same as none', async () => {
  const factory = new IDBFactory();
  const store = await openSaves(factory);
  await store.write(withPlace, 1);
  expect(await store.morningAt('a')).toEqual(ok(null));
  await store.write(withPlace, 2, true);
  expect(await store.morningAt('a')).toEqual(ok(withPlace.clock));
  const real = IDBObjectStore.prototype.get;
  IDBObjectStore.prototype.get = function () {
    throw new Error('not now');
  };
  try {
    expect(await store.morningAt('a')).toEqual(err('storage-failed'));
  } finally {
    IDBObjectStore.prototype.get = real;
  }
});
