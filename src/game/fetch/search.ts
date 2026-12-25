import { type LatLon, toMetres } from '../../core/geo.ts';
import { err, ok, type Result } from '../../core/result.ts';
import type { Fetcher, Found, SearchProblem } from '../../sim/place/source.ts';

const SERVICE = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=zh-CN,zh,en&q=';
/** The service allows one request a second. */
const APART_MS = 1000;
/** Anything wider or taller than this is a region, not a place to live. */
const LARGEST = 20_000;

let last = Number.NEGATIVE_INFINITY;

function isRegion(box: unknown, at: LatLon): boolean {
  if (!Array.isArray(box) || box.length !== 4) return false;
  const [south, north, west, east] = box.map(Number) as [number, number, number, number];
  // Measured from the middle in degrees: a box round the whole earth has no near way round.
  const metre = toMetres(at, { lat: at.lat - 1, lon: at.lon + 1 });
  // One that ends west of where it begins goes across the 180th meridian.
  const wide = east >= west ? east - west : east - west + 360;
  return (north - south) * metre.z > LARGEST || wide * metre.x > LARGEST;
}

function read(item: unknown): Found[] {
  if (typeof item !== 'object' || item === null) return [];
  const { display_name: name, lat, lon, boundingbox } = item as Record<string, unknown>;
  const at = { lat: Number.parseFloat(String(lat)), lon: Number.parseFloat(String(lon)) };
  if (typeof name !== 'string' || !Number.isFinite(at.lat) || !Number.isFinite(at.lon)) return [];
  return [{ name, ...at, tooLarge: isRegion(boundingbox, at) }];
}

/** Looks a place up by name, once for each time the player asks. `now` is in milliseconds. */
export async function searchPlaces(query: string, fetcher: Fetcher, now: number): Promise<Result<Found[], SearchProblem>> {
  const words = query.trim();
  if (words === '') return err('empty');
  if (now - last < APART_MS) return err('busy');
  last = now;
  let answer: Awaited<ReturnType<Fetcher>>;
  try {
    answer = await fetcher(SERVICE + encodeURIComponent(words));
  } catch {
    return err('offline');
  }
  if (answer.status === 429) return err('busy');
  if (answer.status !== 200) return err('failed');
  let list: unknown;
  try {
    list = JSON.parse(new TextDecoder().decode(answer.bytes));
  } catch {
    return err('failed');
  }
  if (!Array.isArray(list)) return err('failed');
  const found = list.flatMap(read);
  return found.length > 0 ? ok(found) : err('empty');
}
