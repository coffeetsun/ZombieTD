import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { promisify } from 'node:util';
import { REGIONS, regionOf } from '../src/content/regions.ts';
import { THING_WORDS } from '../src/content/strings/things.ts';
import type { ThingId } from '../src/content/things.ts';
import { runAll } from '../src/core/steps.ts';
import { furnishing } from '../src/sim/building/furnish.ts';
import { planFloor } from '../src/sim/building/rules/index.ts';
import { stationOf } from '../src/sim/place/trade.ts';
import { carContainers, type Container, containersIn, contentsOf } from '../src/sim/things/contents.ts';
import type { PlaceFile } from '../src/sim/place/shape.ts';
import { cityOf, frameIn } from '../tests/helpers/city.ts';
import { type Landmark, RECORDED } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';

/**
 * How many guns, rounds, keys, picks and things to protect oneself with there are: `node scripts/rare.ts [landmarks, by
 * commas] [how many homes of each] [regions]`. What is so rare is not seen in thirty homes, so each cupboard is filled
 * with the luck of thirty worlds, and the numbers are means over them. With `regions` at the end the same homes are asked as
 * if they stood in each part of the world, because only that says how many own a gun.
 */
const [names = '', most = '24', how = ''] = process.argv.slice(2);
const wanted = names === '' ? [...RECORDED] : RECORDED.filter((l) => names.split(',').includes(l));
const WORLDS = 30;

const GROUPS: Readonly<Record<string, readonly ThingId[]>> = {
  'a gun': ['pistol', 'revolver', 'shotgun', 'hunting-rifle'],
  rounds: ['pistol-ammo', 'shotgun-shells', 'rifle-ammo'],
  'bow or crossbow': ['bow', 'crossbow'],
  'picks 开锁工具': ['lock-picks'],
  'tweezers, wire 镊子铁丝': ['tweezers', 'wire-coil'],
  'to pry with': ['crowbar', 'bolt-cutters', 'sledgehammer', 'screwdriver'],
  'a key': ['house-key', 'key-ring', 'padlock-key', 'key-card'],
  'house key': ['house-key'],
  'work gloves': ['work-gloves'],
  helmet: ['bike-helmet', 'motorcycle-helmet', 'hard-hat'],
  'boots 靴子': ['boots', 'work-boots'],
};
const SORTS = ['home', 'shop', 'police', 'car'] as const;
type Sort = (typeof SORTS)[number];
interface Unit { containers: Container[] }

const spread = <T>(list: readonly T[], n: number): T[] => (list.length <= n ? [...list] : Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)] as T));

function unitsOf(name: Landmark, place: PlaceFile, sort: Sort): Unit[] {
  if (sort === 'car') return spread(cityOf(name).props.filter((p) => p.kind === 'car'), 40).map((c) => ({ containers: carContainers(c, place) }));
  const out: Unit[] = [];
  const all = place.buildings.map((b, i) => ({ b, i })).filter(({ b }) => (sort === 'home' ? b.kind === 'flats' || b.kind === 'house' : sort === 'police' ? b.kind === 'police_fire' : ['shop', 'mall', 'supermarket'].includes(b.kind)));
  for (const { b, i } of spread(all, sort === 'home' ? Number(most) : 10)) {
    const frame = frameIn(name, i);
    if (!frame) continue;
    if (sort === 'police' && stationOf(place, i, 1) !== 'police') continue;
    const storeys = frame.storeys.map((s) => s.floor).filter((f) => f >= 0);
    const floors = b.kind === 'house' || sort === 'police' ? storeys.slice(0, 5) : sort === 'home' ? [storeys[Math.min(1 + (i % 3), storeys.length - 1)] ?? 0] : [0];
    const found = new Map<string, Container[]>();
    for (const floor of floors) {
      const plan = planFloor(frame, floor, 1);
      if (!plan) continue;
      for (const c of containersIn(plan, frame, 1, runAll(furnishing(plan, frame, 1)).placed)) {
        const { home = null, trade = null } = c.whose ?? {};
        if (sort === 'home' ? home === null : sort === 'shop' ? trade === null : false) continue;
        const unit = sort === 'home' ? `${b.kind === 'house' ? '' : floor} ${home}` : sort === 'police' ? '' : `${trade}`;
        found.set(unit, [...(found.get(unit) ?? []), c]);
      }
    }
    for (const containers of [...found.values()].slice(0, sort === 'home' ? 2 : Infinity)) out.push({ containers });
  }
  return out;
}

/** The share of units with at least one of each group, in the mean over the worlds, and how many pieces of it there are in all. */
function sharesOf(units: readonly Unit[], region?: Container['region']): Record<string, { share: number; many: number }> {
  const sums = Object.fromEntries(Object.keys(GROUPS).map((g) => [g, { share: 0, many: 0 }]));
  for (let seed = 1; seed <= WORLDS; seed++) for (const { containers } of units) {
    const all = containers.flatMap((c) => contentsOf(region ? { ...c, region } : c, seed));
    for (const [g, ids] of Object.entries(GROUPS)) {
      const n = all.reduce((s, o) => s + (ids.includes(o.id) ? o.n : 0), 0);
      const sum = sums[g] as { share: number; many: number };
      if (n > 0) sum.share++;
      sum.many += n;
    }
  }
  return Object.fromEntries(Object.entries(sums).map(([g, { share, many }]) => [g, { share: share / WORLDS / Math.max(1, units.length), many: many / WORLDS }]));
}

const percent = (n: number): string => (n === 0 ? '0' : n < 0.0095 ? `${(n * 100).toFixed(1)}%` : `${Math.round(n * 100)}%`);
type Row = { of: number; shares: ReturnType<typeof sharesOf> };
if (how === 'raw') {
  const [name] = wanted as [Landmark];
  console.log(JSON.stringify(Object.fromEntries(SORTS.map((sort) => {
    const units = unitsOf(name, placeOf(name), sort);
    return [sort, { of: units.length, shares: sharesOf(units) } satisfies Row];
  }))));
} else if (how === 'regions') {
  const units = wanted.flatMap((name) => unitsOf(name, placeOf(name), 'home'));
  const show = ['a gun', 'rounds', 'bow or crossbow'];
  console.log(`| Homes in (${units.length}) | ${show.join(' | ')} | guns in 100 homes |\n|---|---|---|---|---|`);
  for (const region of REGIONS) {
    const s = sharesOf(units, region);
    console.log(`| ${region} | ${show.map((g) => percent(s[g]?.share ?? 0)).join(' | ')} | ${(((s['a gun']?.many ?? 0) / units.length) * 100).toFixed(1)} |`);
  }
} else {
  const run = promisify(execFile);
  const all = new Map<Landmark, Record<Sort, Row>>();
  const queue = [...wanted];
  await Promise.all(Array.from({ length: availableParallelism() }, async () => {
    for (let name = queue.shift(); name; name = queue.shift()) all.set(name, JSON.parse((await run(process.execPath, [import.meta.filename, name, most, 'raw'], { maxBuffer: 1e8 })).stdout) as Record<Sort, Row>);
  }));
  const groups = Object.keys(GROUPS);
  for (const sort of SORTS) {
    console.log(`\n| ${sort} | Region | Of | ${groups.join(' | ')} |\n|---|---|---|${groups.map(() => '---').join('|')}|`);
    for (const name of wanted) {
      const row = all.get(name)?.[sort];
      if (!row || row.of === 0) continue;
      console.log(`| ${name} | ${regionOf(placeOf(name).centre)} | ${row.of} | ${groups.map((g) => (sort === 'police' ? (row.shares[g]?.many ?? 0).toFixed(1) : percent(row.shares[g]?.share ?? 0))).join(' | ')} |`);
    }
  }
  console.log(`\n${Object.entries(GROUPS).map(([g, ids]) => `${g}: ${ids.map((id) => THING_WORDS[id][0]).join('、')}`).join('; ')}. For police stations the number of things in one, all floors up to the fifth together.`);
}
