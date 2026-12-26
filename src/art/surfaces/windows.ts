import { DOORS, FRONTS, HALL_GLASS, leavesOf, STYLES, type SurfaceId, WALL_PARTS } from '../../content/surfaces.ts';
import { drawTile, TILE } from './index.ts';

export type Pane = readonly [x: number, y: number, w: number, h: number];

/** Panes with no more than this many texels between them are one window. */
const BAR = 5;
/** Texels: narrower or lower than this is a slit in a door or a sign's lamp. */
const LEAST = 9;

/** Every tile that a wall may show, and the way into a door in its middle. */
export const WALL_TILES: readonly SurfaceId[] = [
  ...STYLES.flatMap((s) => WALL_PARTS.filter((p) => p !== 'top' && p !== 'blank').map((p): SurfaceId => `${s}-${p}`)),
  ...FRONTS.flatMap((f): SurfaceId[] => [`${f}-open`, `${f}-shut`]),
  ...DOORS.filter((d) => d !== 'door-back' && d !== 'door-bay'),
  HALL_GLASS.id,
];
const doorIn = (id: SurfaceId): boolean => id.endsWith('-door') || id.endsWith('-shut') || (DOORS as readonly string[]).includes(id);

/** Where a tile has glass that a light behind it would show through, in texels. The glass of a door is not a window. */
export function windowsOf(id: SurfaceId, wide: boolean): Pane[] {
  const { glow } = drawTile(id);
  const leaves = doorIn(id) ? leavesOf(id, wide ? 1.8 : 0.9) : null;
  const isGlass = (x: number, y: number): boolean => {
    const v = glow[y * TILE + x] as number;
    return v > 0 && v <= 128 && !(leaves && x >= leaves.from - 2 && x < leaves.to + 2 && y >= leaves.top - 2);
  };
  const seen = new Uint8Array(TILE * TILE);
  let boxes: [number, number, number, number][] = [];
  for (let i = 0; i < seen.length; i++) {
    if (seen[i] || !isGlass(i % TILE, Math.floor(i / TILE))) continue;
    const box: [number, number, number, number] = [TILE, TILE, 0, 0];
    const queue = [i];
    seen[i] = 1;
    for (const at of queue) {
      const [x, y] = [at % TILE, Math.floor(at / TILE)];
      [box[0], box[1], box[2], box[3]] = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x + 1), Math.max(box[3], y + 1)];
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= TILE || ny >= TILE || seen[ny * TILE + nx] || !isGlass(nx, ny)) continue;
        seen[ny * TILE + nx] = 1;
        queue.push(ny * TILE + nx);
      }
    }
    boxes.push(box);
  }
  for (let more = true; more; ) {
    more = false;
    for (let i = 0; i < boxes.length && !more; i++) {
      for (let k = i + 1; k < boxes.length && !more; k++) {
        const [a, b] = [boxes[i] as (typeof boxes)[number], boxes[k] as (typeof boxes)[number]];
        if (Math.max(a[0], b[0]) - Math.min(a[2], b[2]) > BAR || Math.max(a[1], b[1]) - Math.min(a[3], b[3]) > BAR) continue;
        boxes = [...boxes.filter((_, n) => n !== i && n !== k), [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]];
        more = true;
      }
    }
  }
  return boxes.filter(([x0, y0, x1, y1]) => x1 - x0 >= LEAST && y1 - y0 >= LEAST).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([x0, y0, x1, y1]): Pane => [x0, y0, x1 - x0, y1 - y0]);
}

/** Whether the door in a tile's picture has two leaves. */
export const wideIn = (id: SurfaceId): boolean => {
  if (id === 'door-double' || id === 'front-glass-shut') return true;
  const style = STYLES.find((s) => `${s}-door` === id);
  return style !== undefined && /^(flats-slab|flats-tiled|flats-shophouse|office-|mall-|hospital|school|police|hotel-|station|public-)/.test(style);
};
