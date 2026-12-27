import { isRailway } from './sort.ts';
import { type Shape, layOut, segsOf, sizeOf, spotIn, straighten, widthOf } from '../../core/planar.ts';
import { area, centroid, contains, distanceToRing } from '../../core/poly.ts';
import { joined } from '../building/outline.ts';
import { acrossAt, type Cut, EDGE, layAlong, type Platform, platformsIn, STANDS_FROM } from '../city/platforms.ts';
import { nearestOn, type Run, runsOf, spotOn } from '../city/runs.ts';
import { solidsOf } from '../city/solids.ts';
import type { Building, Ground, PlaceFile } from './shape.ts';

/**
 * What the fourth way of making a place does with stations. Where the map has a station at a railway and no platforms,
 * it gets areas for them. And a station that tracks run through is made as what it is: a hall below the tracks, with what
 * stands beside them as high as it was, and nothing in the way of the trains.
 */

/** Metres from a station to the track it is for, and from it to a platform that the map has already. */
const [TO_TRACK, HAS_ONE] = [45, 60];
/** Metres: how long new platforms are, by the longest side of their station, and how long those of a tram. */
const [LONG, TRAM_LONG] = [[80, 140], 40] as const;
/** Two tracks from this far apart have an island between them. */
const ROOM_BETWEEN = 7.6;
/** Metres to each side of a track that a train needs, and how thick what carries it is, with some air. */
const [TRAIN_HALF, CARRIES] = [2, 1.35];
/** The lowest hall that is worth being one, and the smallest piece beside the tracks that stays: metres high, square metres, metres wide. */
const [LOWEST, LEAST, SLIM] = [2.55, 70, 4.5];
/** Metres from a wall to rails or a platform where there is no way along it. */
const BESIDE = 1.5;
/** Metres between two cuts across the tracks when a station is opened for them. */
const COARSE = 8;
/** So many points of the map find room along a station's hall. */
const SHOPS_ABOVE = 22;

/** Areas for platforms at stations that have none. */
export function platformAreas(place: PlaceFile): Ground[] {
  const runs = runsOf(place);
  if (runs.length === 0) return [];
  const there = [...layAlong(place, runs, place.ground.filter((g) => g.use === 'platform').map((g) => g.rings))];
  const out: Ground[] = [];
  const at = (ring: readonly number[], x: number, z: number): void => {
    if (there.some((p) => Math.abs(area(ring)) > 1 && far(p, ring) < HAS_ONE)) return;
    const near = runs.map((run) => ({ run, ...nearestOn(run, x, z) })).filter((n) => distanceToLine(ring, n.run) < TO_TRACK).sort((a, b) => a.off - b.off)[0];
    if (!near) return;
    const [least, most] = LONG;
    const side = Math.sqrt(Math.abs(area(ring)));
    const long = near.run.tram ? TRAM_LONG : Math.min(most, Math.max(least, side * 1.6));
    const rings = areasBeside(runs, near.run, near.at, long);
    const made = layAlong(place, runs, [...rings.map((r) => [r])]);
    if (made.length === 0) return;
    there.push(...made);
    for (const r of rings) out.push({ rings: [r.map(round)], cls: 'paved', use: 'platform' });
  };
  for (const [i, b] of place.buildings.entries()) {
    if (!isRailway(place, i)) continue;
    const ring = b.rings[0] ?? [];
    const { x, z } = centroid(ring);
    at(ring, x, z);
  }
  return out;
}

const round = (v: number): number => Math.round(v * 100) / 100;

const far = (p: Platform, ring: readonly number[]): number => Math.min(...p.cuts.map((c) => (contains([ring], c.x, c.z) ? 0 : distanceToRing(ring, c.x, c.z))));
const distanceToLine = (ring: readonly number[], run: Run): number => run.line.reduce((least, [x, , z]) => Math.min(least, contains([ring], x, z) ? 0 : distanceToRing(ring, x, z)), Infinity);

/** Between two tracks, or on the outer sides of the one or two that lie there. */
function areasBeside(runs: readonly Run[], run: Run, at: number, long: number): number[][] {
  const [from, to] = [Math.max(0, at - long / 2), Math.min(run.long, at + long / 2)];
  const middle = spotOn(run, at);
  const besideOf = (side: 1 | -1): { run: Run; at: number; off: number } | null => {
    let best: { run: Run; at: number; off: number } | null = null;
    for (const o of runs) {
      if (o.id === run.id) continue;
      const n = nearestOn(o, middle.x, middle.z);
      const p = spotOn(o, n.at);
      const off = ((p.x - middle.x) * middle.dz - (p.z - middle.z) * middle.dx) * side;
      if (off > 2.5 && off < 14 && Math.abs(n.off - off) < 1 && (!best || off < best.off)) best = { run: o, at: n.at, off };
    }
    return best;
  };
  const strip = (r: Run, a: number, b: number, side: 1 | -1, near: number, wide: number): number[] => {
    const cuts = Array.from({ length: Math.max(2, Math.ceil((b - a) / 5) + 1) }, (_, i, ) => spotOn(r, a + ((b - a) * i) / Math.max(1, Math.ceil((b - a) / 5))));
    return [...cuts.flatMap((c) => acrossAt(c, side, near)), ...cuts.toReversed().flatMap((c) => acrossAt(c, side, near + wide))];
  };
  const [left, right] = [besideOf(1), besideOf(-1)];
  for (const [side, o] of [[1, left], [-1, right]] as const) if (o && o.off >= ROOM_BETWEEN) return [strip(run, from, to, side, EDGE, o.off - EDGE * 2)];
  const wide = 4.2;
  const pair = left ?? right;
  if (!pair) return [strip(run, from, to, 1, EDGE, wide), strip(run, from, to, -1, EDGE, wide)].slice(0, run.tram ? 1 : 2);
  const side: 1 | -1 = left ? 1 : -1;
  // The way that the other track goes along this one, for which of its sides is the outer.
  const p = spotOn(pair.run, pair.at);
  const same = p.dx * middle.dx + p.dz * middle.dz > 0;
  return [strip(run, from, to, side === 1 ? -1 : 1, EDGE, wide), strip(pair.run, Math.max(0, pair.at - long / 2), Math.min(pair.run.long, pair.at + long / 2), same ? side : side === 1 ? -1 : 1, EDGE, wide)];
}

/** One piece of what trains need: a stretch of track or of a platform, with the height of the rails there. */
interface Need {
  ring: number[];
  y: number;
}

/** The stretches of tracks and platforms that lie over a station. */
function needsOver(b: Building, runs: readonly Run[], platforms: readonly Platform[]): Need[] {
  const out: Need[] = [];
  const rings = [b.rings, ...b.parts.filter((p) => p.base < STANDS_FROM).map((p) => p.rings)];
  const isIn = (x: number, z: number): boolean => rings.some((r) => contains(r, x, z));
  const quad = (a: Pick<Cut, 'x' | 'y' | 'z' | 'dx' | 'dz'>, c: Pick<Cut, 'x' | 'y' | 'z' | 'dx' | 'dz'>, side: 1 | -1, [a0, a1]: readonly [number, number], [c0, c1]: readonly [number, number]): void => {
    const ring = [...acrossAt(a, side, a0), ...acrossAt(c, side, c0), ...acrossAt(c, side, c1), ...acrossAt(a, side, a1)];
    if ([0, 2, 4, 6].some((i) => isIn(ring[i] as number, ring[i + 1] as number)) || isIn((a.x + c.x) / 2, (a.z + c.z) / 2)) out.push({ ring, y: Math.min(a.y, c.y) });
  };
  /** What a strip leaves of the building beside it is taken too where it is too slim for a room with a door. */
  const reach = (c: Pick<Cut, 'x' | 'z' | 'dx' | 'dz'>, side: 1 | -1, off: number, way: 1 | -1): number => {
    if (!isIn(...acrossAt(c, side, off + way * 0.1))) return off;
    for (let t = 0.5; t < SLIM; t += 0.5) if (!isIn(...acrossAt(c, side, off + way * t))) return off + way * (t + 0.3);
    return off;
  };
  for (const run of runs) {
    const n = Math.max(1, Math.ceil(run.long / COARSE));
    const wide = (c: ReturnType<typeof spotOn>): [number, number] => [reach(c, 1, -TRAIN_HALF, -1), reach(c, 1, TRAIN_HALF, 1)];
    for (let i = 0; i < n; i++) {
      const [a, c] = [spotOn(run, (run.long * i) / n), spotOn(run, (run.long * (i + 1)) / n)];
      quad(a, c, 1, wide(a), wide(c));
    }
  }
  for (const p of platforms) {
    const step = Math.max(1, Math.round(COARSE / 2));
    for (let i = 0; i < p.cuts.length - 1; i += step) {
      const [a, c] = [p.cuts[i], p.cuts[Math.min(p.cuts.length - 1, i + step)]] as [Cut, Cut];
      quad(a, c, p.side, [a.near - 0.1, reach(a, p.side, a.far + 0.1, 1)], [c.near - 0.1, reach(c, p.side, c.far + 0.1, 1)]);
    }
  }
  return out;
}

/** A station with room for the tracks that run through it, or the same one where none do. */
function opened(b: Building, needs: readonly Need[]): Building {
  if (needs.length < 2) return b;
  const parts: Building['parts'] = [];
  for (const solid of solidsOf(b)) {
    if (solid.height <= Math.min(...needs.map((n) => n.y)) - CARRIES) {
      parts.push(solid);
      continue;
    }
    const laid = layOut([...segsOf(solid.rings), ...needs.flatMap((n) => segsOf([n.ring]))]);
    /** For each face the height of the rails over it, or null beside them. Less than nothing is outside. */
    const over = laid.faces.map((face): number | null => {
      const spot = spotIn(face);
      if (!spot || !contains(solid.rings, spot.x, spot.z)) return -1;
      const on = needs.filter((n) => contains([n.ring], spot.x, spot.z)).map((n) => n.y);
      return on.length === 0 ? null : Math.max(0, Math.min(...on));
    });
    const isLow = (y: number | null): boolean => y !== null && y - CARRIES >= LOWEST;
    // What is left beside the tracks as high as it was, but for slivers.
    const beside = pieces(laid.join(over.map((y) => (y === null ? 0 : -1))).faces[0] ?? []);
    const stays = beside.filter((s) => sizeOf(s) >= LEAST && widthOf(s) >= SLIM);
    parts.push(...stays.map((rings) => ({ rings, base: solid.base, height: solid.height })));
    if (solid.base > 0) continue;
    // Below the tracks, with the slivers that lie along them, as high as the lowest of them lets it.
    const isStay = (face: Shape): boolean => {
      const spot = spotIn(face);
      return spot !== null && stays.some((s) => contains(s, spot.x, spot.z));
    };
    const low = pieces(laid.join(over.map((y, i) => (isLow(y) || (y === null && !isStay(laid.faces[i] as Shape)) ? 0 : -1))).faces[0] ?? []);
    for (const rings of low) {
      const under = over.filter((y, i) => isLow(y) && ((spot) => spot !== null && contains(rings, spot.x, spot.z))(spotIn(laid.faces[i] as Shape))) as number[];
      if (under.length === 0 || sizeOf(rings) < LEAST) continue;
      parts.push({ rings, base: 0, height: round(Math.min(...under) - CARRIES) });
    }
  }
  const all = plainer(parts);
  const islands = joined(all.map((p) => p.rings)).filter((s) => isIsland(s, needs));
  const isLost = (p: Building['parts'][number]): boolean => islands.some((s) => ((spot) => spot !== null && contains(s, spot.x, spot.z))(spotIn(p.rings)));
  const onGround = all.filter((p) => !isLost(p));
  parts.splice(0, parts.length, ...parts.filter((p) => p.base > 0 && !isLost(p)), ...onGround);
  if (onGround.length === 0) return b;
  const height = Math.max(...parts.map((p) => p.height));
  // Floors that are cut away are not counted any more.
  const floors: number[] = [];
  let top = 0;
  for (const f of b.floors) {
    if (top > 0 && top + Math.min(f, 3) / 2 > height) break;
    floors.push(f);
    top += f;
  }
  const last = floors.length - 1;
  floors[last] = round(height - floors.slice(0, last).reduce((s, f) => s + f, 0));
  // The shops that were on them are below ground, where a station with trains through it has them.
  const basements = floors.length < b.floors.length && b.shops.length > SHOPS_ABOVE ? Math.max(1, b.basements) : b.basements;
  return { ...b, basements, rings: joined(onGround.map((p) => p.rings))[0] ?? b.rings, parts: parts.map((p) => ({ ...p, rings: p.rings.map((r) => r.map(round)) })), height, floors };
}

/** Whether there are rails or platforms along every side of a piece, so that nobody could ever walk up to it. */
function isIsland([ring = []]: Shape, needs: readonly Need[]): boolean {
  const isBeside = (x: number, z: number): boolean => needs.some((n) => contains([n.ring], x, z) || distanceToRing(n.ring, x, z) < BESIDE);
  for (let i = 0; i < ring.length; i += 2) {
    const [ax, az, bx, bz] = [ring[i], ring[i + 1], ring[(i + 2) % ring.length], ring[(i + 3) % ring.length]] as [number, number, number, number];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az)));
    for (let k = 0; k < n; k++) if (!isBeside(ax + ((bx - ax) * (k + 0.5)) / n, az + ((bz - az) * (k + 0.5)) / n)) return false;
  }
  return true;
}

/** What stands on the ground, with those of one height as one, and without what lies wholly in something higher. */
function plainer(parts: Building['parts']): Building['parts'] {
  const out: Building['parts'] = [];
  const heights = [...new Set(parts.filter((p) => p.base === 0).map((p) => p.height))].sort((a, b) => b - a);
  for (const height of heights) {
    for (const rings of joined(parts.filter((p) => p.base === 0 && p.height === height).map((p) => p.rings))) {
      const spots = [spotIn(rings), ...(rings[0] ?? []).flatMap((x, i, ring) => (i % 2 === 0 ? [{ x, z: ring[i + 1] as number }] : []))];
      if (out.some((o) => spots.every((s) => s === null || contains(o.rings, s.x, s.z) || distanceToRing(o.rings[0] as number[], s.x, s.z) < 0.05))) continue;
      out.push({ rings, base: 0, height });
    }
  }
  return out;
}

/** Rings that belong to one name, as outlines each with its holes. */
function pieces(rings: readonly number[][]): Shape[] {
  const outlines: Shape[] = [];
  const holes: number[][] = [];
  for (const ring of rings) {
    if (Math.abs(area(ring)) < 1) continue;
    if (area(ring) < 0) outlines.push([straighten(ring)]);
    else holes.push(straighten(ring));
  }
  for (const hole of holes) {
    const spot = spotIn([hole]);
    const own = spot && outlines.filter(([o]) => o && contains([o], spot.x, spot.z)).sort((a, b) => sizeOf([a[0] as number[]]) - sizeOf([b[0] as number[]]))[0];
    if (own) own.push(hole);
  }
  return outlines;
}

/** The place with its stations made for the trains that stop at them. */
export function withStations(place: PlaceFile): PlaceFile {
  const more = platformAreas(place);
  const all: PlaceFile = more.length > 0 ? { ...place, ground: [...place.ground, ...more] } : place;
  const [runs, platforms] = [runsOf(all), platformsIn(all)];
  if (runs.length === 0) return all;
  const buildings = all.buildings.map((b, i) => {
    if (!isRailway(all, i)) return b;
    const needs = needsOver(b, runs, platforms);
    // Tracks alone may run under a station or over it as they always did: only one with a platform in it is opened.
    return platforms.some((p) => p.cuts.some((c) => contains(b.rings, ...acrossAt(c, p.side, (c.near + c.far) / 2)))) ? opened(b, needs) : b;
  });
  return { ...all, buildings };
}
