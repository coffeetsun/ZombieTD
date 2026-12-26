import type { PieceId } from './furniture.ts';
import { BLOCK_ABOUT, BLOCK_EXTRAS, BLOCK_NEEDS, BLOCK_ON_TOP, BLOCK_ON_WALLS, BLOCK_PATTERNS } from './patterns/block.ts';
import { FOOD_ABOUT, FOOD_EXTRAS, FOOD_NEEDS, FOOD_ON_TOP, FOOD_ON_WALLS, FOOD_PATTERNS, FOOD_TIGHT } from './patterns/food.ts';
import { HOME_ABOUT, HOME_EXTRAS, HOME_NEEDS, HOME_ON_TOP, HOME_ON_WALLS, HOME_PATTERNS, HOME_TIGHT, HOME_ZONES } from './patterns/home.ts';
import type { Part, Pattern, Role } from './patterns/kit.ts';
import { HOTEL_ABOUT, HOTEL_EXTRAS, HOTEL_NEEDS, HOTEL_ON_TOP, HOTEL_ON_WALLS, HOTEL_PATTERNS, HOTEL_TIGHT } from './patterns/hotel.ts';
import { MALL_ABOUT, MALL_EXTRAS, MALL_NEEDS, MALL_ON_TOP, MALL_ON_WALLS, MALL_PATTERNS } from './patterns/mall.ts';
import { OFFICE_ABOUT, OFFICE_EXTRAS, OFFICE_NEEDS, OFFICE_ON_TOP, OFFICE_ON_WALLS, OFFICE_PATTERNS } from './patterns/office.ts';
import { PUBLIC_ABOUT, PUBLIC_EXTRAS, PUBLIC_NEEDS, PUBLIC_ON_TOP, PUBLIC_ON_WALLS, PUBLIC_PATTERNS } from './patterns/public.ts';
import { SCHOOL_ABOUT, SCHOOL_EXTRAS, SCHOOL_NEEDS, SCHOOL_ON_TOP, SCHOOL_ON_WALLS, SCHOOL_PATTERNS } from './patterns/school.ts';
import { SHOP_ABOUT, SHOP_EXTRAS, SHOP_NEEDS, SHOP_ON_TOP, SHOP_ON_WALLS, SHOP_PATTERNS } from './patterns/shop.ts';
import { SMALL_ABOUT, SMALL_EXTRAS, SMALL_NEEDS, SMALL_ON_TOP, SMALL_ON_WALLS, SMALL_PATTERNS } from './patterns/small.ts';
import { STATION_ABOUT, STATION_EXTRAS, STATION_NEEDS, STATION_ON_TOP, STATION_ON_WALLS, STATION_PATTERNS } from './patterns/station.ts';
import { WARD_ABOUT, WARD_EXTRAS, WARD_NEEDS, WARD_ON_TOP, WARD_ON_WALLS, WARD_PATTERNS, WARD_TIGHT } from './patterns/ward.ts';
import { WORK_ABOUT, WORK_EXTRAS, WORK_NEEDS, WORK_ON_TOP, WORK_ON_WALLS, WORK_PATTERNS, WORK_TIGHT } from './patterns/work.ts';
import { WORKS_ABOUT, WORKS_EXTRAS, WORKS_NEEDS, WORKS_ON_TOP, WORKS_ON_WALLS, WORKS_PATTERNS } from './patterns/works.ts';
import { TERMINAL_ABOUT, TERMINAL_EXTRAS, TERMINAL_NEEDS, TERMINAL_ON_TOP, TERMINAL_ON_WALLS, TERMINAL_PATTERNS } from './patterns/terminal.ts';

export type { At, Group, Part, Pattern, Role, Rows, Who } from './patterns/kit.ts';
export { STOCK_OF } from './patterns/work.ts';
export { HOTEL_FULL } from './patterns/hotel.ts';
export { MALL_FULL } from './patterns/mall.ts';
export { OFFICE_FULL } from './patterns/office.ts';
export { PUBLIC_FULL } from './patterns/public.ts';
export { SCHOOL_FULL } from './patterns/school.ts';
export { SMALL_FULL } from './patterns/small.ts';
export { TERMINAL_FULL } from './patterns/terminal.ts';
export { WORKS_FULL } from './patterns/works.ts';
export { KITCHENS_IN, ON_WORKTOPS } from './patterns/home.ts';

/** How rooms are furnished, by what they are to whoever furnishes them. The lists are in `src/content/patterns/`, one for each subject. */
export const PATTERNS: Partial<Record<Role, readonly Pattern[]>> = { ...HOME_PATTERNS, ...BLOCK_PATTERNS, ...SHOP_PATTERNS, ...FOOD_PATTERNS, ...WORK_PATTERNS, ...WARD_PATTERNS, ...STATION_PATTERNS, ...OFFICE_PATTERNS, ...SCHOOL_PATTERNS, ...HOTEL_PATTERNS, ...MALL_PATTERNS, ...WORKS_PATTERNS, ...TERMINAL_PATTERNS, ...PUBLIC_PATTERNS, ...SMALL_PATTERNS };

/** A second part of a room that is too large for one: a large room gets some of these after its pattern. */
export const ZONES: Partial<Record<Role, readonly Pattern[]>> = { ...HOME_ZONES };

/** What a room must have, whatever becomes of its pattern: the first of each list that finds a place. */
export const NEEDS: Partial<Record<Role, readonly (readonly PieceId[])[]>> = { ...HOME_NEEDS, ...BLOCK_NEEDS, ...SHOP_NEEDS, ...FOOD_NEEDS, ...WORK_NEEDS, ...WARD_NEEDS, ...STATION_NEEDS, ...OFFICE_NEEDS, ...SCHOOL_NEEDS, ...HOTEL_NEEDS, ...MALL_NEEDS, ...WORKS_NEEDS, ...TERMINAL_NEEDS, ...PUBLIC_NEEDS, ...SMALL_NEEDS };

/** The same as one tight row, for rooms so small that one after the other would not find a place. */
export const TIGHT: Partial<Record<Role, readonly (readonly Part[])[]>> = { ...HOME_TIGHT, ...FOOD_TIGHT, ...WORK_TIGHT, ...WARD_TIGHT, ...HOTEL_TIGHT };

/** What else finds its way into a room that has space left: some of these, in an order of luck. */
export const EXTRAS: Partial<Record<Role, readonly PieceId[]>> = { ...HOME_EXTRAS, ...BLOCK_EXTRAS, ...SHOP_EXTRAS, ...FOOD_EXTRAS, ...WORK_EXTRAS, ...WARD_EXTRAS, ...STATION_EXTRAS, ...OFFICE_EXTRAS, ...SCHOOL_EXTRAS, ...HOTEL_EXTRAS, ...MALL_EXTRAS, ...WORKS_EXTRAS, ...TERMINAL_EXTRAS, ...PUBLIC_EXTRAS, ...SMALL_EXTRAS };

/** Pictures and the like, over what stands at a wall or on a bare one. */
export const ON_WALLS: Partial<Record<Role, readonly PieceId[]>> = { ...HOME_ON_WALLS, ...BLOCK_ON_WALLS, ...SHOP_ON_WALLS, ...FOOD_ON_WALLS, ...WORK_ON_WALLS, ...WARD_ON_WALLS, ...STATION_ON_WALLS, ...OFFICE_ON_WALLS, ...SCHOOL_ON_WALLS, ...HOTEL_ON_WALLS, ...MALL_ON_WALLS, ...WORKS_ON_WALLS, ...TERMINAL_ON_WALLS, ...PUBLIC_ON_WALLS, ...SMALL_ON_WALLS };

/** What lies on tables, worktops and low cupboards. */
export const ON_TOP: Partial<Record<Role, readonly PieceId[]>> = { ...HOME_ON_TOP, ...BLOCK_ON_TOP, ...SHOP_ON_TOP, ...FOOD_ON_TOP, ...WORK_ON_TOP, ...WARD_ON_TOP, ...STATION_ON_TOP, ...OFFICE_ON_TOP, ...SCHOOL_ON_TOP, ...HOTEL_ON_TOP, ...MALL_ON_TOP, ...WORKS_ON_TOP, ...TERMINAL_ON_TOP, ...PUBLIC_ON_TOP, ...SMALL_ON_TOP };

/** What lies about on the floor. The less tidy a place is, the more of it. */
export const ABOUT: Partial<Record<Role, readonly PieceId[]>> = { ...HOME_ABOUT, ...BLOCK_ABOUT, ...SHOP_ABOUT, ...FOOD_ABOUT, ...WORK_ABOUT, ...WARD_ABOUT, ...STATION_ABOUT, ...OFFICE_ABOUT, ...SCHOOL_ABOUT, ...HOTEL_ABOUT, ...MALL_ABOUT, ...WORKS_ABOUT, ...TERMINAL_ABOUT, ...PUBLIC_ABOUT, ...SMALL_ABOUT };
