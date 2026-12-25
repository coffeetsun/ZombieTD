/** What there is in something that holds things, so that a later part can fill it. */
export const GOODS = ['food', 'drink', 'medicine', 'tools', 'clothes', 'books', 'electronics', 'home', 'money', 'weapons', 'records', 'none'] as const;
export type Goods = (typeof GOODS)[number];
