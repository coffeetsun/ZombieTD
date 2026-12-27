import type { Shape } from '../../core/planar.ts';
import { inCorners } from '../../core/poly.ts';
import type { Steps } from '../../core/steps.ts';
import { at, type Core, corners, INNER, liftBox, longOf, offBox, stairBox } from './cores.ts';
import { Ground } from './room.ts';

/** A straight corridor in the floor's own way of counting: along `u` or along `v`, from `from` to `to`, its middle at `line`. */
export interface Strip {
  way: 'u' | 'v';
  line: number;
  from: number;
  to: number;
}

/** Metres between the middles of a corridor's walls, unless somebody asks for wider ones. */
const WIDE = 1.6;
/** A room reaches no further than this from its corridor, unless somebody asks for deeper ones. */
const REACH = 9;
const SHORTEST = 2;
/** Square metres of floor that a corridor must bring near to be worth it. */
const WORTH = 30;
const MOST = 14;

/** The corridors of a floor: past every stair, joined where they can be, and more until every room can lie on one. */
export class Corridors {
  readonly ground: Ground;
  readonly strips: Strip[] = [];
  /** What lies between a corridor and a stair that stands a little back from it: it belongs to the corridor. */
  private bays: [x: number, z: number][][] = [];
  private readonly cores: readonly Core[];
  private readonly boxes: [u0: number, v0: number, u1: number, v1: number][];

  private readonly reach: number;
  private readonly most: number;
  private readonly wide: number;
  private readonly half: number;

  private readonly apart: number;

  /** `most` is how many there may be, and `apart` how many metres lie between two that run side by side. With `past` false none is laid for the sake of a stair. They go around the escalators in `around`. */
  constructor(shape: Shape, cores: readonly Core[], { reach = REACH, most = MOST, wide = WIDE, apart = 1.5, past = true, around = [] }: { around?: readonly Core[]; reach?: number; most?: number; wide?: number; apart?: number; past?: boolean } = {}) {
    [this.reach, this.most, this.wide, this.half, this.apart] = [reach, most, wide, wide / 2, apart];
    this.cores = cores;
    const quarter = Math.PI / 2;
    const [first] = cores;
    this.ground = new Ground(shape, first ? ((first.turn % quarter) + quarter) % quarter : undefined);
    const g = this.ground;
    this.boxes = [...cores, ...around].flatMap((c) => [stairBox(c), liftBox(c)].flatMap((b) => {
      if (!b) return [];
      const own = corners(c, b, INNER / 2).map((p) => g.toOwn(...p));
      const [us, vs] = [own.map((p) => p[0]), own.map((p) => p[1])];
      return [[Math.min(...us), Math.min(...vs), Math.max(...us), Math.max(...vs)] as [number, number, number, number]];
    }));
    if (past) for (const c of cores) {
      const [u, v] = g.toOwn(...at(c, -INNER / 2 - this.half, 0));
      const along = Math.abs(Math.cos(c.turn - g.turn)) > 0.5 ? 'v' : 'u';
      this.add(along, u, v);
    }
  }

  private add(way: Strip['way'], u: number, v: number): void {
    const [line, spot] = way === 'u' ? [v, u] : [u, v];
    const found = this.free(way, line).find(([a, b]) => a <= spot && b >= spot);
    if (!found || this.strips.some((s) => s.way === way && Math.abs(s.line - line) < this.wide && s.from < found[1] && s.to > found[0])) return;
    this.strips.push({ way, line, from: found[0], to: found[1] });
  }

  /** One right beside a pair of escalators, from before its one end to behind its other, on the side where it goes on further. */
  beside(c: Core, free: number): void {
    const way = Math.abs(Math.cos(c.turn - this.ground.turn)) > 0.5 ? 'u' : 'v';
    let best: Strip | null = null;
    for (const side of [1, -1]) {
      const [u, v] = this.ground.toOwn(...at(c, longOf(c) / 2, side * (c.lane + free + this.half - 0.02)));
      const [line, spot] = way === 'u' ? [v, u] : [u, v];
      const found = this.free(way, line).find(([a, b]) => a <= spot && b >= spot);
      if (found && found[1] - found[0] > longOf(c) && (!best || found[1] - found[0] > best.to - best.from)) best = { way, line, from: found[0], to: found[1] };
    }
    if (best) this.strips.push(best);
  }

  /** Where a corridor along this line has its full width. */
  private free(way: Strip['way'], line: number): [number, number][] {
    const g = this.ground;
    const [low, high] = [line - this.half, line + this.half];
    const shut: [number, number][] = [];
    const take = (a: number, b: number): void => void shut.push(a < b ? [a, b] : [b, a]);
    for (let i = 0; i < g.lines.length; i += 4) {
      const [p, q] = [g.toOwn(g.lines[i] as number, g.lines[i + 1] as number), g.toOwn(g.lines[i + 2] as number, g.lines[i + 3] as number)];
      const [s0, t0, s1, t1] = way === 'u' ? [p[0], p[1], q[0], q[1]] : [p[1], p[0], q[1], q[0]];
      if (Math.max(t0, t1) <= low || Math.min(t0, t1) >= high) continue;
      const where = (t: number): number => (Math.abs(t1 - t0) < 1e-9 ? s0 : s0 + ((s1 - s0) * (t - t0)) / (t1 - t0));
      const [a, b] = [Math.max(low, Math.min(t0, t1)), Math.min(high, Math.max(t0, t1))];
      if (Math.abs(t1 - t0) < 1e-9) take(s0, s1);
      else take(where(a), where(b));
    }
    for (const [u0, v0, u1, v1] of this.boxes) {
      const [s0, t0, s1, t1] = way === 'u' ? [u0, v0, u1, v1] : [v0, u0, v1, u1];
      if (t1 > low + 0.02 && t0 < high - 0.02) take(s0, s1);
    }
    shut.sort((a, b) => a[0] - b[0]);
    const out: [number, number][] = [];
    let end = shut[0]?.[1] ?? 0;
    for (const [a, b] of shut.slice(1)) {
      if (a - end >= SHORTEST) {
        const middle = (a + end) / 2;
        if (g.has(...g.fromOwn(...(way === 'u' ? ([middle, line] as const) : ([line, middle] as const))))) out.push([end, a]);
      }
      end = Math.max(end, b);
    }
    return out;
  }

  private meet(a: Strip, b: Strip): boolean {
    const box = (s: Strip): [number, number, number, number] => (s.way === 'u' ? [s.from, s.line - this.half, s.to, s.line + this.half] : [s.line - this.half, s.from, s.line + this.half, s.to]);
    const [p, q] = [box(a), box(b)];
    return Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > 1.3 && Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > 1.3;
  }

  /** The strips by which of them hang together. */
  private groups(): number[] {
    const group = this.strips.map((_, i) => i);
    for (let turn = 0; turn < this.strips.length; turn++) {
      this.strips.forEach((a, i) => this.strips.forEach((b, k) => {
        if (i < k && group[i] !== group[k] && this.meet(a, b)) {
          const [to, from] = [Math.min(group[i] as number, group[k] as number), Math.max(group[i] as number, group[k] as number)];
          group.forEach((g, n) => g === from && (group[n] = to));
        }
      }));
    }
    return group;
  }

  private near(s: Strip, u: number, v: number): boolean {
    const [along, across] = s.way === 'u' ? [u, v] : [v, u];
    return Math.abs(across - s.line) < this.reach && along > s.from - 3 && along < s.to + 3;
  }

  private bay(c: Core): void {
    const g = this.ground;
    const [u, v] = g.toOwn(...at(c, -INNER / 2, 0));
    const [fu, fv] = g.toOwn(...at(c, -INNER / 2 - 1, 0));
    const way = Math.abs(fu - u) > 0.5 ? 'v' : 'u';
    const [front, spot, ahead] = way === 'v' ? [u, v, fu - u] : [v, u, fv - v];
    for (const s of this.strips) {
      const gap = (s.line - front) * Math.sign(ahead) - this.half;
      if (s.way !== way || gap <= 0.002 || gap > 1.3 || spot < s.from || spot > s.to) continue;
      const lift = liftBox(c);
      const [v0, v1] = lift ? [Math.min(-c.lane, lift[1]), Math.max(c.lane, lift[3])] : [-c.lane, c.lane];
      this.bays.push([[-INNER / 2 - gap, v0 - INNER / 2], [-INNER / 2, v0 - INNER / 2], [-INNER / 2, v1 + INNER / 2], [-INNER / 2 - gap, v1 + INNER / 2]].map(([a, b]) => at(c, a as number, b as number)));
      return;
    }
  }

  /** More of them, until every room can lie on one. With `snug` one beside an outer wall lies right against it. */
  *grow(snug = false): Steps<void> {
    const first = this.strips.length;
    yield* this.spread();
    if (snug) for (const s of this.strips.slice(first)) this.lean(s);
    for (const c of this.cores) this.bay(c);
  }

  private lean(s: Strip): void {
    const g = this.ground;
    let by = 0;
    let near = 0.7;
    for (let i = 0; i < g.lines.length; i += 4) {
      const [p, q] = [g.toOwn(g.lines[i] as number, g.lines[i + 1] as number), g.toOwn(g.lines[i + 2] as number, g.lines[i + 3] as number)];
      const [s0, t0, s1, t1] = s.way === 'u' ? [p[0], p[1], q[0], q[1]] : [p[1], p[0], q[1], q[0]];
      if (Math.abs(t1 - t0) > 0.02) continue;
      const beside = Math.min(s.to, Math.max(s0, s1)) - Math.max(s.from, Math.min(s0, s1)) > 1;
      for (const side of [-this.half, this.half]) {
        const off = t0 - (s.line + side);
        // Or right in line with one further on, or a sliver would be left at its corner.
        if ((beside ? off * side > 0 : Math.abs(off) < 0.4) && Math.abs(off) < near) [by, near] = [off, Math.abs(off)];
      }
    }
    const moved = this.free(s.way, s.line + by).find(([a, b]) => a <= s.from + 0.5 && b >= s.to - 0.5);
    if (by !== 0 && moved) [s.line, s.from, s.to] = [s.line + by, moved[0], moved[1]];
  }

  private *spread(): Steps<void> {
    const { ground: g, cores } = this;
    const count = Math.min(350, Math.max(60, g.size / 4));
    const share = g.size / count;
    let left = g.spots(count).filter(([x, z]) => cores.every((c) => offBox(c, [0, -c.lane, longOf(c), c.lane], x, z) > 0)).map((p) => g.toOwn(...p));
    for (const s of this.strips) left = left.filter((p) => !this.near(s, ...p));
    const tries: Strip[] = [];
    const [u0, v0, u1, v1] = g.box;
    const step = Math.max(1, Math.max(u1 - u0, v1 - v0) / 60);
    for (const [way, a, b] of [['u', v0, v1], ['v', u0, u1]] as const) {
      for (let line = a + this.half + 0.1; line < b - this.half; line += step) {
        for (const [from, to] of this.free(way, line)) tries.push({ way, line, from, to });
        if (tries.length % 12 === 11) yield { done: 0, total: MOST };
      }
    }
    while (this.strips.length < this.most) {
      yield { done: this.strips.length, total: this.most };
      const group = this.groups();
      const apart = new Set(group).size;
      let best: { s: Strip; worth: number } | null = null;
      for (const s of tries) {
        const met = new Set(this.strips.flatMap((o, i) => (this.meet(s, o) ? [group[i] as number] : [])));
        if (this.strips.length > 0 && met.size === 0) continue;
        if (this.strips.some((o) => o.way === s.way && Math.abs(o.line - s.line) < this.wide + this.apart && o.from < s.to && o.to > s.from)) continue;
        const near = left.reduce((n, p) => n + (this.near(s, ...p) ? 1 : 0), 0) * share;
        const joins = apart > 1 && met.size > 1;
        if (near < WORTH && !joins) continue;
        // A longer way costs floor.
        const worth = near + (joins ? 400 : 0) - (s.to - s.from) * this.wide * 1.5;
        if (best === null || worth > best.worth + 1e-6) best = { s, worth };
      }
      if (!best || best.worth <= 0) return;
      const { s } = best;
      this.strips.push(s);
      left = left.filter((p) => !this.near(s, ...p));
    }
  }

  /** One more, as short as can be, into a part of the floor that no corridor touches. */
  extend(into: (x: number, z: number) => boolean): boolean {
    const g = this.ground;
    const [u0, v0, u1, v1] = g.box;
    let best: Strip | null = null;
    for (const [way, a, b] of [['u', v0, v1], ['v', u0, u1]] as const) {
      for (let line = a + this.half + 0.35; line < b - this.half - 0.3; line += 0.4) {
        for (const [from, to] of this.free(way, line)) {
          for (const o of this.strips) {
            // From where it leaves a corridor, either way, until it is well inside.
            const [near, far] = o.way === way ? [o.from, o.to] : [o.line - this.half, o.line + this.half];
            for (const s of [1, -1]) {
              const start = s > 0 ? Math.max(from, near) : Math.min(to, far);
              if (start < from - 1e-6 || start > to + 1e-6) continue;
              let deep = 0;
              for (let t = 0.2; t < 14 && start + s * t > from && start + s * t < to; t += 0.2) {
                const spot = g.fromOwn(...(way === 'u' ? ([start + s * t, line] as const) : ([line, start + s * t] as const)));
                deep = into(...spot) ? deep + 0.2 : 0;
                if (deep < 1.95) continue;
                const strip: Strip = { way, line, from: Math.min(start, start + s * t), to: Math.max(start, start + s * t) };
                if (this.strips.some((k) => this.meet(strip, k)) && (best === null || strip.to - strip.from < best.to - best.from - 1e-6)) best = strip;
                break;
              }
            }
          }
        }
      }
    }
    if (best) this.strips.push(best);
    return best !== null;
  }

  /** One more, as short as can be, to a hall that was cut out of the floor and that no corridor touches. Its corners are given. */
  touch(hall: readonly (readonly [number, number])[]): void {
    const own = hall.map((p) => this.ground.toOwn(...p));
    const [us, vs] = [own.map((p) => p[0]), own.map((p) => p[1])];
    const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
    let best: Strip | null = null;
    for (const [way, ends, a, b] of [['u', [u0, u1], v0, v1], ['v', [v0, v1], u0, u1]] as const) {
      for (const [k, edge] of ends.entries()) {
        const out = k === 0 ? -1 : 1;
        // One that runs along this side already.
        if (this.strips.some((s) => s.way !== way && Math.abs(s.line - out * this.half - edge) < 0.3 && Math.min(s.to, b) - Math.max(s.from, a) > 1.8)) return;
        for (let line = a + this.half + 0.2; line < b - this.half - 0.1; line += 0.4) {
          for (const s of this.strips) if (s.way === way && Math.abs(s.line - line) < 0.4 && Math.abs((out < 0 ? s.to : s.from) - edge) < 0.3) return;
          const found = this.free(way, line).find(([from, to]) => Math.abs((out < 0 ? to : from) - edge) < 0.3);
          if (!found) continue;
          for (const s of this.strips) {
            // As far as the corridor that it leaves from.
            const [near, far] = s.way === way ? [s.from, s.to] : [s.line - this.half, s.line + this.half];
            const strip: Strip = out < 0 ? { way, line, from: Math.max(found[0], far - this.wide), to: found[1] } : { way, line, from: found[0], to: Math.min(found[1], near + this.wide) };
            if (strip.to - strip.from > 0.5 && this.meet(strip, s) && (best === null || strip.to - strip.from < best.to - best.from - 1e-6)) best = strip;
          }
        }
      }
    }
    if (best) this.strips.push(best);
  }

  /** How much of the floor is near one of them, from 0 to 1. */
  share(): number {
    const spots = this.ground.spots(200).map((p) => this.ground.toOwn(...p));
    return spots.filter((p) => this.strips.some((s) => this.near(s, ...p))).length / Math.max(1, spots.length);
  }

  /** Whether a spot is on a corridor. */
  has(x: number, z: number): boolean {
    const [u, v] = this.ground.toOwn(x, z);
    return this.bays.some((b) => inCorners(b, x, z)) || this.strips.some((s) => (s.way === 'u' ? u > s.from && u < s.to && Math.abs(v - s.line) < this.half : v > s.from && v < s.to && Math.abs(u - s.line) < this.half));
  }

  /** The corners of every corridor. */
  boxesOf(): [x: number, z: number][][] {
    const g = this.ground;
    return [...this.bays, ...this.strips.map(({ way, line, from, to }) =>
      (way === 'u' ? ([[from, line - this.half], [to, line - this.half], [to, line + this.half], [from, line + this.half]] as const) : ([[line - this.half, from], [line + this.half, from], [line + this.half, to], [line - this.half, to]] as const)).map(([u, v]) => g.fromOwn(u, v)))];
  }
}
