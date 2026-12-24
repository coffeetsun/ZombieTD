import type { MapSource } from '../../sim/place/source.ts';
import { browserFetcher, fetchPlace, rememberRanges } from './overture.ts';
import { searchPlaces } from './search.ts';

/** The real map and search, for one round of choosing a place. What it has read is forgotten with it. */
export function createMapSource(): MapSource {
  const fetcher = browserFetcher();
  const map = rememberRanges(fetcher);
  return {
    fetchPlace: (centre, radius, options) => fetchPlace(centre, radius, { ...options, fetcher: map }),
    search: (query) => searchPlaces(query, fetcher, Date.now()),
  };
}
