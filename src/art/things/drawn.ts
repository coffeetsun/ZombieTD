import type { ThingId } from '../../content/things.ts';

/** Where each drawn picture is: which sheet, and where on it, in pixels. Written by `scripts/things-pack.ts`: do not edit. */
export const DRAWN: Readonly<Partial<Record<ThingId, readonly [sheet: number, x: number, y: number]>>> = {};
