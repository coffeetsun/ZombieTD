import { err, ok, type Result } from '../../core/result.ts';
import { parseSave, type SaveProblem } from './migrate.ts';
import { SAVE_VERSION, type Save } from './shape.ts';

/**
 * A save as one file: twenty bytes that say what it is, and then the save with its place and its floors as JSON, made
 * small. A file that was cut short or changed on its way is told by its length and its sum before anything is read.
 *
 * Bytes, the lowest of a number first: 0 the mark, 8 the shape of the file itself, 9 how it was made small, 10 the
 * version of the save, 12 how many bytes follow, 16 the sum of 8 to 16 and of what follows.
 */
const MARK = [0x9d, 0x4d, 0x4f, 0x53, 0x48, 0x49, 0x0d, 0x0a];
const [SHAPE, HOW, VERSION, LONG, SUM, HEAD] = [8, 9, 10, 12, 16, 20];
/** Raised when the bytes before the save mean something else. The shape of a save has its own version. */
const FILE_SHAPE = 1;
/** Files from before there was a mark are text and begin like this. */
const OLD_START = '{"game":"moshi"';
/** The longest text that is looked at for that. */
const PEEK = 64;

/** Makes text small and large again. `how` names the way: 0 is none at all. */
export interface Squeezer {
  squeeze(text: string): Promise<{ how: number; bytes: Uint8Array }>;
  /** Fails when the bytes were not made that way, or the browser does not know it. */
  expand(how: number, bytes: Uint8Array): Promise<string>;
}

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  return c;
});
/** The usual check sum of 32 bits. */
function sumOf(...parts: readonly Uint8Array[]): number {
  let sum = 0xffffffff;
  for (const part of parts) for (let i = 0; i < part.length; i++) sum = (sum >>> 8) ^ (TABLE[(sum ^ (part[i] as number)) & 255] as number);
  return (sum ^ 0xffffffff) >>> 0;
}

const prop = (from: unknown, key: string): unknown => (typeof from === 'object' && from !== null ? (from as Record<string, unknown>)[key] : undefined);
const versionOf = (save: unknown): number => {
  const version = prop(save, 'version');
  return typeof version === 'number' && Number.isInteger(version) && version >= 0 && version < 65536 ? version : 0;
};

/** Whatever was stored goes out as it is, also one that this game cannot read, and the morning that is kept beside it. */
export async function toFile(save: unknown, squeezer: Squeezer, morning: unknown = null): Promise<Uint8Array> {
  const { how, bytes } = await squeezer.squeeze(JSON.stringify(morning === null || typeof save !== 'object' ? save : { ...save, morning }));
  const out = new Uint8Array(HEAD + bytes.length);
  const view = new DataView(out.buffer);
  out.set(MARK);
  view.setUint8(SHAPE, FILE_SHAPE);
  view.setUint8(HOW, how);
  view.setUint16(VERSION, versionOf(save), true);
  view.setUint32(LONG, bytes.length, true);
  out.set(bytes, HEAD);
  view.setUint32(SUM, sumOf(out.subarray(SHAPE, SUM), bytes), true);
  return out;
}

/** What is in a file: the save, and the morning beside it as it was written, which `wholeMorning` reads. Files from before there was one have none. */
export interface Opened {
  save: Save;
  morning: unknown;
}
/** Reads a file back into a save of this version. It may be older, and may be anything at all. */
export async function fromFile(file: Uint8Array, squeezer: Squeezer): Promise<Result<Save, SaveProblem>> {
  const opened = await openFile(file, squeezer);
  return opened.ok ? ok(opened.value.save) : opened;
}
export async function openFile(file: Uint8Array, squeezer: Squeezer): Promise<Result<Opened, SaveProblem>> {
  const marked = Math.min(file.length, MARK.length);
  if (marked === 0 || !MARK.slice(0, marked).every((byte, i) => file[i] === byte)) return fromText(file, squeezer);
  const view = new DataView(file.buffer, file.byteOffset, file.length);
  if (file.length > SHAPE && view.getUint8(SHAPE) > FILE_SHAPE) return err('from-newer-version');
  if (file.length < HEAD) return err('damaged');
  const long = view.getUint32(LONG, true);
  // Some programs add to the end of a file. Nothing may be missing.
  if (file.length < HEAD + long) return err('damaged');
  const bytes = file.subarray(HEAD, HEAD + long);
  if (view.getUint32(SUM, true) !== sumOf(file.subarray(SHAPE, SUM), bytes)) return err('damaged');
  if (view.getUint16(VERSION, true) > SAVE_VERSION) return err('from-newer-version');
  let save: unknown;
  try {
    save = JSON.parse(await squeezer.expand(view.getUint8(HOW), bytes));
  } catch {
    return err('damaged');
  }
  return parsed(save);
}

/** The first files were text, with the save inside. */
async function fromText(file: Uint8Array, squeezer: Squeezer): Promise<Result<Opened, SaveProblem>> {
  const start = await squeezer.expand(0, file.subarray(0, PEEK)).catch(() => '');
  if (!start.startsWith(OLD_START)) return err('not-a-save');
  let old: unknown;
  try {
    old = JSON.parse(await squeezer.expand(0, file));
  } catch {
    return err('damaged');
  }
  const version = prop(old, 'version');
  if (typeof version === 'number' && version > SAVE_VERSION) return err('from-newer-version');
  return parsed(prop(old, 'save'));
}

/** It was in a file of ours: when it is no save, something has happened to it. */
function parsed(raw: unknown): Result<Opened, SaveProblem> {
  const save = parseSave(raw);
  if (!save.ok) return err(save.error === 'not-a-save' ? 'damaged' : save.error);
  return ok({ save: save.value, morning: prop(raw, 'morning') ?? null });
}
