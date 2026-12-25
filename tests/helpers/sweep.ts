import type { FloorPlan } from '../../src/sim/building/plan.ts';
import { runAll } from '../../src/core/steps.ts';
import { furnishing } from '../../src/sim/building/furnish.ts';
import { planFloor } from '../../src/sim/building/rules/index.ts';
import type { Building } from '../../src/sim/place/shape.ts';
import { addBlock, type Blocks, inWords, noBlocks, shareOut } from './blocks.ts';
import { frameIn } from './city.ts';
import { houseFlaws } from './houses.ts';
import { addWalked, noFloors, sayWalked, storeFlaws, type Walked } from './floors.ts';
import { addFurnished, type Furnishing, noFurniture, sayFurnished } from './furniture.ts';
import type { Landmark } from './landmarks.ts';
import { placeOf } from './places.ts';

/**
 * Every floor of a landmark is looked at by up to four checks: that it can be walked, that its homes or its shops are
 * furnished, and that its blocks are lived in. Planning a floor takes longer than all of them, so each is planned once
 * and shown to all. The buildings are dealt out into groups, so that no test file runs for long.
 */
export interface Sampled {
  /** One building of so many, and which of them, whose homes, or whose shops and other rooms, are furnished. */
  homes?: readonly [of: number, share: number];
  others?: readonly [of: number, share: number];
  /** The same for the blocks of flats that are asked what they do with their floor. */
  blocks?: number;
}
export const SAMPLES: Record<Landmark, Sampled> = {
  'shibuya-crossing': { homes: [5, 0], others: [5, 0], blocks: 6 },
  'marina-bay-sands': { homes: [9, 0], others: [2, 0], blocks: 12 },
  'sapporo-station': { homes: [1, 0], others: [3, 0], blocks: 3 },
  levittown: { homes: [14, 0], others: [1, 0] },
  'bowdoin-square': { others: [1, 0], blocks: 16 },
  'harvard-yard': { others: [2, 0] },
};

type Group = 'homes' | 'others' | 'rest';
export interface Swept {
  walked: Walked;
  furnished: Furnishing;
  blocks: Blocks;
  /** How many houses there are, and what is wrong with those that are awkward. */
  houses: { count: number; awkward: string[] };
  /** Large stores without windows and stores behind stores, where none should be. */
  stores: string[];
}

const isHome = (b: Building): boolean => b.kind === 'flats' || b.kind === 'house';

/** Which checks a building gets besides the walk that all of them get. */
function checksOf(name: Landmark): { furnish: Set<number>; block: Set<number> } {
  const { homes, others, blocks } = SAMPLES[name];
  const { buildings } = placeOf(name);
  const every = (list: number[], [of, share]: readonly [number, number]): number[] => list.filter((_, n) => n % of === share);
  const all = buildings.map((_, i) => i);
  const home = (i: number): boolean => isHome(buildings[i] as Building);
  return {
    furnish: new Set([...(homes ? every(all.filter(home), homes) : []), ...(others ? every(all.filter((i) => !home(i)), others) : [])]),
    block: new Set(blocks ? every(all.filter((i) => buildings[i]?.kind === 'flats'), [blocks, 0]) : []),
  };
}

/** One part of `parts` of a group: buildings whose homes are furnished or asked about, those whose other rooms are, and the rest. */
export function sweep(name: Landmark, group: Group, part = 0, parts = 1): Swept {
  const { buildings } = placeOf(name);
  const { furnish, block } = checksOf(name);
  // All houses are in one group, and in its first part: what is asked of them is asked of all of them together.
  const isHouse = (i: number): boolean => buildings[i]?.kind === 'house';
  const groupOf = (i: number): Group => (furnish.has(i) || block.has(i) || (isHouse(i) && SAMPLES[name].homes) ? (isHome(buildings[i] as Building) ? 'homes' : 'others') : 'rest');
  const out: Swept = { walked: noFloors(), furnished: noFurniture(), blocks: noBlocks(), houses: { count: 0, awkward: [] }, stores: [] };
  const own = buildings.flatMap((_, i) => (groupOf(i) === group ? [i] : []));
  const [houses, larger] = [true, false].map((is) => own.filter((i) => isHouse(i) === is)) as [number[], number[]];
  [...(part === 0 ? houses : []), ...larger.filter((_, n) => n % parts === part)].forEach((i) => {
    const frame = frameIn(name, i);
    if (!frame) return;
    const { storeys } = frame;
    const last = storeys.at(-1);
    const above = storeys.filter((s) => s.floor > 0);
    const plans: FloorPlan[] = [];
    for (const s of storeys) {
      // Floors that are alike differ only by luck: a tower's every third will do.
      const walk = !(s.floor > 3 && s.floor % 3 !== 0 && s !== last);
      // Floors of a block differ by luck alone, so its lowest, one in the middle and its highest will do.
      const fill = furnish.has(i) && !(s.floor > 2 && s !== last && s.floor !== Math.floor(storeys.length / 2));
      const lived = block.has(i) && (s.floor === 0 || s.floor === 1 || s === above[above.length >> 1]);
      if (!walk && !fill && !lived) continue;
      const began = performance.now();
      const plan = planFloor(frame, s.floor, 1) as FloorPlan;
      const took = performance.now() - began;
      if (walk) addWalked(out.walked, plan, frame, i, took);
      out.stores.push(...storeFlaws(plan, frame).map((o) => `${i}/${s.floor}: ${o}`));
      if (fill) addFurnished(out.furnished, plan, frame, i, () => runAll(furnishing(plan, frame, 1)));
      if (lived) addBlock(out.blocks, plan, frame, i);
      plans.push(plan);
    }
    if (buildings[i]?.kind !== 'house') return;
    out.houses.count++;
    const flaws = houseFlaws(frame, plans);
    if (flaws.length > 0) out.houses.awkward.push(`${i}: ${flaws.slice(0, 2).join('; ')}`);
  });
  shareOut(out.blocks);
  const title = `${name}, ${group} ${part + 1} of ${parts}`;
  sayWalked(title, out.walked);
  if (out.furnished.floors > 0) sayFurnished(title, out.furnished);
  if (out.houses.count > 0) console.log(`${title}: ${out.houses.awkward.length} of ${out.houses.count} houses are awkward`);
  if (out.blocks.floors > 0) process.stdout.write(`${title}: ${inWords(out.blocks)}\n`);
  return out;
}
