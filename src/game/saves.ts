import { err, ok, type Result } from '../core/result.ts';
import { parseSave, type SaveProblem } from '../sim/save/migrate.ts';
import { SAVE_VERSION, type Save } from '../sim/save/shape.ts';

const DATABASE = 'moshi';
const STORE = 'saves';
/** Marks an exported file as ours. */
const GAME = 'moshi';

export interface ListedSave {
  id: string;
  name: string;
  day: number;
  playedSeconds: number;
  savedAt: number;
}

export interface SaveStore {
  /** False when storage is missing or refuses to open. */
  readonly usable: boolean;
  list(): Promise<ListedSave[]>;
  load(id: string): Promise<Result<Save, SaveProblem | 'missing'>>;
  write(save: Save, now: number): Promise<Result<void, 'storage-failed'>>;
  remove(id: string): Promise<void>;
  exportText(id: string): Promise<Result<string, 'missing'>>;
  importText(text: string, newId: string, now: number): Promise<Result<Save, SaveProblem | 'storage-failed'>>;
}

interface SaveRecord {
  id: string;
  savedAt: number;
  /** Whatever was stored. It may be old, newer than this game, or damaged. */
  save: unknown;
}

function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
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

  const connect = async (): Promise<IDBDatabase> => {
    const from = factory ?? globalThis.indexedDB;
    const opened = await openDatabase(from);
    opened.onclose = () => {
      if (db === opened) db = null;
    };
    db = opened;
    return opened;
  };

  /** One transaction. It settles only when the whole transaction is done or undone. */
  const run = async <T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    let tx: IDBTransaction;
    try {
      tx = (db ?? (await connect())).transaction(STORE, mode);
    } catch {
      // Safari drops connections while the app is in the background: open again, once.
      tx = (await connect()).transaction(STORE, mode);
    }
    return new Promise<T>((resolve, reject) => {
      tx.onabort = () => reject(tx.error ?? new Error('the transaction was undone'));
      try {
        const request = act(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(request.result);
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  };

  const put = async (record: SaveRecord): Promise<Result<void, 'storage-failed'>> => {
    try {
      await run('readwrite', (store) => store.put(record));
      return ok(undefined);
    } catch {
      return err('storage-failed');
    }
  };

  const get = async (id: string): Promise<SaveRecord | undefined> => {
    try {
      return await run<SaveRecord | undefined>('readonly', (store) => store.get(id));
    } catch {
      return undefined;
    }
  };

  let usable = true;
  try {
    await connect();
  } catch {
    usable = false;
  }

  return {
    usable,
    async list() {
      try {
        return (await run<SaveRecord[]>('readonly', (store) => store.getAll())).map(listed);
      } catch {
        return [];
      }
    },
    async load(id) {
      const record = await get(id);
      if (record === undefined) return err('missing');
      const save = parseSave(record.save);
      // If keeping the new shape fails, the old one is still there to be migrated next time.
      if (save.ok && prop(record.save, 'version') !== SAVE_VERSION) await put({ ...record, save: save.value });
      return save;
    },
    write: (save, now) => put({ id: save.id, savedAt: now, save }),
    async remove(id) {
      try {
        await run('readwrite', (store) => store.delete(id));
      } catch {
        // The save is still in the list, which is what the player will see.
      }
    },
    async exportText(id) {
      const record = await get(id);
      if (record === undefined) return err('missing');
      return ok(JSON.stringify({ game: GAME, version: prop(record.save, 'version'), save: record.save }));
    },
    async importText(text, newId, now) {
      const read = readExport(text);
      if (!read.ok) return read;
      const save: Save = { ...read.value, id: newId };
      const written = await put({ id: newId, savedAt: now, save });
      return written.ok ? ok(save) : written;
    },
  };
}
