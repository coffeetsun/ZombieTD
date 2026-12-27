import type { Result } from '../../core/result.ts';
import type { SaveProblem } from './migrate.ts';
import type { Save } from './shape.ts';
import type { Clock } from '../world/clock.ts';

/** What a place that keeps saves can do. The screens know only this; `game` makes the real one. */
export interface ListedSave {
  id: string;
  name: string;
  day: number;
  playedSeconds: number;
  savedAt: number;
}

export interface SaveStore {
  /** False while storage is missing or has not opened. Whatever needs it tries again, and may turn it true. */
  readonly usable: boolean;
  /**
   * Empty when this device has no storage for us at all: then `usable` is false. An error means there may be saves that
   * could not be read just now, and asking again is worth it.
   */
  list(): Promise<Result<ListedSave[], 'storage-failed'>>;
  load(id: string): Promise<Result<Save, SaveProblem | 'missing' | 'storage-failed'>>;
  /** Nothing is written over what somebody else has written since this store last read or wrote that save. */
  /** With `morning` it is also what the game goes back to: the save of the last sleep, kept beside the running one. */
  write(save: Save, now: number, morning?: boolean): Promise<Result<void, 'storage-failed' | 'changed-elsewhere'>>;
  /** When the kept morning is, or null when there is none. */
  morningAt(id: string): Promise<Result<Clock | null, 'storage-failed'>>;
  /** The kept morning, whole again. */
  loadMorning(id: string): Promise<Result<Save, SaveProblem | 'missing' | 'storage-failed'>>;
  remove(id: string): Promise<void>;
  /** The save as one file, whatever state it is in. */
  exportFile(id: string): Promise<Result<Uint8Array, 'missing' | 'storage-failed'>>;
  /** It keeps its id, or gets the new one when there is a save with it here. Nothing that is here is touched. */
  importFile(file: Uint8Array, newId: string, now: number): Promise<Result<Save, SaveProblem | 'storage-failed'>>;
  /** Writes down that the player has the save as a file now. Only for whoever holds it, as writing is. */
  tookOut(id: string): Promise<void>;
  /** What the player chose for this device, such as the picture quality. Null when it was never chosen or cannot be read. */
  readSetting(key: string): Promise<string | null>;
  /** One that cannot be kept is let go: it only has to be chosen again. */
  writeSetting(key: string, value: string): Promise<void>;
}

/** A save that this tab has to itself. */
export interface Hold {
  /** What to do when another tab asks for it: keep the last of the play. Only then is it let go. */
  onAsked(keep: () => Promise<unknown>): void;
  /** Told once it belongs to another tab, also when that was so already: nothing may be written here from then on. */
  onLost(act: () => void): void;
  release(): void;
}

/** Which tab has which save. A tab that is gone has none. */
export interface Holds {
  /** Null when another tab has it. */
  hold(id: string): Promise<Hold | null>;
  /** The same, but whoever has it must let go of it, and is waited for only a moment. */
  take(id: string): Promise<Hold>;
}
