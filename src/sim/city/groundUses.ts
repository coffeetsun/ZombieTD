import { type SurfaceId, tileIndex } from '../../content/surfaces.ts';
import type { Colour } from '../../core/colour.ts';
import { area } from '../../core/poly.ts';
import type { Ground } from '../place/shape.ts';
import { type Court, courtsOn, lieOf, spotIn } from './courts.ts';
import { type Brush, fillRings, type MeshBuilder, plain, soundRings, SURFACE } from './mesh.ts';

/** The pictures of grounds that are for something: play, sport, flowers, a pond's edge. Painted on the lawn, in order. */

const t = tileIndex;
const smooth = (a: SurfaceId, tint: Colour): Brush => ({ ...plain(t(a), tint), tiles: [t(a), t(a), t(a), 0], more: [0, 0, SURFACE.field, 0] });
const LOT = { ...smooth('asphalt-a', [246, 246, 248]), tiles: [t('asphalt-a'), t('asphalt-b'), t('asphalt-a'), 0] as const };
const [RUBBER, TRAIN, SOIL] = [smooth('render', [192, 146, 124]), smooth('render', [128, 146, 150]), smooth('earth', [172, 150, 134])];
/** Around a court, and on it. */
const COURTS: Readonly<Record<'tennis' | 'basketball', readonly [Brush, Brush]>> = {
  tennis: [smooth('render', [96, 134, 112]), smooth('render', [96, 128, 156])],
  basketball: [smooth('render', [112, 132, 124]), smooth('render', [196, 128, 96])],
};
const [MOWN, OTHER] = [smooth('grass-a', [236, 246, 226]), smooth('grass-b', [250, 255, 236])];
const LINE = plain(t('render'), [236, 234, 224]);
const KERB = plain(t('deck'), [214, 210, 204]);
/** Metres of grass that are mown one way, and how wide lines and kerbs are. */
const [BAND, PAINTED, EDGE] = [5.5, 0.09, 0.18];

export const isForSomething = ({ use, cls }: Ground): boolean => cls !== 'water' && use !== null && ['playground', 'fitness', 'bed', 'tennis', 'basketball', 'football', 'pitch', 'baseball', 'parking'].includes(use);

/** A straight flat strip. */
export function stripe(mesh: MeshBuilder, [ax, az]: readonly [number, number], [bx, bz]: readonly [number, number], width: number, y: number): void {
  const long = Math.hypot(bx - ax, bz - az);
  if (long < 1e-3) return;
  const [nx, nz] = [(-(bz - az) / long) * (width / 2), ((bx - ax) / long) * (width / 2)];
  const [p, q, r, s] = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]].map(([x, z]) => mesh.corner(x as number, y, z as number, 0, 1, 0)) as [number, number, number, number];
  mesh.level(p, r, q);
  mesh.level(p, s, r);
}

/** A strip along all of an outline. */
export function edging(mesh: MeshBuilder, ring: readonly number[], width: number, y: number, brush: Brush = KERB): void {
  mesh.brush = brush;
  for (let i = 0; i < ring.length; i += 2) {
    const k = (i + 2) % ring.length;
    const [ax, az, bx, bz] = [ring[i], ring[i + 1], ring[k], ring[k + 1]] as [number, number, number, number];
    const long = Math.hypot(bx - ax, bz - az) || 1;
    const [dx, dz] = [((bx - ax) / long) * width * 0.4, ((bz - az) / long) * width * 0.4];
    stripe(mesh, [ax - dx, az - dz], [bx + dx, bz + dz], width, y);
  }
}

function quad(mesh: MeshBuilder, court: Pick<Court, 'x' | 'z' | 'turn'>, u0: number, u1: number, v0: number, v1: number, y: number): void {
  const [a, b, c, d] = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => {
    const [x, z] = spotIn(court, u as number, v as number);
    return mesh.corner(x, y, z, 0, 1, 0);
  }) as [number, number, number, number];
  mesh.level(a, b, c);
  mesh.level(a, c, d);
}

/** The lines of a game, as pairs of ends and as rings, from the middle of its court. */
function linesOf({ game, long, wide }: Court): { lines: [number, number, number, number][]; rings: [number, number, number, number, number][] } {
  const [l, w] = [long / 2, wide / 2];
  const lines: [number, number, number, number][] = [[-l, -w, l, -w], [-l, w, l, w], [-l, -w, -l, w], [l, -w, l, w]];
  const rings: [number, number, number, number, number][] = [];
  if (game === 'tennis') lines.push([-l, -4.115, l, -4.115], [-l, 4.115, l, 4.115], [-6.4, -4.115, -6.4, 4.115], [6.4, -4.115, 6.4, 4.115], [-6.4, 0, 6.4, 0]);
  if (game === 'basketball' || game === 'half') {
    for (const way of game === 'half' ? [1] : [-1, 1]) {
      lines.push([l * way, -2.45, (l - 5.8) * way, -2.45], [l * way, 2.45, (l - 5.8) * way, 2.45], [(l - 5.8) * way, -2.45, (l - 5.8) * way, 2.45]);
      const [from, to] = way > 0 ? [Math.PI / 2, Math.PI * 1.5] : [-Math.PI / 2, Math.PI / 2];
      rings.push([(l - 5.8) * way, 0, 1.8, from, to], [(l - 1.575) * way, 0, 6.6, from, to]);
    }
    if (game === 'basketball') {
      lines.push([0, -w, 0, w]);
      rings.push([0, 0, 1.8, 0, Math.PI * 2]);
    }
  }
  if (game === 'football') {
    lines.push([0, -w, 0, w]);
    rings.push([0, 0, Math.min(9.15, w * 0.3), 0, Math.PI * 2]);
    // The boxes before the goals shrink with a small field.
    const share = Math.min(1, long / 100, wide / 60);
    for (const way of [-1, 1]) for (const [deep, half] of [[16.5, 20.15], [5.5, 9.16]] as const) {
      const [d, h] = [deep * share, half * share];
      lines.push([l * way, -h, (l - d) * way, -h], [l * way, h, (l - d) * way, h], [(l - d) * way, -h, (l - d) * way, h]);
    }
  }
  return { lines, rings };
}

function drawLines(mesh: MeshBuilder, court: Court, y: number): void {
  if (court.game === 'grass') return;
  mesh.brush = LINE;
  const { lines, rings } = linesOf(court);
  for (const [a, b, c, d] of lines) stripe(mesh, spotIn(court, a, b), spotIn(court, c, d), PAINTED, y);
  for (const [u, v, r, from, to] of rings) {
    const n = Math.max(6, Math.round((to - from) * Math.sqrt(r) * 2.6));
    const at = (k: number): [number, number] => {
      const a = from + ((to - from) * k) / n;
      return spotIn(court, u + r * Math.cos(a), v + r * Math.sin(a));
    };
    for (let k = 0; k < n; k++) stripe(mesh, at(k), at(k + 1), PAINTED, y);
  }
}

/** One ground for something, on the lawn or in place of it. */
export function drawGroundUse(mesh: MeshBuilder, ground: Ground, y: number): void {
  const { use } = ground;
  const rings = soundRings(ground.rings);
  const triangles = rings && fillRings(rings);
  if (!rings || !triangles) return;
  const fill = (brush: Brush): void => {
    mesh.brush = brush;
    mesh.flat(rings, triangles, y);
  };
  if (use === 'playground' || use === 'fitness' || use === 'bed') {
    // Meadows that the map calls playgrounds stay green.
    if (use !== 'playground' || Math.abs(area(rings[0] as number[])) < 1600) fill(use === 'bed' ? SOIL : use === 'fitness' ? TRAIN : RUBBER);
    for (const ring of rings) edging(mesh, ring, EDGE, y);
    return;
  }
  if (use === 'parking') return fill(LOT);
  const courts = courtsOn({ ...ground, rings });
  if (use === 'tennis' || use === 'basketball') {
    const [around, on] = COURTS[use];
    fill(around);
    mesh.brush = on;
    for (const c of courts) quad(mesh, c, -c.long / 2, c.long / 2, -c.wide / 2, c.wide / 2, y);
  } else {
    fill(MOWN);
    const lie = courts[0] ?? lieOf(rings[0] as number[]);
    mesh.brush = OTHER;
    // Every second band is mown the other way.
    for (let n = 0, u = -lie.long / 2; u < lie.long / 2 - 1; n++, u += BAND) if (courts.length > 0 && n % 2 === 0) quad(mesh, lie, u, Math.min(lie.long / 2, u + BAND), -lie.wide / 2, lie.wide / 2, y);
  }
  for (const c of courts) drawLines(mesh, c, y);
}
