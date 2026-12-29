import { FEEDS } from '../src/content/things/food.ts';
import { coldOf } from '../src/content/cold.ts';
import { HARD, WETS } from '../src/content/keeping.ts';
import { freshnessOf } from '../src/sim/things/ageing.ts';
import { waterIn } from '../src/sim/things/meal.ts';
import { BOX_LOCKS } from '../src/content/locks.ts';
import { THING_WORDS } from '../src/content/strings/things.ts';
import { type ThingId, THINGS } from '../src/content/things.ts';
import { KINDS } from '../src/content/kinds.ts';
import { TRADES } from '../src/content/trades.ts';
import { runAll } from '../src/core/steps.ts';
import { furnishing } from '../src/sim/building/furnish.ts';
import { planFloor } from '../src/sim/building/rules/index.ts';
import { carContainers, type Container, containersIn, contentsOf } from '../src/sim/things/contents.ts';
import { bulkOfAll, type Stack, weightOfAll } from '../src/sim/things/stack.ts';
import { cityOf, frameIn } from '../tests/helpers/city.ts';
import { type Landmark, RECORDED } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';

/**
 * What twelve homes, shops or floors of a kind hold: `node scripts/loot-sheet.ts <landmark> <kind> [how many] [brief]`. A kind is
 * What of it is still good on day 1, 7 and 14 is said at the end. A kind is
 * `home`, `car`, a trade (`pharmacy`, `grocery`) or a kind of building (`office`, `industrial`), whose floors are taken whole. With `brief` only the totals.
 */
const [name = 'shibuya-crossing', kind = 'home', most = '12', how = ''] = process.argv.slice(2);
const landmark = RECORDED.find((l) => l === name) as Landmark;
const DAY = 2200;
interface Unit { what: string; containers: Container[] }
const units: Unit[] = [];
const place = placeOf(landmark);
if (kind === 'car') for (const p of cityOf(landmark).props.filter((o) => o.kind === 'car').slice(0, Number(most))) units.push({ what: `car at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`, containers: carContainers(p, place) });
else {
  const whole = (KINDS as readonly string[]).includes(kind) && !(TRADES as readonly string[]).includes(kind);
  for (const [i, b] of place.buildings.entries()) {
    if (units.length >= Number(most)) break;
    if (whole ? b.kind !== kind : kind === 'home' && b.kind !== 'flats' && b.kind !== 'house') continue;
    const frame = frameIn(landmark, i);
    // Homes of a house are on all of its floors, those of a block on one.
    const floors = b.kind === 'house' ? (frame?.storeys.map((s) => s.floor) ?? []) : whole ? [0] : [0, 1];
    const found = new Map<string, Container[]>();
    for (const floor of floors) {
      const plan = frame && planFloor(frame, floor, 1);
      if (!frame || !plan) continue;
      for (const c of containersIn(plan, frame, 1, runAll(furnishing(plan, frame, 1)).placed)) {
        const { home, trade } = c.whose ?? { home: null, trade: null };
        if (!whole && (kind === 'home' ? home === null : trade !== kind)) continue;
        const unit = whole ? `${b.kind} ${i}, floor ${floor}` : kind === 'home' ? `${b.kind} ${i}${b.kind === 'house' ? '' : `, floor ${floor}, home ${home}`}, ${c.whose?.people?.who}` : `${kind} in ${b.kind} ${i}, floor ${floor}`;
        found.set(unit, [...(found.get(unit) ?? []), c]);
      }
    }
    for (const [what, containers] of found) if (units.length < Number(most) && containers.length > 2) units.push({ what, containers });
  }
}
const say = (list: readonly Stack[]): string => list.map((s) => `${THING_WORDS[s.id][0]}${s.n > 1 ? `×${s.n}` : ''}`).join('、') || '空';
const totals: { days: number; litres: number; kilos: number; things: number; containers: number; empty: number }[] = [];
const seen = new Map<ThingId, number>();
for (const { what, containers } of units) {
  const all = containers.map((c) => [c, contentsOf(c, 1)] as const);
  const list = all.flatMap(([, s]) => s);
  for (const id of new Set(list.map((s) => s.id))) seen.set(id, (seen.get(id) ?? 0) + 1);
  const total = { days: list.reduce((s, o) => s + o.n * (FEEDS[o.id as keyof typeof FEEDS] ?? 0), 0) / DAY, litres: list.reduce((s, o) => s + (THINGS[o.id].tags.includes('water') && THINGS[o.id].goods === 'drink' ? o.n * THINGS[o.id].bulk : 0), 0), kilos: weightOfAll(list) / 1000, things: list.reduce((s, o) => s + o.n, 0), containers: containers.length, empty: all.filter(([, s]) => s.length === 0).length };
  totals.push(total);
  if (how === 'brief') continue;
  console.log(`\n## ${what}: ${containers.length} containers, ${total.things} things, ${total.kilos.toFixed(0)} kg, ${bulkOfAll(list).toFixed(0)} l, food for ${total.days.toFixed(1)} days`);
  for (const [c, s] of all.slice(0, 60)) console.log(`  ${c.piece} (${c.whose?.role}, ${c.litres} l${BOX_LOCKS.some(([is]) => is.test(c.piece)) ? ', lockable' : ''}): ${say(s)}`);
}
/** What of it is still good at noon of a day, when the power went in the middle of the sixth: days of food for one person that can be eaten as it is, those that want a pot, and days of drink at two litres. */
const FAILS = 5.5 * 1440;
const goodOn = (day: number): { eaten: number; cooked: number; drunk: number } => {
  let [eaten, cooked, drunk] = [0, 0, 0];
  const ages = { now: (day - 1) * 1440 + 720, fails: FAILS };
  for (const c of units.flatMap((u) => u.containers)) for (const s of contentsOf(c, 1)) {
    if (freshnessOf(s, coldOf(c.piece), ages) === 'spoiled') continue;
    const kcal = s.n * (FEEDS[s.id as keyof typeof FEEDS] ?? 0);
    const { tags } = THINGS[s.id];
    if (HARD.has(s.id) || tags.includes('raw')) cooked += kcal;
    else if (tags.includes('eat') || tags.includes('drink')) eaten += kcal;
    drunk += s.n * (waterIn(s) ?? WETS[s.id] ?? 0);
  }
  const each = Math.max(1, units.length);
  return { eaten: eaten / DAY / each, cooked: cooked / DAY / each, drunk: drunk / 2000 / each };
};
console.log(`\n| ${kind}, ${landmark} | Food as it is | Food that wants a pot | Drink |\n|---|---|---|---|`);
for (const day of [1, 7, 14]) {
  const { eaten, cooked, drunk } = goodOn(day);
  console.log(`| Day ${day} | ${eaten.toFixed(1)} days | ${cooked.toFixed(1)} days | ${drunk.toFixed(1)} days |`);
}
const mean = (of: (t: (typeof totals)[number]) => number): string => (totals.reduce((s, t) => s + of(t), 0) / Math.max(1, totals.length)).toFixed(1);
console.log(`\n${landmark}, ${kind}, ${totals.length} of them. On average: ${mean((t) => t.containers)} containers (${mean((t) => t.empty)} empty), ${mean((t) => t.things)} things, ${mean((t) => t.kilos)} kg, food for ${mean((t) => t.days)} days of one person (${Math.min(...totals.map((t) => t.days)).toFixed(1)} to ${Math.max(...totals.map((t) => t.days)).toFixed(1)}), ${mean((t) => t.litres)} l of water`);
console.log('In how many of them:', [...seen].sort((a, b) => b[1] - a[1]).map(([id, n]) => `${THING_WORDS[id][0]} ${n}`).join('、'));
