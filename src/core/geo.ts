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

/** Metres from the centre: x east, z south. Good to a few centimetres over a neighbourhood. */
export function toMetres(centre: LatLon, p: LatLon): { x: number; z: number } {
  let lon = p.lon - centre.lon;
  if (lon > 180) lon -= 360;
  if (lon < -180) lon += 360;
  return { x: lon * DEGREE * Math.cos(rad(centre.lat)), z: (centre.lat - p.lat) * DEGREE };
}

export function toLatLon(centre: LatLon, x: number, z: number): LatLon {
  const lon = centre.lon + x / (DEGREE * Math.cos(rad(centre.lat)));
  return { lat: centre.lat - z / DEGREE, lon: lon > 180 ? lon - 360 : lon < -180 ? lon + 360 : lon };
}

/** Every map tile that the square around the circle touches. */
export function tilesCovering(centre: LatLon, radius: number, zoom: number): TileAt[] {
  const n = 2 ** zoom;
  const column = (lon: number): number => Math.floor(((lon + 180) / 360) * n);
  const row = (lat: number): number => {
    const y = ((1 - Math.asinh(Math.tan(rad(Math.min(TOP, Math.max(-TOP, lat))))) / Math.PI) / 2) * n;
    return Math.min(n - 1, Math.max(0, Math.floor(y)));
  };
  const dLat = radius / DEGREE;
  const dLon = dLat / Math.cos(rad(centre.lat));
  const tiles: TileAt[] = [];
  for (let x = column(centre.lon - dLon); x <= column(centre.lon + dLon); x++) {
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
