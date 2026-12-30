import type { Crowding } from '../content/crowding.ts';
import { type LatLon, toMetres } from '../core/geo.ts';
import type { RawFeatures } from '../sim/place/raw.ts';
import type { PlaceFile } from '../sim/place/shape.ts';
import type { FetchProblem, FetchProgress, Found, SearchProblem, Theme } from '../sim/place/source.ts';

/** The steps of choosing a place and making a person, with no screen and no network. */

/** The pin may leave the middle of the small map by this many metres before another is read. */
const PIN_ROOM = 600;

interface Trail {
  /** What was searched for last, and what came of it. */
  query: string;
  found: Found[];
}

export interface SmallMap {
  centre: LatLon;
  raw: RawFeatures;
}

interface OnMap extends Trail {
  /** Where the pin is. */
  centre: LatLon;
  map: SmallMap | null;
}

/** A spot not far off that has more buildings around it. */
export interface BetterPin {
  centre: LatLon;
  buildings: number;
  metres: number;
}

export type SearchMessage = SearchProblem | 'too-few';

interface Searching extends Trail {
  busy: boolean;
  message: SearchMessage | null;
  /** With too few buildings around the last pin: where there are more. */
  better?: BetterPin | null;
}

/** A place that was made, and is looked at before the game begins there. */
interface Made extends Trail {
  place: PlaceFile;
  seed: number;
  colourBy: 'kind' | 'height';
  /** Where there is more, when there is little here. */
  better: BetterPin | null;
  /** How crowded it is, when there is something to warn of. */
  crowding: Crowding | null;
  /** They were told so, and stay. */
  stays: boolean;
}

export type NewGameState =
  | (Searching & { at: 'search' })
  | (Searching & { at: 'results' })
  | (OnMap & { at: 'pin'; loading: boolean; message: FetchProblem | null })
  | (OnMap & {
      at: 'downloading';
      /** What an earlier try brought. */
      resume: Partial<RawFeatures>;
      progress: Partial<Record<Theme, { done: number; total: number }>>;
      bytes: number;
    })
  | (OnMap & { at: 'problem'; problem: FetchProblem; partial: Partial<RawFeatures> })
  | (Made & { at: 'confirm' })
  | (Made & { at: 'crowded' })
  | (Made & { at: 'person'; saving: boolean; message: 'not-kept' | null });

export type NewGameEvent =
  | { type: 'search'; query: string }
  | { type: 'found'; found: Found[] }
  | { type: 'searchFailed'; problem: SearchProblem }
  | { type: 'pick'; found: Found }
  | { type: 'map'; centre: LatLon; raw: RawFeatures }
  | { type: 'mapFailed'; problem: FetchProblem }
  | { type: 'move'; centre: LatLon }
  | { type: 'here' }
  | { type: 'progress'; progress: FetchProgress }
  | { type: 'fetchFailed'; problem: FetchProblem; partial: Partial<RawFeatures> }
  | { type: 'tooFew'; better?: BetterPin | null }
  | { type: 'made'; place: PlaceFile; seed: number; better?: BetterPin | null; crowding?: Crowding | null }
  | { type: 'better' }
  | { type: 'retry' }
  | { type: 'colour'; by: 'kind' | 'height' }
  | { type: 'chosen' }
  | { type: 'stay' }
  | { type: 'save' }
  | { type: 'saveFailed' }
  | { type: 'back' };

export const FIRST: NewGameState = { at: 'search', query: '', found: [], busy: false, message: null };

type In<At extends NewGameState['at']> = Extract<NewGameState, { at: At }>;

const trailOf = ({ query, found }: Trail): Trail => ({ query, found });
const madeOf = (s: Made): Made => ({ ...trailOf(s), place: s.place, seed: s.seed, colourBy: s.colourBy, better: s.better, crowding: s.crowding, stays: s.stays });

const isFar = (map: LatLon, pin: LatLon): boolean => {
  const { x, z } = toMetres(map, pin);
  return Math.hypot(x, z) > PIN_ROOM;
};

const toBetter = (s: NewGameState & Trail, better: BetterPin | null | undefined): NewGameState =>
  better ? { at: 'pin', ...trailOf(s), centre: better.centre, map: null, loading: true, message: null } : s;

const searching = (s: In<'search' | 'results'>, event: NewGameEvent): NewGameState => {
  switch (event.type) {
    case 'better':
      return toBetter(s, s.better);
    case 'search':
      return s.busy ? s : { ...s, query: event.query, busy: true, message: null, better: null };
    case 'found':
      return s.busy ? { ...s, at: 'results', found: event.found, busy: false } : s;
    case 'searchFailed':
      return s.busy ? { ...s, busy: false, message: event.problem } : s;
    case 'pick': {
      const { found } = event;
      if (s.at !== 'results' || found.tooLarge) return s;
      return { at: 'pin', ...trailOf(s), centre: { lat: found.lat, lon: found.lon }, map: null, loading: true, message: null };
    }
    default:
      return s;
  }
};

const pinning = (s: In<'pin'>, event: NewGameEvent): NewGameState => {
  switch (event.type) {
    case 'map':
      // The pin may have gone on while the map was on its way: then the next one is read.
      return s.loading ? { ...s, map: { centre: event.centre, raw: event.raw }, loading: isFar(event.centre, s.centre) } : s;
    case 'mapFailed':
      return s.loading ? { ...s, loading: false, message: event.problem } : s;
    case 'move': {
      const far = s.map !== null && isFar(s.map.centre, event.centre);
      return { ...s, centre: event.centre, ...(far && { loading: true, message: null }) };
    }
    case 'retry':
      return s.loading || s.message === null ? s : { ...s, loading: true, message: null };
    case 'here':
      return { at: 'downloading', ...trailOf(s), centre: s.centre, map: s.map, resume: {}, progress: {}, bytes: 0 };
    case 'back':
      return { at: 'results', ...trailOf(s), busy: false, message: null };
    default:
      return s;
  }
};

/** Back from the download to the pin. A small map that is missing or too far off is asked for again. */
const toPin = (s: OnMap): NewGameState => {
  const pin: NewGameState = { at: 'pin', ...trailOf(s), centre: s.centre, map: s.map, loading: s.map === null, message: null };
  return pinning(pin, { type: 'move', centre: s.centre });
};

const toPerson = (s: Made): NewGameState => ({ at: 'person', ...madeOf(s), saving: false, message: null });
const toSearch = (s: Trail): NewGameState => ({ at: 'search', ...trailOf(s), busy: false, message: null });

/** The next state. An event that makes no sense in this one gives back the same state. */
export function step(s: NewGameState, event: NewGameEvent): NewGameState {
  switch (s.at) {
    case 'search':
    case 'results':
      return searching(s, event);
    case 'pin':
      return pinning(s, event);
    case 'downloading':
      switch (event.type) {
        case 'progress': {
          const { theme, done, total, bytes } = event.progress;
          return { ...s, bytes, progress: { ...s.progress, [theme]: { done, total } } };
        }
        case 'fetchFailed':
          return { at: 'problem', ...trailOf(s), centre: s.centre, map: s.map, problem: event.problem, partial: event.partial };
        case 'tooFew':
          return { at: 'search', ...trailOf(s), busy: false, message: 'too-few', better: event.better ?? null };
        case 'made':
          return {
            at: 'confirm',
            ...trailOf(s),
            place: event.place,
            seed: event.seed,
            colourBy: 'kind',
            better: event.better ?? null,
            crowding: event.crowding ?? null,
            stays: false,
          };
        case 'back':
          return toPin(s);
        default:
          return s;
      }
    case 'problem':
      if (event.type === 'retry') {
        return { at: 'downloading', ...trailOf(s), centre: s.centre, map: s.map, resume: s.partial, progress: {}, bytes: 0 };
      }
      return event.type === 'back' ? toPin(s) : s;
    case 'confirm':
      switch (event.type) {
        case 'colour':
          return s.colourBy === event.by ? s : { ...s, colourBy: event.by };
        // To the pin that has more around it, on its own small map.
        case 'better':
          return toBetter(s, s.better);
        case 'chosen':
          return s.crowding !== null && !s.stays ? { at: 'crowded', ...madeOf(s) } : toPerson(s);
        case 'back':
          return toSearch(s);
        default:
          return s;
      }
    case 'crowded':
      if (event.type === 'stay') return toPerson({ ...s, stays: true });
      return event.type === 'back' ? toSearch(s) : s;
    case 'person':
      switch (event.type) {
        case 'save':
          return s.saving ? s : { ...s, saving: true, message: null };
        case 'saveFailed':
          return s.saving ? { ...s, saving: false, message: 'not-kept' } : s;
        case 'back':
          return s.saving ? s : { at: 'confirm', ...madeOf(s) };
        default:
          return s;
      }
  }
}
