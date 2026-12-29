import type { Part } from '../../content/people.ts';
import { POCKETS } from '../../content/loot/pockets.ts';
import type { Region } from '../../content/regions.ts';
import type { Building } from '../place/shape.ts';
import type { Fallen } from '../outbreak/dead.ts';
import type { Container } from './contents.ts';
import { buildingKey, homeKey } from './keys.ts';

/**
 * What those who were put down have on them: a container by who they were, like any cupboard, filled from the seed by the
 * same rule. Whoever lived in a home that the outbreak found them in has its key now and then, and so it is known which
 * door it is for. No child ever turns, so none is searched.
 */
export const ON_THE_DEAD = 'dead';
/** Litres. */
const HOLDS = 7;

const STAFF: ReadonlySet<Part> = new Set<Part>(['worker', 'staff', 'nurse', 'teacher', 'officer', 'firefighter', 'mechanic']);

/** Whose locks their keys are for: their own home, or the building that they worked in. Empty for whoever was in the street. */
export function keysOf({ who, part }: Pick<Fallen, 'who' | 'part'>, buildings: readonly Pick<Building, 'id' | 'kind'>[]): string {
  // `persons.ts` names them by building, floor and home.
  const [id = '', floor = '', home = '', nth] = who.id.split('/');
  const b = buildings.find((o) => o.id === id);
  if (!b) return '';
  if (part === 'resident' && nth !== undefined && /^\d+$/.test(home)) return b.kind === 'house' ? homeKey(id, 0, 0) : homeKey(id, Number(floor), Number(home));
  return part !== null && STAFF.has(part) ? buildingKey(id) : '';
}

export const pocketsOf = (f: Pick<Fallen, 'who' | 'part'>, region: Region, buildings: readonly Pick<Building, 'id' | 'kind'>[]): Container => ({
  place: ON_THE_DEAD, key: f.who.id, piece: 'pockets', goods: 'clothes', litres: HOLDS, fill: POCKETS[f.part ?? 'passer'], whose: null, region, keys: keysOf(f, buildings),
});
