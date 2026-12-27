import type { Shape } from '../../core/planar.ts';
import { centroid } from '../../core/poly.ts';
import { aroundOf } from '../city/around.ts';
import { FLOOR } from '../city/mesh.ts';
import { EDGE, PLATFORM_UP, platformsIn } from '../city/platforms.ts';
import type { Building, PlaceFile, Street } from '../place/shape.ts';
import { isRailway, sortOf } from '../place/sort.ts';
import { type Core, MOVING, STRAIGHT } from './cores.ts';
import { joined } from './outline.ts';
import type { Storey } from './storeys.ts';

/**
 * A station below ground, in places of the fourth way: under its way in lies a hall with gates, wider than the building
 * over it, and under that one platform between two tracks, along the tunnel that the map knows or, where it knows none,
 * along the street. The ground outside is never cut open for it, so its floors may reach under other buildings.
 */
export interface Metro {
  /** The middle of the platform, and one metre along it. */
  x: number;
  z: number;
  dx: number;
  dz: number;
  /** Metres: the platform's length, and half of its width. */
  long: number;
  half: number;
  /** The floor with the gates and the one with the trains. */
  hall: number;
  floor: number;
  storeys: Storey[];
  stairs: Omit<Core, 'id'>[];
  /** How high the rails lie, over the street. */
  rails: number;
  /** The share of the hall that lies before its gates. */
  gates: number;
}

/** Metres: how high the two floors are. */
const [HALL_HIGH, DEEP] = [4.2, 4.8];
/** Half a platform's width, how long it is at most and at least, and what a track needs beyond its middle. */
const [HALF, LONG, SHORT, BEYOND] = [4.2, 124, 64, 2];
/** Half of the hall over it, along and across, and how much wider it is on the side that people come from: the gates stand there. */
const [HALL_LONG, HALL_WIDE, BEFORE_GATES] = [27, 8.6, 8];
/** Metres from the middle of the hall to its gates: clear of the heads of the stairs. */
const TO_GATES = 5.4;
/** Half the width of the way from the station to that hall. */
const WAY = 2.8;
/** Metres in which a tunnel is looked for, a railway in the open that a station is for, and a street. */
const [TUNNEL, OPEN, STREET] = [60, 70, 90];

const known = new WeakMap<PlaceFile, Map<number, Metro | null>>();
export function metroOf(place: PlaceFile, building: number): Metro | null {
  if (place.formatVersion < 4) return null;
  const own = known.get(place) ?? new Map<number, Metro | null>();
  known.set(place, own);
  const found = own.get(building);
  if (found !== undefined) return found;
  const made = isBelow(place, building) ? dig(place, place.buildings[building] as Building) : null;
  own.set(building, made);
  return made;
}

/** Whether the trains of a station run below it: it is no station of buses or ships, and has no platform in the open. */
export function isBelow(place: PlaceFile, building: number): boolean {
  const b = place.buildings[building] as Building;
  if (!isRailway(place, building)) return false;
  const { x, z } = centroid(b.rings[0] ?? []);
  if (platformsIn(place).some((p) => p.cuts.some((c) => Math.hypot(c.x - x, c.z - z) < OPEN))) return false;
  return sortOf(place, building, 0) === 'metro' || tunnelNear(place, x, z) !== null || !place.streets.some((s) => s.cls === 'rail' && s.level !== 'tunnel' && s.use !== 'bare' && nearOn(s, x, z).off < OPEN);
}

interface Near {
  x: number;
  z: number;
  dx: number;
  dz: number;
  off: number;
}
function nearOn({ pts }: Pick<Street, 'pts'>, x: number, z: number): Near {
  let best: Near = { x: 0, z: 0, dx: 1, dz: 0, off: Infinity };
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const [ax, az, bx, bz] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]] as [number, number, number, number];
    const long = Math.hypot(bx - ax, bz - az);
    if (long < 0.5) continue;
    const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
    const t = Math.max(0, Math.min(long, (x - ax) * dx + (z - az) * dz));
    const [px, pz] = [ax + dx * t, az + dz * t];
    const off = Math.hypot(px - x, pz - z);
    if (off < best.off) best = { x: px, z: pz, dx, dz, off };
  }
  return best;
}

/** Where a tunnel goes past, and the middle between its two tracks where the map has both. */
function tunnelNear(place: PlaceFile, x: number, z: number): Near | null {
  const all = place.streets.filter((s) => s.cls === 'rail' && s.level === 'tunnel').map((s) => nearOn(s, x, z)).filter((n) => n.off < TUNNEL).sort((a, b) => a.off - b.off);
  const [first] = all;
  if (!first) return null;
  const across = (n: Near): number => (n.x - first.x) * -first.dz + (n.z - first.z) * first.dx;
  const second = all.find((n) => Math.abs(across(n)) > 2.5 && Math.abs(across(n)) < 16 && Math.abs(n.dx * first.dx + n.dz * first.dz) > 0.95);
  const by = second ? across(second) / 2 : 0;
  return { ...first, x: first.x - first.dz * by, z: first.z + first.dx * by };
}

function dig(place: PlaceFile, b: Building): Metro | null {
  const outline = b.rings[0] ?? [];
  const own = centroid(outline);
  let line = tunnelNear(place, own.x, own.z);
  if (!line) {
    const street = aroundOf(place).streetNear(own.x, own.z, STREET, (s) => s.cls === 'main' || s.cls === 'street') ?? aroundOf(place).streetNear(own.x, own.z, STREET, (s) => s.cls !== 'rail');
    line = street ? { ...street, off: 0 } : { x: own.x, z: own.z, dx: 1, dz: 0, off: 0 };
  }
  const { dx, dz } = line;
  // As long as fits into the place, and moved along until it does.
  const room = place.radius - 12;
  const [mid, off] = [line.x * dx + line.z * dz, line.x * -dz + line.z * dx];
  const reach = Math.sqrt(Math.max(0, room * room - (Math.abs(off) + HALF) ** 2));
  const long = Math.min(LONG, reach * 2);
  if (long < SHORT) return null;
  const centre = Math.max(long / 2 - reach, Math.min(reach - long / 2, mid));
  const [x, z] = [dx * centre - dz * off, dz * centre + dx * off];
  const spot = (u: number, v: number): [number, number] => [x + dx * u - dz * v, z + dz * u + dx * v];
  const box = (u0: number, v0: number, u1: number, v1: number): Shape => [[...spot(u0, v0), ...spot(u1, v0), ...spot(u1, v1), ...spot(u0, v1)]];
  // The hall lies over the platform as near to the station as its length lets it.
  const from = (own.x - x) * dx + (own.z - z) * dz;
  const most = long / 2 - HALL_LONG - 1;
  const over = Math.max(-most, Math.min(most, from));
  const across = (own.z - z) * dx - (own.x - x) * dz;
  const side = across < 0 ? -1 : 1;
  const [hx, hz] = spot(over, 0);
  const away = Math.hypot(hx - own.x, hz - own.z);
  const [wx, wz] = away > 1 ? [(hx - own.x) / away, (hz - own.z) / away] : [dx, dz];
  const way: Shape = [[own.x + wz * WAY, own.z - wx * WAY, hx + wz * WAY, hz - wx * WAY, hx - wz * WAY, hz + wx * WAY, own.x - wz * WAY, own.z + wx * WAY]];
  const above = joined([[outline], ...b.parts.filter((p) => p.base === 0).map((p) => p.rings), ...(away > 3 ? [way] : []), box(over - HALL_LONG, side > 0 ? -HALL_WIDE : -HALL_WIDE - BEFORE_GATES, over + HALL_LONG, side > 0 ? HALL_WIDE + BEFORE_GATES : HALL_WIDE)]).slice(0, 1);
  const wide = HALF + EDGE + BEYOND;
  const below = [box(-long / 2, -wide, long / 2, wide)];
  const areaOf = (shapes: readonly Shape[]): number => shapes.reduce((s, [ring = [], ...holes]) => s + sized(ring) - holes.reduce((n, h) => n + sized(h), 0), 0);
  const storeys: Storey[] = [
    { floor: -2, base: -HALL_HIGH - DEEP, height: DEEP, shapes: below, area: areaOf(below) },
    { floor: -1, base: -HALL_HIGH, height: HALL_HIGH, shapes: above, area: areaOf(above) },
  ];
  // Down from the hall: stairs near both of its ends with their feet away from each other, and escalators between them.
  const turn = Math.atan2(dz, dx);
  const down = (u: number, way_: 1 | -1, moving: boolean, lift: 0 | 1 = 0): Omit<Core, 'id'> => {
    const [lane, land] = [1.2, 1.5];
    const run = Math.round(DEEP * (moving ? 1.732 : 1.6) * 20) / 20;
    const [cx, cz] = spot(u - way_ * (run / 2 + land), 0);
    return { x: cx, z: cz, turn: way_ > 0 ? turn : turn + Math.PI, lane, run, land, climb: moving ? MOVING : STRAIGHT, lift, from: -2, to: -1, open: true };
  };
  // Since the fifth way a lift goes down beside the first of them.
  const stairs = [down(over - 17, 1, false, place.formatVersion > 4 ? 1 : 0), down(over, 1, true), down(over + 17, -1, false)];
  return { x, z, dx, dz, long, half: HALF, hall: -1, floor: -2, storeys, stairs, rails: -HALL_HIGH - DEEP + FLOOR - PLATFORM_UP, gates: Math.max(0.25, 1 - ((HALL_WIDE + TO_GATES) * HALL_LONG * 2) / areaOf(above)) };
}

const sized = (ring: readonly number[]): number => {
  let sum = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) sum += (ring[j] as number) * (ring[i + 1] as number) - (ring[i] as number) * (ring[j + 1] as number);
  return Math.abs(sum) / 2;
};

/** The pits that the tracks lie in, as boxes in the platform's own way of counting: along it and across. */
export const pitsOf = (m: Metro): { u0: number; u1: number; v0: number; v1: number; side: 1 | -1 }[] =>
  ([1, -1] as const).map((side) => ({ u0: -m.long / 2, u1: m.long / 2, v0: side > 0 ? m.half : -m.half - EDGE - BEYOND, v1: side > 0 ? m.half + EDGE + BEYOND : -m.half, side }));

/** Metres along the edge of a platform where nothing stands: one waits there and gets on. */
const FREE = 1.5;
export const edgesOf = (m: Metro): { x: number; z: number; c: number; s: number; hw: number; hd: number; y0: number; y1: number }[] =>
  [1, -1].map((side) => {
    const [x, z] = onMetro(m, 0, side * (m.half - FREE / 2));
    return { x, z, c: m.dx, s: m.dz, hw: FREE / 2, hd: m.long / 2, y0: 0, y1: 3 };
  });

/** A spot so far along the platform and across it. */
export const onMetro = (m: Metro, u: number, v: number): [x: number, z: number] => [m.x + m.dx * u - m.dz * v, m.z + m.dz * u + m.dx * v];

