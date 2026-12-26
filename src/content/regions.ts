/** Parts of the world that build in their own way. Coarse on purpose: a border town may be taken for its neighbour's. */
export const REGIONS = ['singapore', 'malaysia', 'hongkong', 'taiwan', 'china', 'korea', 'japan', 'southeast-asia', 'south-asia', 'middle-east', 'africa', 'europe', 'north-america', 'latin-america', 'oceania', 'elsewhere'] as const;
export type Region = (typeof REGIONS)[number];

type Box = readonly [south: number, west: number, north: number, east: number];

/** The first box that a place is in says where it is, so the small ones come before the large ones around them. */
const BOXES: readonly (readonly [Region, ...Box[]])[] = [
  ['singapore', [1.15, 103.6, 1.38, 104.1], [1.38, 103.69, 1.452, 104.1], [1.452, 103.79, 1.472, 103.87]],
  ['malaysia', [1.2, 99.6, 6.5, 104.6], [0.9, 109.5, 7.4, 119.3]],
  ['hongkong', [22.1, 113.52, 22.22, 113.6], [22.13, 113.82, 22.51, 114.5]],
  ['taiwan', [21.8, 119.9, 25.4, 122.1]],
  ['korea', [33, 124.5, 38.7, 129.6]],
  ['japan', [30.9, 129.3, 45.6, 146], [24, 122.9, 30.9, 131.5]],
  ['southeast-asia', [-11, 92, 18, 141], [18, 92, 23.4, 107.9], [18, 119, 21, 127]],
  ['south-asia', [5, 63, 27.9, 92], [27.9, 63, 35.5, 80.5]],
  ['china', [18, 73.5, 42.5, 135], [42.5, 80, 53.6, 135]],
  ['middle-east', [12, 34, 42, 63], [36, 26.9, 41.6, 45], [22, 25, 31.7, 34]],
  ['africa', [-35.5, -18.5, 35.95, 52], [35.9, -2, 37.4, 11.2]],
  ['europe', [35, -25, 72, 60]],
  ['latin-america', [-56, -118, 24.4, -34], [24.4, -115.5, 28.5, -99.2]],
  ['north-america', [24.4, -170, 84, -52]],
  ['oceania', [-48, 110, -10, 180]],
];
/** Looked at before those, because they lie in the box of a neighbour: Ethiopia in Arabia's, Hawaii in Latin America's. */
const FIRST: readonly (readonly [Region, ...Box[]])[] = [['africa', [-35.5, -18.5, 15, 43.2]], ['north-america', [18, -161, 23, -154]]];

export function regionOf({ lat, lon }: { lat: number; lon: number }): Region {
  for (const [region, ...boxes] of [...FIRST, ...BOXES]) if (boxes.some(([s, w, n, e]) => lat >= s && lat <= n && lon >= w && lon <= e)) return region;
  return 'elsewhere';
}

/** Where cars keep to the left. As coarse as the rest: Britain and Ireland, the south and east of Africa, and the lands from Pakistan to New Zealand that do, with Thailand and Indonesia. */
const LEFT_REGIONS: ReadonlySet<Region> = new Set<Region>(['singapore', 'malaysia', 'hongkong', 'japan', 'south-asia', 'oceania']);
const LEFT_BOXES: readonly Box[] = [[49.8, -10.8, 60.9, 1.8], [-35.5, 11.5, -8, 41], [-8, 29.3, 4.2, 42], [5.6, 97.3, 20.5, 102.1], [-11, 95, 0.9, 141]];
export const drivesLeft = (at: { lat: number; lon: number }): boolean => LEFT_REGIONS.has(regionOf(at)) || LEFT_BOXES.some(([s, w, n, e]) => at.lat >= s && at.lat <= n && at.lon >= w && at.lon <= e);
