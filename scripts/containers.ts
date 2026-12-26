import { PIECES, type PieceId, pieceOf } from '../src/content/furniture.ts';
import { runAll } from '../src/core/steps.ts';
import { furnishing } from '../src/sim/building/furnish.ts';
import { planFloor } from '../src/sim/building/rules/index.ts';
import { standAt } from '../src/sim/things/reach.ts';
import { whoseOn } from '../src/sim/things/whose.ts';
import { cityOf, frameIn } from '../tests/helpers/city.ts';
import { type Landmark, RECORDED } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';

/**
 * How many pieces that hold things a landmark has, by what is in them and by the kind of building, and which of them
 * nobody could stand before: `node scripts/containers.ts <landmark> [one building of so many]`. Every so many a building is furnished
 * on its lowest floors, in the middle and at the top, and stands for the others.
 */
const [name = 'shibuya-crossing', everyText = '4'] = process.argv.slice(2);
const landmark = RECORDED.find((l) => l === name) as Landmark;
const every = Number(everyText);
const { buildings } = placeOf(landmark);
const table = new Map<string, Map<string, number>>();
const add = (row: string, column: string, n: number): void => {
  const cells = table.get(row) ?? new Map<string, number>();
  table.set(row, cells);
  cells.set(column, (cells.get(column) ?? 0) + n);
};
const [pieces, shut, seen] = [new Map<string, number>(), new Map<string, number>(), new Map<string, { n: number; units: number; area: number }>()];
let [all, away] = [0, 0];
for (const kind of new Set(buildings.map((b) => b.kind))) {
  const own = buildings.flatMap((b, i) => (b.kind === kind ? [i] : []));
  const some = own.filter((_, n) => n % every === 0);
  const worth = own.length / some.length;
  for (const i of some) {
    const frame = frameIn(landmark, i);
    if (!frame) continue;
    const { storeys } = frame;
    const looked = storeys.filter((s, n) => s.floor <= 1 || n === storeys.length >> 1 || n === storeys.length - 1);
    const above = looked.filter((s) => s.floor > 0).length;
    for (const s of looked) {
      const stands = s.floor > 0 ? storeys.filter((o) => o.floor > 0).length / above : 1;
      const plan = planFloor(frame, s.floor, 1);
      if (!plan) continue;
      const { placed, map } = runAll(furnishing(plan, frame, 1));
      const whose = whoseOn(plan, frame, 1);
      const units = new Map<string, number>();
      for (const p of placed) {
        const { holds, goods } = pieceOf(p.piece);
        if (!holds) continue;
        all++;
        add(kind, goods, worth * stands);
        pieces.set(p.piece, (pieces.get(p.piece) ?? 0) + worth * stands);
        const w = whose.get(p.room);
        const unit = w?.home != null ? `home ${w.home}` : w?.trade ? `${w.trade} ${kind}` : `shared ${kind}`;
        units.set(unit, (units.get(unit) ?? 0) + 1);
        if (!standAt(p, plan, map)) {
          away++;
          shut.set(p.piece, (shut.get(p.piece) ?? 0) + 1);
        }
      }
      for (const [unit, n] of units) {
        const what = unit.startsWith('home') ? 'home (one floor of it)' : unit;
        const one = seen.get(what) ?? { n: 0, units: 0, area: 0 };
        seen.set(what, { n: one.n + n, units: one.units + 1, area: 0 });
      }
    }
  }
}
const goods = [...new Set([...table.values()].flatMap((c) => [...c.keys()]))];
console.log(`${landmark}, one building of ${every} looked at; cars in the streets: ${cityOf(landmark).props.filter((p) => p.kind === 'car' || p.kind === 'taxi').length}`);
console.log(`| Kind | Buildings | All | ${goods.join(' | ')} |\n|${'---|'.repeat(goods.length + 3)}`);
for (const [kind, cells] of table) console.log(`| ${kind} | ${buildings.filter((b) => b.kind === kind).length} | ${Math.round([...cells.values()].reduce((a, b) => a + b, 0))} | ${goods.map((g) => Math.round(cells.get(g) ?? 0)).join(' | ')} |`);
console.log(`| all | ${buildings.length} | ${Math.round([...table.values()].flatMap((c) => [...c.values()]).reduce((a, b) => a + b, 0))} |`);
console.log('\nOn a floor, on average:', [...seen].sort((a, b) => b[1].units - a[1].units).slice(0, 30).map(([what, { n, units }]) => `${what} ${(n / units).toFixed(1)} (of ${units})`).join('; '));
console.log(`\nNobody can stand before ${away} of ${all}:`, [...shut].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([p, n]) => `${p} ${n}`).join(', '));
if (process.argv.includes('--pieces')) console.log('\n' + [...pieces].sort((a, b) => b[1] - a[1]).map(([p, n]) => `${p} ${Math.round(n)}`).join(', '), '\nnever seen:', PIECES.filter((p: PieceId) => pieceOf(p).holds && !pieces.has(p)).join(', '));
