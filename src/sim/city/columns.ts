import { tileIndex } from '../../content/surfaces.ts';
import { type Colour, shade } from '../../core/colour.ts';
import { type Brush, CUT, type MeshBuilder, plain, type Point } from './mesh.ts';

/** How deep a column at the outline of a block reaches in, in metres, and the edge of the floor that lies on them. */
export const [COLUMN_DEEP, BEAM] = [0.6, 0.3];
/** So far it stands out from the wall over it, or the two would lie in one plane. */
const PROUD = 0.03;
/** A stretch of wall between two gaps that is no longer than this is a column, and longer ones are walls. */
export const COLUMN_LONGEST = 1.9;

/** What the faces of a column wear: the one to the street, the three others, and its top, which shows when it is cut down. One that is left out is not drawn. */
export interface ColumnBrushes {
  street?: Brush;
  inner?: Brush;
  top?: Brush;
}
/** The plaster of its house, a little lighter. */
export const columnTint = (tint: Colour): Colour => shade(tint, 1.04);

/** All of a column as the city wears it. `walls` holds the building's own number. */
export const cityColumn = (tint: Colour, walls: Brush['walls']): ColumnBrushes => {
  const plaster = { ...plain(tileIndex('render'), columnTint(tint), CUT.follow), walls };
  return { street: plaster, inner: plaster, top: { ...plain(tileIndex('render'), [52, 47, 54], CUT.cap), walls } };
};

/** A column in the line of a wall, from a to b, with `out` the way to the street. Its inner faces stand out by `skin`, for two of them in one place. */
export function column(mesh: MeshBuilder, [ax, az]: readonly [number, number], [bx, bz]: readonly [number, number], [ox, oz]: readonly [number, number], low: number, high: number, { street, inner, top }: ColumnBrushes, skin = 0): void {
  const long = Math.hypot(bx - ax, bz - az);
  if (long < 0.02) return;
  const [dx, dz] = [((bx - ax) / long) * skin, ((bz - az) / long) * skin];
  const deep = COLUMN_DEEP + skin;
  const spots = [[ax - dx + ox * PROUD, az - dz + oz * PROUD], [bx + dx + ox * PROUD, bz + dz + oz * PROUD], [bx + dx - ox * deep, bz + dz - oz * deep], [ax - dx - ox * deep, az - dz - oz * deep]] as const;
  const [mx, mz] = [(spots[0][0] + spots[2][0]) / 2, (spots[0][1] + spots[2][1]) / 2];
  for (const [i, p] of spots.entries()) {
    const brush = i === 0 ? street : inner;
    if (!brush) continue;
    mesh.brush = brush;
    const q = spots[(i + 1) % 4] as (typeof spots)[number];
    const wide = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const points: Point[] = [[p[0], low, p[1]], [q[0], low, q[1]], [q[0], high, q[1]], [p[0], high, p[1]]];
    mesh.face(points, [(p[0] + q[0]) / 2 - mx, 0, (p[1] + q[1]) / 2 - mz], ([, y], k) => [(k === 1 || k === 2 ? wide : 0) / 3, -y / 3]);
  }
  if (!top) return;
  mesh.brush = top;
  mesh.face(spots.map(([x, z]): Point => [x, high, z]), [0, 1, 0], ([x, , z]) => [x / 3, z / 3]);
}

/** Metres between two looks along a stretch. */
const LOOK = 0.5;
/** The parts of a stretch of wall that are not `hidden`: where two parts of one building touch there is no wall between them. */
export function seenIn(from: number, to: number, hidden: (along: number) => boolean): [from: number, to: number][] {
  const n = Math.max(1, Math.ceil((to - from) / LOOK));
  const out: [number, number][] = [];
  let begin: number | null = null;
  for (let i = 0; i <= n; i++) {
    const at = from + ((to - from) * i) / n;
    const shown = i < n && !hidden(from + ((to - from) * (i + 0.5)) / n);
    if (shown) begin ??= at;
    else if (begin !== null) [begin] = [null, out.push([begin, at])];
  }
  return out;
}
