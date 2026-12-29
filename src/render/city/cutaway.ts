import * as THREE from 'three';
import { type Box, BoxGrid } from '../../core/grid.ts';
import type { BuildingRange } from '../../sim/city/buildings.ts';
import { solidsOf, solidsOver } from '../../sim/city/solids.ts';
import type { Building, PlaceFile } from '../../sim/place/shape.ts';

interface At {
  x: number;
  y: number;
  z: number;
}

/** The camera. What is nearer than `near` metres it does not draw. */
interface Eye extends At {
  near?: number;
}

/** Buildings this near the camera would fill the picture. */
const BESIDE = 2;
/** From further away than this, in metres, nothing is cut: the person is a dot, and holes in the city are not. */
const FURTHEST = 200;
/** Short lines out of the camera that find what is beside it. */
const AROUND = [[1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0.7, 0, 0.7], [-0.7, 0, 0.7], [0.7, 0, -0.7], [-0.7, 0, -0.7]] as const;
const CHEST = 1;
/** The rest of the person: head, feet and both sides. Within their own width, so that a wall they touch is never "between". */
const ALSO: readonly (readonly [side: number, up: number])[] = [[0, 1.65], [0, 0.15], [-0.28, 0.6], [0.28, 0.6]];

/**
 * The buildings that stand between the camera and the person, and those right beside the camera, by their boxes.
 * `closer`, when given, has the last word on whether a building really is on a line.
 */
export function toCut(ranges: readonly BuildingRange[], camera: Eye, person: { x: number; z: number; y?: number }, closer?: (building: number, from: At, to: At) => boolean): number[] {
  if (Math.hypot(person.x - camera.x, camera.y - (person.y ?? 0), person.z - camera.z) > FURTHEST) return [];
  const beside = BESIDE + (camera.near ?? 0);
  const feet = person.y ?? 0;
  const chest = { x: person.x, y: feet + CHEST, z: person.z };
  const targets = [chest];
  if (closer) {
    const [dx, dz] = [person.x - camera.x, person.z - camera.z];
    const flat = Math.hypot(dx, dz) || 1;
    for (const [side, up] of ALSO) targets.push({ x: person.x - (dz / flat) * side, y: feet + up, z: person.z + (dx / flat) * side });
  }
  // Every line lies in this box, so most buildings are out after four comparisons.
  const [x0, z0, x1, z1] = boxAround(camera, person);
  const cut: number[] = [];
  for (const r of ranges) {
    const { box } = r;
    if (box[0] > x1 || box[2] < x0 || box[1] > z1 || box[3] < z0) continue;
    if ((isBeside(r, camera, beside) && (closer === undefined || AROUND.some(([x, y, z]) => closer(r.building, camera, { x: camera.x + x * beside, y: camera.y + y * beside, z: camera.z + z * beside })))) || targets.some((t) => crosses(r, camera, t) && (closer?.(r.building, camera, t) ?? true))) cut.push(r.building);
  }
  return cut;
}

/** What all lines from the camera to the person lie in, and all that is beside the camera. */
function boxAround(camera: Eye, person: { x: number; z: number }): Box {
  const beside = BESIDE + (camera.near ?? 0);
  return [Math.min(camera.x, person.x) - beside, Math.min(camera.z, person.z) - beside, Math.max(camera.x, person.x) + beside, Math.max(camera.z, person.z) + beside];
}

function isBeside({ box, minY, maxY }: BuildingRange, { x, y, z }: At, beside: number): boolean {
  const off = Math.hypot(Math.max(box[0] - x, 0, x - box[2]), Math.max(minY - y, 0, y - maxY), Math.max(box[1] - z, 0, z - box[3]));
  return off <= beside;
}

/** Whether a line from one spot to another touches the box. */
function crosses({ box, minY, maxY }: BuildingRange, from: At, to: At): boolean {
  let [enter, leave] = [0, 1];
  for (const [a, b, low, high] of [
    [from.x, to.x, box[0], box[2]],
    [from.y, to.y, minY, maxY],
    [from.z, to.z, box[1], box[3]],
  ] as const) {
    const way = b - a;
    if (Math.abs(way) < 1e-9) {
      if (a < low || a > high) return false;
      continue;
    }
    const [s, t] = [(low - a) / way, (high - a) / way];
    enter = Math.max(enter, Math.min(s, t));
    leave = Math.min(leave, Math.max(s, t));
    if (enter > leave) return false;
  }
  return true;
}

/** Whether a line passes through the walls, roof or inside of any of these solids. */
export function hitsSolid(solids: Building['parts'], from: At, to: At): boolean {
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  const height = (t: number): number => from.y + dy * t;
  return solids.some(({ rings, base, height: top }) => {
    /** Where along the line it crosses an outline, seen from above. */
    const cuts: number[] = [];
    let inside = false;
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const [ax, az] = [ring[j] as number, ring[j + 1] as number];
        const [ex, ez] = [(ring[i] as number) - ax, (ring[i + 1] as number) - az];
        if (az > from.z !== az + ez > from.z && from.x < (ex * (from.z - az)) / ez + ax) inside = !inside;
        const across = dx * ez - dz * ex;
        if (Math.abs(across) < 1e-9) continue;
        const t = ((ax - from.x) * ez - (az - from.z) * ex) / across;
        const u = ((ax - from.x) * dz - (az - from.z) * dx) / across;
        if (t > 0 && t < 1 && u >= 0 && u < 1) cuts.push(t);
      }
    }
    cuts.sort((a, b) => a - b);
    let since = 0;
    for (const t of [...cuts, 1]) {
      // Between two crossings the line is level or slopes one way, so its ends are its highest and lowest.
      if (inside && Math.max(height(since), height(t)) >= base && Math.min(height(since), height(t)) <= top) return true;
      since = t;
      inside = !inside;
    }
    return false;
  });
}

/** This much of a wall always stays, so that an alley still reads as an alley. */
const FOOT = 1;
/** Seconds for a building to go down or come up. */
const EASE = 0.15;
/** Above anything: not cut. */
const WHOLE = 1e5;
const TEXTURE_WIDTH = 128;

/** How high each building is drawn. The shader of the walls reads it from a texture, one number for each building. */
export class Cutaway {
  readonly texture: THREE.DataTexture;
  private readonly levels: Float32Array<ArrayBuffer>;
  /** 0 is whole and 1 is cut, for buildings that are not whole. */
  private readonly going = new Map<number, number>();
  private readonly tops = new Map<number, number>();
  private readonly solids: Building['parts'][];
  private readonly ranges: readonly BuildingRange[];
  private readonly grid: BoxGrid;

  /** Those that are `open` at street level hide nobody there. */
  constructor(place: PlaceFile, ranges: readonly BuildingRange[], open: ReadonlySet<number> = new Set()) {
    this.ranges = ranges;
    this.grid = new BoxGrid(ranges.map((r) => r.box));
    this.solids = place.buildings.map((b, i) => (open.has(i) ? solidsOver(b) : solidsOf(b)));
    for (const r of ranges) {
      this.tops.set(r.building, r.maxY);
      // Parapets and ridges hide people as well as walls do.
      const solids = this.solids[r.building] ?? [];
      const over = r.maxY - Math.max(...solids.map((s) => s.height));
      if (over > 0) this.solids[r.building] = solids.map((s) => ({ ...s, height: s.height + over }));
    }
    const rows = Math.max(1, Math.ceil(place.buildings.length / TEXTURE_WIDTH));
    this.levels = new Float32Array(TEXTURE_WIDTH * rows).fill(WHOLE);
    this.texture = new THREE.DataTexture(this.levels, TEXTURE_WIDTH, rows, THREE.RedFormat, THREE.FloatType);
    this.texture.needsUpdate = true;
  }

  /** More than any height for one that is whole, and for the one that somebody is in up to where it is there. */
  levelOf(building: number): number {
    const level = this.levels[building] ?? WHOLE;
    return level < -0.5 ? -level - 1 : level;
  }

  /** Whoever is in a building sees nothing of it from this height up. The shader knows it by a number less than 0. Null when they left. */
  enter(building: number, from: number | null): void {
    if (this.entered !== null && (this.entered !== building || from === null)) this.levels[this.entered] = WHOLE;
    this.entered = from === null ? null : building;
    this.going.delete(building);
    if (from !== null) this.levels[building] = -from - 1;
    this.texture.needsUpdate = true;
  }

  /** Somebody climbs up a wall of this building, or stands on its roof: it is cut no lower than to their feet, and for a roof not at all. */
  hold(building: number | null, to = 0): void {
    this.held = building === null ? null : { building, to };
  }
  private held: { building: number; to: number } | null = null;

  private entered: number | null = null;

  get cut(): number {
    return this.going.size;
  }

  update(camera: Eye, person: { x: number; z: number; y?: number }, dt: number): void {
    const near = this.grid.within(boxAround(camera, person)).map((n) => this.ranges[n] as BuildingRange);
    const wanted = new Set(toCut(near, camera, person, (building, from, to) => hitsSolid(this.solids[building] ?? [], from, to)));
    if (this.entered !== null) wanted.delete(this.entered);
    if (this.held && this.held.to === Infinity) wanted.delete(this.held.building);
    for (const building of wanted) if (!this.going.has(building)) this.going.set(building, 0);
    const step = dt / EASE;
    for (const [building, was] of this.going) {
      const now = wanted.has(building) ? Math.min(1, was + step) : Math.max(0, was - step);
      const top = this.tops.get(building) ?? 0;
      const foot = this.held?.building === building ? Math.max(FOOT, Math.min(top, this.held.to)) : FOOT;
      const level = now === 0 ? WHOLE : Math.min(top, foot) + Math.max(0, top - foot) * (1 - now);
      if (now === was && now === 1 && Math.abs((this.levels[building] as number) - level) < 0.01) continue;
      this.levels[building] = level;
      if (now === 0) this.going.delete(building);
      else this.going.set(building, now);
      this.texture.needsUpdate = true;
    }
  }

  dispose(): void {
    this.texture.dispose();
  }
}
