import type { Goods } from './goods.ts';
import type { Programme } from './wings.ts';

/** Industry: what lies on racks, what machines make, and the rooms beside their halls. */
export const STORES = ['food', 'drink', 'building', 'furniture', 'parcels', 'paper', 'chemicals'] as const;
export type Stores = (typeof STORES)[number];
export const STORE_GOODS: Readonly<Record<Stores, Goods>> = { food: 'food', drink: 'drink', building: 'materials', furniture: 'home', parcels: 'home', paper: 'books', chemicals: 'fuel' };

export const MAKES = ['metal', 'print', 'food', 'garments', 'plastics', 'electronics', 'timber'] as const;
export type Makes = (typeof MAKES)[number];
/** What it needs for that, as a warehouse would call it. */
export const NEEDS_TO_MAKE: Readonly<Record<Makes, Stores>> = { metal: 'building', print: 'paper', food: 'food', garments: 'parcels', plastics: 'chemicals', electronics: 'parcels', timber: 'building' };

/** What comes out at the other end. */
export const MADE: Readonly<Record<Makes, Stores>> = { metal: 'building', print: 'paper', food: 'food', garments: 'parcels', plastics: 'parcels', electronics: 'parcels', timber: 'furniture' };

const floors = (must: Programme['must'], again: Programme['again'], more: Programme['more'], lit: Programme['lit'], dark: Programme['dark'], vast: Programme['vast']): Programme => ({ must, again, more, lit, dark, vast });
/** Over the hall of a tall one: smaller works side by side, off a corridor for goods. */
export const WORKS_UPPER: Programme = { ...floors(['toilet', 'light-unit', 'light-unit', 'bureau'], ['toilet', 'light-unit', 'light-unit'], { 'light-unit': 9, bureau: 0.8, stock: 0.5 }, [7, 14], [6, 12], ['light-unit']), deep: 22, large: 260 };
