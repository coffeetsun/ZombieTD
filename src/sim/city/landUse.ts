import { area, centroid } from '../../core/poly.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import type { PlaceFile } from '../place/shape.ts';

/** How green the open land is, from 0 (paved) to 255 (lawn), in squares over the whole ground. */
export interface LandUse {
  size: number;
  cell: number;
  /** Where the first square begins, both ways. */
  origin: number;
  green: Uint8Array;
}

const SIZE = 128;
/** How far a building's say reaches, in metres. */
const REACH = 45;
/** Open country's own say, against one house's. */
const COUNTRY = 0.12;
/** What open land says for itself in a dense town: heard only where no building is within some 40 m. */
const WIDE_OPEN = 0.012;
/** Where buildings cover more of the ground than this, and few are houses, a gap between them is no meadow. */
const TOWN = 0.13;

/** Lawn around houses and in the open; paving around shops, flats and offices. */
export const landUse = (place: PlaceFile, reach: number): LandUse => runAll(landSteps(place, reach));

export function* landSteps(place: PlaceFile, reach: number): Steps<LandUse> {
  const cell = (reach * 2) / SIZE;
  const origin = -reach;
  const lawn = new Float32Array(SIZE * SIZE);
  const all = new Float32Array(SIZE * SIZE);
  const steps = Math.ceil(REACH / cell);
  const total = place.buildings.length;
  for (const [n, b] of place.buildings.entries()) {
    if (n % 50 === 49) yield { done: n, total };
    const { x, z } = centroid(b.rings[0] ?? []);
    const weight = b.kind === 'misc' ? 0.3 : b.kind === 'house' ? 1 : Math.min(4, 1 + Math.abs(area(b.rings[0] ?? [])) / 300);
    const [col, row] = [Math.floor((x - origin) / cell), Math.floor((z - origin) / cell)];
    for (let r = Math.max(0, row - steps); r <= Math.min(SIZE - 1, row + steps); r++) {
      for (let c = Math.max(0, col - steps); c <= Math.min(SIZE - 1, col + steps); c++) {
        const off = Math.hypot(origin + (c + 0.5) * cell - x, origin + (r + 0.5) * cell - z) / REACH;
        if (off >= 1) continue;
        const say = weight * (1 - off * off) ** 2;
        const i = r * SIZE + c;
        all[i] = (all[i] as number) + say;
        if (b.kind === 'house') lawn[i] = (lawn[i] as number) + say;
      }
    }
  }
  yield { done: total, total };
  const covered = place.buildings.reduce((sum, b) => sum + Math.abs(area(b.rings[0] ?? [])), 0) / (Math.PI * place.radius * place.radius);
  const houses = place.buildings.filter((b) => b.kind === 'house').length / Math.max(1, place.buildings.length);
  // In a place made the second way the middle of a wide open space is grass all the same.
  const open = covered > TOWN && houses < 0.3 ? (place.formatVersion === 1 ? 0 : WIDE_OPEN) : COUNTRY;
  const green = Uint8Array.from(all, (sum, i) => Math.round((255 * ((lawn[i] as number) + open)) / (sum + (open === WIDE_OPEN ? WIDE_OPEN : COUNTRY))));
  return { size: SIZE, cell, origin, green };
}
