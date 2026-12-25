import type { LatLon } from '../../core/geo.ts';
import type { Result } from '../../core/result.ts';
import type { RawFeatures } from './raw.ts';

/** What the screens may ask of a map source. `game` makes the real one. */

/** The order in which a place is read. Shops come last, because they are the largest. */
export const THEMES = ['buildings', 'transportation', 'base', 'places'] as const;
export type Theme = (typeof THEMES)[number];

/** What came of one request. `fileSize` is how long the whole file is, when the server says so. */
export interface Fetched {
  status: number;
  bytes: ArrayBuffer;
  fileSize?: number;
}

/** One request. It throws when there is no line. `range` counts bytes, both ends included. */
export interface Fetcher {
  (url: string, range?: { from: number; to: number }): Promise<Fetched>;
  /** What came from there could not be read: whoever keeps it must not hand it out again. */
  forget?(url: string): void;
}

export type FetchProblem = 'offline' | 'no-release' | 'failed';

export interface FetchProgress {
  theme: Theme;
  /** Tiles. */
  done: number;
  total: number;
  /** Read so far, over all themes of this call. */
  bytes: number;
}

export interface FetchFailure {
  problem: FetchProblem;
  /** The themes that arrived whole. Its points are trees only: shops are always read last. */
  partial: Partial<RawFeatures>;
}

export interface FetchOptions {
  onProgress(p: FetchProgress): void;
  /** What an earlier try brought. Themes in it are not read again. */
  resume?: Partial<RawFeatures> | undefined;
  /** Leave out for all of them. */
  themes?: readonly Theme[];
}

export interface Found {
  name: string;
  lat: number;
  lon: number;
  /** A whole region: the player must be more exact. */
  tooLarge: boolean;
}

export type SearchProblem = 'empty' | 'offline' | 'busy' | 'failed';

export interface MapSource {
  fetchPlace(centre: LatLon, radius: number, options: FetchOptions): Promise<Result<RawFeatures, FetchFailure>>;
  search(query: string): Promise<Result<Found[], SearchProblem>>;
}
