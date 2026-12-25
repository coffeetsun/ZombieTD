import { err, ok, type Result } from '../core/result.ts';
import { parseSave, type SaveProblem } from '../sim/save/migrate.ts';
import { SAVE_VERSION, type Save } from '../sim/save/shape.ts';
import type { ListedSave, SaveStore } from '../sim/save/store.ts';

export type { ListedSave, SaveStore } from '../sim/save/store.ts';

const DATABASE = 'moshi';
const STORE = 'saves';
/** The places of saves, by the saves' ids. A place is large and never changes, so it is written once, and not every minute. */
const PLACES = 'places';
const SETTINGS = 'settings';
/** Raised when there is a new store. The shape of a save has its own version. */
const DATABASE_VERSION = 3;
/** A browser that has not opened storage by now is treated as having none, so the title still shows. */
const OPEN_WAIT_MS = 4000;
/** Safari can leave a transaction that never ends. After this long it has failed. */
const TRANSACTION_WAIT_MS = 4000;
/** Marks an exported file as ours. */
const GAME = 'moshi';

interface SaveRecord {
  id: string;
  savedAt: number;
  /** Whatever was stored. It may be old, newer than this game, or damaged. */
  save: unknown;
  /** The save's place is in the store of places. Records from before there was one have it in the save. */
  apart?: true;
}

/** This device or this way of browsing gives us no storage: asking again does not help. */
class Refused extends Error {}
/** Another tab has written this save since it was last read or written here. */
class Changed extends Error {}

function openDatabase(factory: IDBFactory | undefined): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = (factory as IDBFactory).open(DATABASE, DATABASE_VERSION);
    } catch (error) {
      return reject(new Refused(String(error)));
    }
    let late = false;
    // This is also the end of waiting for a tab with an older game that does not let go of the database.
    const waiting = setTimeout(() => {
      late = true;
      reject(new Error('storage did not answer'));
    }, OPEN_WAIT_MS);
    request.onupgradeneeded = () => {
      const { result } = request;
      if (!result.objectStoreNames.contains(STORE)) result.createObjectStore(STORE, { keyPath: 'id' });
      for (const name of [SETTINGS, PLACES]) if (!result.objectStoreNames.contains(name)) result.createObjectStore(name);
    };
    request.onsuccess = () => {
      clearTimeout(waiting);
      if (late) request.result.close();
      else resolve(request.result);
    };
    request.onerror = () => {
      clearTimeout(waiting);
      reject(request.error);
    };
  });
}

const prop = (from: unknown, key: string): unknown =>
  typeof from === 'object' && from !== null ? (from as Record<string, unknown>)[key] : undefined;
const numberOr = (value: unknown, fallback: number): number => (typeof value === 'number' ? value : fallback);

/** The line for the save list. It must work for saves that cannot be loaded. */
function listed({ id, savedAt, save }: SaveRecord): ListedSave {
  const name = prop(save, 'name');
  return {
    id,
    name: typeof name === 'string' ? name : id,
    day: numberOr(prop(prop(save, 'clock'), 'day'), 1),
    playedSeconds: numberOr(prop(save, 'playedSeconds'), 0),
    savedAt,
  };
}

/** Reads an exported file's text into a save. */
function readExport(text: string): Result<Save, SaveProblem> {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    // A file of ours that was cut short still starts with our header.
    return err(text.startsWith(`{"game":"${GAME}"`) ? 'damaged' : 'not-a-save');
  }
  if (prop(file, 'game') !== GAME) return err('not-a-save');
  if (numberOr(prop(file, 'version'), 0) > SAVE_VERSION) return err('from-newer-version');
  const save = parseSave(prop(file, 'save'));
  return !save.ok && save.error === 'not-a-save' ? err('damaged') : save;
}

/** `storage` is what is asked not to throw our saves away when the device runs short of room. */
export async function openSaves(factory?: IDBFactory, storage: Partial<Pick<StorageManager, 'persist'>> | undefined = globalThis.navigator?.storage): Promise<SaveStore> {
  let db: IDBDatabase | null = null;
  /** The one that is being opened, for everybody who waits for it. */
  let opening: Promise<IDBDatabase> | null = null;
  /** Whether storage has ever opened, or has turned us away. */
  let state: 'silent' | 'refused' | 'open' = 'silent';
  /** When this tab read or wrote each save. Anything else that stands there was written by another tab. */
  const known = new Map<string, Set<number>>();
  /** Which place each save has in the store of places, as this tab knows. */
  const placed = new Map<string, unknown>();

  const connect = async (): Promise<IDBDatabase> => {
    let opened: IDBDatabase;
    try {
      opened = await openDatabase(factory ?? globalThis.indexedDB);
    } catch (error) {
      if (state !== 'open') state = error instanceof Refused ? 'refused' : 'silent';
      throw error;
    }
    opened.onclose = () => {
      if (db === opened) db = null;
    };
    // Another tab with a newer game may need to change the database.
    opened.onversionchange = () => {
      opened.close();
      if (db === opened) db = null;
    };
    db = opened;
    state = 'open';
    return opened;
  };
  const connected = (): Promise<IDBDatabase> =>
    (opening ??= connect().finally(() => {
      opening = null;
    }));
  /** Lets go of a connection that is of no use any more. */
  const drop = (dead: IDBDatabase): void => {
    if (db === dead) db = null;
    dead.close();
  };

  /** One transaction. It settles only when the whole transaction is done or undone. With a connection it begins at once. */
  const run = async <T>(mode: IDBTransactionMode, stores: string[], act: (store: (name: string) => IDBObjectStore, undo: (why: Error) => void) => IDBRequest<T>): Promise<T> => {
    let used = db ?? (await connected());
    let tx: IDBTransaction;
    try {
      tx = used.transaction(stores, mode);
    } catch {
      // Safari drops connections while the app is in the background: open again, once.
      drop(used);
      used = db ?? (await connected());
      tx = used.transaction(stores, mode);
    }
    let waiting: ReturnType<typeof setTimeout> | undefined;
    const done = new Promise<T>((resolve, reject) => {
      const undo = (error: unknown): void => {
        reject(error);
        try {
          tx.abort();
        } catch {
          // It had already ended.
        }
      };
      waiting = setTimeout(() => {
        // A connection that went deaf stays deaf: the next try opens a new one.
        drop(used);
        undo(new Error('storage did not answer'));
      }, TRANSACTION_WAIT_MS);
      tx.onabort = () => reject(tx.error ?? new Error('the transaction was undone'));
      tx.onerror = () => reject(tx.error ?? new Error('the transaction failed'));
      try {
        const request = act((name) => tx.objectStore(name), undo);
        tx.oncomplete = () => resolve(request.result);
      } catch (error) {
        undo(error);
      }
    });
    return done.finally(() => clearTimeout(waiting));
  };

  let asked = false;
  /** Asks once that this device never clears our saves away by itself. It may say no, and nothing depends on it. */
  const settleIn = (): void => {
    if (asked) return;
    asked = true;
    // A few browsers have no such thing, or throw.
    void (async () => storage?.persist?.())().catch(() => undefined);
  };

  const put = async (id: string, savedAt: number, save: unknown): Promise<Result<void, 'storage-failed' | 'changed-elsewhere'>> => {
    const place = prop(save, 'place') ?? null;
    const isApart = place !== null;
    const record: SaveRecord = isApart ? { id, savedAt, save: { ...(save as object), place: null }, apart: true } : { id, savedAt, save };
    const before = known.get(id);
    // Known from here on: a second write may begin before this one is done.
    const mine = new Set(before).add(savedAt);
    known.set(id, mine);
    try {
      await run('readwrite', isApart ? [STORE, PLACES] : [STORE], (store, undo) => {
        if (before) {
          // Asked for together with the write, so that all of it is under way at once. What it finds is what was there before.
          const was = store(STORE).get(id) as IDBRequest<SaveRecord | undefined>;
          was.onsuccess = () => {
            if (was.result && !mine.has(was.result.savedAt)) undo(new Changed());
            // Another tab deleted it, place and all, while it is played here: then all of it is written again.
            else if (!was.result && isApart) store(PLACES).put(place, id);
          };
        }
        if (isApart && placed.get(id) !== place) store(PLACES).put(place, id);
        return store(STORE).put(record);
      });
      if (isApart) placed.set(id, place);
      settleIn();
      return ok(undefined);
    } catch (error) {
      // Whether the place is there is no longer sure.
      placed.delete(id);
      return err(error instanceof Changed ? 'changed-elsewhere' : 'storage-failed');
    }
  };

  /** A save as it was stored, with its place where it belongs. */
  const get = async (id: string): Promise<Result<SaveRecord, 'missing' | 'storage-failed'>> => {
    if (state === 'refused') return err('missing');
    try {
      let place: IDBRequest<unknown> | null = null;
      const record = await run('readonly', [STORE, PLACES], (store) => {
        place = store(PLACES).get(id);
        return store(STORE).get(id) as IDBRequest<SaveRecord | undefined>;
      });
      if (record === undefined) return err('missing');
      if (!record.apart) return ok(record);
      // One whose place is gone is damaged, and must not look like one that never had any.
      return ok({ ...record, save: { ...(record.save as object), place: (place as IDBRequest<unknown> | null)?.result ?? 'lost' } });
    } catch {
      return err('storage-failed');
    }
  };

  try {
    await connected();
  } catch {
    // The title says so. Storage that was only slow is tried again by whatever needs it next.
  }
  /** Storage that did not answer just now: whoever asks first is told so, rather than made to wait as long again. */
  let silent = state === 'silent';

  return {
    get usable() {
      return state === 'open';
    },
    async list() {
      if (state === 'refused') return ok([]);
      if (silent && state === 'silent') {
        silent = false;
        return err('storage-failed');
      }
      try {
        return ok((await run('readonly', [STORE], (store) => store(STORE).getAll() as IDBRequest<SaveRecord[]>)).map(listed));
      } catch {
        return err('storage-failed');
      }
    },
    async load(id) {
      const found = await get(id);
      if (!found.ok) return found;
      const { savedAt, save: raw, apart } = found.value;
      known.set(id, new Set([savedAt]));
      placed.delete(id);
      const save = parseSave(raw);
      if (!save.ok) return save;
      // If keeping the new shape fails, the old one is still there to be migrated next time.
      if (prop(raw, 'version') !== SAVE_VERSION) await put(id, savedAt, save.value);
      else if (apart) placed.set(id, save.value.place);
      return save;
    },
    write: (save, now) => put(save.id, now, save),
    async remove(id) {
      if (state === 'refused') return;
      try {
        await run('readwrite', [STORE, PLACES], (store) => {
          store(PLACES).delete(id);
          return store(STORE).delete(id);
        });
        known.delete(id);
        placed.delete(id);
      } catch {
        // The save is still in the list, which is what the player will see.
      }
    },
    async exportText(id) {
      const found = await get(id);
      if (!found.ok) return found;
      const record = found.value;
      return ok(JSON.stringify({ game: GAME, version: prop(record.save, 'version'), save: record.save }));
    },
    async importText(text, newId, now) {
      const read = readExport(text);
      if (!read.ok) return read;
      const save: Save = { ...read.value, id: newId };
      const written = await put(newId, now, save);
      return written.ok ? ok(save) : err('storage-failed');
    },
    async readSetting(key) {
      if (state !== 'open') return null;
      const value = await run('readonly', [SETTINGS], (store) => store(SETTINGS).get(key) as IDBRequest<unknown>).catch(() => null);
      return typeof value === 'string' ? value : null;
    },
    async writeSetting(key, value) {
      await run('readwrite', [SETTINGS], (store) => store(SETTINGS).put(value, key)).catch(() => undefined);
    },
  };
}
