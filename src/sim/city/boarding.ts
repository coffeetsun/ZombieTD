import { contains, distanceToRing } from '../../core/poly.ts';
import type { Steps } from '../../core/steps.ts';
import type { PlaceFile } from '../place/shape.ts';
import { aroundOf } from './around.ts';
import { chartOf } from './chart.ts';
import { JOIN } from './levels.ts';
import { acrossAt, type Cut, type Platform, platformsIn, shortened, STANDS_FROM } from './platforms.ts';
import { nearestOn, runsOf } from './runs.ts';
import { fill, indexAt, type WalkMap, write } from './walk.ts';
import { type Well, wellsOf } from './wells.ts';

/**
 * How one gets onto the platforms of a place from the street, and what of them can be walked on. Platforms are part of
 * the walk map's upper level, as bridges are. A platform over the hall of its station is reached by stairs out of the
 * hall (`wells.ts`). One that stands free has stairs down to the ground below it or beside it, and one that lies low
 * slopes down at its ends, with planks over the rails. Which of these can really be come to is asked of the walk map of
 * the ground, once for a place, and whoever draws them asks here.
 */

/** Stairs in the open: from a foot on the ground up to the height of the platform. */
export interface OpenStair {
  platform: number;
  /** The foot, one metre up along it seen from above, and how long and wide it is. */
  x: number;
  z: number;
  dx: number;
  dz: number;
  long: number;
  wide: number;
  high: number;
  /** Whether it goes down through the platform, or beside it. */
  through: boolean;
}

/** Planks over rails, from one side to the other. */
export interface Planks {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  wide: number;
}

export interface Boarding {
  /** Those that can be come to. Some are shorter than their tracks would let them, so that their end can. */
  platforms: Platform[];
  /** For each cut of each platform how high its surface is there, over the ground: at the ends of some it comes down. */
  tops: number[][];
  wells: readonly Well[];
  stairs: OpenStair[];
  planks: Planks[];
  /** How many ways lead onto each platform. */
  ways: number[];
}
const NOTHING: Boarding = { platforms: [], tops: [], wells: [], stairs: [], planks: [], ways: [] };

/** How steep a platform's end comes down, and stairs in the open go up. */
const [SLOPE, STAIR] = [0.1, 0.62];
/** An end comes down when its surface is no higher than this, in metres. */
const LOW = 2.2;
/** Rails lower than this can be crossed on planks, in metres, and planks are so wide and at most so long. */
const [CROSSED, PLANK, LONGEST] = [0.45, 2.6, 46];
/** Metres of a platform that stay when its end is taken back. */
const KEPT = 60;
/** Metres that stairs in the open are wide: where there is room, and where there is little. And what stays free beside them. */
const [WIDTHS, BESIDE] = [[2.4, 1.7], 1.15];
/** Metres of ground before the foot of a stair, and between two ways onto one platform. */
const [BEFORE, APART] = [1.4, 18];
/** How many ways a platform has, where there is room for them. */
const ENOUGH = 2;
/** Centimetres that somebody needs around them. */
const PERSON = 32;

const known = new WeakMap<PlaceFile, Boarding>();
/** What `boardSteps` found out. Whoever asks before a walk map was made gets nothing. */
export const boardingOf = (place: PlaceFile): Boarding => known.get(place) ?? NOTHING;

/** Finds the ways onto all platforms and puts them on the walk map, which is finished but for this. */
export function* boardSteps(map: WalkMap, place: PlaceFile): Steps<void> {
  if (place.formatVersion < 4) return;
  const platforms = platformsIn(place);
  if (platforms.length === 0) return void known.set(place, NOTHING);
  yield STOP;
  const had = known.get(place);
  const found = had ?? { platforms: [...platforms], tops: platforms.map((p) => p.cuts.map((c) => c.y + p.up)), wells: wellsOf(place), stairs: [], planks: [], ways: platforms.map(() => 0) };
  yield STOP;
  if (!had) {
    const finder = new Finder(map, place, found);
    for (const p of platforms) {
      finder.waysTo(p);
      yield STOP;
    }
    known.set(place, reachable(found));
  }
  yield* lay(map, boardingOf(place));
}
const STOP = { done: 0, total: 1 };

/** Without the platforms that nobody can come to: no train stops there, and none is drawn. */
function reachable(b: Boarding): Boarding {
  const ids = b.platforms.filter((p) => (b.ways[p.id] as number) > 0).map((p) => p.id);
  const now = (id: number): number => ids.indexOf(id);
  return {
    platforms: ids.map((id, i) => ({ ...(b.platforms[id] as Platform), id: i, edges: (b.platforms[id] as Platform).edges.map((e) => ({ ...e, platform: i })) })),
    tops: ids.map((id) => b.tops[id] as number[]),
    wells: b.wells.map((w) => ({ ...w, platform: now(w.platform) })),
    stairs: b.stairs.map((s) => ({ ...s, platform: now(s.platform) })),
    planks: b.planks,
    ways: ids.map((id) => b.ways[id] as number),
  };
}

/** Squares of a piece of ground that is no yard. */
const ROOMY = 16_000;

class Finder {
  private readonly map: WalkMap;
  private readonly out: Boarding;
  private readonly place: PlaceFile;
  private readonly regions = new Set<number>();
  private readonly chart: ReturnType<typeof chartOf>;

  constructor(map: WalkMap, place: PlaceFile, out: Boarding) {
    [this.map, this.place, this.out] = [map, place, out];
    this.chart = chartOf(map);
    this.regions.add(this.chart.largest);
    this.chart.size.forEach((size, region) => size >= ROOMY && this.regions.add(region));
  }

  waysTo(p: Platform): void {
    const { out } = this;
    this.asked = p;
    const at: number[] = [];
    const count = (s: number): void => {
      out.ways[p.id] = (out.ways[p.id] as number) + 1;
      at.push(s);
    };
    for (const w of out.wells) if (w.platform === p.id) count(w.at);
    const isApart = (s: number, by = APART): boolean => at.every((o) => Math.abs(o - s) > by);
    const now = (): Platform => out.platforms[p.id] as Platform;
    for (const end of [0, 1] as const) if (at.length < ENOUGH && this.endComesDown(now(), end)) count((now().cuts.at(end === 0 ? 0 : -1) as Cut).s);
    const spots = this.stairsFor(now());
    for (const o of spots) {
      if (at.length >= ENOUGH) break;
      if (!isApart(o.s) || out.stairs.some((q) => Math.hypot(q.x - o.stair.x, q.z - o.stair.z) < 3) || !this.isGood(o.stair)) continue;
      out.stairs.push(o.stair);
      count(o.s);
    }
  }

  /** Whether somebody who stands here gets to the streets. */
  private isOut(x: number, z: number): boolean {
    const i = indexAt(this.map, x, z);
    return i >= 0 && (this.map.clear[i] as number) >= PERSON && this.regions.has(this.chart.regionAt(i, 0));
  }

  /** Lets an end slope down to the ground, when from there one gets away: at once, or over rails. */
  private endComesDown(p: Platform, end: 0 | 1): boolean {
    const tops = this.out.tops[p.id] as number[];
    const [k0, way] = end === 0 ? [0, 1] : [p.cuts.length - 1, -1];
    // Where one cannot get away from its end the platform ends earlier, as long as a train still fits beside it.
    for (let k = k0; Math.abs((p.cuts[k] as Cut).s - (p.cuts[k0] as Cut).s) <= Math.max(0, p.long - KEPT); k += way) {
      const cut = p.cuts[k] as Cut;
      const top = tops[k] as number;
      if (top > LOW || top / SLOPE > p.long * 0.4) return false;
      const middle = acrossAt(cut, p.side, (cut.near + cut.far) / 2);
      const foot = { x: middle[0] - cut.dx * way * 1.6, z: middle[1] - cut.dz * way * 1.6 };
      const planks = this.leads(foot, cut);
      if (!planks) continue;
      this.out.planks.push(...planks);
      const [from, to] = end === 0 ? [k, p.cuts.length] : [0, k + 1];
      this.out.tops[p.id] = tops.slice(from, to).map((t, i) => Math.min(t, Math.abs((p.cuts[from + i] as Cut).s - cut.s) * SLOPE));
      if (k !== k0) this.out.platforms[p.id] = shortened(p, from, to, runsOf(this.place));
      return true;
    }
    return false;
  }

  /** The planks that are needed from a spot between rails to where one gets away. None when one is there already, and null when there is no way. */
  private leads(foot: { x: number; z: number }, cut: Pick<Cut, 'dx' | 'dz'>): Planks[] | null {
    if (this.isOut(foot.x, foot.z)) return [];
    let best: Planks | null = null;
    let least = LONGEST;
    for (const side of [1, -1] as const) {
      for (const slant of [0, 0.5, -0.5]) {
        const [wx, wz] = [cut.dz * side + cut.dx * slant, -cut.dx * side + cut.dz * slant];
        const long = Math.hypot(wx, wz);
        for (let t = 0.5; t < least; t += 0.5) {
          const [x, z] = [foot.x + (wx / long) * t, foot.z + (wz / long) * t];
          if (this.isOut(x, z)) {
            best = { ax: foot.x, az: foot.z, bx: x, bz: z, wide: PLANK };
            least = t;
            break;
          }
          if (!this.canBeCrossed(x, z)) break;
        }
      }
    }
    return best && [best];
  }

  private canBeCrossed(x: number, z: number): boolean {
    const i = indexAt(this.map, x, z);
    if (i < 0) return false;
    const what = this.map.blocked[i];
    if (this.isOnPlatform(x, z)) return false;
    return what === 0 || (what === RAILS && this.railsAt(x, z) < CROSSED);
  }

  private isOnPlatform(x: number, z: number): boolean {
    return this.out.platforms.some((p) => p !== this.asked && contains([p.ring], x, z));
  }
  /** The platform whose end is being looked at: what is cut off it is no platform. */
  private asked: Platform | null = null;

  private railsAt(x: number, z: number): number {
    let [y, off] = [0, 4];
    for (const run of runsOf(this.place)) {
      const near = nearestOn(run, x, z);
      if (near.off < off) [y, off] = [heightOn(run, near.at), near.off];
    }
    return y;
  }

  /** Every place for stairs along a platform: down through it where it stands on columns, and beside its outer side. The best come first. */
  private stairsFor(p: Platform): { s: number; stair: OpenStair; cost: number }[] {
    const out: { s: number; stair: OpenStair; cost: number }[] = [];
    const tops = this.out.tops[p.id] as number[];
    const middle = (p.cuts[0] as Cut).s + p.long / 2;
    for (const [i, c] of p.cuts.entries()) {
      for (const way of [1, -1] as const) {
        const high = tops[i] as number;
        const long = Math.ceil((high / STAIR) * 10) / 10;
        // The head is at this cut, and the foot so far along the platform.
        const j = i + way * Math.round(long / 2);
        const foot = p.cuts[j];
        const cost = Math.abs(Math.abs(c.s - middle) - p.long * 0.28);
        if (high < 1 || high > 14) continue;
        if (foot) {
          for (const wide of WIDTHS) {
            const [near, far] = [Math.max(...between(p.cuts, i, j).map((o) => o.near)), Math.min(...between(p.cuts, i, j).map((o) => o.far))];
            // In the middle of an island, and at the back of a platform with one edge.
            const isIsland = between(p.cuts, i, j).some((o) => o.island);
            const room = far - near - wide;
            if (isIsland ? room / 2 < BESIDE : room < BESIDE + 0.2) continue;
            const off = isIsland ? (near + far) / 2 : far - wide / 2 - 0.1;
            if (between(p.cuts, i, j).every((o) => o.y >= STANDS_FROM)) out.push({ s: c.s, stair: this.stair(p, c, foot, off, wide, high, true), cost });
            break;
          }
        }
        const last = p.cuts[Math.max(0, Math.min(p.cuts.length - 1, j))] as Cut;
        if (!between(p.cuts, i, Math.max(0, Math.min(p.cuts.length - 1, j))).some((o) => o.island)) {
          const off = Math.max(c.far, last.far) + 1.1;
          out.push({ s: c.s, stair: this.stair(p, c, foot ?? { ...last, x: last.x + last.dx * way * (long - Math.abs(last.s - c.s)), z: last.z + last.dz * way * (long - Math.abs(last.s - c.s)) }, off, 2, high, false), cost: cost + 6 });
        }
      }
    }
    return out.sort((a, b) => a.cost - b.cost);
  }

  private stair(p: Platform, head: Cut, foot: Cut, off: number, wide: number, high: number, through: boolean): OpenStair {
    const [hx, hz] = acrossAt(head, p.side, off);
    const [fx, fz] = acrossAt(foot, p.side, off);
    const long = Math.hypot(hx - fx, hz - fz);
    return { platform: p.id, x: fx, z: fz, dx: (hx - fx) / long, dz: (hz - fz) / long, long, wide, high, through };
  }

  /** Whether its foot is where one gets away, and nothing stands where it goes. */
  private isGood({ x, z, dx, dz, long, wide, platform, through }: OpenStair): boolean {
    if (!this.isOut(x - dx * BEFORE, z - dz * BEFORE) || !this.isOut(x - dx * 0.5, z - dz * 0.5)) return false;
    const around = aroundOf(this.place);
    for (let t = 0; t <= long; t += 0.5) {
      for (const v of [-wide / 2, 0, wide / 2]) {
        const [px, pz] = [x + dx * t - dz * v, z + dz * t + dx * v];
        const i = indexAt(this.map, px, pz);
        if (i < 0 || (t < long * 0.6 && this.map.blocked[i] !== 0) || around.roofAt(px, pz) > 0) return false;
        // No foot in a road, and nobody walks into the side of a stair from one.
        if (around.streetNear(px, pz, 0.3, (s) => s.cls !== 'footpath' && s.cls !== 'steps' && s.cls !== 'rail')) return false;
        if ((this.map.decks?.high[i] ?? -1) >= JOIN) return false;
        if (this.out.platforms.some((p) => p.id !== platform && distanceToRing(p.ring, px, pz) < 1)) return false;
      }
    }
    if (through) return true;
    // One beside a platform is not over tracks.
    return !runsOf(this.place).some((r) => [0, 0.5, 1].some((t) => nearestOn(r, x + dx * long * t, z + dz * long * t).off < 2.6));
  }
}

const between = (cuts: readonly Cut[], i: number, j: number): Cut[] => cuts.slice(Math.min(i, j), Math.max(i, j) + 1);
const RAILS = 4;
const heightOn = (run: { line: readonly (readonly [number, number, number])[]; gone: readonly number[] }, at: number): number => {
  const k = Math.max(1, run.gone.findIndex((g) => g >= at));
  const [a, b] = [run.line[k - 1], run.line[k]] as [readonly [number, number, number], readonly [number, number, number]];
  const long = (run.gone[k] as number) - (run.gone[k - 1] as number) || 1;
  return a[1] + ((b[1] - a[1]) * (at - (run.gone[k - 1] as number))) / long;
};

/** The surface of a platform over a spot in it, by the cuts on both sides of it. */
export function topAt(p: Platform, tops: readonly number[], x: number, z: number): number {
  let best = 0;
  let least = Infinity;
  for (const [i, c] of p.cuts.entries()) {
    const off = Math.abs((x - c.x) * c.dx + (z - c.z) * c.dz);
    if (off < least) [best, least] = [i, off];
  }
  const c = p.cuts[best] as Cut;
  const along = (x - c.x) * c.dx + (z - c.z) * c.dz;
  const o = p.cuts[best + (along > 0 ? 1 : -1)];
  if (!o) return tops[best] as number;
  const t = Math.min(1, Math.abs(along) / Math.abs(o.s - c.s));
  return (tops[best] as number) * (1 - t) + (tops[best + (along > 0 ? 1 : -1)] as number) * t;
}

/** Centimetres that `clear` goes to. */
const SEES = 100;
/** Nobody goes under a stair lower than most of this, in metres. */
const DUCK = 2.6;
const EASY = 10;

function* lay(map: WalkMap, { platforms, tops, wells, stairs, planks }: Boarding): Steps<void> {
  const n = map.clear.length;
  map.decks ??= { high: new Int16Array(n).fill(-1), clear: new Int8Array(n).fill(-SEES), cost: new Uint8Array(n) };
  const { decks } = map;
  yield STOP;
  const spot = (i: number): [number, number] => [map.originX + ((i % map.width) + 0.5) * map.cell, map.originZ + (Math.floor(i / map.width) + 0.5) * map.cell];
  for (const w of planks) {
    const long = Math.hypot(w.bx - w.ax, w.bz - w.az) || 1;
    const [dx, dz] = [(w.bx - w.ax) / long, (w.bz - w.az) / long];
    const [e, h] = [0.8, w.wide / 2 + 0.6];
    const at = (u: number, v: number): [number, number] => [w.ax + dx * u - dz * v, w.az + dz * u + dx * v];
    fill(map, [[...at(-e, -h), ...at(long + e, -h), ...at(long + e, h), ...at(-e, h)]], (i) => {
      const [x, z] = spot(i);
      const cm = Math.min(SEES, Math.floor((h - Math.abs((z - w.az) * dx - (x - w.ax) * dz)) * 100));
      if (map.blocked[i] === RAILS && cm > 0) map.blocked[i] = 0;
      if (map.blocked[i] === 0) map.clear[i] = Math.max(map.clear[i] as number, cm);
    });
  }
  const foots: number[] = [];
  for (const p of platforms) {
    yield STOP;
    const own = tops[p.id] as number[];
    // Where its tracks lie on a bank it stands on the ground itself, and nobody goes under it.
    const solid = Math.round((STANDS_FROM + p.up) * 100);
    fill(map, [p.ring], (i) => {
      const top = Math.round(topAt(p, own, ...spot(i)) * 100);
      // What was there before, a footbridge that goes over it, stays as it is.
      if ((decks.high[i] as number) >= 0) return;
      decks.high[i] = top;
      decks.clear[i] = SEES;
      decks.cost[i] = EASY;
      if (top < JOIN) foots.push(i);
      else if (top < solid) shut(i);
    });
    yield STOP;
    const { ring } = p;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const [ax, az, bx, bz] = [ring[j], ring[j + 1], ring[i], ring[i + 1]] as [number, number, number, number];
      const high = topAt(p, own, (ax + bx) / 2, (az + bz) / 2);
      if (high * 100 < JOIN) continue;
      write(map, ax, az, bx, bz, decks.clear);
      if (high * 100 < solid) write(map, ax, az, bx, bz);
    }
  }
  yield STOP;
  /** A hole in a platform that a stair comes up through: nobody walks over it, and only its head is open. */
  const hole = (x: number, z: number, dx: number, dz: number, long: number, wide: number): ((u: number, v: number) => [number, number]) => {
    const at = (u: number, v: number): [number, number] => [x + dx * u - dz * v, z + dz * u + dx * v];
    write(map, ...at(0, -wide / 2), ...at(long, -wide / 2), decks.clear);
    write(map, ...at(0, wide / 2), ...at(long, wide / 2), decks.clear);
    write(map, ...at(0, -wide / 2), ...at(0, wide / 2), decks.clear);
    return at;
  };
  for (const { core: c } of wells) {
    const [dx, dz] = [Math.cos(c.turn), Math.sin(c.turn)];
    const at = hole(c.x + dx * c.land, c.z + dz * c.land, dx, dz, c.run, c.lane * 2 + 0.1);
    fill(map, [[...at(0, -c.lane), ...at(c.run, -c.lane), ...at(c.run, c.lane), ...at(0, c.lane)]], (i) => (decks.clear[i] = -SEES));
    write(map, ...at(c.run, -c.lane), ...at(c.run, c.lane), decks.clear);
  }
  for (const s of stairs) {
    yield STOP;
    const at = (u: number, v: number): [number, number] => [s.x + s.dx * u - s.dz * v, s.z + s.dz * u + s.dx * v];
    const half = s.wide / 2;
    fill(map, [[...at(-0.3, -half), ...at(s.long + (s.through ? 0 : 0.6), -half), ...at(s.long + (s.through ? 0 : 0.6), half), ...at(-0.3, half)]], (i) => {
      const [x, z] = spot(i);
      const u = (x - s.x) * s.dx + (z - s.z) * s.dz;
      const top = Math.round(Math.max(0, Math.min(s.long, u)) * (s.high / s.long) * 100);
      decks.high[i] = top;
      decks.clear[i] = SEES;
      decks.cost[i] = EASY;
      if (top < JOIN) foots.push(i);
      else if (top < DUCK * 80) shut(i);
    });
    // Rails at its sides, on the deck all along it and on the ground where one cannot pass under.
    const bits = Math.ceil(s.long / 0.5);
    for (const v of [-half, half]) for (let k = 0; k < bits; k++) {
      const high = (s.high * (k + 0.5)) / bits;
      if (high * 100 < JOIN) continue;
      const line = [...at((s.long * k) / bits, v), ...at((s.long * (k + 1)) / bits, v)] as [number, number, number, number];
      write(map, ...line, decks.clear);
      if (high < DUCK * 0.8) write(map, ...line);
    }
    if (!s.through) {
      // Its head opens onto the platform beside it, through the side that is toward it.
      const p = platforms[s.platform] as Platform;
      open(p, at(s.long + 0.1, 0), s);
      write(map, ...at(s.long + 0.9, -half), ...at(s.long + 0.9, half), decks.clear);
    }
  }
  yield STOP;
  aprons(map, foots);
  map.version++;

  function shut(i: number): void {
    if (map.blocked[i] === 0 || map.blocked[i] === RAILS) map.blocked[i] = 1;
    map.clear[i] = -Math.max(1, Math.abs(map.clear[i] as number));
  }
  /** The head of a stair beside a platform: a landing that reaches onto it, free of the edge that lies between them. */
  function open(p: Platform, [x, z]: [number, number], s: OpenStair): void {
    const own = tops[p.id] as number[];
    const cut = p.cuts.reduce((best, c) => (Math.hypot(c.x - x, c.z - z) < Math.hypot(best.x - x, best.z - z) ? c : best));
    const [wx, wz] = [-cut.dz * p.side, cut.dx * p.side];
    // From the middle of the head toward the platform, as wide as somebody needs with room beside them.
    for (let a = -0.9; a <= 0.9; a += 0.1) for (let t = 0; t < s.wide / 2 + 1.6; t += 0.1) {
      const i = indexAt(map, x - s.dx * (0.2 - a) + wx * t, z - s.dz * (0.2 - a) + wz * t);
      if (i < 0) continue;
      const [px, pz] = spot(i);
      decks.high[i] = Math.round(topAt(p, own, px, pz) * 100);
      decks.cost[i] = EASY;
      decks.clear[i] = Math.max(decks.clear[i] as number, Math.floor((1.05 - Math.abs(a)) * 100));
    }
  }
}

/** Squares around the foot of a slope that count as deck of no height, so that there is no edge to step over. */
const APRON = 3;
function aprons(map: WalkMap, foots: readonly number[]): void {
  const { decks } = map;
  if (!decks) return;
  for (const i of foots) {
    const [col, row] = [i % map.width, Math.floor(i / map.width)];
    map.blocked[i] = 0;
    for (let r = Math.max(0, row - APRON); r <= Math.min(map.height - 1, row + APRON); r++) {
      for (let c = Math.max(0, col - APRON); c <= Math.min(map.width - 1, col + APRON); c++) {
        const k = r * map.width + c;
        if ((decks.high[k] as number) >= 0) continue;
        [decks.high[k], decks.clear[k], decks.cost[k]] = [0, map.clear[k] as number, map.cost[k] as number];
      }
    }
  }
}
