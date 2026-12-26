import type { InsideFloor, InsideWall } from './surfaces.ts';
import type { Trade } from './trades.ts';
import type { BackUse } from './units.ts';

/**
 * What the walls and the floor of a shop wear: each takes one of its trade's list, and the shop beside it the next one.
 * Colours are half of what tells a bar from a chemist's.
 */
interface TradeLook {
  walls: readonly InsideWall[];
  floors: readonly InsideFloor[];
}
const w = <T extends string>(...list: T[]): readonly T[] => list;
const looks = (walls: readonly (InsideWall extends `wall-${infer N}` ? N : never)[], floors: readonly (InsideFloor extends `floor-${infer N}` ? N : never)[]): TradeLook => ({ walls: walls.map((n) => `wall-${n}` as InsideWall), floors: floors.map((n) => `floor-${n}` as InsideFloor) });

export const TRADE_LOOKS: Readonly<Record<Trade, TradeLook>> = {
  convenience: looks(w('white', 'plaster', 'blue'), w('white', 'tile', 'lino')),
  grocery: looks(w('white', 'green', 'yellow'), w('white', 'terrazzo', 'polished', 'tile')),
  pharmacy: looks(w('white', 'green', 'blue'), w('white', 'lino', 'tile')),
  hardware: looks(w('block', 'yellow', 'plaster'), w('polished', 'concrete', 'lino')),
  clothes: looks(w('white', 'dark', 'brick', 'pink', 'slats', 'teal', 'plaster'), w('boards-pale', 'polished', 'boards', 'parquet', 'terrazzo', 'boards-dark')),
  electronics: looks(w('white', 'navy', 'dark'), w('white', 'dark-tiles', 'carpet')),
  books: looks(w('paper', 'navy', 'board', 'white', 'yellow'), w('boards', 'parquet', 'carpet-red', 'boards-dark')),
  beauty: looks(w('pink', 'white', 'rose'), w('white', 'terrazzo', 'boards-pale', 'hex')),
  sports: looks(w('white', 'navy', 'red', 'block'), w('rubber', 'boards', 'polished')),
  gifts: looks(w('yellow', 'paper', 'rose', 'pink'), w('boards-pale', 'boards', 'check')),
  homeware: looks(w('white', 'green', 'slats', 'pink'), w('boards-pale', 'polished', 'boards')),
  hobby: looks(w('blue', 'yellow', 'white', 'red'), w('lino', 'carpet', 'tile')),
  second_hand: looks(w('brick', 'flowers', 'board', 'rose'), w('boards-dark', 'boards', 'lino-brown')),
  pet: looks(w('green', 'yellow', 'blue'), w('lino', 'tile', 'terrazzo')),
  salon: looks(w('white', 'pink', 'dark', 'teal', 'brick', 'slats', 'blue'), w('check', 'boards-pale', 'white', 'dark-tiles', 'hex', 'polished')),
  laundry: looks(w('tiles-blue', 'white', 'yellow', 'tiles-green'), w('tile', 'check', 'lino')),
  bank: looks(w('plaster', 'navy', 'slats'), w('terrazzo', 'carpet', 'white')),
  gym: looks(w('white', 'yellow', 'brick', 'block', 'red'), w('rubber', 'boards', 'rubber', 'polished')),
  post: looks(w('white', 'red', 'yellow'), w('lino', 'tile', 'terrazzo')),
  restaurant: looks(w('slats', 'brick', 'paper', 'dark', 'red', 'teal', 'white', 'board'), w('boards', 'boards-dark', 'hex', 'parquet', 'terrazzo', 'red-tiles', 'dark-tiles')),
  noodles: looks(w('slats', 'white', 'red', 'board', 'yellow', 'tiles-green', 'brick'), w('red-tiles', 'tile', 'boards-dark', 'dark-tiles', 'lino-brown')),
  cafe: looks(w('white', 'brick', 'teal', 'slats', 'pink', 'yellow', 'green'), w('boards', 'hex', 'boards-pale', 'polished', 'check', 'parquet')),
  bar: looks(w('dark', 'brick', 'navy', 'red', 'slats', 'teal'), w('boards-dark', 'dark-tiles', 'carpet-red', 'polished', 'parquet')),
  fast_food: looks(w('red', 'yellow', 'white', 'tiles'), w('tile', 'check', 'red-tiles', 'white')),
  bakery: looks(w('yellow', 'tiles', 'slats', 'pink'), w('hex', 'boards-pale', 'red-tiles', 'boards')),
  clinic: looks(w('white', 'blue', 'green'), w('lino', 'white', 'boards-pale')),
  hospital: looks(w('white', 'blue', 'green'), w('lino', 'white', 'tile')),
  police: looks(w('paint', 'blue', 'white'), w('lino', 'tile')),
  fire: looks(w('paint', 'block', 'white'), w('lino', 'concrete')),
  office: looks(w('white', 'blue', 'plaster', 'green', 'navy', 'slats'), w('carpet', 'carpet-sand', 'lino', 'boards-pale')),
  department: looks(w('white', 'slats', 'plaster', 'rose'), w('polished', 'terrazzo', 'white', 'boards-pale')),
};

/** What a shop in an old house was left with: paint and paper on the walls, small tiles and dark boards on the floor. */
export const OLD_SHOP: TradeLook = looks(w('paint', 'green', 'board', 'yellow', 'tiles', 'paper', 'tiles-green', 'blue'), w('check', 'lino-brown', 'red-tiles', 'boards-dark', 'small-tiles', 'terrazzo', 'boards'));

/** Rooms behind. What is not here wears what its shop does. */
export const BACK_LOOKS: Readonly<Partial<Record<BackUse, TradeLook>>> = {
  stock: looks(w('block', 'plaster'), w('concrete', 'lino')),
  galley: looks(w('kitchen', 'kitchen', 'tiles'), w('red-tiles', 'dark-tiles', 'tile')),
  cold: looks(w('steel'), w('concrete')),
  toilet: looks(w('tiles', 'tiles-green', 'tiles-blue', 'kitchen'), w('tile', 'small-tiles', 'check', 'dark-tiles')),
  'back-office': looks(w('plaster', 'green', 'blue'), w('lino', 'carpet', 'lino-brown')),
  staffroom: looks(w('green', 'yellow', 'plaster'), w('lino', 'lino-brown', 'tile')),
  changing: looks(w('tiles-blue', 'tiles'), w('small-tiles', 'tile')),
  consult: looks(w('white', 'blue', 'green'), w('lino', 'boards-pale')),
  treat: looks(w('tiles', 'tiles-green', 'white'), w('white', 'tile')),
};
