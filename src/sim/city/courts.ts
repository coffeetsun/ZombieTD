import { contains } from '../../core/poly.ts';
import type { Ground } from '../place/shape.ts';

/** Where the games are on a pitch: how many courts of real size fit on it, and which way they lie. */

/** A rectangle: its middle, the way of its long side, and how long and wide it is. */
export interface Rect {
  x: number;
  z: number;
  turn: number;
  long: number;
  wide: number;
}
export interface Court extends Rect {
  game: 'tennis' | 'basketball' | 'half' | 'football' | 'grass';
}

/** The box around an outline that lies along its longest edge. */
export function lieOf(ring: readonly number[]): Rect {
  let [far, turn] = [0, 0];
  for (let i = 0; i < ring.length; i += 2) {
    const k = (i + 2) % ring.length;
    const [dx, dz] = [(ring[k] as number) - (ring[i] as number), (ring[k + 1] as number) - (ring[i + 1] as number)];
    if (Math.hypot(dx, dz) > far) [far, turn] = [Math.hypot(dx, dz), Math.atan2(dz, dx)];
  }
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < ring.length; i += 2) {
    const [x, z] = [ring[i] as number, ring[i + 1] as number];
    const [u, v] = [x * c + z * s, z * c - x * s];
    [u0, u1, v0, v1] = [Math.min(u0, u), Math.max(u1, u), Math.min(v0, v), Math.max(v1, v)];
  }
  const [u, v] = [(u0 + u1) / 2, (v0 + v1) / 2];
  const [long, wide] = [u1 - u0, v1 - v0];
  const at = { x: u * c - v * s, z: u * s + v * c };
  return long >= wide ? { ...at, turn, long, wide } : { ...at, turn: turn + Math.PI / 2, long: wide, wide: long };
}

/** A spot of a rectangle: so far along it and across it from its middle. */
export const spotIn = ({ x, z, turn }: Pick<Rect, 'x' | 'z' | 'turn'>, u: number, v: number): [number, number] => [x + u * Math.cos(turn) - v * Math.sin(turn), z + u * Math.sin(turn) + v * Math.cos(turn)];

/** Each game's court in metres, and the room that it needs with the space around it. */
const SIZES = {
  tennis: { long: 23.77, wide: 10.97, room: [30, 14.5] },
  basketball: { long: 28, wide: 15, room: [29.4, 16.4] },
  half: { long: 14, wide: 15, room: [15, 15.6] },
} as const;

function many(lie: Rect, game: keyof typeof SIZES, rings: readonly (readonly number[])[]): Court[] {
  const { long, wide, room } = SIZES[game];
  let best: Court[] = [];
  for (const across of [false, true]) {
    const [l, w] = across ? [lie.wide, lie.long] : [lie.long, lie.wide];
    let [n, m] = [Math.floor(l / room[0]), Math.floor(w / room[1])];
    // One alone may fill its ground to the edge.
    if (n === 0 && l >= long + 0.4) n = 1;
    if (m === 0 && w >= wide + 0.4) m = 1;
    const list: Court[] = [];
    const frame = { x: lie.x, z: lie.z, turn: lie.turn + (across ? Math.PI / 2 : 0) };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const [x, z] = spotIn(frame, ((i + 0.5) / n - 0.5) * l, ((j + 0.5) / m - 0.5) * w);
      const court: Court = { x, z, turn: frame.turn, long, wide, game };
      if ([[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([u, v]) => contains(rings, ...spotIn(court, ((u as number) * long) / 2, ((v as number) * wide) / 2)))) list.push(court);
    }
    if (list.length > best.length) best = list;
  }
  return best;
}

/** The courts on a piece of ground. None where it is no pitch, or too small for one. */
export function courtsOn({ rings, use }: Ground): Court[] {
  const lie = lieOf(rings[0] ?? []);
  if (use === 'tennis') return many(lie, 'tennis', rings);
  if (use === 'basketball') {
    const whole = many(lie, 'basketball', rings);
    return whole.length > 0 ? whole : many(lie, 'half', rings);
  }
  if (use !== 'football' && use !== 'pitch' && use !== 'baseball') return [];
  const [long, wide] = [Math.min(105, lie.long - 3), Math.min(68, lie.wide - 3)];
  if (long < 14 || wide < 8) return [];
  const court: Court = { ...lie, long, wide: Math.min(wide, long * 0.75), game: use === 'football' ? 'football' : 'grass' };
  // An outline of any other shape has the field where it has room.
  for (const share of [1, 0.85, 0.7, 0.55]) {
    const own = { ...court, long: court.long * share, wide: court.wide * share };
    if ([[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([u, v]) => contains(rings, ...spotIn(own, ((u as number) * own.long) / 2, ((v as number) * own.wide) / 2)))) return [own];
  }
  return [];
}
