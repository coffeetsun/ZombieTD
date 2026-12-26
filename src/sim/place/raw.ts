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
    /** The outline was found by a machine on a picture from the air, and nobody has said that it is a building. */
    byMachine?: boolean | undefined;
    /** Which of the things over each other it is: 1 and up lie over what is on the ground. Left out where the map says nothing. */
    tier?: number | undefined;
    /** The kind of roof, and floors below the ground. */
    roof?: string | undefined;
    below?: number | undefined;
  }[];
  roads: {
    pts: [number, number][];
    cls: string;
    subtype?: string | undefined;
    width?: number | undefined;
    level: 'ground' | 'bridge' | 'tunnel' | 'unknown';
    /** As of buildings. */
    tier?: number | undefined;
    /** What a small road or a path is for, in the map's words: `parking_aisle`, `driveway`, `link`, `sidewalk`. */
    use?: string | undefined;
    /** Cars go only along its line, or only against it. */
    oneWay?: 1 | -1 | undefined;
    /** A railway whose tracks are gone. */
    bare?: boolean | undefined;
  }[];
  /** Water, land use, piers, and what the map calls infrastructure where it is an area: car parks, platforms, bridges. */
  areas: {
    rings: [number, number][][];
    cls: string;
    /** What the map says of it besides: which kind of car park, or the game that is played on a pitch. */
    kind?: string | undefined;
    tier?: number | undefined;
  }[];
  points: {
    lon: number;
    lat: number;
    cls: 'tree' | 'place';
    category?: string | undefined;
    name?: string | undefined;
    confidence?: number | undefined;
  }[];
  /** Small things that stand somewhere, in the map's words: benches, bus stops, ways into car parks. Older recordings have none. */
  things?: { lon: number; lat: number; cls: string; kind?: string | undefined }[];
  /** Fences, walls and hedges. */
  barriers?: { pts: [number, number][]; cls: string }[];
}
