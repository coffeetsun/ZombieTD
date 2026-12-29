import type { ThingId } from '../../content/things.ts';

/**
 * Which locks a key is for. A key says it by the name of whoever has that lock: a home, a shop or a firm, or a whole
 * building. It follows from where the key was found, and goes with the key from then on (`k` of a stack). Nobody knows
 * what a key is for that lay in the street: then it has none, or `NONE` once somebody has put it anywhere.
 */
export const NONE = '';
export const homeKey = (building: string, floor: number, home: number): string => `h/${building}/${floor}/${home}`;
export const unitKey = (building: string, floor: number, unit: number): string => `u/${building}/${floor}/${unit}`;
export const buildingKey = (building: string): string => `b/${building}`;

export interface KeyFor {
  of: 'home' | 'unit' | 'building';
  building: string;
  floor: number;
  /** The place of a home on its floor, or the front room of a unit. */
  nth: number;
}
/** What is written in one. Null for a key that nobody knows. */
export function readKey(k: string | undefined): KeyFor | null {
  const [of, building, floor = '0', nth = '0'] = (k ?? NONE).split('/');
  return building && (of === 'h' || of === 'u' || of === 'b') ? { of: of === 'h' ? 'home' : of === 'u' ? 'unit' : 'building', building, floor: Number(floor), nth: Number(nth) } : null;
}

/** Which lock a key is for that lies in something: that of whoever has the thing. In the pockets of somebody who only worked there a door key is for a home that nobody knows. */
export function lockOfKey(id: ThingId, { place, keys }: { place: string; keys?: string | undefined }): string | undefined {
  if (!keys || !isKey(id) || (place === 'dead' && id === 'house-key' && !keys.startsWith('h/'))) return undefined;
  return keys;
}

/** A car key turns no lock of a house: which car it is for is worked out from whose it was (`Fleet.ofKey`). */
const KEYS: Readonly<Partial<Record<ThingId, 'key' | 'card' | 'small' | 'car'>>> = { 'car-key': 'car', 'house-key': 'key', 'key-ring': 'key', 'key-card': 'card', 'padlock-key': 'small' };
export const isKey = (id: ThingId): boolean => KEYS[id] !== undefined;

/**
 * Whether a key turns the lock of `owner`: its own, and with that the way in from the street that all of a building share.
 * A bunch of keys of the building opens what is not somebody's home, and has the small ones on it as well.
 */
export function turns(key: { id: ThingId; k?: string | undefined }, needs: 'key' | 'card' | 'small' | null, owner: string | undefined, isShared = false): boolean {
  const [is, fits] = [KEYS[key.id], needs !== null && key.k !== undefined && owner !== undefined];
  if (!is || !fits || !key.k || !owner) return false;
  if (is !== needs && !(key.id === 'key-ring' && needs === 'small')) return false;
  if (key.k === owner) return true;
  const [own, of] = [readKey(key.k), readKey(owner)];
  if (!own || !of || own.building !== of.building) return false;
  return (own.of === 'building' && of.of !== 'home') || (isShared && of.of === 'building');
}
