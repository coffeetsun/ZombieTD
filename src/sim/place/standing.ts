import type { StructureKind } from '../../content/mapped.ts';
import { isMonument, NO_BUILDING } from '../../content/overtureKinds.ts';
import { area, contains } from '../../core/poly.ts';
import type { Draft } from './draft.ts';
import { createNear } from './near.ts';
import type { Ground, Street, Structure } from './shape.ts';

/**
 * What the map calls a building and is none: the deck of a footbridge, the roof over a platform, a tank, and what a
 * machine that looks at pictures from the air took for one. Whatever somebody lives, works or sells in stays.
 */

/** Why an outline is no building. `drawn` is there already, as the bridge or the viaduct that it is a part of. */
export type Verdict = { cls: StructureKind; base: number; height: number } | 'drawn' | null;

/** How high the first deck over the ground lies, and each over it, in metres: `DECK` in `src/sim/city/bridges.ts`. */
const DECK = 5;
/** Room over somebody's head under a roof on posts, and how thick that is. */
const [HEAD, THICK] = [3.1, 0.3];
/** Lower than this, in metres, nobody could stand in it. */
export const TOO_LOW = 1.9;
/** Shares of an outline that must lie on something for it to be a part of that. */
const [ON_BRIDGE, ALONG_MAPPED, ALONG_SEEN, ON_ROAD, ON_RAILS, ON_PLATFORM] = [0.7, 0.55, 0.3, 0.5, 0.3, 0.5];
/** A strip no wider than this, in metres, and so many times as long, is a way with a roof: of one that people drew it must be narrower, because houses may be that narrow. */
const [STRIP_SEEN, STRIP_DRAWN, LONGER] = [3.7, 2.2, 3.2];
/** Square metres below which what only a machine saw is a car, a shadow or a box, what anybody drew is a slip, and what is lower than somebody is no house of which the machine got the height wrong. */
const [SPECK, SLIP, LOW_BOX] = [7, 2, 40];
/** Metres from which a thing that has nobody in it is a mast in a park. The thicker it is, the higher it must be for its width: up to so many square metres so many times. A block of flats on a lawn is neither. */
const MAST = 12;
const THICKEST = 240;
const SLENDER: readonly (readonly [size: number, times: number])[] = [[110, 1.5], [THICKEST, 2.5]];
/** So many times as high as wide it is one even with a shop in it: the map's points stand a little beside where they belong. */
const TRUNK = 4;
/** The same for what is a monument by its name, how low one may be, and from when on not even a shop in it makes it a building. */
const [MONUMENT, MONUMENT_AREA, MONUMENT_LOW, NEEDLE] = [1.15, 1300, 6, 3];
/** Nothing as high as this, in metres, is a roof on posts or a piece of a bridge. */
const HIGH = 16;
/** From so many square metres on, so much of an outline must lie on a bridge or on rails for it to belong to them: a large building may reach under one. */
const [LARGE, MOST_OF_IT] = [400, 0.6];
/** In a road stand lorries and signs: up to so many square metres and metres. */
const [LORRY, LORRY_HIGH] = [300, 8];
/** What people drew under a bridge and is wider than this, in metres, is a building under it. */
const DECK_WIDE = 8;
/** With this share of it under one it is no higher than the bridge. */
const UNDER = 0.25;
/** Metres from the middle of a track to the side of what carries it. */
const TRACK = 2.7;
/** Homes on wheels are as narrow as covered ways, but stand in rows: how wide and how long, how many others there are, and how near. */
const [WHEELS_WIDE, WHEELS_LONG, IN_ROW, ROW] = [[2.9, 5.6], [8, 27], 3, 45] as const;

/** What the rules look at, laid out by squares. */
export interface Lay {
  /** Whether a spot lies on the band of a way: `grow` metres are added to its sides. */
  onWay(x: number, z: number, which: 'bridge' | 'road' | 'rail'): boolean;
  onArea(x: number, z: number, which: 'bridge' | 'platform' | 'park'): boolean;
  /** Whether it is one of several homes on wheels. */
  inRow(d: Draft): boolean;
}

const CELL = 24;
const key = (x: number, z: number): number => (Math.floor(x / CELL) + 4096) * 8192 + Math.floor(z / CELL) + 4096;

/** Whether an outline that a machine saw has the size of a home on wheels. */
function onWheels(d: Draft): boolean {
  const { wide, long } = stripOf(d.pieces[0]?.[0] ?? []);
  return d.byMachine === true && d.name === null && wide >= WHEELS_WIDE[0] && wide <= WHEELS_WIDE[1] && long >= Math.max(WHEELS_LONG[0], wide * 2) && long <= WHEELS_LONG[1];
}

export function layOf(streets: readonly Street[], ground: readonly Ground[], bridges: readonly number[][][], drafts: readonly Draft[]): Lay {
  type Band = { which: 'bridge' | 'road' | 'rail'; ax: number; az: number; bx: number; bz: number; half: number };
  const bands = new Map<number, Band[]>();
  const over = (x0: number, z0: number, x1: number, z1: number, each: (k: number) => void): void => {
    for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++) for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) each((x + 4096) * 8192 + z + 4096);
  };
  for (const s of streets) {
    if (s.level === 'tunnel') continue;
    const isPath = s.cls === 'footpath' || s.cls === 'steps';
    const which = s.level === 'bridge' ? 'bridge' : s.cls === 'rail' ? 'rail' : 'road';
    if (which === 'road' && (isPath || s.cls === 'lane')) continue;
    // Who drew a way and who drew the outline over it are never quite of one mind.
    const half = s.cls === 'rail' ? TRACK : s.width / 2 + (which === 'bridge' ? 1 : -0.5);
    for (let i = 0; i + 3 < s.pts.length; i += 2) {
      const [ax, az, bx, bz] = [s.pts[i], s.pts[i + 1], s.pts[i + 2], s.pts[i + 3]] as [number, number, number, number];
      const band: Band = { which, ax, az, bx, bz, half };
      over(Math.min(ax, bx) - half, Math.min(az, bz) - half, Math.max(ax, bx) + half, Math.max(az, bz) + half, (k) => {
        const list = bands.get(k);
        if (list) list.push(band);
        else bands.set(k, [band]);
      });
    }
  }
  const under = ({ ax, az, bx, bz, half }: Band, x: number, z: number): boolean => {
    const [dx, dz] = [bx - ax, bz - az];
    const long = dx * dx + dz * dz;
    const t = long === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / long));
    return Math.hypot(ax + dx * t - x, az + dz * t - z) <= half;
  };
  const areas = { bridge: bridges, platform: ground.filter((g) => g.use === 'platform').map((g) => g.rings), park: ground.filter((g) => g.use === 'park' || g.use === 'garden').map((g) => g.rings) };
  const homes = createNear<Draft>(ROW);
  for (const d of drafts) if (onWheels(d)) homes.add(d, d.x, d.z);
  return {
    onWay: (x, z, which) => (bands.get(key(x, z)) ?? []).some((b) => b.which === which && under(b, x, z)),
    onArea: (x, z, which) => areas[which].some((rings) => contains(rings, x, z)),
    inRow: (d) => onWheels(d) && homes.within(d.x, d.z, ROW).length > IN_ROW,
  };
}

/** Spots spread over an outline. */
export function spotsIn(rings: readonly number[][], most = 12): [number, number][] {
  const outer = rings[0] ?? [];
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < outer.length; i += 2) [x0, z0, x1, z1] = [Math.min(x0, outer[i] as number), Math.min(z0, outer[i + 1] as number), Math.max(x1, outer[i] as number), Math.max(z1, outer[i + 1] as number)];
  const out: [number, number][] = [];
  for (let i = 0; i < most; i++) for (let j = 0; j < most; j++) {
    const [x, z] = [x0 + ((i + 0.5) / most) * (x1 - x0), z0 + ((j + 0.5) / most) * (z1 - z0)];
    if (contains(rings, x, z)) out.push([x, z]);
  }
  return out;
}

/** How wide and how long an outline is, as if it were a straight strip of the same size and girth. */
export function stripOf(ring: readonly number[]): { wide: number; long: number } {
  let girth = 0;
  for (let i = 0; i < ring.length; i += 2) {
    const k = (i + 2) % ring.length;
    girth += Math.hypot((ring[k] as number) - (ring[i] as number), (ring[k + 1] as number) - (ring[i + 1] as number));
  }
  const [half, size] = [girth / 2, Math.abs(area(ring))];
  const wide = (half - Math.sqrt(Math.max(0, half * half - 4 * size))) / 2;
  return { wide, long: half - wide };
}

const share = (spots: readonly [number, number][], test: (x: number, z: number) => boolean): number => (spots.length === 0 ? 0 : spots.filter(([x, z]) => test(x, z)).length / spots.length);

/** What an outline is, if it is no building. A place is never made again, so whatever may be a building stays one. */
export function verdictOf(d: Draft, lay: Lay): Verdict {
  const word = NO_BUILDING.get(d.cls ?? '');
  const own = d.pieces[0] ?? [];
  const lived = d.shops.length > 0 || (d.realFloors ?? 0) >= 2;
  const high = d.realHeight;
  const side = Math.sqrt(d.area);
  const isLow = (high ?? 0) < HIGH;
  if (d.area < SLIP) return 'drawn';
  const spots = spotsIn(own);
  const onDeck = share(spots, (x, z) => lay.onWay(x, z, 'bridge'));
  /** A roof on posts: over the ground, or over the way that is under it. */
  const canopy = (): Verdict => {
    const floor = onDeck > 0.25 ? DECK : 0;
    const top = Math.max(floor + HEAD, high !== undefined && high > floor + 2.2 ? high : floor + HEAD + Math.min(3, side * 0.06));
    return { cls: 'canopy', base: top - THICK, height: top };
  };
  /** How many times as high as wide it is, for what is a monument by its name. */
  const stands = d.cls === undefined && d.subtype === undefined && isMonument(d.name) && (d.realFloors ?? 0) < 2 && d.area < MONUMENT_AREA ? (high ?? (d.area < 40 ? 9 : 0)) / side : 0;
  // Nothing so thin has more in it than a shop for tickets.
  if (stands >= NEEDLE) return { cls: 'tower', base: 0, height: high ?? 9 };
  const mast = (times: number): boolean => high !== undefined && high >= MAST && high > side * times && share(spots, (x, z) => lay.onArea(x, z, 'park')) > 0.5;
  const isPlain = d.cls === undefined && d.subtype === undefined && d.name === null && (d.realFloors ?? 0) < 2;
  if (isPlain && d.area < THICKEST && mast(TRUNK)) return { cls: 'mast', base: 0, height: high as number };
  // Whatever has people in it is a building, whichever word the map has for it.
  if (lived) return null;
  if (word === 'tank') return { cls: 'tank', base: 0, height: high ?? Math.max(4, Math.min(12, side * 0.9)) };
  if (word === 'canopy') return canopy();
  if (word === 'deck') return onDeck > ALONG_SEEN ? 'drawn' : { cls: 'deck', base: DECK - 0.6, height: DECK };
  // And so is whatever somebody has given a kind or a name of its own, but for the deck of a bridge.
  if (d.cls !== undefined || d.subtype !== undefined) return null;
  if (stands >= MONUMENT && (high ?? 9) >= MONUMENT_LOW) return { cls: 'tower', base: 0, height: high ?? 9 };
  if (isLow && share(spots, (x, z) => lay.onArea(x, z, 'bridge')) >= ON_BRIDGE) return d.byMachine ? 'drawn' : { cls: 'deck', base: DECK - 0.6, height: DECK };
  if (d.name !== null) return null;
  if (d.thin !== undefined && !d.byMachine) return { cls: 'plinth', base: 0, height: d.thin };
  /** How much of it must lie on what it is said to be a part of. */
  const enough = (least: number): number => (d.area > LARGE ? Math.max(least, MOST_OF_IT) : least);
  const onRails = share(spots, (x, z) => lay.onWay(x, z, 'rail'));
  if (d.byMachine) {
    if (d.area < SPECK || (d.thin !== undefined && d.area < LOW_BOX)) return 'drawn';
    if (isLow && onDeck >= enough(ALONG_SEEN)) return 'drawn';
    if (d.area < LORRY && (high ?? 0) < LORRY_HIGH && share(spots, (x, z) => lay.onWay(x, z, 'road')) >= ON_ROAD) return 'drawn';
    if (isLow && onRails >= enough(ON_RAILS)) return d.area > LARGE ? canopy() : 'drawn';
  } else {
    if (onDeck >= ALONG_MAPPED && (high ?? 0) < DECK + 4 && stripOf(own[0] ?? []).wide <= DECK_WIDE) return 'drawn';
    if (isLow && onRails >= enough(ON_RAILS)) return canopy();
  }
  if (isLow && share(spots, (x, z) => lay.onArea(x, z, 'platform')) >= ON_PLATFORM) return canopy();
  const { wide, long } = stripOf(own[0] ?? []);
  if (wide <= (d.byMachine ? STRIP_SEEN : STRIP_DRAWN) && long >= wide * LONGER && (high ?? 0) < 6 && d.realFloors === undefined && d.pieces.length === 1 && !lay.inRow(d)) return canopy();
  if (SLENDER.some(([size, times]) => d.area < size && mast(times))) return { cls: 'mast', base: 0, height: high as number };
  return null;
}

/** A part of a building that is thinner than this, and so much higher than its foot, is a mast on it or the rim of a wheel. Metres. */
const [BLADE, BLADE_HIGH] = [3.5, 40];
/** Metres that a part may begin over what carries it. */
const GAP = 2;

/** A building without those of its parts that hang in the air or are only a mast. */
export function withoutBlades(d: Draft): Draft {
  const base = (p: Draft['parts'][number]): number => p.base;
  const top = (p: Draft['parts'][number]): number => p.height ?? d.ownHeight ?? 0;
  const parts = d.parts.filter((p) => {
    if (base(p) <= 0) return true;
    if (top(p) - base(p) > BLADE_HIGH && stripOf(p.rings[0] ?? []).wide < BLADE) return false;
    // A building with its own outline under all of it carries everything.
    return spotsIn(p.rings, 6).some(([x, z]) => d.parts.some((o) => o !== p && base(o) < base(p) && top(o) >= base(p) - GAP && contains(o.rings, x, z))) || (d.ownHeight ?? 0) >= base(p) - GAP || top(p) - base(p) < BLADE_HIGH;
  });
  if (parts.length === d.parts.length) return d;
  const heights = [d.ownHeight, ...parts.map((p) => p.height)].filter((h) => h !== undefined);
  return { ...d, parts, realHeight: heights.length > 0 ? Math.max(...heights) : undefined };
}

/** Metres of a floor, about. */
const STOREY = 2.6;

/** A building of which the map knows the floors only by its parts: as many as the highest of them has. What stands around a tower is as high as the outline's own floors. */
export function knownByParts(d: Draft): Draft {
  if (d.ownHeight !== undefined || d.parts.length === 0) return d;
  const most = Math.max(0, ...d.parts.map((p) => p.floors ?? 0));
  const low = { ...d, bodyFloors: d.realFloors };
  if (most <= (d.realFloors ?? 0) || (d.realHeight ?? 0) >= most * STOREY) return low;
  // The highest part is as high as the building.
  return { ...low, realFloors: most, realHeight: undefined, parts: d.parts.map((p) => (p.floors === most ? { ...p, height: undefined, floors: undefined } : p)) };
}

/** Drafts that are buildings, and what the others are. */
export function sortOut(drafts: readonly Draft[], verdicts: ReadonlyMap<Draft, Verdict>, lay: Lay): { buildings: Draft[]; structures: Structure[]; gone: { draft: Draft; verdict: Exclude<Verdict, null> }[] } {
  const out: ReturnType<typeof sortOut> = { buildings: [], structures: [], gone: [] };
  for (const draft of drafts) {
    const verdict = verdicts.get(draft) ?? null;
    if (verdict === null) {
      // A house of which the map says that nobody could stand in it: of that height nothing is known.
      if (draft.thin !== undefined) draft.thin = draft.ownHeight = draft.realHeight = undefined;
      if (draft.realHeight === undefined && draft.realFloors === undefined && share(spotsIn(draft.pieces[0] ?? []), (x, z) => lay.onWay(x, z, 'bridge')) >= UNDER) draft.low = true;
      out.buildings.push(draft);
      continue;
    }
    out.gone.push({ draft, verdict });
    if (verdict !== 'drawn') for (const rings of draft.pieces) out.structures.push({ ...verdict, rings });
  }
  return out;
}
