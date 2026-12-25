import type { PieceId } from './furniture.ts';
import { BLOCK_ABOUT, BLOCK_EXTRAS, BLOCK_NEEDS, BLOCK_ON_TOP, BLOCK_ON_WALLS, BLOCK_PATTERNS } from './patterns/block.ts';
import { HOME_ABOUT, HOME_EXTRAS, HOME_NEEDS, HOME_ON_TOP, HOME_ON_WALLS, HOME_PATTERNS, HOME_TIGHT, HOME_ZONES } from './patterns/home.ts';
import type { Part, Pattern, Role } from './patterns/kit.ts';

export type { At, Group, Part, Pattern, Role, Rows, Who } from './patterns/kit.ts';
export { KITCHENS_IN, ON_WORKTOPS } from './patterns/home.ts';

/** How rooms are furnished, by what they are to whoever furnishes them. The lists are in `src/content/patterns/`, one for each subject. */
export const PATTERNS: Partial<Record<Role, readonly Pattern[]>> = { ...HOME_PATTERNS, ...BLOCK_PATTERNS };

/** A second part of a room that is too large for one: a large room gets some of these after its pattern. */
export const ZONES: Partial<Record<Role, readonly Pattern[]>> = { ...HOME_ZONES };

/** What a room must have, whatever becomes of its pattern: the first of each list that finds a place. */
export const NEEDS: Partial<Record<Role, readonly (readonly PieceId[])[]>> = { ...HOME_NEEDS, ...BLOCK_NEEDS };

/** The same as one tight row, for rooms so small that one after the other would not find a place. */
export const TIGHT: Partial<Record<Role, readonly (readonly Part[])[]>> = { ...HOME_TIGHT };

/** What else finds its way into a room that has space left: some of these, in an order of luck. */
export const EXTRAS: Partial<Record<Role, readonly PieceId[]>> = { ...HOME_EXTRAS, ...BLOCK_EXTRAS };

/** Pictures and the like, over what stands at a wall or on a bare one. */
export const ON_WALLS: Partial<Record<Role, readonly PieceId[]>> = { ...HOME_ON_WALLS, ...BLOCK_ON_WALLS };

/** What lies on tables, worktops and low cupboards. */
export const ON_TOP: Partial<Record<Role, readonly PieceId[]>> = { ...HOME_ON_TOP, ...BLOCK_ON_TOP };

/** What lies about on the floor. The less tidy a place is, the more of it. */
export const ABOUT: Partial<Record<Role, readonly PieceId[]>> = { ...HOME_ABOUT, ...BLOCK_ABOUT };
