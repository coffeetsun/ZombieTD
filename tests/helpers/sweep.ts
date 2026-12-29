import { pieceOf, stops } from '../../src/content/furniture.ts';
import { HOME_ROOMS } from '../../src/content/homes.ts';
import { HALL_USES, wingRoom } from '../../src/content/wings.ts';
import type { FloorPlan } from '../../src/sim/building/plan.ts';
import { runAll } from '../../src/core/steps.ts';
import { furnishing } from '../../src/sim/building/furnish.ts';
import { isOpen } from '../../src/sim/building/ground.ts';
import { pairsOf, type Unit, unitsOn } from './sameness.ts';
import { alongRamp, RAMP, RAMP_FLOOR } from '../../src/sim/building/ramp.ts';
import { planFloor } from '../../src/sim/building/rules/index.ts';
import type { Building } from '../../src/sim/place/shape.ts';
import { addBlock, type Blocks, inWords, noBlocks, shareOut } from './blocks.ts';
import { frameIn } from './city.ts';
import { shutOffUnder } from './grounds.ts';
import { houseFlaws } from './houses.ts';
import { addContents, type Contents, noContents, sayContents } from './contents.ts';
import { addWalked, noFloors, sayWalked, storeFlaws, type Walked } from './floors.ts';
import { addFurnished, type Furnishing, noFurniture, sayFurnished } from './furniture.ts';
import type { Landmark } from './landmarks.ts';
import { lockFlaws } from './locks.ts';
import { placeOf } from './places.ts';
import { shopsOf } from './shops.ts';

/** A room that its rule gave a purpose is never bare. */
const isPurpose = (use: string): boolean => use !== 'ramp' && wingRoom(use) !== undefined || (HALL_USES as readonly string[]).includes(use);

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
  /** Only buildings of these kinds are looked at: the others are like those of other landmarks. */
  kinds?: readonly Building['kind'][];
}
export const SAMPLES: Record<Landmark, Sampled> = {
  'shibuya-crossing': { homes: [5, 0], others: [5, 0], blocks: 6 },
  'marina-bay-sands': { homes: [9, 0], others: [4, 0], blocks: 12 },
  'sapporo-station': { homes: [1, 0], others: [5, 0], blocks: 3 },
  levittown: { homes: [14, 0], others: [1, 0] },
  'bowdoin-square': { others: [3, 0], blocks: 16 },
  'harvard-yard': { others: [3, 0] },
  digbeth: { others: [2, 0], kinds: ['industrial', 'public', 'parking', 'misc'] },
  lalibela: { homes: [6, 0], others: [2, 0] },
  'kansas-crossroads': { homes: [1, 0], others: [1, 0] },
  'toa-payoh': { homes: [8, 0], others: [6, 0], blocks: 12 },
  'jurong-east': { homes: [8, 0], others: [5, 0], blocks: 12 },
};

/** Rules that give every end of a room a door. */
const OPENED: ReadonlySet<string> = new Set(['offices', 'school', 'hotel', 'mall', 'works', 'terminal', 'decks', 'publics', 'under']);
/** No two rooms of a kind share more of their things, places and colours. */
const ALIKE = 0.6;
/** Square metres. */
const [VAST, HUGE] = [2500, 10_000];

type Group = 'homes' | 'others' | 'rest';
export interface Swept {
  walked: Walked;
  furnished: Furnishing;
  /** What is in everything that holds something. */
  contents: Contents;
  blocks: Blocks;
  /** How many houses there are, and what is wrong with those that are awkward. */
  houses: { count: number; awkward: string[] };
  /** Large stores without windows and stores behind stores, where none should be. */
  stores: string[];
  /** Blocks that stand open, and what one cannot get to under them. */
  open: { count: number; shut: string[]; lived: string[] };
  /** Rooms with an end that nobody can walk to, large rooms with nothing in them, and floors of schools above the ground with a stair that is only found through a room. */
  halves: string[];
  empty: string[];
  /** Decks right below ground that no car could get to, and what stands in the way of those that come down. */
  decks: string[];
  /** Rooms of one kind that are too much alike, on one floor or on floors beside each other. */
  alike: string[];
  schools: string[];
  /** What nobody gets to who has only their hands, where doors are locked. */
  locks: string[];
  /** Shops of malls, those of them that no concourse goes past, and floors of malls with those whose concourses do not lead to every stair. */
  malls: { shops: number; away: string[]; floors: number; apart: string[] };
}

const isHome = (b: Building): boolean => b.kind === 'flats' || b.kind === 'house';

/** Which checks a building gets besides the walk that all of them get. */
function checksOf(name: Landmark): { furnish: Set<number>; block: Set<number> } {
  const { homes, others, blocks, kinds } = SAMPLES[name];
  const { buildings } = placeOf(name);
  const every = (list: number[], [of, share]: readonly [number, number]): number[] => list.filter((_, n) => n % of === share);
  const all = buildings.flatMap((b, i) => (kinds && !kinds.includes(b.kind) ? [] : [i]));
  const home = (i: number): boolean => isHome(buildings[i] as Building);
  return {
    furnish: new Set([...(homes ? every(all.filter(home), homes) : []), ...(others ? every(all.filter((i) => !home(i)), others) : [])]),
    block: new Set(blocks ? every(all.filter((i) => buildings[i]?.kind === 'flats'), [blocks, 0]) : []),
  };
}

const WAYS: ReadonlySet<string> = new Set(['corridor', 'food-court', 'core']);
const besideIn = (plan: FloorPlan) => (id: number): number[] => plan.doors.flatMap((d) => (d.a === id ? [d.b] : d.b === id ? [d.a] : []));
/** Whether everything that everybody walks through hangs together without a room in between. */
function oneWay(plan: FloorPlan): boolean {
  const ways = plan.rooms.filter((r) => WAYS.has(r.use)).map((r) => r.id);
  const seen = new Set(ways.slice(0, 1));
  for (const id of seen) for (const o of besideIn(plan)(id)) if (ways.includes(o)) seen.add(o);
  return seen.size === ways.length;
}

function addMall(out: Swept['malls'], plan: FloorPlan, name: string): void {
  const beside = besideIn(plan);
  const isWay = (id: number): boolean => WAYS.has(plan.rooms[id]?.use ?? '');
  const shops = shopsOf(plan);
  out.floors++;
  out.shops += shops.length;
  for (const { room, trade } of shops) if (!beside(room.id).some(isWay)) out.away.push(`${name}: ${trade} in room ${room.id}`);
  if (!oneWay(plan)) out.apart.push(name);
}

/** One part of `parts` of a group: buildings whose homes are furnished or asked about, those whose other rooms are, and the rest. */
export function sweep(name: Landmark, group: Group, part = 0, parts = 1): Swept {
  const { buildings } = placeOf(name);
  const { furnish, block } = checksOf(name);
  // All houses are in one group, and in its first part: what is asked of them is asked of all of them together.
  const isHouse = (i: number): boolean => buildings[i]?.kind === 'house';
  const groupOf = (i: number): Group => (furnish.has(i) || block.has(i) || (isHouse(i) && SAMPLES[name].homes) ? (isHome(buildings[i] as Building) ? 'homes' : 'others') : 'rest');
  const out: Swept = { walked: noFloors(), furnished: noFurniture(), contents: noContents(), blocks: noBlocks(), houses: { count: 0, awkward: [] }, stores: [], open: { count: 0, shut: [], lived: [] }, halves: [], empty: [], decks: [], alike: [], schools: [], locks: [], malls: { shops: 0, away: [], floors: 0, apart: [] } };
  const { kinds } = SAMPLES[name];
  const own = buildings.flatMap((b, i) => (groupOf(i) === group && (!kinds || kinds.includes(b.kind)) ? [i] : []));
  const [houses, larger] = [true, false].map((is) => own.filter((i) => isHouse(i) === is)) as [number[], number[]];
  [...(part === 0 ? houses : []), ...larger.filter((_, n) => n % parts === part)].forEach((i) => {
    const frame = frameIn(name, i);
    if (!frame) return;
    const { storeys } = frame;
    const last = storeys.at(-1);
    // Within the walls of an outline this small there is no space for anybody.
    if ((storeys[0]?.area ?? 0) < 2) return;
    const above = storeys.filter((s) => s.floor > 0);
    const plans: FloorPlan[] = [];
    /** What is on the floor below, for holding this one against it. */
    let under: Unit[] = [];
    for (const s of storeys) {
      // Floors that are alike differ only by luck: a tower's every third will do. Of what is as large as a mall, and
      // takes as long, there are the ground, the middle and the top, and of the largest not even that.
      const [vast, huge, middle] = [s.area > VAST, s.area > HUGE, s.floor === Math.floor(storeys.length / 2)];
      const walk = vast ? s.floor === 0 || middle || (s === last && !huge) : !(s.floor > 3 && s.floor % 3 !== 0 && s !== last);
      // Floors of a block differ by luck alone, so its lowest, one in the middle and its highest will do.
      const fill = furnish.has(i) && (vast ? (i % 2 === 0 && !huge ? s.floor === 0 : middle) : !(s.floor > 2 && s !== last && !middle));
      const lived = block.has(i) && (s.floor === 0 || s.floor === 1 || s === above[above.length >> 1]);
      if (!walk && !fill && !lived) continue;
      const began = performance.now();
      const plan = planFloor(frame, s.floor, 1) as FloorPlan;
      const took = performance.now() - began;
      const halves = walk ? addWalked(out.walked, plan, frame, i, took) : [];
      out.stores.push(...storeFlaws(plan, frame).map((o) => `${i}/${s.floor}: ${o}`));
      if (s.floor === 0 && isOpen(frame.ground)) {
        out.open.count++;
        out.open.shut.push(...shutOffUnder(plan, frame).map((o) => `${i}: ${o}`));
        out.open.lived.push(...plan.rooms.flatMap((r) => (r.use in HOME_ROOMS ? [`${i}: ${r.use}`] : [])));
      }
      if (plan.rule === 'mall' && s.area >= 150) addMall(out.malls, plan, `${i}/${s.floor}`);
      const at = `${i}/${s.floor}`;
      out.locks.push(...lockFlaws(plan, frame).map((o) => `${at}: ${o}`));
      if (plan.rule === 'school' && s.floor > 0 && !oneWay(plan)) out.schools.push(at);
      if (OPENED.has(plan.rule)) out.halves.push(...halves.map((id) => `${at}: ${plan.rooms[id]?.use} ${id}`));
      if (s.floor === RAMP_FLOOR && plan.rooms.some((r) => r.use === 'deck') !== plan.rooms.some((r) => r.use === 'ramp')) out.decks.push(`${at}: a deck and no ramp, or a ramp and no deck`);
      if (fill) addFurnished(out.furnished, plan, frame, i, () => {
        const full = runAll(furnishing(plan, frame, 1));
        addContents(out.contents, plan, frame, full);
        const units = unitsOn(plan, frame, 1, full.placed);
        for (const { role, sameness, a, b } of pairsOf([...units, ...under])) if (sameness > ALIKE && (a.floor === plan.floor || b.floor === plan.floor)) out.alike.push(`${role}: ${i}/${a.floor}/${a.room} and ${b.floor}/${b.room} by ${sameness.toFixed(2)}`);
        under = units;
        // Whoever comes down has the lane and a car's length before it to themselves.
        const { ramp } = frame;
        if (ramp && s.floor === RAMP_FLOOR) for (const p of full.placed) {
          const [u, v] = alongRamp(ramp, p.x, p.z);
          if (u > 0 && u < RAMP.run + 4 && Math.abs(v) < 1.6 && stops(pieceOf(p.piece), p.y)) out.decks.push(`${at}: ${p.piece} in the way of the ramp`);
        }
        // Most of a landing is its stair.
        for (const r of plan.rooms) if (r.area > (r.use === 'landing' ? 20 : 14) && (full.patterns.has(r.id) || isPurpose(r.use)) && !full.placed.some((p) => p.room === r.id)) out.empty.push(`${at}: ${r.use} of ${r.area.toFixed(0)} m²`);
        return full;
      });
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
  if (out.contents.containers > 0) sayContents(title, out.contents);
  if (out.houses.count > 0) console.log(`${title}: ${out.houses.awkward.length} of ${out.houses.count} houses are awkward`);
  if (out.blocks.floors > 0) process.stdout.write(`${title}: ${inWords(out.blocks)}\n`);
  if (out.halves.length + out.schools.length + out.malls.apart.length > 0) process.stdout.write(`${title}: ends shut off ${out.halves.join(', ') || 'none'}; stairs behind rooms ${[...out.schools, ...out.malls.apart].join(', ') || 'none'}\n`);
  return out;
}
