import { type InsideId, insideIndex } from '../../content/surfaces.ts';
import { CAR } from '../../content/trains.ts';
import type { Colour } from '../../core/colour.ts';
import { type Brush, MeshBuilder, type MeshData, type Point } from '../../sim/city/mesh.ts';

/**
 * The one model of a train's car, and that of its doors. A car lies along x with its floor at 0, the platform's height.
 * What only some cars have is in the model as well and folds away in the others: a cab at the end of the train, the way
 * into the next car elsewhere, and wheels where one can see them.
 */
export const PART = { all: 0, frontCab: 1, frontWay: 2, rearCab: 3, rearWay: 4, wheels: 5, leafLeft: 6, leafRight: 7, frontChair: 8, rearChair: 9 } as const;
/** Which of the four colours of a livery a face takes. */
export const PAINTED = { body: 0, band: 1, doors: 2, seats: 3 } as const;
/** How a picture is read: as those of trains are (`TRAIN_MARK`), or as it is in the colour of the brush. */
export const READ = { train: 0, plain: 1 } as const;
/** Whether a face is outside, inside, or what hangs and stands free inside. */
export const FACE = { outside: 0, inside: 1 } as const;

/** Metres that a door's leaves slide apart. */
export const SLIDES = 0.6;

/** Metres on a tile. */
const TILE = 3;
/** The tops that the pictures of sides and of the front count from, and how low a side comes. */
const [SIDE_TOP, FRONT_TOP, LOW] = [2.4, 2.6, -0.3];
/** Where the side ends and the roof begins, the roof's bend, and where the front bends in. */
const [EAVES, BEND, BEND_AT, NOSE, NOSE_HALF] = [2.2, 2.5, 1.12, 9.38, 1.12];
const { half: OUT, doors: DOORS, door: DOOR, doorHigh: DOOR_HIGH, ceiling: CEILING, high: HIGH, seat: SEAT, beside: BESIDE, cab: CAB, cabDoor: CAB_DOOR, gangway: WAY } = CAR;
const END = CAR.long / 2;
/** The inner face of a side, and between the two the pocket that the leaves slide into. */
const [IN, POCKET] = [OUT - 0.08, OUT - 0.04];

const WHITE: Colour = [255, 255, 255];
const STEEL: Colour = [206, 210, 214];

class Car {
  readonly mesh = new MeshBuilder();
  wear(tile: InsideId, { paint = PAINTED.body, part = PART.all, face = FACE.outside, read = READ.train, tint = WHITE }: { paint?: number; part?: number; face?: number; read?: number; tint?: Colour } = {}): void {
    this.mesh.brush = { tint, door: 255, tiles: [insideIndex(tile), 0, 0, 0], more: [paint, read, face, part], facts: [0, 0, 0, 0], walls: [0, 0, 0, 0] } satisfies Brush;
  }
  /** An upright piece along the car, at one side of it. `way` is the side that it is seen from. */
  along(x0: number, x1: number, z: number, y0: number, y1: number, way: number, top: number, u0 = x0 / TILE, u1 = x1 / TILE): void {
    this.mesh.face([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, way], (_, k) => [k === 1 || k === 2 ? u1 : u0, (top - (k < 2 ? y0 : y1)) / TILE]);
  }
  /** One across it. */
  across(x: number, z0: number, z1: number, y0: number, y1: number, way: number, top: number, u0 = z0 / TILE, u1 = z1 / TILE): void {
    this.mesh.face([[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [way, 0, 0], (_, k) => [k === 1 || k === 2 ? u1 : u0, (top - (k < 2 ? y0 : y1)) / TILE]);
  }
  /** A level piece. */
  level(x0: number, x1: number, z0: number, z1: number, y: number, way: 1 | -1, v0 = z0 / TILE, v1 = z1 / TILE): void {
    this.mesh.face([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, way, 0], (_, k) => [(k === 1 || k === 2 ? x1 : x0) / TILE, k < 2 ? v0 : v1]);
  }
  /** A box without its underside. */
  box([x0, x1]: readonly [number, number], [y0, y1]: readonly [number, number], [z0, z1]: readonly [number, number], v0: number, v1: number): void {
    const uv = (_: Point, k: number): [number, number] => [(k === 1 || k === 2 ? Math.max(x1 - x0, z1 - z0) : 0) / TILE, k < 2 ? v1 : v0];
    for (const [z, way] of [[z0, -1], [z1, 1]] as const) this.mesh.face([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, way], uv);
    for (const [x, way] of [[x0, -1], [x1, 1]] as const) this.mesh.face([[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [way, 0, 0], uv);
    this.mesh.face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], uv);
  }
}

/** A row of the tile of small parts, as its share of the tile. */
const row = (y: number): number => y / 96;

export function carMesh(): MeshData {
  const c = new Car();
  for (const side of [1, -1] as const) sideOf(c, side);
  for (const end of [1, -1] as const) endOf(c, end);
  // The floor, the ceiling and the roof.
  c.wear('floor-lino', { read: READ.plain, face: FACE.inside, tint: [176, 180, 184] });
  c.level(-END + 0.1, END - 0.1, -IN, IN, 0, 1);
  c.wear('train-parts', { face: FACE.inside });
  c.level(-END + 0.1, END - 0.1, -0.6, 0.6, CEILING, -1, row(0), row(32));
  c.wear('wall-white', { read: READ.plain, face: FACE.inside });
  for (const side of [1, -1]) c.mesh.face([[-END + 0.1, CEILING, side * 0.6], [END - 0.1, CEILING, side * 0.6], [END - 0.1, EAVES - 0.1, side * IN], [-END + 0.1, EAVES - 0.1, side * IN]], [0, -1, -side * 0.2], ([x], k) => [x / TILE, k < 2 ? 0.1 : 0.2]);
  c.wear('train-parts', { paint: PAINTED.body });
  for (const side of [1, -1]) c.mesh.face([[-END, EAVES, side * OUT], [END, EAVES, side * OUT], [END, BEND, side * BEND_AT], [-END, BEND, side * BEND_AT]], [0, 0.6, side], ([x], k) => [x / TILE, k < 2 ? row(79) : row(66)]);
  c.level(-END, END, -BEND_AT, 0, HIGH, 1, row(65), row(79));
  c.level(-END, END, 0, BEND_AT, HIGH, 1, row(65), row(79));
  for (const side of [1, -1]) c.along(-END, END, side * BEND_AT, BEND, HIGH, side, HIGH + row(66) * TILE);
  // What cools it, on the roof, and what is below its floor.
  c.wear('train-parts');
  for (const x of [-4.6, 4.6]) c.box([x - 1.3, x + 1.3], [HIGH, HIGH + 0.24], [-0.8, 0.8], row(64), row(72));
  c.wear('train-parts', { part: PART.wheels });
  c.box([-4.2, 4.2], [-0.82, LOW], [-1.12, 1.12], row(83), row(91));
  for (const x of [-6.9, 6.9]) {
    c.box([x - 1.35, x + 1.35], [-0.78, -0.42], [-0.98, 0.98], row(94), row(95.5));
    for (const side of [1, -1]) for (const at of [-1.05, 1.05]) {
      const [x0, x1, z] = [x + at - 0.42, x + at + 0.42, side * 0.86];
      c.mesh.face([[x0, -1.1, z], [x1, -1.1, z], [x1, -0.26, z], [x0, -0.26, z]], [0, 0, side], (_, k) => [k === 1 || k === 2 ? 15.9 / 96 : 0.1 / 96, k < 2 ? row(95.9) : row(80.1)]);
    }
  }
  // The dark between its sides and the rails, seen from the platform's edge.
  c.wear('train-parts', { part: PART.wheels });
  c.level(-END, END, -OUT, OUT, LOW, -1, row(94), row(95.5));
  return c.mesh.done();
}

/** One side with its doors' frames, the benches along it, poles and straps. `z` grows to the right of the car. */
function sideOf(c: Car, side: 1 | -1): void {
  const edges = DOORS.map((d): [number, number] => [d - DOOR / 2, d + DOOR / 2]);
  for (const [z, way, tile, face] of [[OUT, side, 'train-side', FACE.outside], [IN, -side, 'train-inner', FACE.inside]] as const) {
    c.wear(tile, { face });
    for (let k = 1; k < edges.length; k++) {
      const [a, b] = [(edges[k - 1] as [number, number])[1], (edges[k] as [number, number])[0]];
      // The picture is 3 m long and stands in the middle of the piece, with plain wall at both sides of it.
      const off = ((b - a) / TILE - 1) / 2;
      c.along(a, b, side * z, LOW, EAVES, way, SIDE_TOP, -off, 1 + off);
    }
    // Over the doors, and the sill under each.
    for (const [a, b] of edges) {
      c.along(a, b, side * z, DOOR_HIGH, EAVES, way, SIDE_TOP, 0.02, 0.12);
      if (face === FACE.outside) c.along(a, b, side * z, LOW, 0, way, SIDE_TOP, 0.02, 0.12);
    }
    const last = (edges.at(-1) as [number, number])[1];
    c.wear('train-end', { face });
    for (const way_ of [1, -1]) c.along(way_ * last, way_ * (face === FACE.outside ? NOSE : END - 0.1), side * z, LOW, EAVES, way, SIDE_TOP, 0, (NOSE - last) / TILE);
  }
  // From the bend of the nose to its end where another car follows: straight on.
  c.wear('train-end', { part: PART.frontWay });
  c.along(NOSE, END, side * OUT, LOW, EAVES, side, SIDE_TOP, 0.01, 0.07);
  c.wear('train-end', { part: PART.rearWay });
  c.along(-END, -NOSE, side * OUT, LOW, EAVES, side, SIDE_TOP, 0.01, 0.07);
  // The jambs of the doors.
  c.wear('wall-steel', { read: READ.plain, tint: STEEL });
  for (const [a, b] of edges) {
    for (const [x, way] of [[a, 1], [b, -1]] as const) c.across(x, side * IN, side * OUT, 0, DOOR_HIGH, way, 0.5, 0, 0.03);
    c.level(a, b, Math.min(side * IN, side * OUT), Math.max(side * IN, side * OUT), 0.004, 1);
  }
  // A yellow line before each door.
  c.wear('floor-white', { read: READ.plain, face: FACE.inside, tint: [226, 178, 74] });
  for (const [a, b] of edges) c.level(a + 0.05, b - 0.05, side > 0 ? IN - 0.12 : -IN, side > 0 ? IN : -IN + 0.12, 0.012, 1);

  /** A bench against the wall, from one place along the car to another. */
  const bench = (a: number, b: number, part: number): void => {
    const [front, back] = [side * (IN - SEAT), side * (IN - 0.09)];
    c.wear('train-parts', { paint: PAINTED.seats, face: FACE.inside, part });
    c.mesh.face([[a, 0.46, front], [b, 0.46, front], [b, 0.42, back], [a, 0.42, back]], [0, 1, 0], ([x], k) => [x / TILE, k < 2 ? row(47.8) : row(32.2)]);
    c.mesh.face([[a, 0.42, back], [b, 0.42, back], [b, 0.93, side * IN], [a, 0.93, side * IN]], [0, 0.1, -side], ([x], k) => [x / TILE, k < 2 ? row(47.8) : row(32.2)]);
    c.wear('wall-steel', { read: READ.plain, face: FACE.inside, tint: [120, 126, 134], part });
    c.along(a, b, side * (IN - SEAT + 0.05), 0.08, 0.46, -side, 0.6);
    // A sheet of steel at both ends, for whoever leans there.
    c.wear('wall-steel', { read: READ.plain, face: FACE.inside, tint: STEEL, part });
    for (const x of [a, b]) c.across(x, side * (IN - SEAT), side * IN, 0.1, 1.12, x === a ? -1 : 1, 0.9);
  };
  for (let k = 1; k < edges.length; k++) bench((edges[k - 1] as [number, number])[1] + BESIDE, (edges[k] as [number, number])[0] - BESIDE, PART.all);
  const last = (edges.at(-1) as [number, number])[1];
  bench(last + BESIDE, END - 0.25, PART.frontWay);
  bench(-END + 0.25, -last - BESIDE, PART.rearWay);

  // Poles at the ends of the benches, as two sheets that cross, and the straps over them.
  const pole = (x: number, part: number): void => {
    const z = side * (IN - SEAT);
    c.wear('wall-steel', { read: READ.plain, face: FACE.inside, tint: [226, 228, 230], part });
    c.along(x - 0.02, x + 0.02, z, 0, CEILING - 0.02, -side, 1, 0.1, 0.12);
    c.across(x, z - 0.02, z + 0.02, 0, CEILING - 0.02, 1, 1, 0.1, 0.12);
  };
  for (const d of DOORS) for (const way of [1, -1]) {
    const x = d + way * (DOOR / 2 + BESIDE);
    if (Math.abs(x) < CAB - 0.1) pole(x, PART.all);
    else pole(x, x > 0 ? PART.frontWay : PART.rearWay);
  }
  c.wear('train-parts', { face: FACE.inside });
  c.along(-CAB + 0.3, CAB - 0.3, side * (IN - SEAT - 0.02), 1.55, 2.05, -side, 2.05 + row(48) * TILE);
}

/** One end: a cab with its front, or a way into the next car. `end` is 1 for the front of the car. */
function endOf(c: Car, end: 1 | -1): void {
  const [cab, way] = end > 0 ? [PART.frontCab, PART.frontWay] : [PART.rearCab, PART.rearWay];
  // The front: its middle, and two sides that lean back.
  c.wear('train-front', { part: cab });
  c.across(end * END, -NOSE_HALF, NOSE_HALF, LOW, BEND, end, FRONT_TOP, 0.5 - NOSE_HALF / TILE, 0.5 + NOSE_HALF / TILE);
  for (const side of [1, -1]) {
    const u = (z: number): number => 0.5 + z / TILE;
    c.mesh.face([[end * END, LOW, side * NOSE_HALF], [end * NOSE, LOW, side * OUT], [end * NOSE, EAVES, side * OUT], [end * END, BEND, side * NOSE_HALF]], [end * 0.6, 0, side], (p, k) => [u(k === 0 || k === 3 ? side * NOSE_HALF : side * OUT), (FRONT_TOP - p[1]) / TILE]);
  }
  c.mesh.face([[end * END, BEND, -NOSE_HALF], [end * END, BEND, NOSE_HALF], [end * (END - 0.3), HIGH, NOSE_HALF], [end * (END - 0.3), HIGH, -NOSE_HALF]], [end, 0.6, 0], () => [0.02, 0.05]);
  // The wall of the cab with a gap in it, its door swung back, a desk and a seat.
  c.wear('train-end', { part: cab, face: FACE.inside });
  for (const side of [1, -1]) for (const [x, look] of [[CAB - 0.03, -end], [CAB + 0.03, end]] as const) c.across(end * x, side * CAB_DOOR, side * IN, 0, CEILING, look, SIDE_TOP, 0.02, 0.02 + (IN - CAB_DOOR) / TILE);
  for (const look of [1, -1]) c.across(end * CAB, -CAB_DOOR, CAB_DOOR, 2, CEILING, look, SIDE_TOP, 0.02, 0.2);
  c.wear('wall-steel', { read: READ.plain, face: FACE.inside, tint: STEEL, part: cab });
  c.across(end * CAB, -CAB_DOOR, -CAB_DOOR - 0.01, 0, 2, end, 0);
  c.along(end * CAB, end * (CAB + 0.8), CAB_DOOR + 0.02, 0, 2, -1, 2.4);
  c.wear('train-parts', { part: cab, face: FACE.inside });
  const [d0, d1] = [end * (END - 0.55), end * (END - 0.05)];
  c.mesh.face([[d0, 0.86, -1.05], [d0, 0.86, 1.05], [d1, 1.02, 1.05], [d1, 1.02, -1.05]], [-end * 0.3, 1, 0], (_, k) => [k === 0 || k === 3 ? 64.5 / 96 : 95.5 / 96, k < 2 ? row(95.8) : row(80.2)]);
  c.wear('wall-steel', { read: READ.plain, face: FACE.inside, tint: [92, 98, 108], part: cab });
  c.across(d0, -1.05, 1.05, 0, 0.86, -end, 1);
  // A chair on a post, there while somebody drives.
  const chair = end > 0 ? PART.frontChair : PART.rearChair;
  const from = (a: number, b: number): readonly [number, number] => (end > 0 ? [a, b] : [-b, -a]);
  c.wear('wall-steel', { read: READ.plain, face: FACE.inside, tint: [70, 74, 84], part: chair });
  c.box(from(CAR.chair - 0.04, CAR.chair + 0.04), [0, 0.42], [-0.04, 0.04], 0, 0.1);
  c.wear('wall-steel', { read: READ.plain, face: FACE.inside, tint: [58, 66, 82], part: chair });
  c.box(from(CAR.chair - 0.24, CAR.chair + 0.14), [0.42, 0.5], [-0.23, 0.23], 0, 0.1);
  c.box(from(CAR.chair - 0.28, CAR.chair - 0.22), [0.5, 0.98], [-0.21, 0.21], 0, 0.1);

  // Where a car follows: the wall between the two, and half of the way through.
  c.wear('train-end', { part: way });
  for (const [x, look, face] of [[END, end, FACE.outside], [END - 0.1, -end, FACE.inside]] as const) {
    c.wear('train-end', { part: way, face });
    for (const side of [1, -1]) c.across(end * x, side * WAY, side * (face === FACE.outside ? OUT : IN), face === FACE.outside ? LOW : 0, face === FACE.outside ? BEND : CEILING, look, SIDE_TOP, 62 / 96, 90 / 96);
    c.across(end * x, -WAY, WAY, 2, face === FACE.outside ? BEND : CEILING, look, SIDE_TOP, 62 / 96, 94 / 96);
  }
  const [x0, x1] = [end * (END - 0.1), end * (CAR.pitch / 2 + 0.002)];
  c.wear('stair-side', { read: READ.plain, tint: [70, 70, 80], part: way });
  for (const side of [1, -1]) for (const look of [1, -1]) c.along(x0, x1, side * (WAY + 0.03 * look * side), 0, 2.05, look, 2.4);
  c.level(Math.min(x0, x1), Math.max(x0, x1), -WAY, WAY, 2.05, 1);
  c.wear('lift-floor', { read: READ.plain, face: FACE.inside, tint: STEEL, part: way });
  c.level(Math.min(x0, x1), Math.max(x0, x1), -WAY, WAY, 0.003, 1);
}

/** The two leaves of a door, shut, around the middle of it. They slide apart along x and stand in the pocket of the right side: at the left the model is turned round. */
export function leavesMesh(): MeshData {
  const c = new Car();
  for (const [part, x0] of [[PART.leafLeft, -DOOR / 2], [PART.leafRight, 0]] as const) {
    const x1 = x0 + DOOR / 2;
    for (const [z, way, from, face] of [[POCKET + 0.015, 1, 0, FACE.outside], [POCKET - 0.015, -1, 48, FACE.inside]] as const) {
      c.wear('train-door', { paint: PAINTED.doors, face, part });
      c.along(x0, x1, z, 0.005, DOOR_HIGH + 0.02, way, DOOR_HIGH + 0.02, (from + (x0 + DOOR / 2) * 32 + 0.05) / 96, (from + (x1 + DOOR / 2) * 32 - 0.05) / 96);
    }
    c.wear('stair-side', { read: READ.plain, tint: [60, 60, 68], part });
    c.across(part === PART.leafLeft ? x1 : x0, POCKET - 0.015, POCKET + 0.015, 0, DOOR_HIGH, part === PART.leafLeft ? 1 : -1, 1);
  }
  return c.mesh.done();
}
