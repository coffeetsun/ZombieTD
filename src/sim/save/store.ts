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
  /** False when storage is missing or refuses to open. */
  readonly usable: boolean;
  list(): Promise<ListedSave[]>;
  load(id: string): Promise<Result<Save, SaveProblem | 'missing'>>;
  write(save: Save, now: number): Promise<Result<void, 'storage-failed'>>;
  remove(id: string): Promise<void>;
  exportText(id: string): Promise<Result<string, 'missing'>>;
  importText(text: string, newId: string, now: number): Promise<Result<Save, SaveProblem | 'storage-failed'>>;
}
