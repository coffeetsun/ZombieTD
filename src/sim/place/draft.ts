import type { Kind } from '../../content/kinds.ts';
import type { PlaceFacts } from '../../content/overtureKinds.ts';
import type { Sort } from '../../content/sorts.ts';
import type { Building } from './shape.ts';

/** Metres around a building that count as its neighbourhood. */
export const NEIGHBOURHOOD = 150;
/** Fewer known neighbours than this say nothing. */
export const ENOUGH_NEIGHBOURS = 3;

/** A building while it is being made: what the map said, and what has been settled so far. */
export interface Draft {
  id: string;
  name: string | null;
  subtype: string | undefined;
  cls: string | undefined;
  /** What stands on the ground, largest first. More than one when the outline is in pieces. */
  pieces: number[][][];
  parts: { rings: number[][]; base: number; height: number | undefined; floors: number | undefined }[];
  /** Footprint in square metres, holes left out. */
  area: number;
  x: number;
  z: number;
  /** From the map, for the building itself. */
  ownHeight: number | undefined;
  /** From the map, its parts counted too. */
  realHeight: number | undefined;
  realFloors: number | undefined;
  /** Floors that the map gives the outline itself, whatever its parts have. */
  bodyFloors?: number | undefined;
  /** The shops and services inside. */
  shops: { index: number; facts: PlaceFacts; sort: Sort | null }[];
  kind: Kind | null;
  kindFrom: Building['kindFrom'];
  /** What a guess says that it really is. */
  sort?: Sort;
  /** It stands in a park and has one floor. */
  low?: boolean;
  /** Nobody has said that it is a building: a machine found the outline on a picture from the air. */
  byMachine?: boolean;
  /** The map says that it is lower than anybody. In metres. */
  thin?: number | undefined;
  roof?: Building['roof'];
  /** Floors below ground, from the map. */
  below?: number | undefined;
}
