import { expect, test } from 'vitest';
import { runAll } from '../../../../src/core/steps.ts';
import { beginsAt, beginSteps, everybody, isNight, type Spread, spreadTo, spreadUntil } from '../../../../src/sim/outbreak/spread.ts';
import { homeStory, storyOf } from '../../../../src/sim/outbreak/story.ts';
import { cityOf } from '../../../helpers/city.ts';
import { type Landmark, RECORDED } from '../../../helpers/landmarks.ts';
import { fullSize, placeOf, solid, square, street, town } from '../../../helpers/places.ts';

/** Where trains stand is known once the walk map was made, as in the game. */
const begin = (name: Landmark, seed = 1): Spread => {
  cityOf(name);
  return runAll(beginSteps(placeOf(name), seed));
};
const isHome = (s: Spread, i: number): boolean => ['flats', 'house'].includes(s.place.buildings[i]?.kind ?? '');
const isPublic = (s: Spread, i: number): boolean => ['mall', 'station', 'hospital', 'supermarket', 'shop', 'food'].includes(s.place.buildings[i]?.kind ?? '');
const isCrowded = (s: Spread, i: number): boolean => ['mall', 'station', 'hospital', 'supermarket'].includes(s.place.buildings[i]?.kind ?? '');
const isWork = (s: Spread, i: number): boolean => ['office', 'school', 'industrial'].includes(s.place.buildings[i]?.kind ?? '');
const sum = (list: Iterable<number>): number => [...list].reduce((a, b) => a + b, 0);
/** Of buildings of a sort: the turned in them, everybody who was there, and square metres of floor. */
function of(s: Spread, which: (s: Spread, i: number) => boolean): { turned: number; people: number; area: number } {
  const own = s.census.lots.filter((l) => which(s, l.building));
  return { turned: sum(own.map((l) => s.turned[l.building] as number)), people: sum(own.map((l) => l.grown)), area: sum(own.flatMap((l) => l.floors.map((f) => f.area))) };
}
const streetsOf = (s: Spread): { turned: number; area: number } => ({ turned: sum(s.turned.slice(s.place.buildings.length, s.place.buildings.length + s.streets.stretches.length)), area: sum(s.streets.stretches.map((o) => o.area)) });

test('it begins between half past eight and half past ten, at an hour of the seed', () => {
  const hours = Array.from({ length: 200 }, (_, seed) => beginsAt(seed));
  expect(Math.min(...hours)).toBeGreaterThanOrEqual(510);
  expect(Math.max(...hours)).toBeLessThanOrEqual(630);
  expect(new Set(hours).size).toBeGreaterThan(60);
});

/** Of the stretches that are asked for, the turned on a square metre. */
function density(s: Spread, keep: (stretch: number) => boolean): number {
  const own = s.streets.stretches.flatMap((st, k) => (keep(k) && st.area > 0 ? [k] : []));
  return sum(own.map((k) => s.turned[s.place.buildings.length + k] as number)) / Math.max(1, sum(own.map((k) => s.streets.stretches[k]?.area ?? 0)));
}

const said: string[] = [];
test.each(RECORDED.filter((l) => l !== 'kansas-crossroads'))('three days in %s: from the crowded places outward, and nobody is lost', (name) => {
  // The walk map is not part of it: a game has made it before.
  cityOf(name);
  const began = performance.now();
  const s = begin(name);
  const { place } = s;
  const all = everybody(s);
  const small = all < 2000;
  expect(s.starts.length).toBeGreaterThanOrEqual(name === 'lalibela' ? 1 : 2);
  expect(s.starts.length).toBeLessThanOrEqual(5);
  // In the first place that it begins in there are more people than in an ordinary building.
  const crowds = s.census.lots.map((l) => l.grown).sort((a, b) => b - a);
  for (const i of s.starts) expect(s.census.lots[i]?.grown).toBeGreaterThanOrEqual(Math.min(60, (crowds[0] as number) / 4));
  expect(sum(s.turned)).toBe(sum(s.starts.map((i) => s.turned[i] as number)));
  for (let hour = 1; hour <= 72; hour++) {
    spreadUntil(s, s.began + hour * 60);
    expect(everybody(s)).toBe(all);
    for (const list of [s.living, s.children, s.bitten, s.turned]) for (const n of list) if (n < 0) throw new Error(`fewer than nobody after ${hour} hours`);
    if (hour === 1 && !small) {
      // Near where it began, and nowhere else but behind the doors of whoever got home.
      const spots = s.starts.map((i) => place.buildings[i]?.rings[0] as number[]);
      const near = (x: number, z: number): boolean => spots.some((r) => r.some((v, k) => k % 2 === 0 && Math.hypot(v - x, (r[k + 1] as number) - z) < 170));
      const [own, others] = [[0, 0], [0, 0]];
      for (const [i, t] of s.turned.entries()) {
        if (t === 0 || (i < place.buildings.length && isHome(s, i)) || i >= place.buildings.length + s.streets.stretches.length) continue;
        const { x, z } = i < place.buildings.length ? { x: place.buildings[i]?.rings[0]?.[0] as number, z: place.buildings[i]?.rings[0]?.[1] as number } : (s.streets.stretches[i - place.buildings.length] as { x: number; z: number });
        (near(x, z) ? own : others)[0] = ((near(x, z) ? own : others)[0] as number) + t;
      }
      expect((others[0] as number) / Math.max(1, (own[0] as number) + (others[0] as number))).toBeLessThan(0.25);
    }
    if (hour === 2 && !small) {
      const around = new Set(s.starts.flatMap((i) => s.streets.beside[i] as number[]));
      expect(density(s, (k) => around.has(k))).toBeGreaterThan(density(s, (k) => !around.has(k)) * 1.5);
    }
  }
  const took = performance.now() - began;
  // By the first noon it has only begun; after three days it has spread.
  const [homes, open, work, out] = [of(s, isHome), of(s, isPublic), of(s, isWork), streetsOf(s)];
  const hit = sum(s.census.lots.map((l) => Math.min(l.homes, s.hit[l.building] as number))) / sum(s.census.lots.map((l) => l.homes));
  const each = (o: { turned: number; area: number }): number => (o.turned / o.area) * 1000;
  said.push(`${name}: ${all} people, from ${Math.floor(s.began / 60)}:${String(s.began % 60).padStart(2, '0')} in ${s.starts.map((i) => place.buildings[i]?.kind).join(', ')}. After three days ${sum(s.turned)} turned: ${out.turned} in the streets (${each(out).toFixed(1)} on 1,000 m²), ${open.turned} in public places and shops (${each(open).toFixed(1)}; malls, stations and hospitals ${each(of(s, isCrowded)).toFixed(1)}), ${work.turned} at work (${each(work).toFixed(1)}), ${homes.turned} in homes (${each(homes).toFixed(1)}), one home in ${(1 / hit).toFixed(1)}; ${sum(s.living)} living, ${s.gone} gone, ${s.dead} dead; ${took.toFixed(0)} ms`);
  expect(sum(s.children)).toBeLessThan(all * 0.002 + 3);
  if (small) return void expect(hit).toBeGreaterThan(0.05);
  // Homes are safer, never certainly safe.
  expect(hit).toBeGreaterThan(0.1);
  expect(hit).toBeLessThan(0.22);
  expect(each(out)).toBeGreaterThan(0.4);
  const crowded = of(s, isCrowded);
  if (crowded.people > 3000) expect(each(crowded)).toBeGreaterThan(each(homes) * 1.2);
  // The ones who were there are what is there.
  if (work.people > 500) expect(work.turned / work.people).toBeGreaterThan(0.04);
  // The streets along public places are fuller than the rest.
  const along = (k: number): boolean => (s.streets.stretches[k]?.buildings ?? []).some((i) => isPublic(s, i));
  if (open.people > 5000) expect(density(s, along)).toBeGreaterThan(density(s, (k) => !along(k)) * 1.2);
  expect(took).toBeLessThan(4000);
});
test('what came of them, for whoever reads the log', () => console.log(said.join('\n')));

test('the same seed gives the same days, in however many goes they are worked out', () => {
  const [a, b] = [begin('levittown'), begin('levittown')];
  spreadUntil(a, a.began + 30 * 60);
  const steps = spreadTo(b, b.began + 30 * 60);
  for (let minute = b.began; minute <= b.began + 30 * 60; minute += 7) spreadUntil(b, minute);
  while (!steps.next().done);
  expect(b.minute).toBe(a.minute);
  for (const list of ['living', 'children', 'bitten', 'turned', 'left', 'died', 'hit'] as const) expect([...b[list]]).toEqual([...a[list]]);
  const other = begin('levittown', 2);
  spreadUntil(other, other.began + 30 * 60);
  expect([...other.turned]).not.toEqual([...a.turned]);
});

test('at night more of them walk the streets, and by day they are indoors again', () => {
  // Three games together: by day so few are out in one that luck alone moves them by a quarter.
  const games = [1, 2, 3].map((seed) => begin('shibuya-crossing', seed));
  const day = (n: number, hour: number): number => (n * 24 + hour) * 60;
  const seen: number[] = [];
  for (const [n, hour] of [[4, 14], [5, 3], [5, 14], [6, 3], [6, 14]] as const) {
    for (const s of games) spreadUntil(s, day(n, hour));
    seen.push(sum(games.map((s) => streetsOf(s).turned)));
  }
  const [a, b, c, d, e] = seen as [number, number, number, number, number];
  expect(Math.min(b, d)).toBeGreaterThan(Math.max(a, c, e) * 1.4);
  // Day after day it stays as it is.
  expect(Math.abs(a - e) / a).toBeLessThan(0.25);
  expect([isNight(3 * 60), isNight(12 * 60), isNight(24 * 60 + 23 * 60)]).toEqual([true, false, true]);
});

test('a hundred days go by in a moment, in the largest place there is', () => {
  const place = fullSize();
  const s = runAll(beginSteps(place, 1, undefined, 1));
  const all = everybody(s);
  let worst = 0;
  const steps = spreadTo(s, 100 * 24 * 60);
  const began = performance.now();
  for (let at = began, done = false; !done; at = performance.now()) {
    done = steps.next().done ?? false;
    worst = Math.max(worst, performance.now() - at);
  }
  console.log(`6,000 buildings: ${all} people, a hundred days in ${(performance.now() - began).toFixed(0)} ms, the longest step ${worst.toFixed(1)} ms`);
  expect(everybody(s)).toBe(all);
  expect(performance.now() - began).toBeLessThan(15_000);
}, 60_000);

test('a hamlet with nothing public has its outbreak too, and an empty field none', () => {
  const houses = Array.from({ length: 6 }, (_, i) => solid(`h${i}`, [square(i * 20, 10, 10)], 6, { kind: 'house' }));
  const s = runAll(beginSteps(town({ buildings: houses, streets: [street([-100, 0, 200, 0])], radius: 300 }), 3));
  const all = everybody(s);
  spreadUntil(s, s.began + 72 * 60);
  expect(everybody(s)).toBe(all);
  expect(s.starts.length).toBeGreaterThan(0);
  const field = runAll(beginSteps(town({ radius: 100 }), 3));
  spreadUntil(field, field.began + 72 * 60);
  expect(sum(field.turned)).toBe(0);
});

test('buildings and homes have a story by what became of their people', () => {
  const s = begin('bowdoin-square');
  const buildings = s.place.buildings.map((_, i) => i);
  expect(new Set(buildings.map((i) => storyOf(s, i)))).toEqual(new Set(['none']));
  spreadUntil(s, s.began + 72 * 60);
  const count = Map.groupBy(buildings, (i) => storyOf(s, i));
  for (const story of ['turned', 'died', 'early'] as const) expect(count.get(story)?.length ?? 0).toBeGreaterThan(3);
  // Homes: some left in a hurry, some shut up from inside, most of whom were out and never came back.
  const homes = s.census.lots.filter((l) => l.homes > 0).flatMap((l) => Array.from({ length: l.homes }, (_, home) => homeStory(s, l.building, 1, home, false)));
  const share = (story: string): number => homes.filter((h) => h === story).length / homes.length;
  expect(share('hurry')).toBeGreaterThan(0.08);
  expect(share('hurry')).toBeLessThan(0.45);
  expect(share('shut')).toBeGreaterThan(0.08);
  expect(share('shut')).toBeLessThan(0.45);
  expect(homeStory(s, 0, 0, 0, true)).toBe('turned');
});
