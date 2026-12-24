import { err, ok, type Result } from '../core/result.ts';
import { parseSave, type SaveProblem } from '../sim/save/migrate.ts';
import { SAVE_VERSION, type Save } from '../sim/save/shape.ts';
import type { ListedSave, SaveStore } from '../sim/save/store.ts';

export type { ListedSave, SaveStore } from '../sim/save/store.ts';

const DATABASE = 'moshi';
const STORE = 'saves';
const SETTINGS = 'settings';
/** Raised when there is a new store. The shape of a save has its own version. */
const DATABASE_VERSION = 2;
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
}

function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let late = false;
    const waiting = setTimeout(() => {
      late = true;
      reject(new Error('storage did not answer'));
    }, OPEN_WAIT_MS);
    const request = factory.open(DATABASE, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const { result } = request;
      if (!result.objectStoreNames.contains(STORE)) result.createObjectStore(STORE, { keyPath: 'id' });
      if (!result.objectStoreNames.contains(SETTINGS)) result.createObjectStore(SETTINGS);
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

export async function openSaves(factory?: IDBFactory): Promise<SaveStore> {
  let db: IDBDatabase | null = null;
  /** False until storage has opened once. */
  let usable = false;

  const connect = async (): Promise<IDBDatabase> => {
    const from = factory ?? globalThis.indexedDB;
    const opened = await openDatabase(from);
    opened.onclose = () => {
      if (db === opened) db = null;
    };
    // Another tab with a newer game may need to change the database.
    opened.onversionchange = () => {
      opened.close();
      if (db === opened) db = null;
    };
    db = opened;
    usable = true;
    return opened;
  };

  /** One transaction. It settles only when the whole transaction is done or undone. */
  const run = async <T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>, from = STORE): Promise<T> => {
    let tx: IDBTransaction;
    const before = db;
    try {
      tx = (before ?? (await connect())).transaction(from, mode);
    } catch (error) {
      if (before === null) throw error;
      // Safari drops connections while the app is in the background: open again, once.
      tx = (await connect()).transaction(from, mode);
    }
    const used = db;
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
        if (db === used) db = null;
        used?.close();
        undo(new Error('storage did not answer'));
      }, TRANSACTION_WAIT_MS);
      tx.onabort = () => reject(tx.error ?? new Error('the transaction was undone'));
      tx.onerror = () => reject(tx.error ?? new Error('the transaction failed'));
      try {
        const request = act(tx.objectStore(from));
        tx.oncomplete = () => resolve(request.result);
      } catch (error) {
        undo(error);
      }
    });
    return done.finally(() => clearTimeout(waiting));
  };

  const put = async (record: SaveRecord): Promise<Result<void, 'storage-failed'>> => {
    try {
      await run('readwrite', (store) => store.put(record));
      return ok(undefined);
    } catch {
      return err('storage-failed');
    }
  };

  const get = async (id: string): Promise<Result<SaveRecord, 'missing' | 'storage-failed'>> => {
    if (!usable) return err('missing');
    try {
      const record = await run<SaveRecord | undefined>('readonly', (store) => store.get(id));
      return record === undefined ? err('missing') : ok(record);
    } catch {
      return err('storage-failed');
    }
  };

  try {
    await connect();
  } catch {
    // The title says so. Storage that was only slow is tried again by the next write.
  }

  return {
    get usable() {
      return usable;
    },
    async list() {
      if (!usable) return ok([]);
      try {
        return ok((await run<SaveRecord[]>('readonly', (store) => store.getAll())).map(listed));
      } catch {
        return err('storage-failed');
      }
    },
    async load(id) {
      const found = await get(id);
      if (!found.ok) return found;
      const record = found.value;
      const save = parseSave(record.save);
      // If keeping the new shape fails, the old one is still there to be migrated next time.
      if (save.ok && prop(record.save, 'version') !== SAVE_VERSION) await put({ ...record, save: save.value });
      return save;
    },
    write: (save, now) => put({ id: save.id, savedAt: now, save }),
    async remove(id) {
      if (!usable) return;
      try {
        await run('readwrite', (store) => store.delete(id));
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
      const written = await put({ id: newId, savedAt: now, save });
      return written.ok ? ok(save) : written;
    },
    async readSetting(key) {
      if (!usable) return null;
      const value = await run<unknown>('readonly', (store) => store.get(key), SETTINGS).catch(() => null);
      return typeof value === 'string' ? value : null;
    },
    async writeSetting(key, value) {
      await run('readwrite', (store) => store.put(value, key), SETTINGS).catch(() => undefined);
    },
  };
}
