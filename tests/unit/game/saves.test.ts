import { IDBDatabase as FakeDatabase, IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, expect, test, vi } from 'vitest';
import { err, ok } from '../../../src/core/result.ts';
import { type ListedSave, openSaves, type SaveStore } from '../../../src/game/saves.ts';
import { defaultLook } from '../../../src/sim/person/look.ts';
import { newSave } from '../../../src/sim/save/shape.ts';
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

async function exported(store: SaveStore, id: string): Promise<string> {
  const r = await store.exportText(id);
  if (!r.ok) throw new Error('nothing to export');
  return r.value;
}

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

test('export then import gives an equal save under the new id', async () => {
  const store = await openSaves(new IDBFactory());
  await store.write(saveA, 1);
  const text = await exported(store, 'a');
  expect(JSON.parse(text)).toMatchObject({ game: 'moshi', version: 5 });
  expect(await store.importText(text, 'b', 2)).toEqual(ok({ ...saveA, id: 'b' }));
  expect(await store.load('b')).toEqual(ok({ ...saveA, id: 'b' }));
  expect(await store.load('a')).toEqual(ok(saveA));
});

test('import refuses what is not a whole save of this version or older, and changes nothing', async () => {
  const store = await openSaves(new IDBFactory());
  await store.write(saveA, 1);
  const before = await listOf(store);
  const text = await exported(store, 'a');
  const newer = JSON.stringify({ game: 'moshi', version: 99, save: { ...saveA, version: 99 } });
  const cases: [string, string][] = [
    ['hello', 'not-a-save'],
    ['', 'not-a-save'],
    ['null', 'not-a-save'],
    ['{"a":1}', 'not-a-save'],
    [JSON.stringify({ game: 'other', version: 1, save: saveA }), 'not-a-save'],
    [text.slice(0, -20), 'damaged'],
    [text.slice(0, 40), 'damaged'],
    [JSON.stringify({ game: 'moshi', version: 1 }), 'damaged'],
    [newer, 'from-newer-version'],
  ];
  for (const [bad, problem] of cases) {
    expect(await store.importText(bad, 'b', 2), bad).toEqual(err(problem));
    expect(await listOf(store)).toEqual(before);
  }
});

test('an old export is brought up to date on import', async () => {
  const store = await openSaves(new IDBFactory());
  const r = await store.importText(JSON.stringify({ game: 'moshi', version: 0, save: v0Fixture }), 'b', 2);
  expect(r).toEqual(ok({ ...v0Fixture, id: 'b', version: 5, doorsRule: 1, player: { ...v0Fixture.player, building: null, stair: null }, person: defaultLook(), floors: {}, stairs: {}, playedSeconds: 0 }));
});

test('loading an old save writes the new shape back and keeps its time', async () => {
  const factory = new IDBFactory();
  const store = await openSaves(factory);
  await putRaw(factory, { id: 'old', savedAt: 7, save: v0Fixture });
  expect((await listOf(store))[0]).toMatchObject({ id: 'old', day: 3, playedSeconds: 0, savedAt: 7 });
  expect((await store.load('old')).ok).toBe(true);
  expect(JSON.parse(await exported(store, 'old'))).toMatchObject({ version: 5, save: { version: 5, floors: {} } });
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
  expect(JSON.parse(await exported(store, 'n'))).toMatchObject({ version: 99 });
});

test('an unknown id is missing', async () => {
  const store = await openSaves(new IDBFactory());
  expect(await store.load('zzz')).toEqual(err('missing'));
  expect(await store.exportText('zzz')).toEqual(err('missing'));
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
  expect(await store.exportText('a')).toEqual(err('missing'));
  const text = JSON.stringify({ game: 'moshi', version: 1, save: saveA });
  expect(await store.importText(text, 'b', 1)).toEqual(err('storage-failed'));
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
  expect(await store.exportText('a')).toEqual(err('storage-failed'));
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
    const answers = Promise.all([store.write(saveA, 2), store.list(), store.load('a'), store.exportText('a'), store.remove('a')]);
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
