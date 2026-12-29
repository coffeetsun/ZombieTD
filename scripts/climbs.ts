import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { promisify } from 'node:util';
import { LADDER, LADDERS, LOW, type LowKind, PANE } from '../src/content/climbing.ts';
import { runAll } from '../src/core/steps.ts';
import { area } from '../src/core/poly.ts';
import { furnishing } from '../src/sim/building/furnish.ts';
import { planFloor } from '../src/sim/building/rules/index.ts';
import { lineOf } from '../src/sim/building/windows.ts';
import { pitchedOf } from '../src/sim/city/buildings.ts';
import { solidsOf } from '../src/sim/city/solids.ts';
import { openingsOn } from '../src/sim/climb/windows.ts';
import { carContainers, containersIn, contentsOf } from '../src/sim/things/contents.ts';
import { cityOf, frameIn } from '../tests/helpers/city.ts';
import { type Landmark, RECORDED } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';

/**
 * What there is to climb: `node scripts/climbs.ts [landmarks, by commas] [so many buildings of each]`. Windows at street
 * level, how many first floors, balconies and flat roofs a ladder of each length reaches, what is low enough to be
 * climbed over, and how many homes, shops and cars hold a rope or a ladder, in the mean over the luck of thirty worlds.
 */
const [names = '', most = '60', how = ''] = process.argv.slice(2);
const wanted = names === '' ? [...RECORDED] : RECORDED.filter((l) => names.split(',').includes(l));
const LENGTHS = [3.5, 4, 4.5, 5, 6, 7];
const WORLDS = 20;
const spread = <T>(list: readonly T[], n: number): T[] => (list.length <= n ? [...list] : Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)] as T));
const percent = (n: number): string => (Number.isFinite(n) ? (n > 0 && n < 0.0095 ? `${(n * 100).toFixed(1)}%` : `${Math.round(n * 100)}%`) : '–');

if (how !== 'raw') {
  const run = promisify(execFile);
  const queue = [...wanted];
  const rows = new Map<string, string[]>();
  await Promise.all(Array.from({ length: availableParallelism() }, async () => {
    for (let name = queue.shift(); name; name = queue.shift()) rows.set(name, JSON.parse((await run(process.execPath, [import.meta.filename, name, most, 'raw'], { maxBuffer: 1e8 })).stdout) as string[]);
  }));
  const heads = [
    ['Buildings looked at', 'with a window at street level that opens', 'with glass there that does not', 'such windows, each', 'sill, middle one', 'reached by hand', 'on whole floor: ground pieces to climb over (railing, hedge, wall)'],
    ['first floor windows', ...LENGTHS.map((l) => `ladder ${l} m`), 'with balconies on the first floor', `of those, floor under ${(LADDER.long * LADDER.steep).toFixed(1)} m`],
    ['flat roofs over 6 m²', ...LENGTHS.map((l) => `ladder ${l} m`)],
    ['homes', 'rope', 'ladder', 'shops', 'rope', 'ladder', 'cars', 'rope'],
    ['of buildings that are no homes', 'with a ladder that stands or hangs there'],
  ];
  let from = 0;
  for (const head of heads) {
    console.log(`\n| | ${head.join(' | ')} |\n|---|${head.map(() => '---').join('|')}|`);
    for (const name of wanted) console.log(`| ${name} | ${(rows.get(name) ?? []).slice(from, from + head.length).join(' | ')} |`);
    from += head.length;
  }
} else {
  const [name] = wanted as [Landmark];
  const place = placeOf(name);
  const { props } = cityOf(name);
  const all = spread(place.buildings.map((_, i) => i), Number(most));
  const sills: number[] = [];
  const upper: number[] = [];
  const decks: number[] = [];
  let [opening, glazed, windows, of] = [0, 0, 0, 0];
  for (const i of all) {
    const frame = frameIn(name, i);
    if (!frame) continue;
    of++;
    const on = (floor: number) => {
      const s = frame.storeys.find((o) => o.floor === floor);
      return s ? frame.pieces.flatMap((p) => (p.high <= s.base || p.low >= s.base + s.height ? [] : openingsOn([p], p, lineOf(p), 1, s.base, s.base + s.height))) : [];
    };
    const ground = on(0);
    const real = ground.filter((o) => o.opens);
    if (real.length > 0) opening++;
    if (ground.length > real.length) glazed++;
    windows += real.length;
    sills.push(...real.map((o) => o.sill));
    const first = on(1).filter((o) => o.opens);
    if (first.length > 0) upper.push(Math.min(...first.map((o) => o.sill)));
    const storey = frame.storeys.find((s) => s.floor === 1);
    if (frame.balconies.length > 0 && storey) decks.push(storey.base + 1.05);
  }
  const median = (list: number[]): string => (list.length ? (list.sort((a, b) => a - b)[Math.floor(list.length / 2)] as number).toFixed(2) : '–');
  const reach = (list: number[], top: (l: number) => number): string[] => LENGTHS.map((l) => percent(list.filter((h) => h <= top(l)).length / list.length));
  const top = (l: number): number => l * LADDER.steep + LADDER.over;
  const roofs = place.buildings.flatMap((b) => {
    const solids = solidsOf(b);
    if (pitchedOf(b, solids).length > 0) return [];
    const low = solids.filter((s) => s.base === 0 && Math.abs(area(s.rings[0] as number[])) > 6).map((s) => s.height);
    return low.length > 0 ? [Math.min(...low)] : [];
  });
  const low = props.filter((p) => p.kind in LOW.height && !p.y && p.building === undefined);
  const by = (k: LowKind): number => low.filter((p) => p.kind === k).length;
  const homes = spread(place.buildings.map((b, i) => ({ b, i })).filter(({ b }) => b.kind === 'flats' || b.kind === 'house'), 24);
  const shops = spread(place.buildings.map((b, i) => ({ b, i })).filter(({ b }) => ['shop', 'mall', 'supermarket'].includes(b.kind)), 10);
  type Unit = ReturnType<typeof containersIn>;
  const units = (list: typeof homes, home: boolean): Unit[] => list.flatMap(({ b, i }) => {
    const frame = frameIn(name, i);
    const found = new Map<string, Unit>();
    for (const floor of b.kind === 'house' ? [0, 1] : home ? [Math.min(1, (frame?.storeys.length ?? 1) - 1)] : [0]) {
      const plan = frame && frame.storeys.some((s) => s.floor === floor) ? planFloor(frame, floor, 1) : null;
      if (!plan || !frame) continue;
      for (const c of containersIn(plan, frame, 1, runAll(furnishing(plan, frame, 1)).placed)) {
        const who = home ? c.whose?.home : c.whose?.trade;
        if (who == null) continue;
        found.set(`${who}`, [...(found.get(`${who}`) ?? []), c]);
      }
    }
    return [...found.values()].slice(0, home ? 2 : Infinity);
  });
  const share = (list: Unit[], id: string): string => {
    let n = 0;
    for (let seed = 1; seed <= WORLDS; seed++) for (const u of list) if (u.some((c) => contentsOf(c, seed).some((s) => s.id === id))) n++;
    return percent(n / WORLDS / list.length);
  };
  const [h, s, cars] = [units(homes, true), units(shops, false), spread(props.filter((p) => p.kind === 'car'), 40).map((c) => carContainers(c, place))];
  const others = spread(place.buildings.map((b, i) => ({ b, i })).filter(({ b }) => b.kind !== 'flats' && b.kind !== 'house'), 24);
  const standing = others.filter(({ i }) => {
    const frame = frameIn(name, i);
    return [-1, 0].some((floor) => {
      const plan = frame?.storeys.some((o) => o.floor === floor) ? planFloor(frame, floor, 1) : null;
      return plan && frame && runAll(furnishing(plan, frame, 1)).placed.some((p) => LADDERS.has(p.piece));
    });
  }).length;
  console.log(JSON.stringify([
    `${of}`, percent(opening / of), percent(glazed / of), (windows / Math.max(1, opening)).toFixed(1), median(sills), percent(sills.filter((v) => v <= PANE.byHand).length / sills.length), `${low.length} (${by('railing')}, ${by('hedge')}, ${by('stoneWall')})`,
    `${upper.length}`, ...reach(upper, top), percent(decks.length / of), percent(decks.filter((v) => v <= top(LADDER.long)).length / decks.length),
    `${roofs.length}`, ...reach(roofs, (l) => l * LADDER.steep),
    `${h.length}`, share(h, 'rope'), share(h, 'ladder'), `${s.length}`, share(s, 'rope'), share(s, 'ladder'), `${cars.length}`, share(cars, 'rope'),
    `${others.length}`, percent(standing / others.length),
  ]));
}
