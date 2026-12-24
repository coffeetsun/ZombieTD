import { z } from 'zod';
import { sizeOf } from '../../core/planar.ts';
import type { Core } from './cores.ts';
import type { FloorPlan, InnerDoor, Room, Wall } from './plan.ts';

/**
 * How a floor that somebody has stepped onto is kept in the save, so that it stays as they saw it however the rules
 * change. Whole numbers one after the other, small ones short, written as text: about a kilobyte for an ordinary floor.
 */
export const StoredFloorSchema = z.object({
  /** The rule's name and which one of its versions, and whether it gave way to one open room. */
  rule: z.string(),
  version: z.number().int(),
  fellBack: z.boolean(),
  /** What the rooms are for: `data` names them by their place here. */
  uses: z.array(z.string()),
  data: z.string(),
});
export type StoredFloor = z.infer<typeof StoredFloorSchema>;

/** The stairs of a building somebody has been in. They stand where they stood, or the floors would not fit them. */
export const StoredCoreSchema = z.object({
  id: z.number().int().min(0),
  x: z.number(),
  z: z.number(),
  turn: z.number(),
  lane: z.number().positive(),
  run: z.number().positive(),
  land: z.number().positive(),
  climb: z.number().positive(),
  lift: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
  from: z.number().int(),
  to: z.number().int(),
  open: z.boolean(),
});

const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
/** Lengths are kept in millimetres, and ways as a hundred-thousandth of a metre. */
const [MM, FINE] = [1000, 100_000];

class Writer {
  text = '';
  /** Five bits a letter; the sixth says that there is more. */
  whole(n: number): void {
    let left = n < 0 ? -n * 2 - 1 : n * 2;
    do {
      const five = left % 32;
      left = Math.floor(left / 32);
      this.text += DIGITS[left > 0 ? five + 32 : five];
    } while (left > 0);
  }
}

class Reader {
  private at = 0;
  private readonly text: string;
  constructor(text: string) {
    this.text = text;
  }
  whole(): number {
    let [n, by] = [0, 1];
    for (;;) {
      // Past the end there is a letter that is no digit.
      const digit = DIGITS.indexOf(this.text[this.at++] ?? '*');
      if (digit < 0) throw new Error('a stored floor was cut short');
      n += (digit % 32) * by;
      by *= 32;
      if (digit < 32) break;
    }
    return n % 2 === 1 ? -(n + 1) / 2 : n / 2;
  }
  get done(): boolean {
    return this.at >= this.text.length;
  }
}

/** A plan as it comes back from the save: whatever is finer than that is left out of it from the start. */
export function rounded(plan: FloorPlan): FloorPlan {
  const to = (v: number, by: number): number => Math.round(v * by) / by + 0;
  return { ...plan, doors: plan.doors.map((d) => ({ ...d, x: to(d.x, MM), z: to(d.z, MM), nx: to(d.nx, FINE), nz: to(d.nz, FINE) })) };
}

export function packFloor(plan: FloorPlan): StoredFloor {
  const points: number[] = [];
  const places = new Map<string, number>();
  const place = (x: number, z: number): number => {
    const name = `${x},${z}`;
    const known = places.get(name);
    if (known !== undefined) return known;
    places.set(name, places.size);
    points.push(Math.round(x * MM), Math.round(z * MM));
    return places.size - 1;
  };
  const uses = [...new Set(plan.rooms.map((r) => r.use))];
  const body = new Writer();
  const ring = (list: readonly number[]): void => {
    body.whole(list.length / 2);
    let last = 0;
    for (let i = 0; i < list.length; i += 2) {
      const at = place(list[i] as number, list[i + 1] as number);
      body.whole(at - last);
      last = at;
    }
  };
  body.whole(plan.rooms.length);
  for (const r of plan.rooms) {
    body.whole(uses.indexOf(r.use));
    body.whole(r.core ?? -1);
    body.whole(r.holes.length);
    for (const list of [r.ring, ...r.holes]) ring(list);
  }
  body.whole(plan.walls.length);
  for (const w of plan.walls) {
    const [a, b] = [place(w.ax, w.az), place(w.bx, w.bz)];
    body.whole(a);
    body.whole(b - a);
    body.whole(w.rooms[0]);
    body.whole(w.rooms[1]);
  }
  body.whole(plan.doors.length);
  const [ox, oz] = [points[0] ?? 0, points[1] ?? 0];
  for (const d of plan.doors) {
    for (const v of [d.a, d.b, Math.round(d.x * MM) - ox, Math.round(d.z * MM) - oz, Math.round(d.nx * FINE), Math.round(d.nz * FINE), Math.round(d.width * 100), d.outer ?? -1]) body.whole(v);
  }
  body.whole(plan.stairs.length);
  for (const s of plan.stairs) {
    body.whole(s.core);
    body.whole((s.up ? 1 : 0) + (s.down ? 2 : 0));
  }
  const head = new Writer();
  head.whole(points.length / 2);
  points.forEach((v, i) => head.whole(v - (points[i - 2] ?? 0)));
  return { rule: plan.rule, version: plan.version, fellBack: plan.fellBack, uses, data: head.text + body.text };
}

/** The plan as it was. Null when the text was damaged: the floor is then made anew. */
export function unpackFloor(stored: StoredFloor, building: number, floor: number): FloorPlan | null {
  try {
    const from = new Reader(stored.data);
    const list = <T>(each: () => T): T[] => {
      const count = from.whole();
      if (count < 0 || count > stored.data.length) throw new Error('no such count');
      return Array.from({ length: count }, each);
    };
    let [x, z] = [0, 0];
    const points = list((): [number, number] => {
      x += from.whole();
      z += from.whole();
      return [x / MM, z / MM];
    });
    const point = (i: number): [number, number] => {
      const p = points[i];
      if (!p) throw new Error('no such point');
      return p;
    };
    const ring = (): number[] => {
      let last = 0;
      return list(() => point((last += from.whole()))).flat();
    };
    let id = 0;
    const rooms = list((): Room => {
      const use = stored.uses[from.whole()];
      const core = from.whole();
      const holes = from.whole();
      if (use === undefined || holes < 0 || holes > stored.data.length) throw new Error('no such room');
      const outline = ring();
      const inner = Array.from({ length: holes }, ring);
      return { id: id++, use, ring: outline, holes: inner, area: sizeOf([outline, ...inner]), core: core < 0 ? null : core };
    });
    const walls = list((): Wall => {
      const a = from.whole();
      const b = a + from.whole();
      const both: [number, number] = [from.whole(), from.whole()];
      const [[ax, az], [bx, bz]] = [point(a), point(b)];
      return { ax, az, bx, bz, outer: both[0] < 0 || both[1] < 0, rooms: both };
    });
    const [[px, pz]] = points as [[number, number]];
    const [ox, oz] = [Math.round(px * MM), Math.round(pz * MM)];
    const doors = list((): InnerDoor => {
      const [a, b, dx, dz, nx, nz, width, outer] = Array.from({ length: 8 }, () => from.whole()) as [number, number, number, number, number, number, number, number];
      return { a, b, x: (dx + ox) / MM, z: (dz + oz) / MM, nx: nx / FINE, nz: nz / FINE, width: width / 100, outer: outer < 0 ? null : outer };
    });
    const stairs = list(() => {
      const core = from.whole();
      const ways = from.whole();
      return { core, up: (ways & 1) > 0, down: (ways & 2) > 0 };
    });
    return from.done ? { building, floor, rule: stored.rule, version: stored.version, rooms, walls, doors, stairs, fellBack: stored.fellBack } : null;
  } catch {
    return null;
  }
}

/** Under this name a floor is in the save. */
export const floorName = (building: string, floor: number): string => `${building}:${floor}`;

export const storedCores = (cores: readonly Core[]): Core[] => cores.map((c) => ({ ...c }));
