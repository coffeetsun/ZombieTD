import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { promisify } from 'node:util';
import { KINDS } from '../src/content/kinds.ts';
import { THING_WORDS } from '../src/content/strings/things.ts';
import { type Tag, type ThingId, THING_IDS, THINGS } from '../src/content/things.ts';
import { TRADES } from '../src/content/trades.ts';
import { runAll } from '../src/core/steps.ts';
import { furnishing } from '../src/sim/building/furnish.ts';
import { planFloor } from '../src/sim/building/rules/index.ts';
import { containersIn, contentsOf } from '../src/sim/things/contents.ts';
import type { PlaceFile } from '../src/sim/place/shape.ts';
import { frameIn } from '../tests/helpers/city.ts';
import { type Landmark, RECORDED } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';

/**
 * How often a home, a shop and a hospital holds something to fight with, to treat a wound with, or to wear against a
 * bite: `node scripts/arms.ts [landmarks, by commas] [how many of each]`. Homes are taken from buildings all over the
 * place, on one floor of each; shops whole, and hospitals by floors. Each landmark is a process of its own, which prints
 * with `raw` only what it found.
 */
const [names = '', most = '30', how = ''] = process.argv.slice(2);
const wanted = names === '' ? [...RECORDED] : RECORDED.filter((l) => names.split(',').includes(l));

const has = (...tags: Tag[]) => (id: ThingId): boolean => tags.some((t) => THINGS[id].tags.includes(t));
const GROUPS: Readonly<Record<string, (id: ThingId) => boolean>> = {
  'to hit with': has('hit'),
  'to cut with': has('cut'),
  bandage: has('bandage'),
  cleans: has('clean'),
  stitches: has('stitch'),
  antibiotics: has('infection'),
  'against pain': has('pain'),
  protects: has('protect'),
};

type Unit = ReadonlySet<ThingId>;
const spread = <T>(list: readonly T[], n: number): T[] => (list.length <= n ? [...list] : Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)] as T));

/** What each unit of a sort holds, as the kinds of things that are in it. */
function unitsOf(name: Landmark, place: PlaceFile, sort: 'home' | 'shop' | 'pharmacy' | 'hospital'): Unit[] {
  const out: Unit[] = [];
  const all = place.buildings.map((b, i) => ({ b, i })).filter(({ b }) => (sort === 'home' ? b.kind === 'flats' || b.kind === 'house' : sort === 'hospital' ? b.kind === 'hospital' : (KINDS as readonly string[]).includes(b.kind)));
  for (const { b, i } of spread(all, Number(most) * (sort === 'home' ? 1 : 3))) {
    if (out.length >= Number(most)) break;
    const frame = frameIn(name, i);
    if (!frame) continue;
    const storeys = frame.storeys.map((s) => s.floor).filter((f) => f >= 0);
    const floors = b.kind === 'house' ? storeys : sort === 'home' ? [storeys[Math.min(1 + (i % 3), storeys.length - 1)] ?? 0] : sort === 'hospital' ? storeys.slice(0, 8) : [0];
    const found = new Map<string, Set<ThingId>>();
    for (const floor of floors) {
      const plan = planFloor(frame, floor, 1);
      if (!plan) continue;
      for (const c of containersIn(plan, frame, 1, runAll(furnishing(plan, frame, 1)).placed)) {
        const { home = null, trade = null } = c.whose ?? {};
        const isShop = trade !== null && (TRADES as readonly string[]).includes(trade);
        if (sort === 'home' ? home === null : sort === 'pharmacy' ? trade !== 'pharmacy' : sort === 'shop' ? !isShop || trade === 'pharmacy' : false) continue;
        const unit = sort === 'home' ? `${b.kind === 'house' ? '' : floor} ${home}` : sort === 'hospital' ? `${floor}` : `${trade}`;
        const own = found.get(unit) ?? new Set<ThingId>();
        found.set(unit, own);
        for (const s of contentsOf(c, 1)) own.add(s.id);
      }
    }
    // Of a block only two homes, so that it is not all one house.
    for (const own of [...found.values()].slice(0, sort === 'home' ? 2 : Infinity)) if (out.length < Number(most)) out.push(own);
  }
  return out;
}

const SORTS = ['home', 'shop', 'pharmacy', 'hospital'] as const;
type Found = Record<(typeof SORTS)[number], ThingId[][]>;

async function table(): Promise<void> {
  const run = promisify(execFile);
  const percent = (n: number, of: number): string => (of === 0 ? '–' : `${Math.round((100 * n) / of)}%`);
  const all = new Map<Landmark, Found>();
  const queue = [...wanted];
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 1) }, async () => {
    for (let name = queue.shift(); name; name = queue.shift()) all.set(name, JSON.parse((await run(process.execPath, [import.meta.filename, name, most, 'raw'], { maxBuffer: 1e8 })).stdout) as Found);
  }));
  const groups = Object.keys(GROUPS);
  console.log(`| | Of | ${groups.join(' | ')} |\n|---|---|${groups.map(() => '---').join('|')}|`);
  const row = (what: string, units: readonly ThingId[][]): void => console.log(`| ${what} | ${units.length} | ${Object.values(GROUPS).map((test) => percent(units.filter((u) => u.some(test)).length, units.length)).join(' | ')} |`);
  const together = Object.fromEntries(SORTS.map((s) => [s, wanted.flatMap((name) => all.get(name)?.[s] ?? [])])) as Found;
  for (const sort of SORTS) {
    for (const name of wanted) if ((all.get(name)?.[sort].length ?? 0) > 0) row(`${sort}, ${name}`, all.get(name)?.[sort] ?? []);
    row(`**${sort}, all**`, together[sort]);
  }
  console.log(`\n| Thing | Tags | ${SORTS.map((k) => `${k} (${together[k].length})`).join(' | ')} |\n|---|---|${SORTS.map(() => '---').join('|')}|`);
  for (const id of THING_IDS) {
    if (!Object.values(GROUPS).some((test) => test(id))) continue;
    console.log(`| ${id} ${THING_WORDS[id][0]} | ${THINGS[id].tags.join(' ')} | ${SORTS.map((k) => percent(together[k].filter((u) => u.includes(id)).length, together[k].length)).join(' | ')} |`);
  }
}

if (how === 'raw') for (const name of wanted) console.log(JSON.stringify(Object.fromEntries(SORTS.map((sort) => [sort, unitsOf(name, placeOf(name), sort).map((u) => [...u])]))));
else await table();
