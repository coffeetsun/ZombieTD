import type { Colour } from '../../core/colour.ts';
import type { MeshData, Point } from '../../sim/city/mesh.ts';
import { CARD_AT, THING_AT } from './pictures.ts';
import { Shape, type Skin } from './shape.ts';

/** What has two wheels and is ridden: like all models they stand on the ground at their middle and face along x. Metres. */

const dark = (tint: Colour = [120, 120, 126]): Skin => ({ region: THING_AT.black, tint });
const metal = (tint: Colour = [178, 182, 186]): Skin => ({ region: THING_AT.steel, tint });
const PAINT: Skin = { region: THING_AT.white, painted: true };
const SEAT: Skin = { region: THING_AT.black, tint: [96, 88, 88] };

/** A wheel, seen from both sides, as thick as it is. */
function wheel(s: Shape, x: number, r: number, thick: number): void {
  const n = 10;
  const at = (i: number, z: number, by = 1): Point => [x + r * by * Math.cos((i * 2 * Math.PI) / n), r + r * by * Math.sin((i * 2 * Math.PI) / n), z];
  for (const side of [1, -1]) {
    const z = (thick / 2) * side;
    s.outline(Array.from({ length: n }, (_, i) => at(i, z)), [0, 0, side], () => [(THING_AT.black[0] + 7) / 96, (THING_AT.black[1] + 12) / 96], dark([84, 84, 90]));
    s.outline(Array.from({ length: n }, (_, i) => at(i, z + 0.004 * side, 0.56)), [0, 0, side], () => [(THING_AT.steel[0] + 9) / 96, (THING_AT.steel[1] + 12) / 96], metal([150, 154, 160]));
  }
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * 2 * Math.PI) / n;
    s.quad([at(i, -thick / 2), at(i, thick / 2), at(i + 1, thick / 2), at(i + 1, -thick / 2)], [Math.cos(a), Math.sin(a), 0], dark([84, 84, 90]));
  }
}

/** A bar from one spot to another, square and so thick. */
function bar(s: Shape, [ax, ay, az]: Point, [bx, by, bz]: Point, thick: number, skin: Skin): void {
  const h = thick / 2;
  const [dx, dy] = [bx - ax, by - ay];
  const long = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [(-dy / long) * h, (dx / long) * h];
  if (Math.abs(bz - az) > long) {
    s.box([Math.min(ax, bx) - h, Math.min(ay, by) - h, Math.min(az, bz)], [Math.max(ax, bx) + h, Math.max(ay, by) + h, Math.max(az, bz)], skin, skin, true);
    return;
  }
  for (const side of [1, -1]) s.quad([[ax + nx, ay + ny, az + h * side], [bx + nx, by + ny, bz + h * side], [bx - nx, by - ny, bz + h * side], [ax - nx, ay - ny, az + h * side]], [0, 0, side], skin);
  s.quad([[ax + nx, ay + ny, az - h], [bx + nx, by + ny, bz - h], [bx + nx, by + ny, bz + h], [ax + nx, ay + ny, az + h]], [nx, ny, 0], skin);
  s.quad([[ax - nx, ay - ny, az - h], [bx - nx, by - ny, bz - h], [bx - nx, by - ny, bz + h], [ax - nx, ay - ny, az + h]], [-nx, -ny, 0], skin);
}

/** The bicycle of the street things is a picture. This one has that picture for its frame, and bars, a saddle and pedals that show from in front and from above. */
export function bicycleModel(): MeshData {
  const s = new Shape('cards', true);
  const [x, y, w, h] = CARD_AT.bicycle;
  for (const z of [-0.012, 0.012]) s.quad([[-0.875, 1.06, z], [0.875, 1.06, z], [0.875, 0, z], [-0.875, 0, z]], [0, 0, Math.sign(z)], { region: [x, y, w, h], painted: true });
  s.use('things');
  for (const wx of [-0.53, 0.5]) bar(s, [wx, 0.02, 0], [wx, 0.68, 0], 0.045, dark([84, 84, 90]));
  bar(s, [0.36, 1, -0.27], [0.36, 1, 0.27], 0.035, dark());
  s.box([-0.33, 0.88, -0.07], [-0.06, 0.93, 0.07], SEAT);
  s.box([-0.06, 0.24, -0.16], [0.06, 0.27, -0.05], dark());
  s.box([-0.06, 0.4, 0.05], [0.06, 0.43, 0.16], dark());
  // The front of its basket.
  s.box([0.47, 0.72, -0.14], [0.76, 0.92, 0.14], { region: THING_AT.slats, tint: [168, 168, 164] });
  return s.done();
}

/** A scooter: a shield before the knees, a flat board for the feet, and a body under a wide seat. */
export function scooterModel(): MeshData {
  const s = new Shape('things');
  wheel(s, -0.62, 0.23, 0.11);
  wheel(s, 0.64, 0.23, 0.11);
  // The board, the body and its tail.
  s.box([-0.3, 0.2, -0.17], [0.42, 0.29, 0.17], PAINT, dark([132, 132, 136]), true);
  s.box([-0.86, 0.36, -0.17], [-0.18, 0.68, 0.17], PAINT);
  s.box([-0.46, 0.24, -0.14], [-0.2, 0.36, 0.14], dark());
  s.box([-0.84, 0.68, -0.14], [-0.1, 0.8, 0.14], SEAT);
  s.box([-0.9, 0.5, -0.09], [-0.855, 0.6, 0.09], { region: THING_AT.white, tint: [188, 66, 60] });
  // The shield leans back, with the lamp and the bars over it.
  for (const [z, to] of [[0.2, 1], [-0.2, -1]] as const) s.quad([[0.4, 0.98, z * 0.8], [0.5, 0.98, z * 0.8], [0.62, 0.3, z], [0.36, 0.28, z]], [0, 0, to], PAINT);
  s.quad([[0.5, 0.98, 0.16], [0.5, 0.98, -0.16], [0.62, 0.3, -0.2], [0.62, 0.3, 0.2]], [1, 0.2, 0], PAINT);
  s.quad([[0.4, 0.98, -0.16], [0.4, 0.98, 0.16], [0.36, 0.28, 0.2], [0.36, 0.28, -0.2]], [-1, 0, 0], dark([150, 150, 152]));
  s.box([0.36, 0.96, -0.12], [0.55, 1.1, 0.12], PAINT);
  s.box([0.55, 0.985, -0.07], [0.565, 1.075, 0.07], { region: THING_AT.lens });
  bar(s, [0.4, 1.06, -0.33], [0.4, 1.06, 0.33], 0.035, dark());
  bar(s, [0.56, 0.42, 0], [0.64, 0.23, 0], 0.07, metal());
  s.box([0.44, 0.42, -0.08], [0.88, 0.5, 0.08], PAINT);
  for (const z of [-0.3, 0.3]) {
    bar(s, [0.42, 1.06, z], [0.44, 1.24, z], 0.02, dark());
    s.box([0.42, 1.2, z - 0.055], [0.45, 1.29, z + 0.055], dark());
  }
  s.box([-0.92, 0.18, 0.12], [-0.42, 0.27, 0.2], metal([140, 142, 146]));
  return s.done();
}

/** A motorbike: a tank before the seat, the engine between the wheels, a round lamp. */
export function motorbikeModel(): MeshData {
  const s = new Shape('things');
  wheel(s, -0.7, 0.31, 0.15);
  wheel(s, 0.72, 0.31, 0.12);
  // Engine and frame.
  s.box([-0.28, 0.24, -0.16], [0.26, 0.6, 0.16], metal([134, 138, 142]), metal([134, 138, 142]), true);
  s.box([-0.2, 0.3, -0.21], [0.14, 0.5, 0.21], dark([110, 110, 114]));
  bar(s, [-0.7, 0.31, -0.11], [-0.24, 0.42, -0.11], 0.05, metal());
  bar(s, [-0.7, 0.31, 0.11], [-0.24, 0.42, 0.11], 0.05, metal());
  bar(s, [-0.3, 0.6, 0], [0.46, 0.92, 0], 0.07, dark());
  // Tank, seat and tail.
  s.box([-0.06, 0.66, -0.15], [0.4, 0.9, 0.15], PAINT);
  s.box([0.02, 0.9, -0.1], [0.32, 0.94, 0.1], PAINT);
  s.box([-0.72, 0.7, -0.13], [-0.06, 0.81, 0.13], SEAT);
  s.box([-0.86, 0.66, -0.09], [-0.5, 0.74, 0.09], PAINT);
  s.box([-0.9, 0.66, -0.06], [-0.86, 0.73, 0.06], { region: THING_AT.white, tint: [188, 66, 60] });
  s.box([-0.94, 0.6, -0.06], [-0.6, 0.66, 0.06], dark());
  // The fork, the bars and the lamp.
  for (const z of [-0.09, 0.09]) bar(s, [0.72, 0.31, z], [0.46, 0.96, z], 0.05, metal([188, 192, 196]));
  s.box([0.5, 0.6, -0.07], [0.94, 0.65, 0.07], PAINT);
  bar(s, [0.4, 1.02, -0.36], [0.4, 1.02, 0.36], 0.035, dark());
  s.box([0.47, 0.8, -0.1], [0.6, 0.98, 0.1], dark());
  s.box([0.6, 0.83, -0.08], [0.615, 0.96, 0.08], { region: THING_AT.lens });
  for (const z of [-0.33, 0.33]) {
    bar(s, [0.42, 1.02, z], [0.44, 1.16, z], 0.02, dark());
    s.box([0.42, 1.13, z - 0.06], [0.45, 1.2, z + 0.06], dark());
  }
  bar(s, [-0.86, 0.3, 0.17], [0.05, 0.27, 0.17], 0.09, metal([196, 198, 200]));
  return s.done();
}
