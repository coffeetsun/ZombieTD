export interface LatLon {
  lat: number;
  lon: number;
}

export interface TileAt {
  z: number;
  x: number;
  y: number;
}

/** Metres in a degree at the equator, on the round earth that web maps use. */
const DEGREE = (6378137 * Math.PI) / 180;
const rad = (degrees: number): number => (degrees * Math.PI) / 180;
/** Web maps stop here, short of the poles. */
const TOP = 85.05112877980659;

const onMap = (lat: number): number => Math.min(TOP, Math.max(-TOP, lat));
/** The same meridian, named from -180 to 180. */
const wrapped = (lon: number): number => (lon >= -180 && lon <= 180 ? lon : ((((lon + 180) % 360) + 360) % 360) - 180);
/** How much shorter a degree of longitude is there than at the equator. Never nothing: maps end before the poles. */
const narrowing = (lat: number): number => Math.cos(rad(onMap(lat)));

/** Metres from the centre: x east, z south. Good to a few centimetres over a neighbourhood. */
export function toMetres(centre: LatLon, p: LatLon): { x: number; z: number } {
  return { x: wrapped(p.lon - centre.lon) * DEGREE * narrowing(centre.lat), z: (centre.lat - p.lat) * DEGREE };
}

/** The other way round, and always a spot that maps have. */
export const toLatLon = (centre: LatLon, x: number, z: number): LatLon => ({ lat: onMap(centre.lat - z / DEGREE), lon: wrapped(centre.lon + x / (DEGREE * narrowing(centre.lat))) });

/** Every map tile that the square around the circle touches, each of them once. */
export function tilesCovering(centre: LatLon, radius: number, zoom: number): TileAt[] {
  const n = 2 ** zoom;
  const column = (lon: number): number => Math.floor(((lon + 180) / 360) * n);
  const row = (lat: number): number => {
    const y = ((1 - Math.asinh(Math.tan(rad(onMap(lat)))) / Math.PI) / 2) * n;
    return Math.min(n - 1, Math.max(0, Math.floor(y)));
  };
  const dLat = radius / DEGREE;
  const dLon = Math.min(180, dLat / narrowing(centre.lat));
  const west = column(centre.lon - dLon);
  // Round the whole world the last column would be the first again.
  const east = Math.min(column(centre.lon + dLon), west + n - 1);
  const tiles: TileAt[] = [];
  for (let x = west; x <= east; x++) {
    for (let y = row(centre.lat + dLat); y <= row(centre.lat - dLat); y++) tiles.push({ z: zoom, x: ((x % n) + n) % n, y });
  }
  return tiles;
}

/** Where a point inside a tile lies on the earth. */
export function tileToLatLon(z: number, x: number, y: number, px: number, py: number, extent: number): LatLon {
  const n = 2 ** z;
  const lat = Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + py / extent)) / n)));
  return { lat: (lat * 180) / Math.PI, lon: ((x + px / extent) / n) * 360 - 180 };
}
