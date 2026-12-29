import type { VehicleFacts } from '../../src/content/vehicles.ts';
import type { WalkMap } from '../../src/sim/city/walk.ts';
import { indexAt, room } from '../../src/sim/city/walk.ts';
import type { Hands, Motion } from '../../src/sim/vehicle/drive.ts';

/** A way for something with wheels, and hands that keep it on that way: what a player's eyes and thumbs do. Points are flat: [x0, z0, x1, z1, ...]. */
type At = { x: number; z: number };
const CELL = 1;
/** Metres around the two ends within which a way is looked for. */
const AROUND = 90;
/** What a metre costs that is no road, for a car and for two wheels. */
const [OFF_ROAD, BESIDE] = [3.5, 1.25];

/** The way from here to there with so much room to both sides, or null when there is none. It ends as near as such a thing gets, and within `near` metres. */
export function wayFor(map: WalkMap, from: At, to: At, { wide, is }: Pick<VehicleFacts, 'wide' | 'is'>, near = 12): number[] | null {
  // The map knows of no more room than a metre.
  const needs = Math.min(0.97, wide / 2 + (is === 'car' ? 0.3 : 0.2));
  const [x0, z0] = [Math.min(from.x, to.x) - AROUND, Math.min(from.z, to.z) - AROUND];
  const [w, h] = [Math.ceil((Math.abs(from.x - to.x) + 2 * AROUND) / CELL), Math.ceil((Math.abs(from.z - to.z) + 2 * AROUND) / CELL)];
  const cost = new Float32Array(w * h).fill(Infinity);
  const came = new Int32Array(w * h).fill(-1);
  const each = new Float32Array(w * h).fill(-1);
  const cellOf = ({ x, z }: At): number => Math.round((z - z0) / CELL) * w + Math.round((x - x0) / CELL);
  const [start, goal] = [cellOf(from), cellOf(to)];
  const [gx, gz] = [goal % w, Math.floor(goal / w)];
  const weigh = (i: number): number => {
    const had = each[i] as number;
    if (had >= 0) return had;
    const [x, z] = [x0 + (i % w) * CELL, z0 + Math.floor(i / w) * CELL];
    const r = room(map, x, z, 0);
    // The first metres lead out of wherever it stands, between others like it.
    const far = Math.hypot(x - from.x, z - from.z);
    const out = far < 2.5 || (far < 11 && r > wide / 2 - 0.12);
    const isRoad = (map.cost[indexAt(map, x, z)] ?? 0) > 10;
    // Dearer where something stands a step further on.
    const tight = is === 'car' && ([[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]] as const).some(([dx, dz]) => room(map, x + dx, z + dz, 0) < needs);
    const own = r < needs && !out ? Infinity : (isRoad ? 1 : is === 'car' ? OFF_ROAD : BESIDE) * (tight ? 4 : r < Math.min(1, needs + 0.5) ? 1.4 : 1);
    each[i] = own;
    return own;
  };
  const far = (i: number): number => Math.hypot((i % w) - gx, Math.floor(i / w) - gz) * CELL;
  // A heap of cells by what they cost and what is left.
  const heap: number[] = [];
  const rank = new Float32Array(w * h).fill(Infinity);
  const up = (i: number): void => {
    let k = heap.push(i) - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if ((rank[heap[p] as number] as number) <= (rank[heap[k] as number] as number)) break;
      [heap[p], heap[k]] = [heap[k] as number, heap[p] as number];
      k = p;
    }
  };
  const down = (): number => {
    const first = heap[0] as number;
    const last = heap.pop() as number;
    if (heap.length > 0) {
      heap[0] = last;
      for (let k = 0; ; ) {
        let m = k;
        for (const c of [2 * k + 1, 2 * k + 2]) if (c < heap.length && (rank[heap[c] as number] as number) < (rank[heap[m] as number] as number)) m = c;
        if (m === k) break;
        [heap[k], heap[m]] = [heap[m] as number, heap[k] as number];
        k = m;
      }
    }
    return first;
  };
  cost[start] = 0;
  rank[start] = far(start);
  up(start);
  const done = new Uint8Array(w * h);
  let best = start;
  while (heap.length > 0) {
    const i = down();
    if (done[i]) continue;
    done[i] = 1;
    if (far(i) < far(best)) best = i;
    if (i === goal) break;
    const [cx, cz] = [i % w, Math.floor(i / w)];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const [x, z] = [cx + dx, cz + dz];
      if ((dx === 0 && dz === 0) || x < 0 || z < 0 || x >= w || z >= h) continue;
      const j = z * w + x;
      if (done[j]) continue;
      const next = (cost[i] as number) + weigh(j) * (dx !== 0 && dz !== 0 ? 1.4142 : 1) * CELL;
      if (next >= (cost[j] as number)) continue;
      cost[j] = next;
      came[j] = i;
      rank[j] = next + far(j);
      up(j);
    }
  }
  if (far(best) > near) return null;
  const line: number[] = [];
  for (let i = best; i !== -1; i = came[i] as number) line.unshift(x0 + (i % w) * CELL, z0 + Math.floor(i / w) * CELL);
  // The corners of the squares are smoothed away, where there is room for it.
  for (let round = 0; round < 12; round++) for (let i = 2; i + 3 < line.length; i += 2) {
    const [x, z] = [0, 1].map((k) => ((line[i + k - 2] as number) + 2 * (line[i + k] as number) + (line[i + k + 2] as number)) / 4) as [number, number];
    if (room(map, x, z, 0) >= needs - 0.02) [line[i], line[i + 1]] = [x, z];
  }
  return line;
}

/** Hands at the wheel along a way. `bold` is how fast they take it: 1 is all that it does. */
export class Chauffeur {
  readonly way: readonly number[];
  readonly facts: VehicleFacts;
  readonly bold: number;
  private nth = 0;
  private stood = 0;
  private backs = 0;
  /** How often it stood before something and had to back out. */
  stuck = 0;
  constructor(way: readonly number[], facts: VehicleFacts, bold: number) {
    [this.way, this.facts, this.bold] = [way, facts, bold];
  }
  private at(i: number): At {
    const k = Math.max(0, Math.min(this.way.length / 2 - 1, i)) * 2;
    return { x: this.way[k] as number, z: this.way[k + 1] as number };
  }
  /** Metres of the way that are left. */
  left(): number {
    return (this.way.length / 2 - 1 - this.nth) * CELL;
  }
  hands(m: Motion, dt: number): Hands {
    const { x, z, turn } = m.at;
    const { facts } = this;
    // Where along it they are by now.
    let least = Infinity;
    let own = this.nth;
    for (let i = this.nth; i < Math.min(this.way.length / 2, this.nth + 14); i++) {
      const p = this.at(i);
      const far = Math.hypot(p.x - x, p.z - z);
      if (far < least) [least, own] = [far, i];
    }
    this.nth = own;
    const pace = Math.abs(m.speed);
    const isCar = facts.is === 'car';
    const ahead = this.at(own + Math.round((isCar ? 4.5 : 2) + pace * (isCar ? 0.55 : 0.45)));
    const off = Math.atan2(Math.sin(Math.atan2(ahead.z - z, ahead.x - x) - turn), Math.cos(Math.atan2(ahead.z - z, ahead.x - x) - turn));
    const long = Math.max(1, Math.hypot(ahead.x - x, ahead.z - z));
    const wheel = Math.max(-1, Math.min(1, (2 * Math.sin(off) * facts.circle) / long * (Math.abs(off) > 1.5 ? 3 : 1)));
    this.stood = pace < 0.35 ? this.stood + dt : 0;
    if (this.backs > 0) {
      this.backs -= dt;
      return { wheel: -Math.sign(wheel || 1), pedal: -0.7 };
    }
    if (this.stood > 1.6) {
      [this.stood, this.backs] = [0, (isCar ? 1.6 : 1) + (this.stuck % 3) * 0.7];
      this.stuck++;
    }
    // How hard the way bends within what it takes to brake.
    let bends = 0;
    for (let i = 3; i < 5 + pace * 1.4; i += 2) {
      const [a, b, c] = [this.at(own + i - 3), this.at(own + i), this.at(own + i + 3)];
      const by = Math.atan2(c.z - b.z, c.x - b.x) - Math.atan2(b.z - a.z, b.x - a.x);
      bends = Math.max(bends, Math.abs(Math.atan2(Math.sin(by), Math.cos(by))) / 3);
    }
    const round = Math.sqrt((facts.grip * 0.7) / Math.max(0.01, bends)) * (0.55 + this.bold * 0.45);
    const comes = Math.sqrt(2 * facts.brakes * 0.45 * Math.max(0.2, this.left()));
    const wants = Math.min(facts.top * this.bold, Math.max(1.8, round), Math.max(1, comes), Math.abs(off) > 0.9 ? 2.2 : Math.abs(off) > 0.45 ? 5 : Infinity, this.nth < 9 ? 2.5 : Infinity);
    return { wheel, pedal: m.speed < wants - 0.2 ? 1 : m.speed > wants + 0.8 ? -0.8 : 0.15 };
  }
}
