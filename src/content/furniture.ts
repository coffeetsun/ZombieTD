import { AFTERMATH_PIECES } from './pieces/aftermath.ts';
import { BLOCK_PIECES } from './pieces/block.ts';
import { HOME_PIECES } from './pieces/home.ts';
import { FOOD_PIECES } from './pieces/food.ts';
import type { Piece } from './pieces/kit.ts';
import { OFFICE_PIECES } from './pieces/office.ts';
import { PUBLIC_PIECES } from './pieces/public.ts';
import { SCHOOL_PIECES } from './pieces/school.ts';
import { HOTEL_PIECES } from './pieces/hotel.ts';
import { MALL_PIECES } from './pieces/mall.ts';
import { SHELVES } from './pieces/shelves.ts';
import { SHOP_PIECES } from './pieces/shop.ts';
import { SMALL_PIECES } from './pieces/small.ts';
import { STATION_PIECES } from './pieces/station.ts';
import { TRACE_PIECES } from './pieces/traces.ts';
import { WARD_PIECES } from './pieces/ward.ts';
import { TERMINAL_PIECES } from './pieces/terminal.ts';
import { WORK_PIECES } from './pieces/work.ts';
import { WORKS_PIECES } from './pieces/works.ts';

export type { Is, Piece, Wears } from './pieces/kit.ts';

/** Everything that stands, lies or hangs in rooms, by its name. The lists are in `src/content/pieces/`, one for each subject. */
export const FURNITURE = {
  ...HOME_PIECES,
  ...BLOCK_PIECES,
  ...SHELVES,
  ...SHOP_PIECES,
  ...FOOD_PIECES,
  ...WORK_PIECES,
  ...WARD_PIECES,
  ...STATION_PIECES,
  ...OFFICE_PIECES, ...SCHOOL_PIECES, ...HOTEL_PIECES, ...MALL_PIECES,
  ...WORKS_PIECES,
  ...TERMINAL_PIECES,
  ...PUBLIC_PIECES,
  ...SMALL_PIECES,
  ...TRACE_PIECES,
  ...AFTERMATH_PIECES,
} as const satisfies Record<string, Piece>;

export type PieceId = keyof typeof FURNITURE;
export const PIECES = Object.keys(FURNITURE) as PieceId[];
export const pieceOf = (id: string): Piece => FURNITURE[id as PieceId];

/** Metres. Up to here a thing is stepped over, and from here up it hangs over people's shoulders. */
export const [STEPS_OVER, OVERHEAD] = [0.18, 1.3];
/** Whether somebody has to walk around it. */
export const stops = (p: Piece, y = p.hangs ?? 0): boolean => !p.flat && y < 0.5 && y + p.size[2] > STEPS_OVER;
