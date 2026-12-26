import { type PieceId, pieceOf } from '../../content/furniture.ts';
import { BLOCK_MODELS } from './models/block.ts';
import { HOME_MODELS } from './models/home.ts';
import type { Build } from './models/kit.ts';
import { OFFICE_MODELS } from './models/office.ts';
import { PUBLIC_MODELS } from './models/public.ts';
import { SCHOOL_MODELS } from './models/school.ts';
import { HOTEL_MODELS } from './models/hotel.ts';
import { MALL_MODELS } from './models/mall.ts';
import { SHELF_MODELS } from './models/shelves.ts';
import { FOOD_MODELS, SHOP_MODELS, WORK_MODELS } from './models/shop.ts';
import { SMALL_MODELS } from './models/small.ts';
import { STATION_MODELS } from './models/station.ts';
import { AFTERMATH_MODELS } from './models/aftermath.ts';
import { TRACE_MODELS } from './models/traces.ts';
import { WARD_MODELS } from './models/ward.ts';
import { TERMINAL_MODELS } from './models/terminal.ts';
import { WORKS_MODELS } from './models/works.ts';
import { type Model, Shape } from './shape.ts';

export type { Model } from './shape.ts';

/** How every piece is built: in `src/art/furniture/models/`, one file for each subject. */
const MODELS: Record<PieceId, Build> = { ...HOME_MODELS, ...BLOCK_MODELS, ...SHELF_MODELS, ...SHOP_MODELS, ...FOOD_MODELS, ...WORK_MODELS, ...WARD_MODELS, ...STATION_MODELS, ...OFFICE_MODELS, ...SCHOOL_MODELS, ...HOTEL_MODELS, ...MALL_MODELS, ...WORKS_MODELS, ...TERMINAL_MODELS, ...PUBLIC_MODELS, ...SMALL_MODELS, ...TRACE_MODELS, ...AFTERMATH_MODELS };

/** Pieces that look different, and not only have another colour, by their finish. */
const VARIED: ReadonlySet<string> = new Set(['picture', 'picture-tall', 'figure', 'sign-aisle', 'chiller', 'chiller-open', 'rail-straight', 'rail-round', 'rail-wall', 'figure-floor', 'figure-cage', 'post-bay', 'plinth-vase', 'case-show', 'stain-pool', 'stain-drops', 'stain-smear', 'stain-steps', 'painting-large', 'painting-tall', ...Object.keys(SHELF_MODELS)]);
const made = new Map<string, Model>();

/** The model of a piece in a finish. Made once. */
export function modelOf(id: PieceId, finish: number): Model {
  const name = VARIED.has(id) ? `${id} ${finish}` : id;
  const known = made.get(name);
  if (known) return known;
  const { size: [w, d, h] } = pieceOf(id);
  const model = MODELS[id](new Shape(), w, d, h, finish).done();
  made.set(name, model);
  return model;
}
