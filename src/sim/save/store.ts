import type { Result } from '../../core/result.ts';
import type { SaveProblem } from './migrate.ts';
import type { Save } from './shape.ts';

/** What a place that keeps saves can do. The screens know only this; `game` makes the real one. */
export interface ListedSave {
  id: string;
  name: string;
  day: number;
  playedSeconds: number;
  savedAt: number;
}

export interface SaveStore {
  /** False while storage is missing or has not opened. A write tries again, and may turn it true. */
  readonly usable: boolean;
  /** Empty when storage is not usable. An error means there may be saves that could not be read just now. */
  list(): Promise<Result<ListedSave[], 'storage-failed'>>;
  load(id: string): Promise<Result<Save, SaveProblem | 'missing' | 'storage-failed'>>;
  write(save: Save, now: number): Promise<Result<void, 'storage-failed'>>;
  remove(id: string): Promise<void>;
  exportText(id: string): Promise<Result<string, 'missing' | 'storage-failed'>>;
  importText(text: string, newId: string, now: number): Promise<Result<Save, SaveProblem | 'storage-failed'>>;
  /** What the player chose for this device, such as the picture quality. Null when it was never chosen or cannot be read. */
  readSetting(key: string): Promise<string | null>;
  /** One that cannot be kept is let go: it only has to be chosen again. */
  writeSetting(key: string, value: string): Promise<void>;
}
