import type { AreaUse } from '../../content/mapped.ts';
import { area, centroid, contains, distanceToRing, simplify } from '../../core/poly.ts';
import type { Rng } from '../../core/rng.ts';
import { Lawn, type Spot2 } from './lawn.ts';
import type { Building, Ground, MapSpot, Street, Structure } from './shape.ts';

/**
 * What is in a park of which the map only has the outline: paths that join its gates, a round place where they meet,
 * a playground, a fitness corner, a shelter, a pond, a court and flower beds, as many as its size asks for. Whatever
 * the map does know of a park is left as it is, and only what it lacks is added. All of it goes into the place file
 * as streets, ground and structures, like the map's own.
 */

export interface Laid {
  streets: Street[];
  ground: Ground[];
  structures: Structure[];
  spots: MapSpot[];
}

type Known = Pick<Laid, 'streets' | 'ground' | 'structures'> & { buildings: readonly Pick<Building, 'rings' | 'parts'>[]; radius: number; /** Trees, benches and whatever else the map knows the spot of. */ stands: readonly Spot2[] };

/** Smaller greens than this are the green of a street. */
const SMALLEST = 120;
/** Squares of a park along its side, their sides at least and at most in metres, and how many of them there may be. */
const [ACROSS, FINEST, COARSEST, MOST_SQUARES] = [80, 0.7, 4, 26_000];
/** Metres of path that a park has for each square metre when the map knows its paths. */
const MAPPED = 0.014;
/** How far a street may be from the edge of a park that is entered from it, and metres between two gates. */
const [REACH, BETWEEN] = [9, 60];
/** Widths of paths, in metres. */
const [WIDE, NARROW] = [2.4, 1.6];
/** Metres that a second way is from the first at least, on the whole, and more in a large park. */
const APART = 4;
/** Room between a path and what stands beside it. */
const BESIDE = 0.7;

const round = (v: number): number => Math.round(v * 100) / 100 + 0;
const isWay = (s: Street): boolean => s.cls === 'footpath' || s.cls === 'steps';

const path = (pts: number[], width: number): Street => ({ pts: pts.map(round), cls: 'footpath', width, level: 'ground', use: 'path', oneWay: 0, tier: 0 });
const piece = (ring: number[], use: AreaUse, cls: Ground['cls'] = 'green'): Ground => ({ rings: [ring.map(round)], cls, use });

/** Corners of a rectangle turned by `turn`, in the way that outlines go. */
function rect({ x, z }: Spot2, long: number, wide: number, turn: number): number[] {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [[-long, -wide], [long, -wide], [long, wide], [-long, wide]].flatMap(([u, v]) => [x + ((u as number) * c - (v as number) * s) / 2, z + ((u as number) * s + (v as number) * c) / 2]);
}
/** A round thing, or one with bays: `bays` says how much it swells and shrinks. */
const blob = ({ x, z }: Spot2, r: number, corners: number, bays = 0, luck = 0): number[] => Array.from({ length: corners }, (_, i) => {
  const a = (i / corners) * Math.PI * 2;
  const own = r * (1 + bays * (0.6 * Math.sin(2 * a + luck * 6.28) + 0.4 * Math.sin(3 * a + luck * 17)));
  return [x + Math.cos(a) * own, z + Math.sin(a) * own];
}).flat();

/** Corners cut twice, so that a path bends. Its ends stay. */
function bent(pts: readonly number[]): number[] {
  let now = [...pts];
  for (let turn = 0; turn < 2; turn++) {
    const next = now.slice(0, 2);
    for (let i = 0; i + 3 < now.length; i += 2) {
      const [ax, az, bx, bz] = now.slice(i, i + 4) as [number, number, number, number];
      if (i > 0) next.push(ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25);
      if (i + 5 < now.length) next.push(ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75);
    }
    next.push(...now.slice(-2));
    now = next;
  }
  return now;
}

class Park {
  readonly out: Laid = { streets: [], ground: [], structures: [], spots: [] };
  private readonly lawn: Lawn;
  private readonly size: number;
  private readonly rings: number[][];
  private readonly known: Known;
  private readonly rng: Rng;
  /** What lies in it already and is no lawn. */
  private readonly within: Ground[];
  private edge: Float32Array;

  constructor(green: Ground, known: Known, rng: Rng) {
    this.known = known;
    this.rng = rng;
    this.rings = green.rings;
    const outer = green.rings[0] as number[];
    this.size = Math.abs(area(outer));
    const xs = outer.filter((_, i) => i % 2 === 0);
    const zs = outer.filter((_, i) => i % 2 === 1);
    const box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] as const;
    const [long, wide] = [box[2] - box[0], box[3] - box[1]];
    const cell = Math.max(FINEST, Math.min(COARSEST, Math.sqrt(this.size) / ACROSS), Math.sqrt((long * wide) / MOST_SQUARES));
    const lawn = new Lawn(box, cell);
    this.lawn = lawn;
    lawn.fill(green.rings, (i) => (lawn.free[i] = 1));
    const shut = (i: number): void => void (lawn.free[i] = 0);
    const near = (ring: readonly number[]): boolean => ring.some((v, i) => i % 2 === 0 && v > box[0] - 20 && v < box[2] + 20 && (ring[i + 1] as number) > box[1] - 20 && (ring[i + 1] as number) < box[3] + 20) || contains([ring], box[0], box[1]);
    this.within = known.ground.filter((g) => g !== green && (g.cls === 'water' || (g.use !== null && g.use !== 'park' && g.use !== 'garden')) && near(g.rings[0] ?? []) && Math.abs(area(g.rings[0] ?? [])) < this.size * 4);
    for (const g of this.within) {
      lawn.fill(g.rings, shut);
      for (const ring of g.rings) lawn.strip([...ring, ...ring.slice(0, 2)], 1.2, shut);
    }
    for (const b of known.buildings) {
      for (const rings of b.parts.length > 0 ? b.parts.filter((p) => p.base < 3).map((p) => p.rings) : [b.rings]) {
        const ring = rings[0] ?? [];
        if (!near(ring)) continue;
        lawn.fill(rings, shut);
        lawn.strip([...ring, ...ring.slice(0, 2)], 1.6, shut);
      }
    }
    for (const s of known.structures) {
      const ring = s.rings[0] ?? [];
      if (!near(ring) || s.cls === 'deck') continue;
      lawn.fill(s.rings, shut);
      lawn.strip([...ring, ...ring.slice(0, 2)], 1, shut);
    }
    for (const s of known.streets) {
      if (s.level !== 'ground' || !near(s.pts)) continue;
      if (isWay(s)) lawn.strip(s.pts, s.width / 2, (i) => (lawn.ways[i] = 1));
      else lawn.strip(s.pts, s.width / 2 + 1.4, shut);
    }
    for (const { x, z } of known.stands) if (x > box[0] && x < box[2] && z > box[1] && z < box[3]) lawn.strip([x, z, x, z], 0.8, shut);
    for (let i = 0; i < lawn.ways.length; i++) if (lawn.free[i] === 0) lawn.ways[i] = 0;
    this.edge = lawn.awayFrom((i) => lawn.free[i] === 0);
  }

  lay(): Laid {
    const { lawn, size } = this;
    const mapped = lawn.ways.reduce((sum, v) => sum + v, 0) * lawn.cell / 2;
    const gates = mapped > size * MAPPED ? [] : this.gates();
    const hub = this.widest();
    if (hub < 0) return this.out;
    const roomy = this.edge[hub] as number;
    // Where all paths meet: the round place in the middle, or what the map has of paths.
    const own = mapped < 12;
    if (own) lawn.ways[hub] = 1;
    if (own && roomy > 7 && size > 700) this.middle(hub, Math.min(6, roomy * 0.34));
    if (own && gates.length === 0) return this.out;
    for (const g of gates) this.join(g, WIDE);
    if (size > 2500 && gates.length > 2) this.around(gates, lawn.at(hub));
    if (size > 600) this.features();
    this.beds(gates);
    return this.out;
  }

  /** Where somebody comes in: spots on the outline that a street goes past, with the way out to its pavement. */
  private gates(): { at: number; out: Spot2; way: Spot2 }[] {
    const { lawn } = this;
    const ring = this.rings[0] as number[];
    const roads = this.known.streets.filter((s) => s.level === 'ground' && s.cls !== 'rail' && s.cls !== 'steps');
    type Found = { at: number; out: Spot2; way: Spot2 } | null;
    const spots: Found[] = [];
    const step = 3;
    for (let i = 0; i < ring.length; i += 2) {
      const k = (i + 2) % ring.length;
      const [ax, az, bx, bz] = [ring[i], ring[i + 1], ring[k], ring[k + 1]] as [number, number, number, number];
      const long = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.round(long / step));
      for (let j = 0; j < n; j++) {
        const [x, z] = [ax + ((bx - ax) * (j + 0.5)) / n, az + ((bz - az) * (j + 0.5)) / n];
        spots.push(this.entrance(x, z, roads));
      }
    }
    // Stretches of the outline along streets, and gates spread over each.
    const first = Math.max(0, spots.indexOf(null));
    const out: { at: number; out: Spot2; way: Spot2 }[] = [];
    let run: Exclude<Found, null>[] = [];
    const most = 2 + Math.floor(Math.sqrt(this.size) / 28);
    const close = (): void => {
      const long = run.length * step;
      if (long >= step * 2 || (long > 0 && this.size < 600)) {
        const n = Math.max(1, Math.round(long / BETWEEN));
        for (let j = 0; j < n; j++) out.push(run[Math.min(run.length - 1, Math.floor(((j + 0.5) / n) * run.length))] as Exclude<Found, null>);
      }
      run = [];
    };
    for (let k = 1; k <= spots.length; k++) {
      const spot = spots[(first + k) % spots.length];
      if (spot) run.push(spot);
      else close();
    }
    close();
    // Those that are too near another, and those over the count, are left out.
    const kept: typeof out = [];
    const apart = Math.max(8, Math.min(BETWEEN * 0.5, Math.sqrt(this.size) * 0.35));
    for (const g of out) if (kept.length < most && !kept.some((o) => Math.hypot(o.out.x - g.out.x, o.out.z - g.out.z) < apart)) kept.push(g);
    return kept.filter((g) => lawn.free[g.at] === 1);
  }

  private entrance(x: number, z: number, roads: readonly Street[]): { at: number; out: Spot2; way: Spot2 } | null {
    let best: { off: number; x: number; z: number; half: number } | null = null;
    for (const s of roads) {
      const half = s.width / 2;
      for (let i = 0; i + 3 < s.pts.length; i += 2) {
        const [ax, az, bx, bz] = [s.pts[i], s.pts[i + 1], s.pts[i + 2], s.pts[i + 3]] as [number, number, number, number];
        if (Math.min(ax, bx) - x > 25 || x - Math.max(ax, bx) > 25 || Math.min(az, bz) - z > 25 || z - Math.max(az, bz) > 25) continue;
        const long2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long2));
        const [px, pz] = [ax + (bx - ax) * t, az + (bz - az) * t];
        const off = Math.hypot(px - x, pz - z) - half;
        if (off < REACH && (best === null || off < best.off)) best = { off, x: px, z: pz, half: isWay(s) ? 0 : half + 0.3 };
      }
    }
    if (best === null) return null;
    // The first free square inside.
    const c = this.lawn.cell;
    let at = -1;
    for (const r of [1, 2, 3, 4]) for (let k = 0; k < 8 && at < 0; k++) {
      const i = this.lawn.index(x + Math.cos((k * Math.PI) / 4) * r * c * 0.9, z + Math.sin((k * Math.PI) / 4) * r * c * 0.9);
      if (i >= 0 && this.lawn.free[i] === 1) at = i;
    }
    if (at < 0) return null;
    const long = Math.hypot(best.x - x, best.z - z) || 1;
    const go = Math.max(0, long - best.half);
    return { at, out: { x, z }, way: { x: x + ((best.x - x) / long) * go, z: z + ((best.z - z) / long) * go } };
  }

  /** The square furthest from every edge. */
  private widest(): number {
    let best = -1;
    for (let i = 0; i < this.edge.length; i++) if ((this.edge[i] as number) > (best < 0 ? 0.5 : (this.edge[best] as number))) best = i;
    return best;
  }

  private middle(hub: number, r: number): void {
    const at = this.lawn.at(hub);
    this.out.ground.push(piece(blob(at, r, 14), 'plaza', 'paved'));
    if (r > 3) this.out.ground.push(piece(blob(at, r * 0.42, 10), 'bed'));
    this.lawn.fill([blob(at, r, 14)], (i) => (this.lawn.ways[i] = 1));
  }

  /** What a metre costs a path: more beside an edge. */
  private readonly price = (i: number): number => 1 + 2.4 / ((this.edge[i] as number) + 0.5);

  private join({ at, out, way }: { at: number; out: Spot2; way: Spot2 }, width: number): void {
    const { lawn } = this;
    const found = lawn.ways[at] === 1 ? [at] : lawn.route(at, (i) => lawn.ways[i] === 1, this.price);
    if (found === null) return;
    this.draw([way, out, ...found.slice(1).map((i) => lawn.at(i))], width);
  }

  /** Lays a path along these spots, bent where that stays on the lawn. */
  private draw(spots: readonly Spot2[], width: number): void {
    const { lawn } = this;
    const pts = simplify(spots.flatMap(({ x, z }) => [x, z]), lawn.cell * 1.1);
    if (pts.length < 4) return;
    const soft = bent(pts);
    const stays = soft.every((x, i) => {
      if (i % 2 === 1 || i < 2 || i > soft.length - 3) return true;
      const k = lawn.index(x, soft[i + 1] as number);
      return k < 0 || lawn.free[k] === 1 || !contains(this.rings, x, soft[i + 1] as number);
    });
    const line = stays ? soft : pts;
    this.out.streets.push(path(line, width));
    lawn.strip(line, width / 2, (i) => {
      if (lawn.free[i] === 1) lawn.ways[i] = 1;
    });
  }

  /** Ways from gate to gate that go past the middle at a distance. */
  private around(gates: readonly { at: number; out: Spot2 }[], hub: Spot2): void {
    const { lawn } = this;
    const order = gates.toSorted((a, b) => Math.atan2(a.out.z - hub.z, a.out.x - hub.x) - Math.atan2(b.out.z - hub.z, b.out.x - hub.x));
    const wanted = Math.max(6, Math.min(16, Math.sqrt(this.size) * 0.1));
    for (const [n, a] of order.entries()) {
      const b = order[(n + 1) % order.length] as (typeof order)[number];
      const away = lawn.awayFrom((i) => lawn.ways[i] === 1);
      const end = lawn.at(b.at);
      const found = lawn.route(a.at, (i) => i === b.at, (i) => 1 + Math.abs((this.edge[i] as number) - wanted) / wanted + (away[i] as number < 5 ? 2.2 : 0));
      if (found === null) continue;
      const long = found.length * lawn.cell;
      if (long > Math.hypot(a.out.x - end.x, a.out.z - end.z) * 1.9 + 20) continue;
      // Only the part of it that is on no other way.
      const alone = found.filter((i) => (away[i] as number) > 1.5);
      // One that runs beside another all the way is no second way.
      if (alone.length * lawn.cell < 18 || alone.reduce((sum, i) => sum + (away[i] as number), 0) / alone.length < APART + Math.sqrt(this.size) * 0.05) continue;
      const from = Math.max(0, found.indexOf(alone[0] as number) - 4);
      const to = Math.min(found.length, found.indexOf(alone.at(-1) as number) + 5);
      this.draw(found.slice(from, to).map((i) => lawn.at(i)), NARROW);
    }
  }

  /** What is there to do, as the size of the park asks for. */
  private features(): void {
    const { size, rng } = this;
    const has = (...uses: AreaUse[]): boolean => this.within.some((g) => g.use !== null && uses.includes(g.use) && contains(this.rings, centroid(g.rings[0] ?? []).x, centroid(g.rings[0] ?? []).z));
    const luck = rng.fork('park luck');
    const rounds = Math.min(4, 1 + Math.floor(size / 60_000));
    const water = this.within.some((g) => g.cls === 'water');
    for (let n = 0; n < rounds; n++) {
      const [play, court, pond, fit, second] = [luck.next(), luck.next(), luck.next(), luck.next(), luck.next()];
      if (size > 9000 && !water && pond < 0.65) this.pond(7 + second * Math.min(9, size / 4000));
      if (size > 5500 && court < 0.75 && !has('tennis', 'basketball', 'football', 'pitch')) this.box(court < 0.35 ? [30, 17] : court < 0.55 ? [31, 17] : [34, 22], court < 0.35 ? 'basketball' : court < 0.55 ? 'tennis' : 'football', false);
      if (size > 900 && (n > 0 || !has('playground')) && play < 0.92) this.box(size > 5000 ? [15, 12] : size > 2200 ? [11, 9] : [8, 7], 'playground', true);
      if (size > 1500 && fit < 0.85) this.box(size > 5000 ? [9, 6] : [6.5, 4.5], 'fitness', true);
      if (size > 1200) this.shelter(size > 6000 ? 5.4 : 4.2);
    }
  }

  /** Where a round thing has room: clear of every edge and way, beside a path if it is `near` one. */
  private room(r: number, near: boolean, luck: Rng): { at: Spot2; turn: number; to: number } | null {
    const { lawn } = this;
    const away = lawn.awayFrom((i) => lawn.ways[i] === 1);
    let [best, score] = [-1, -Infinity];
    for (let i = 0; i < lawn.free.length; i++) {
      if ((this.edge[i] as number) < r + 0.8 || (away[i] as number) < r + WIDE / 2 + BESIDE) continue;
      const off = (away[i] as number) - r;
      // Half by chance, so that not all lie side by side.
      const own = (near ? -Math.abs(off - 3) * 0.6 : -off * 0.05 + (this.edge[i] as number) * 0.2) + luck.next() * 5;
      if (own > score) [best, score] = [i, own];
    }
    if (best < 0) return null;
    const at = lawn.at(best);
    let [to, close] = [-1, Infinity];
    for (let i = 0; i < lawn.ways.length; i++) {
      if (lawn.ways[i] === 0) continue;
      const p = lawn.at(i);
      const far = Math.hypot(p.x - at.x, p.z - at.z);
      if (far < close) [to, close] = [i, far];
    }
    const end = to < 0 ? at : lawn.at(to);
    return { at, turn: Math.atan2(end.z - at.z, end.x - at.x), to };
  }

  /** Nothing else is laid within so many metres of a spot, and a short path leads there. */
  private take({ at, turn, to }: { at: Spot2; turn: number; to: number }, r: number, reach: number): void {
    const { lawn } = this;
    const ring = blob(at, r, 12);
    if (to >= 0) this.draw([{ x: at.x + Math.cos(turn) * reach, z: at.z + Math.sin(turn) * reach }, lawn.at(to)], NARROW);
    lawn.fill([ring], (i) => {
      [lawn.free[i], lawn.ways[i]] = [0, 0];
    });
    this.edge = lawn.awayFrom((i) => lawn.free[i] === 0);
  }

  private box([long, wide]: readonly [number, number], use: AreaUse, near: boolean): void {
    const r = Math.hypot(long, wide) / 2;
    const found = this.room(r, near, this.rng.fork(use, this.out.ground.length));
    if (!found) return;
    // Its long side looks at the path.
    this.out.ground.push(piece(rect(found.at, wide, long, found.turn), use, use === 'playground' || use === 'football' ? 'green' : 'paved'));
    this.take(found, r, wide / 2 - 0.3);
  }

  private shelter(side: number): void {
    const found = this.room(side * 0.75, true, this.rng.fork('shelter', this.out.ground.length));
    if (!found) return;
    const { x, z } = found.at;
    this.out.ground.push(piece(rect(found.at, side + 0.6, side + 0.6, found.turn), 'plaza', 'paved'));
    this.out.structures.push({ cls: 'canopy', rings: [rect(found.at, side, side, found.turn).map(round)], base: 2.7, height: 2.95 });
    this.out.spots.push({ x: round(x), z: round(z), cls: 'shelter' });
    this.take(found, side * 0.75, side / 2);
  }

  private pond(r: number): void {
    const found = this.room(r * 1.3, false, this.rng.fork('pond', this.out.ground.length));
    if (!found) return;
    const luck = this.rng.fork('bays', Math.round(found.at.x), Math.round(found.at.z)).next();
    this.out.ground.push(piece(blob(found.at, r, 26, 0.2, luck), 'pond', 'water'));
    this.take(found, r * 1.25 + 1.2, r * 1.35 + 0.8);
  }

  /** Flower beds: on both sides of each gate, and here and there beside a path. */
  private beds(gates: readonly { at: number; out: Spot2 }[]): void {
    const { lawn, rng, size } = this;
    const luck = rng.fork('beds');
    const away = lawn.awayFrom((i) => lawn.ways[i] === 1);
    const put = (at: Spot2, long: number, wide: number): boolean => {
      const i = lawn.index(at.x, at.z);
      const r = Math.hypot(long, wide) / 2;
      if (i < 0 || (this.edge[i] as number) < wide / 2 + 0.4 || (away[i] as number) < wide / 2 + 1 || (this.rings[0] && distanceToRing(this.rings[0], at.x, at.z) < wide / 2 + 0.3)) return false;
      if (this.out.ground.some((g) => g.use === 'bed' && Math.hypot(centroid(g.rings[0] as number[]).x - at.x, centroid(g.rings[0] as number[]).z - at.z) < r * 2.4)) return false;
      // Along the path beside it.
      const slope = (dx: number, dz: number): number => {
        const k = lawn.index(at.x + dx, at.z + dz);
        return k < 0 ? 0 : (away[k] as number);
      };
      const d = lawn.cell * 1.5;
      const turn = Math.atan2(slope(0, d) - slope(0, -d), slope(d, 0) - slope(-d, 0)) + Math.PI / 2;
      const ring = rect(at, long, wide, turn);
      for (let k = 0; k < ring.length; k += 2) {
        const c = lawn.index(ring[k] as number, ring[k + 1] as number);
        if (c < 0 || lawn.free[c] === 0 || lawn.ways[c] === 1) return false;
      }
      this.out.ground.push(piece(ring, 'bed'));
      lawn.fill([ring], (c) => (lawn.free[c] = 0));
      return true;
    };
    for (const g of gates) {
      const p = lawn.at(g.at);
      let left = 2;
      for (let tries = 0; tries < 24 && left > 0; tries++) {
        const [a, r] = [luck.next() * Math.PI * 2, 3 + luck.next() * 3.5];
        if (put({ x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }, 2.6 + luck.next() * 1.6, 1.3)) left--;
      }
    }
    let left = Math.max(1, Math.min(24, Math.floor(size / 700)));
    for (let tries = 60 + left * 30; tries > 0 && left > 0; tries--) {
      const i = Math.floor(luck.next() * lawn.free.length);
      const off = away[i] as number;
      if (lawn.free[i] === 1 && off > 1.7 && off < 3.7 && put(lawn.at(i), 3 + luck.next() * 3, 1.4)) left--;
    }
  }
}

/** Everything that is laid into the parks of a place, by its outlines, streets and buildings. */
export function layParks(known: Known, rng: Rng): Laid {
  const out: Laid = { streets: [], ground: [], structures: [], spots: [] };
  const parks = known.ground.filter((g) => g.cls === 'green' && (g.use === 'park' || g.use === 'garden') && Math.abs(area(g.rings[0] ?? [])) >= SMALLEST).toSorted((a, b) => Math.abs(area(b.rings[0] as number[])) - Math.abs(area(a.rings[0] as number[])));
  const done: Ground[] = [];
  for (const g of parks) {
    const middle = centroid(g.rings[0] as number[]);
    // A garden in a park is laid out with it.
    if (done.some((o) => contains(o.rings, middle.x, middle.z))) continue;
    done.push(g);
    const laid = new Park(g, { ...known, streets: [...known.streets, ...out.streets] }, rng.fork('park', Math.round(middle.x), Math.round(middle.z))).lay();
    out.streets.push(...laid.streets.filter((s) => s.pts.every((v, i) => i % 2 === 1 || Math.hypot(v, s.pts[i + 1] as number) < known.radius)));
    out.ground.push(...laid.ground);
    out.structures.push(...laid.structures);
    out.spots.push(...laid.spots);
  }
  return out;
}
