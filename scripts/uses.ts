import { type PieceId, PIECES } from '../src/content/furniture.ts';
import { KINDS } from '../src/content/kinds.ts';
import { useOf } from '../src/content/uses.ts';
import { coldOf } from '../src/content/cold.ts';
import { runAll } from '../src/core/steps.ts';
import { furnishing } from '../src/sim/building/furnish.ts';
import { planFloor } from '../src/sim/building/rules/index.ts';
import { whoseOn } from '../src/sim/things/whose.ts';
import { frameIn } from '../tests/helpers/city.ts';
import { type Landmark, RECORDED } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';

/**
 * How many pieces one can sleep on, sit on, drink from and cook at, and how many keep things cold, in a home and on a
 * floor of each kind of building: `node scripts/uses.ts [landmarks, by commas] [so many buildings of a kind]`.
 */
const [names = 'levittown,sapporo-station', most = '3'] = process.argv.slice(2);
const table = new Map<string, { n: number; cells: Map<string, number> }>();
const none = new Map<PieceId, number>();
for (const landmark of names.split(',').map((n) => RECORDED.find((l) => l === n) as Landmark)) {
  const { buildings } = placeOf(landmark);
  for (const kind of KINDS) {
    let left = Number(most);
    for (const [i, b] of buildings.entries()) {
      if (b.kind !== kind) continue;
      if (left-- <= 0) break;
      const frame = frameIn(landmark, i);
      for (const floor of frame?.storeys.map((s) => s.floor).filter((f) => f === 0 || f === 2) ?? []) {
        const plan = frame && planFloor(frame, floor, 1);
        if (!frame || !plan) continue;
        const whose = whoseOn(plan, frame, 1);
        const units = new Map<string, Map<string, number>>([[`floor of ${kind}`, new Map([['rooms', plan.rooms.length]])]]);
        for (const p of runAll(furnishing(plan, frame, 1)).placed) {
          const home = whose.get(p.room)?.home;
          const unit = home == null ? `floor of ${kind}` : `home ${home} in ${kind}`;
          const cells = units.get(unit) ?? new Map<string, number>();
          units.set(unit, cells);
          const add = (what: string): void => void cells.set(what, (cells.get(what) ?? 0) + 1);
          const use = useOf(p.piece);
          if (use) add(use.does);
          if (coldOf(p.piece)) add('cold');
          if (!use) none.set(p.piece as PieceId, (none.get(p.piece as PieceId) ?? 0) + 1);
        }
        for (const [unit, cells] of units) {
          const name = unit.replace(/ \d+ /, ' ');
          const row = table.get(name) ?? { n: 0, cells: new Map<string, number>() };
          table.set(name, { n: row.n + 1, cells: row.cells });
          for (const [what, n] of cells) row.cells.set(what, (row.cells.get(what) ?? 0) + n);
        }
      }
    }
  }
}
const COLUMNS = ['rooms', 'sleep', 'sit', 'water', 'cook', 'cold'] as const;
console.log(`| | Looked at | ${COLUMNS.join(' | ')} |\n|${'---|'.repeat(COLUMNS.length + 2)}`);
for (const [name, { n, cells }] of [...table].sort()) console.log(`| ${name} | ${n} | ${COLUMNS.map((c) => ((cells.get(c) ?? 0) / n).toFixed(1)).join(' | ')} |`);
console.log('\nPieces with no use that might have one:', PIECES.filter((p) => none.has(p) && /bed|sofa|chair|sink|basin|tap|water|cook|stove|fridge|cold|freez/.test(p)).join(', '));
