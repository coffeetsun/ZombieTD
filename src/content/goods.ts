/** What there is in something that holds things, so that a later part can fill it. `materials` are timber, steel, cement and pipe: what a base is built from. */
export const GOODS = ['food', 'drink', 'medicine', 'tools', 'clothes', 'books', 'electronics', 'home', 'money', 'weapons', 'records', 'none', 'fuel', 'materials'] as const;
export type Goods = (typeof GOODS)[number];
