import { type SurfaceId, tileIndex } from '../../content/surfaces.ts';
import type { Colour } from '../../core/colour.ts';
import type { Steps } from '../../core/steps.ts';
import type { PlaceFile } from '../place/shape.ts';
import { aroundOf } from './around.ts';
import { type Brush, type MeshBuilder, plain, type Point, SURFACE, TILE_METRES } from './mesh.ts';
import { COLUMN_ACROSS, COLUMN_ALONG, PIER_FROM, pierSteps, type RailPier, type Section, type Track } from './rails.ts';

/** The pictures of railways: ballast and tracks on the ground, banks and viaducts, their piers, and rails that lie in a street. */

/** The height at which flat things are laid, as roads are. */
const ROAD = 0.04;
/** A track lower than this lies on the ground. */
const FLAT = 0.12;
/** Half of the picture of a track, half of its gauge, and how wide a rail is drawn in a street. */
const [HALF, GAUGE, RAIL] = [1.5, 0.72, 0.1];
/** How thick a viaduct is under its tracks, how high and how thick its sides are over them, and the same for a bank. */
const [GIRDER, SIDE, THICK, CURB] = [1.25, 0.85, 0.22, 0.25];

const t = tileIndex;
const track = (width = HALF * 2): Brush => ({ ...plain(t('rail')), tiles: [t('rail'), t('rail'), t('rail'), 0], more: [0, 0, SURFACE.road, 0], facts: [width, 0, 0, 0] });
const field = (a: SurfaceId, tint: Colour = [255, 255, 255]): Brush => ({ ...plain(t(a), tint), tiles: [t(a), t(a), t(a), 0], more: [0, 0, SURFACE.field, 0] });
const BALLAST = field('ballast');
/** What grows where the tracks are gone. */
const WILD = field('grass-c', [226, 226, 200]);
const CONCRETE = plain(t('deck'), [230, 229, 226]);
const EDGE = plain(t('render'), [206, 207, 209]);
const SHADE = plain(t('deck'), [150, 149, 150]);

/** A spot across a section: to its left for more than 0. */
const across = (s: Section, off: number, up = 0): Point => [s.x + s.dz * off, s.y + up, s.z - s.dx * off];

/** A strip between two sections, from one side to the other, with its picture counted from the middle of the track. */
function strip(mesh: MeshBuilder, a: Section, b: Section, left: readonly [number, number], right: readonly [number, number], y: number | null, along: number): void {
  const long = Math.hypot(b.x - a.x, b.z - a.z);
  const put = (s: Section, off: number, v: number): number => {
    const [x, h, z] = across(s, off);
    return mesh.corner(x, y ?? h, z, 0, 1, 0, (HALF - off) / TILE_METRES, v / TILE_METRES);
  };
  const [p, q, r, u] = [put(a, left[0], along), put(b, left[1], along + long), put(b, right[1], along + long), put(a, right[0], along)];
  mesh.level(p, q, r);
  mesh.level(p, r, u);
}

/** A neighbour nearer than this to each side is about to become the same track. */
const [JOINING, LAP] = [1.7, 0.15];
/** Where another track comes in, the two share what lies between them down to nothing, and there is no side there. */
const comesIn = (s: Section, o: Section, side: 1 | -1): boolean => (side === 1 ? !s.leftOpen && o.leftOpen && o.left < JOINING : !s.rightOpen && o.rightOpen && o.right < JOINING);

const isFlat = (a: Section, b: Section): boolean => a.y < FLAT && b.y < FLAT;

/** Tracks that lie on the ground: first what they lie in, then the rails, so that no ballast covers a neighbour. */
export function* drawFlat(mesh: MeshBuilder, tracks: readonly Track[], sections: readonly Section[][]): Steps<void> {
  for (const pass of ['bed', 'rails'] as const) {
    for (const [n, { street }] of tracks.entries()) {
      if (n % 8 === 7) yield { done: 0, total: 1 };
      const bare = street.use === 'bare';
      if (bare && pass === 'rails') continue;
      mesh.brush = pass === 'bed' ? (bare ? WILD : BALLAST) : track();
      let along = 0;
      const own = sections[n] as Section[];
      for (let i = 1; i < own.length; i++) {
        const [a, b] = [own[i - 1] as Section, own[i] as Section];
        if (isFlat(a, b)) {
          if (pass === 'bed') strip(mesh, a, b, [a.left + 0.05, b.left + 0.05], [-a.right - 0.05, -b.right - 0.05], ROAD, along);
          else strip(mesh, a, b, [HALF, HALF], [-HALF, -HALF], ROAD, along);
        }
        along += Math.hypot(b.x - a.x, b.z - a.z);
      }
    }
  }
}

/** Rails in the surface of a street: where a tram runs, and where a road crosses the tracks. Painted after the roads. */
export function* drawInStreets(mesh: MeshBuilder, place: PlaceFile, tracks: readonly Track[]): Steps<void> {
  if (tracks.length === 0) return;
  const around = aroundOf(place);
  mesh.brush = plain(t('render'), [118, 120, 126]);
  for (const [n, { line, street }] of tracks.entries()) {
    if (n % 5 === 4) yield { done: 0, total: 1 };
    if (street.use === 'bare') continue;
    for (let i = 1; i < line.length; i++) {
      const [[ax, ay, az], [bx, by, bz]] = [line[i - 1], line[i]] as [Point, Point];
      if (ay >= FLAT || by >= FLAT) continue;
      const long = Math.hypot(bx - ax, bz - az);
      const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
      const cuts = Math.max(1, Math.round(long / 1.5));
      let from = -1;
      for (let k = 0; k <= cuts; k++) {
        const s = ((k + 0.5) / cuts) * long;
        const road = k < cuts ? around.streetNear(ax + dx * s, az + dz * s, 1, (o) => o.cls !== 'rail') : null;
        const on = road !== null && road.off < 0.2;
        if (on && from < 0) from = k;
        if (on || from < 0) continue;
        const [s0, s1] = [(from / cuts) * long, (k / cuts) * long];
        for (const side of [GAUGE, -GAUGE]) {
          const at = (u: number, off: number): number => mesh.corner(ax + dx * u + dz * off, ROAD, az + dz * u - dx * off, 0, 1, 0);
          const [p, q, r, u] = [at(s0, side + RAIL / 2), at(s1, side + RAIL / 2), at(s1, side - RAIL / 2), at(s0, side - RAIL / 2)];
          mesh.level(p, q, r);
          mesh.level(p, r, u);
        }
        from = -1;
      }
    }
  }
}

/** Metres that a section may lie beside the straight line past it, and how long a piece of a viaduct is at most. */
const [EVEN, LONGEST] = [0.03, 90];
/** Sections of a track without those that a straight piece goes past just as well: a long viaduct is a few pieces, not hundreds. */
function fewer(all: readonly Section[]): Section[] {
  const out = all.slice(0, 1);
  const kind = (a: Section, b: Section): number => (isFlat(a, b) ? 0 : Math.min(a.y, b.y) < PIER_FROM ? 1 : 2);
  /** Whether all that lies between two of them lies on the straight piece from one to the other. */
  const isEven = (first: number, last: number): boolean => {
    const [a, b] = [all[first] as Section, all[last] as Section];
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    if (long > LONGEST || a.leftOpen !== b.leftOpen || a.rightOpen !== b.rightOpen) return false;
    for (let k = first + 1; k < last; k++) {
      const s = all[k] as Section;
      const t = Math.hypot(s.x - a.x, s.z - a.z) / (long || 1);
      if (s.leftOpen !== a.leftOpen || s.rightOpen !== a.rightOpen || kind(all[k - 1] as Section, s) !== kind(a, b) || kind(s, all[k + 1] as Section) !== kind(a, b)) return false;
      for (const what of ['x', 'y', 'z', 'left', 'right', 'dx', 'dz'] as const) if (Math.abs(a[what] + (b[what] - a[what]) * t - s[what]) > EVEN) return false;
    }
    return true;
  };
  let from = 0;
  for (let i = 1; i < all.length; i++) {
    if (i + 1 < all.length && isEven(from, i + 1)) continue;
    out.push(all[i] as Section);
    from = i;
  }
  return out;
}

/** Tracks over the ground: their beds, sides and undersides. */
export function* drawBanks(mesh: MeshBuilder, tracks: readonly Track[], sections: readonly Section[][]): Steps<void> {
  for (const [n, { street, raised }] of tracks.entries()) {
    if (n % 3 === 2) yield { done: 0, total: 1 };
    const own = fewer(sections[n] as Section[]);
    const bare = street.use === 'bare';
    let along = 0;
    for (let i = 1; i < own.length; i++) {
      const [a, b] = [own[i - 1] as Section, own[i] as Section];
      const long = Math.hypot(b.x - a.x, b.z - a.z);
      if (isFlat(a, b) || long < 1e-3) {
        along += long;
        continue;
      }
      const wide = (s: Section, side: 1 | -1): number => (comesIn(s, s === a ? b : a, side) ? 0 : side === 1 ? s.left + (s.leftOpen ? LAP : 0) : s.right + (s.rightOpen ? LAP : 0));
      const [al, bl, ar, br] = [wide(a, 1), wide(b, 1), wide(a, -1), wide(b, -1)];
      mesh.brush = bare ? WILD : track();
      if (bare) strip(mesh, a, b, [al, bl], [-ar, -br], null, along);
      else {
        strip(mesh, a, b, [Math.min(HALF, al), Math.min(HALF, bl)], [-Math.min(HALF, ar), -Math.min(HALF, br)], null, along);
        mesh.brush = BALLAST;
        if (al > HALF || bl > HALF) strip(mesh, a, b, [Math.max(HALF, al), Math.max(HALF, bl)], [HALF, HALF], null, along);
        if (ar > HALF || br > HALF) strip(mesh, a, b, [-HALF, -HALF], [-Math.max(HALF, ar), -Math.max(HALF, br)], null, along);
      }
      const isBank = !raised || Math.min(a.y, b.y) < PIER_FROM;
      const under = (s: Section): number => (isBank ? 0 : s.y - GIRDER);
      const over = isBank ? CURB : SIDE;
      for (const side of [1, -1] as const) {
        if (comesIn(a, b, side) || comesIn(b, a, side) || (side === 1 ? a.leftOpen && b.leftOpen : a.rightOpen && b.rightOpen)) continue;
        const out: Point = [a.dz * side, 0, -a.dx * side];
        const at = (s: Section, off: number, y: number): Point => {
          const [x, , z] = across(s, (wide(s, side) + off) * side);
          return [x, y, z];
        };
        const uv = (p: Point, k: number): [number, number] => [(along + (k === 1 || k === 2 ? long : 0)) / TILE_METRES, -p[1] / TILE_METRES];
        mesh.brush = isBank ? CONCRETE : EDGE;
        mesh.face([at(a, THICK, under(a)), at(b, THICK, under(b)), at(b, THICK, b.y + over), at(a, THICK, a.y + over)], out, uv);
        mesh.brush = EDGE;
        mesh.face([at(a, 0, a.y), at(b, 0, b.y), at(b, 0, b.y + over), at(a, 0, a.y + over)], [-out[0], 0, -out[2]], uv);
        mesh.face([at(a, 0, a.y + over), at(b, 0, b.y + over), at(b, THICK, b.y + over), at(a, THICK, a.y + over)], [0, 1, 0], (_, k) => [(k === 1 || k === 2 ? long : 0) / TILE_METRES, k < 2 ? 0 : 0.07]);
      }
      if (!isBank) {
        mesh.brush = SHADE;
        const low = (s: Section, off: number): number => {
          const [x, , z] = across(s, off);
          return mesh.corner(x, s.y - GIRDER, z, 0, -1, 0);
        };
        const [p, q, r, u] = [low(a, al + THICK), low(b, bl + THICK), low(b, -br - THICK), low(a, -ar - THICK)];
        mesh.level(p, q, r, -1);
        mesh.level(p, r, u, -1);
      }
      // A viaduct that ends, or goes over into a bank, shows its end.
      for (const [s, next, way] of [[a, own[i - 2], -1], [b, own[i + 1], 1]] as const) {
        const ends = next === undefined || (!isBank && Math.min(s.y, next.y) < PIER_FROM);
        if (!ends || s.y < FLAT) continue;
        mesh.brush = CONCRETE;
        const [l, r] = [across(s, s.left + THICK), across(s, -s.right - THICK)];
        const foot = isBank ? 0 : Math.max(0, s.y - GIRDER);
        mesh.face([[l[0], foot, l[2]], [r[0], foot, r[2]], [r[0], s.y, r[2]], [l[0], s.y, l[2]]], [s.dx * way, 0, s.dz * way], (p, k) => [(k === 1 || k === 2 ? s.left + s.right : 0) / TILE_METRES, -p[1] / TILE_METRES]);
      }
      along += long;
    }
  }
}

const standing = new WeakMap<PlaceFile, readonly RailPier[]>();
/** Where the piers of the viaducts stand: beside roads and tracks, and in no building. Worked out once for a place. */
export function* railPierSteps(place: PlaceFile, tracks: readonly Track[], sections: readonly Section[][]): Steps<readonly RailPier[]> {
  const known = standing.get(place);
  if (known) return known;
  const around = aroundOf(place);
  const piers = yield* pierSteps(tracks, sections, (x, z) => {
    if (Math.hypot(x, z) > place.radius - 1 || around.roofAt(x, z, -1, 4) > 0) return false;
    const road = around.streetNear(x, z, 1.4, (s) => s.cls !== 'footpath' && s.cls !== 'steps');
    return road === null || road.off > 0.55;
  });
  standing.set(place, piers);
  return piers;
}

export function* drawPiers(mesh: MeshBuilder, place: PlaceFile, tracks: readonly Track[], sections: readonly Section[][]): Steps<void> {
  const piers = yield* railPierSteps(place, tracks, sections);
  for (const [n, { x, z, dx, dz, y, half, columns }] of piers.entries()) {
    if (n % 20 === 19) yield { done: 0, total: 1 };
    const top = y - GIRDER;
    const at = (u: number, v: number, h: number): Point => [x + dx * u + dz * v, h, z + dz * u - dx * v];
    const uv = (p: Point, k: number): [number, number] => [k === 1 || k === 2 ? 0.6 : 0, -p[1] / TILE_METRES];
    // A head that spreads under the deck, as wide as the tracks need.
    const [head, neck, wide] = [top - 0.55, top - 1.15, half * 0.86];
    mesh.brush = CONCRETE;
    for (const c of columns) {
      const ring = [[-COLUMN_ALONG, -COLUMN_ACROSS], [COLUMN_ALONG, -COLUMN_ACROSS], [COLUMN_ALONG, COLUMN_ACROSS], [-COLUMN_ALONG, COLUMN_ACROSS]] as const;
      ring.forEach(([u, v], i) => {
        const [p, q] = ring[(i + 1) % 4] as readonly [number, number];
        mesh.face([at(u, v + c, 0), at(p, q + c, 0), at(p, q + c, neck), at(u, v + c, neck)], [dx * (u + p) + dz * (v + q), 0, dz * (u + p) - dx * (v + q)], uv);
      });
    }
    const [foot, along] = [columns.length > 1 ? half * 0.52 + COLUMN_ACROSS : COLUMN_ACROSS, COLUMN_ALONG + 0.05];
    for (const way of [1, -1]) {
      mesh.brush = CONCRETE;
      mesh.face([at(along * way, -foot, neck), at(along * way, foot, neck), at(along * way, wide, head), at(along * way, wide, top), at(along * way, -wide, top), at(along * way, -wide, head)], [dx * way, 0, dz * way], (p) => [((p[0] - x) * dz - (p[2] - z) * dx) / TILE_METRES, -p[1] / TILE_METRES]);
      mesh.face([at(-along, wide * way, head), at(along, wide * way, head), at(along, wide * way, top), at(-along, wide * way, top)], [dz * way, 0, -dx * way], uv);
      mesh.brush = SHADE;
      mesh.face([at(-along, foot * way, neck), at(along, foot * way, neck), at(along, wide * way, head), at(-along, wide * way, head)], [dz * way * 0.5, -1, -dx * way * 0.5], uv);
    }
  }
}
