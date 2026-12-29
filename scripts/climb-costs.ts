import { readFileSync, writeFileSync } from 'node:fs';
import { createRng } from '../src/core/rng.ts';
import type { ClimbKind } from '../src/content/climbing.ts';
import { costOf, fallFrom, slipsOf } from '../src/sim/climb/cost.ts';

/**
 * What climbing takes of somebody, and what a fall does, by the rules of the game over many tries:
 * `node scripts/climb-costs.ts [keep]`. A few seconds. For tuning `src/content/climbing.ts`; with `keep` the tables go into
 * `scripts/climbing-numbers.json` for the page.
 */
const TRIES = 4000;
/** Metres along it between two chances to slip, as in `src/game/climber.ts`. */
const STRIDE = 0.5;
const one = (n: number): string => n.toFixed(1);
const share = (n: number): string => `${Math.round(100 * n)}%`;
const PEOPLE = [['whole, 5 kg', 5000, 0, 1], ['whole, 12 kg', 12_000, 0, 1], ['whole, 25 kg', 25_000, 0, 1], ['half their breath, 12 kg', 12_000, 0, 0.5], ['an arm badly hurt, 5 kg', 5000, 0.7, 1]] as const;
const WAYS = [['ladder', true, 3], ['ladder', true, 5], ['ladder', false, 5], ['rope', true, 3], ['rope', true, 6], ['rope', true, 9], ['rope', false, 6], ['rope', false, 9], ['rope', false, 19]] as const satisfies readonly (readonly [ClimbKind, boolean, number])[];

const climbs: string[][] = [['Way', ...PEOPLE.map(([name]) => name)]];
for (const [kind, up, long] of WAYS) {
  climbs.push([`${kind} ${up ? 'up' : 'down'} ${long} m`, ...PEOPLE.map(([, load, arms, breath]) => {
    const luck = createRng(7).fork(kind, String(up), long, load, String(arms), String(breath));
    let [seconds, left, fell] = [0, 0, 0];
    for (let n = 0; n < TRIES; n++) {
      let stamina = breath as number;
      for (let at = 0; at < long; at += STRIDE) {
        const winded = stamina <= 0;
        const { pace, takes } = costOf(kind, up, { load, arms });
        if (luck.next() < slipsOf(kind, { load, arms, stamina, winded }) * STRIDE) {
          fell++;
          break;
        }
        stamina = Math.max(0, stamina - takes * STRIDE);
        seconds += STRIDE / pace;
      }
      left += stamina;
    }
    return `${one(seconds / TRIES)} s, ${share(left / TRIES)} left, falls ${share(fell / TRIES)}`;
  })]);
}
const falls: string[][] = [['From', 'Health it takes', 'Wounds', 'Something broken', 'Dead who were whole', 'Dead who had half']];
for (const metres of [2, 3, 4, 5, 6, 7, 8, 9.5]) {
  const luck = createRng(11).fork(String(metres));
  const all = Array.from({ length: TRIES }, () => fallFrom(metres, luck));
  const mean = (f: (a: (typeof all)[number]) => number): number => all.reduce((s, a) => s + f(a), 0) / TRIES;
  falls.push([`${metres} m`, share(mean((a) => a.takes)), one(mean((a) => a.wounds.length)), share(mean((a) => (a.wounds.some((w) => w.kind === 'break') ? 1 : 0))), share(mean((a) => (a.takes >= 1 ? 1 : 0))), share(mean((a) => (a.takes >= 0.5 ? 1 : 0)))]);
}
const tables = [
  { heading: 'What a climb takes', text: `Seconds, breath that is left at the end, and how many of ${TRIES} fell on the way. A storey is about 3 m, a rope 10 m with a metre around what it is tied to; two tied together reach 18.4 m.`, rows: climbs },
  { heading: 'What a fall does', text: 'By the height of the feet over the ground. Blood that is lost afterwards comes on top.', rows: falls },
];
for (const { heading, text, rows: [head = [], ...rows] } of tables) console.log(`**${heading}.** ${text}\n\n| ${head.join(' | ')} |\n|${head.map(() => '---|').join('')}\n${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}\n`);
if (process.argv[2] === 'keep') {
  const file = new URL('./climbing-numbers.json', import.meta.url);
  let others: { heading: string }[] = [];
  try {
    others = (JSON.parse(readFileSync(file, 'utf8')) as { heading: string }[]).filter((t) => !tables.some(({ heading }) => heading === t.heading));
  } catch {
    // The first time there is none.
  }
  writeFileSync(file, `${JSON.stringify([...tables, ...others], null, 1)}\n`);
}
