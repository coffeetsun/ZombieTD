/**
 * What a map source hands over: loose features in longitude and latitude, before any rule of the game.
 * Lines and rings are lists of [longitude, latitude].
 */
export interface RawFeatures {
  release: string;
  buildings: {
    id: string;
    /** The outline, then its holes. A building in several pieces comes several times with one id. */
    rings: [number, number][][];
    /** Both heights are above ground. */
    height?: number | undefined;
    minHeight?: number | undefined;
    floors?: number | undefined;
    subtype?: string | undefined;
    cls?: string | undefined;
    name?: string | undefined;
    /** The id of the building this is a part of. */
    partOf?: string | undefined;
    /** Only the piece that lies in one map tile. */
    cutByTile: boolean;
  }[];
  roads: {
    pts: [number, number][];
    cls: string;
    subtype?: string | undefined;
    width?: number | undefined;
    level: 'ground' | 'bridge' | 'tunnel' | 'unknown';
  }[];
  /** Water, land use, piers. */
  areas: { rings: [number, number][][]; cls: string }[];
  points: {
    lon: number;
    lat: number;
    cls: 'tree' | 'place';
    category?: string | undefined;
    name?: string | undefined;
    confidence?: number | undefined;
  }[];
}
