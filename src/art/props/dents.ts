import { CAR_BODIES } from '../../content/props.ts';
import { tileIndex } from '../../content/surfaces.ts';
import { hash32 } from '../../core/rng.ts';
import type { MeshData } from '../../sim/city/mesh.ts';
import type { Dents } from '../../sim/vehicle/crash.ts';
import { CAR_AT, CAR_LAMPS_AT, type Region } from './pictures.ts';

/**
 * What a crash does to the model of a car: its nose is pushed in, its bonnet buckles, a side is creased, and a lamp is
 * out. It is the same model with its panels bent, in its own colours, and the same every time. The blow is on its right:
 * whoever draws one that was hit on its left turns the model over.
 */

interface Blow {
  /** Metres that the corner is pushed back, and how much of that the other corner is. */
  deep: number;
  other: number;
  /** Metres that the bonnet rises in a ridge, that the wing is pulled in, and that the doors are. */
  ridge: number;
  pull: number;
  crease: number;
  /** Whether the other lamp is out as well, and the front wheel askew. */
  ruined: boolean;
}
const BLOWS: Readonly<Record<Exclude<Dents, 0>, Blow>> = {
  1: { deep: 0.15, other: 0, ridge: 0.05, pull: 0.06, crease: 0, ruined: false },
  2: { deep: 0.36, other: 0.25, ridge: 0.16, pull: 0.12, crease: 0.07, ruined: false },
  3: { deep: 0.55, other: 0.75, ridge: 0.3, pull: 0.16, crease: 0.12, ruined: true },
};
/** Panels that bend are cut into pieces no longer than this. */
const PIECE = 0.45;
/** The share of the bonnet that a blow may take: what is behind it, with those who sit there, stays whole. */
const MOST = 0.62;
/** How much darker the paint is in a fold, at the most. */
const FOLDS = 0.3;

type Vec = readonly [number, number, number];
interface Corner {
  at: Vec;
  uv: readonly [number, number];
}
type Triangle = readonly [Corner, Corner, Corner];

/** The same for a spot each time, to the centimetre. */
const luckAt = ([x, y, z]: Vec, salt: number): number => hash32((Math.round(x * 100) + 512) * 1024 + Math.round(y * 100) + 512, (Math.round(z * 100) + 512) * 8 + salt) / 2 ** 32;
const middle = (a: Corner, b: Corner): Corner => ({ at: [(a.at[0] + b.at[0]) / 2, (a.at[1] + b.at[1]) / 2, (a.at[2] + b.at[2]) / 2], uv: [(a.uv[0] + b.uv[0]) / 2, (a.uv[1] + b.uv[1]) / 2] });
const apart = (a: Vec, b: Vec): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const within = ([x, y, w, h]: Region, [u, v]: readonly [number, number]): boolean => u * 96 > x && u * 96 < x + w && v * 96 > y && v * 96 < y + h;
const centre = (t: Triangle): readonly [number, number] => [(t[0].uv[0] + t[1].uv[0] + t[2].uv[0]) / 3, (t[0].uv[1] + t[1].uv[1] + t[2].uv[1]) / 3];

/** Whether a spot is on the bonnet or before it, or on the doors where they are creased. */
const isOnNose = ({ long, hood }: (typeof CAR_BODIES)[number], x: number): boolean => x > long / 2 - hood;
const isOnDoors = ({ long, wide, waist }: (typeof CAR_BODIES)[number], [x, y, z]: Vec): boolean => Math.abs(z - wide / 2) < 0.01 && y > 0.3 && y < waist - 0.03 && x > 0.9 - long / 2;

/** Where a spot of a body's panels is after a blow. What is not near it stays where it is. */
export function dentedAt(body: (typeof CAR_BODIES)[number], dents: Dents, at: Vec): Vec {
  if (dents === 0) return at;
  const { deep, other, ridge, pull, crease } = BLOWS[dents];
  const [x, y, z] = at;
  const { long, wide, waist, hood } = body;
  const [front, half] = [long / 2, wide / 2];
  const right = Math.max(0, Math.min(1, (z / half + 1) / 2));
  if (!isOnNose(body, x) && !(crease > 0 && isOnDoors(body, at))) return at;
  const luck = luckAt(at, 1);
  if (isOnNose(body, x)) {
    const near = Math.min(1, (x - (front - hood)) / hood);
    // The corner that was hit goes furthest, and what is low is held by the frame.
    const share = other + (1 - other) * right ** 1.6;
    const back = Math.min(deep, hood * MOST) * near ** 1.3 * share * (0.7 + 0.45 * luck) * (y < 0.35 ? 0.72 : 1);
    const isTop = y > waist - 0.2;
    const rises = isTop ? ridge * Math.sin(Math.PI * Math.min(1, near * 1.15)) * share * (0.45 + 0.75 * luckAt(at, 2)) : 0;
    const edge = Math.max(0, Math.min(1, (Math.abs(z) / half - 0.7) / 0.3));
    return [x - back, y + rises, z - Math.sign(z) * edge * pull * near ** 0.5 * share * luckAt(at, 3)];
  }
  // Along the doors on the same side, between the sill and the glass.
  return [x, y, z - crease * Math.sin((Math.PI * (y - 0.3)) / (waist - 0.33)) * (0.35 + 0.65 * luck)];
}

/** Cuts triangles in two until what bends has corners enough. Whether an edge is cut is asked of the edge alone, so that no gap opens between two that share it. */
function cutUp(list: readonly Triangle[], moves: (at: Vec) => boolean): Triangle[] {
  const isCut = (a: Corner, b: Corner): boolean => apart(a.at, b.at) > PIECE && (moves(a.at) || moves(b.at) || moves(middle(a, b).at));
  let now = [...list];
  for (let pass = 0; pass < 5; pass++) {
    const next: Triangle[] = [];
    let some = false;
    for (const [a, b, c] of now) {
      const [ab, bc, ca] = [isCut(a, b) ? middle(a, b) : null, isCut(b, c) ? middle(b, c) : null, isCut(c, a) ? middle(c, a) : null];
      if (!ab && !bc && !ca) {
        next.push([a, b, c]);
        continue;
      }
      some = true;
      if (ab && bc && ca) next.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
      else {
        // Turned so that the first edge is cut and the last is not.
        const [p, q, r, pq, qr] = ab && !ca ? [a, b, c, ab, bc] : bc && !ab ? [b, c, a, bc, ca] : ([c, a, b, ca as Corner, ab] as const);
        const first = pq as Corner;
        if (qr) next.push([p, first, r], [first, q, qr], [first, qr, r]);
        else next.push([p, first, r], [first, q, r]);
      }
    }
    now = next;
    if (!some) break;
  }
  return now;
}

/** The part of a flat piece on one side of a line across its picture: `axis` 0 for upright lines. */
function sideOf(piece: readonly Corner[], axis: 0 | 1, line: number, above: boolean): Corner[] {
  const out: Corner[] = [];
  const off = (c: Corner): number => (c.uv[axis] * 96 - line) * (above ? 1 : -1);
  piece.forEach((a, i) => {
    const b = piece[(i + 1) % piece.length] as Corner;
    const [da, db] = [off(a), off(b)];
    if (da >= 0) out.push(a);
    if (da >= 0 === db >= 0) return;
    const t = da / (da - db);
    const mix = (p: number, q: number): number => p + (q - p) * t;
    out.push({ at: [mix(a.at[0], b.at[0]), mix(a.at[1], b.at[1]), mix(a.at[2], b.at[2])], uv: [mix(a.uv[0], b.uv[0]), mix(a.uv[1], b.uv[1])] });
  });
  return out;
}

/** Puts out the lamp that a triangle shows at that spot of the picture: there it shows the dark behind it. */
function putOut(t: Triangle, [x, y, w, h]: Region): Triangle[] {
  const out: Triangle[] = [];
  const keep = (piece: readonly Corner[]): void => {
    for (let i = 1; i + 1 < piece.length; i++) out.push([piece[0] as Corner, piece[i] as Corner, piece[i + 1] as Corner]);
  };
  let rest: Corner[] = [...t];
  for (const [axis, line, inner] of [[0, x, true], [0, x + w, false], [1, y, true], [1, y + h, false]] as const) {
    if (rest.length < 3) return [t];
    keep(sideOf(rest, axis, line, !inner));
    rest = sideOf(rest, axis, line, inner);
  }
  if (rest.length < 3) return [t];
  const [dx, dy] = [CAR_AT.dark[0] + 1, CAR_AT.dark[1] + 1];
  keep(rest.map(({ at, uv }) => ({ at, uv: [(dx + uv[0] * 96 - x) / 96, (dy + uv[1] * 96 - y) / 96] })));
  return out;
}

/** The model of a car after a blow. With no dents it is the model as it was, the very same. */
export function dentedModel(model: MeshData, body: (typeof CAR_BODIES)[number], dents: Dents): MeshData {
  if (dents === 0) return model;
  const { ruined, crease } = BLOWS[dents];
  const own = tileIndex('car');
  const moves = (at: Vec): boolean => isOnNose(body, at[0]) || (crease > 0 && isOnDoors(body, at));
  const out = { positions: [] as number[], normals: [] as number[], uvs: [] as number[], tiles: [] as number[], more: [] as number[], tints: [] as number[], facts: [] as number[], walls: [] as number[] };
  const put = (t: Triangle, normal: Vec, from: number, tint: number): void => {
    for (const { at, uv } of t) {
      out.positions.push(at[0], at[1], at[2]);
      out.normals.push(normal[0], normal[1], normal[2]);
      out.uvs.push(uv[0], uv[1]);
      for (let k = from * 4; k < from * 4 + 4; k++) {
        out.tiles.push(model.tiles[k] as number);
        out.more.push(model.more[k] as number);
        out.tints.push(k % 4 < 3 ? Math.round((model.tints[k] as number) * tint) : (model.tints[k] as number));
        out.facts.push(model.facts[k] as number);
        out.walls.push(model.walls[k] as number);
      }
    }
  };
  for (let i = 0; i < model.indexes.length; i += 3) {
    const [first, second, third] = [0, 1, 2].map((k) => model.indexes[i + k] as number) as [number, number, number];
    const cornerOf = (c: number): Corner => ({ at: [model.positions[c * 3] as number, model.positions[c * 3 + 1] as number, model.positions[c * 3 + 2] as number], uv: [model.uvs[c * 2] as number, model.uvs[c * 2 + 1] as number] });
    const whole: Triangle = [cornerOf(first), cornerOf(second), cornerOf(third)];
    const was: Vec = [model.normals[first * 3] as number, model.normals[first * 3 + 1] as number, model.normals[first * 3 + 2] as number];
    const isWheel = model.tiles[first * 4] === own && within(CAR_AT.wheel, centre(whole));
    if (model.tiles[first * 4] !== own || isWheel) {
      // The front wheel on that side points somewhere else.
      const askew = isWheel && ruined && whole[0].at[2] > 0 && whole[0].at[0] > 0;
      put(askew ? (whole.map(({ at: [x, y, z], uv }) => ({ at: [x - 0.06, y, z - 0.02 + (x - (body.long / 2 - 0.78)) * 0.3 - (y - 0.32) * 0.16] as Vec, uv })) as unknown as Triangle) : whole, was, first, 1);
      continue;
    }
    for (const piece of cutUp([whole], moves)) {
      const bent = piece.map(({ at, uv }) => ({ at: dentedAt(body, dents, at), uv })) as unknown as Triangle;
      const most = Math.max(...piece.map((c, k) => apart(c.at, (bent[k] as Corner).at)));
      if (most === 0) {
        put(piece, was, first, 1);
        continue;
      }
      const normal = facing(bent);
      if (!normal) continue;
      const tint = 1 - FOLDS * Math.min(1, most / 0.12) * luckAt(bent[0].at, 4);
      const lamps: readonly Region[] = Math.abs(was[2]) > 0.9 ? (was[2] > 0 || ruined ? [CAR_LAMPS_AT.side] : []) : was[0] > 0.9 ? [CAR_LAMPS_AT.right, ...(ruined ? [CAR_LAMPS_AT.left] : [])] : [];
      let parts: Triangle[] = [bent];
      for (const lamp of lamps) parts = parts.flatMap((p) => putOut(p, lamp));
      for (const p of parts) if (facing(p)) put(p, normal, first, tint);
    }
  }
  return {
    positions: new Float32Array(out.positions), normals: new Float32Array(out.normals), uvs: new Float32Array(out.uvs), tiles: new Uint8Array(out.tiles), more: new Uint8Array(out.more), tints: new Uint8Array(out.tints), facts: new Float32Array(out.facts), walls: new Float32Array(out.walls),
    indexes: Uint32Array.from({ length: out.positions.length / 3 }, (_, k) => k),
  };
}

/** Which way a triangle looks, by the order of its corners. Null for one with no area. */
function facing([a, b, c]: Triangle): Vec | null {
  const [ux, uy, uz, vx, vy, vz] = [b.at[0] - a.at[0], b.at[1] - a.at[1], b.at[2] - a.at[2], c.at[0] - a.at[0], c.at[1] - a.at[1], c.at[2] - a.at[2]];
  const n: Vec = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const long = Math.hypot(...n);
  if (long < 1e-7) return null;
  return [n[0] / long, n[1] / long, n[2] / long];
}
