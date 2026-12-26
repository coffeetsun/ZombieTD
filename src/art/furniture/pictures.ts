import { THING_TILES, type ThingTile } from '../../content/surfaces.ts';
import { TILE, type Tile } from '../surfaces/tile.ts';
import { AFTERMATH_PICTURES } from './pictures/aftermath.ts';
import { BLOCK_PICTURES } from './pictures/block.ts';
import { DOOR_PICTURES } from './pictures/doors.ts';
import { GOODS_PICTURES } from './pictures/goods.ts';
import { HOME_PICTURES } from './pictures/home.ts';
import { Pen, type Picture } from './pictures/kit.ts';
import { OFFICE_PICTURES } from './pictures/office.ts';
import { PUBLIC_PICTURES } from './pictures/public.ts';
import { SCHOOL_PICTURES } from './pictures/school.ts';
import { HOTEL_PICTURES } from './pictures/hotel.ts';
import { MALL_PICTURES } from './pictures/mall.ts';
import { SHOP_PICTURES } from './pictures/shop.ts';
import { SMALL_PICTURES } from './pictures/small.ts';
import { STATION_PICTURES } from './pictures/station.ts';
import { TRACE_PICTURES } from './pictures/traces.ts';
import { WARD_PICTURES } from './pictures/ward.ts';
import { TERMINAL_PICTURES } from './pictures/terminal.ts';
import { WORKS_PICTURES } from './pictures/works.ts';

/** The faces of all furniture. They are drawn in `src/art/furniture/pictures/`, one file for each subject, and packed into tiles by size here. */
const PICTURES = { ...HOME_PICTURES, ...BLOCK_PICTURES, ...DOOR_PICTURES, ...GOODS_PICTURES, ...SHOP_PICTURES, ...WARD_PICTURES, ...STATION_PICTURES, ...OFFICE_PICTURES, ...SCHOOL_PICTURES, ...HOTEL_PICTURES, ...MALL_PICTURES, ...WORKS_PICTURES, ...TERMINAL_PICTURES, ...PUBLIC_PICTURES, ...SMALL_PICTURES, ...TRACE_PICTURES, ...AFTERMATH_PICTURES } satisfies Record<string, Picture>;

export type PictureId = keyof typeof PICTURES;
export type Region = readonly [x: number, y: number, w: number, h: number];

interface Place {
  tile: ThingTile;
  region: Region;
  card: boolean;
}
/** Where each picture is: which of the tiles, and where in it. The largest go first, each into the space it fits best. */
export const PLACES: Readonly<Record<string, Place>> = (() => {
  const out: Record<string, Place> = {};
  const space = THING_TILES.map((): [number, number, number, number][] => [[0, 0, TILE + 1, TILE + 1]]);
  // What came later goes into what space is left, so that all others stay where they were: their wear is drawn by their place.
  const late = (id: string): number => (id in AFTERMATH_PICTURES ? 1 : 0);
  const list = Object.entries(PICTURES as Record<string, Picture>).sort((a, b) => late(a[0]) - late(b[0]) || Math.max(b[1].w, b[1].h) - Math.max(a[1].w, a[1].h) || b[1].w * b[1].h - a[1].w * a[1].h || (a[0] < b[0] ? -1 : 1));
  for (const [id, picture] of list) {
    // One texel between them, so that none shows at another's edge.
    const [w, h] = [picture.w + 1, picture.h + 1];
    let best: { tile: number; i: number; left: number } | null = null;
    for (const [tile, free] of space.entries()) {
      free.forEach(([, , fw, fh], i) => {
        const left = Math.min(fw - w, fh - h) + tile * 8;
        if (fw >= w && fh >= h && (!best || left < best.left)) best = { tile, i, left };
      });
    }
    const found = best as { tile: number; i: number } | null;
    if (!found) throw new Error(`no space left for ${id}: add a tile to THING_TILES`);
    const free = space[found.tile] as [number, number, number, number][];
    const [x, y, fw, fh] = free.splice(found.i, 1)[0] as [number, number, number, number];
    // What is left beside it and under it, cut so that the larger piece stays whole.
    if (fw - w > fh - h) free.push([x + w, y, fw - w, fh], [x, y + h, w, fh - h]);
    else free.push([x + w, y, fw - w, h], [x, y + h, fw, fh - h]);
    out[id] = { tile: THING_TILES[found.tile] as ThingTile, region: [x, y, picture.w, picture.h], card: picture.card ?? false };
  }
  return out;
})();

/** Draws all pictures that lie in a tile. */
export function drawThings(t: Tile, tile: ThingTile): void {
  for (const [id, { w, h, draw, card: isCard = false }] of Object.entries(PICTURES as Record<string, Picture>)) {
    const at = PLACES[id];
    if (at?.tile === tile) draw(new Pen(t, at.region[0], at.region[1], w, h, isCard));
  }
}
