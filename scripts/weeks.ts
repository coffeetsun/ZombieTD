import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { lifeIn } from '../tests/helpers/life.ts';
import { type Landmark, RECORDED } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';
import { type Lived, survive, WHO, type Who } from '../tests/helpers/survivor.ts';

/**
 * Lives two weeks by the rules of the game, with no screen, and prints who is alive after them:
 * `node scripts/weeks.ts [landmarks] [how many] [days] [who] [write] [log]`. Without words: five landmarks, 12 of each
 * kind of player in each, 14 days. A life takes from some seconds to two minutes, and all cores are used.
 *
 * **What is real**: all of it that `tests/helpers/life.ts` puts together, which is every part that `play.ts` has but the
 * drawing: every step on foot and on wheels, over the real walk maps and through real doors with their locks; the crowd,
 * what it sees and hears; every blow; searching, by the time it takes and with what the rule for contents gives; weight
 * and room in bags; meals, taps, stoves, sleep and what wakes; wounds and what treats them; power and water that fail.
 * **What is not**: lifts and escalators are never ridden (they take the stairs), nobody climbs a ladder or a rope, or goes
 * in by a window, no train is driven, and nobody looks for clothes that protect. Frames are a twentieth of a second.
 * **Whoever plays** is `tests/helpers/survivor.ts`: they know only what a player sees, and where shops are as the map says.
 */
interface Job {
  name: Landmark;
  who: Who;
  seed: number;
  days: number;
}
if (!isMainThread) {
  parentPort?.on('message', ({ name, who, seed, days }: Job) => {
    const began = performance.now();
    const lived = survive(lifeIn({ place: placeOf(name), seed }), who, days);
    parentPort?.postMessage({ name, lived, took: performance.now() - began });
  });
} else {
  const words = process.argv.slice(2).filter((w) => !['write', 'write-before', 'log'].includes(w));
  const [names = 'marina-bay-sands,shibuya-crossing,levittown,toa-payoh,lalibela', many = '12', days = '14', kinds = WHO.join()] = words;
  const places = (names === 'all' ? RECORDED.join() : names).split(',') as Landmark[];
  const who = kinds.split(',') as Who[];
  const jobs: Job[] = places.flatMap((name) => Array.from({ length: Number(many) }, (_, i) => who.map((w) => ({ name, who: w, seed: i + 1, days: Number(days) }))).flat());
  const done: { name: Landmark; lived: Lived; took: number }[] = [];
  const total = jobs.length;
  const keyOf = ({ name, seed }: Job): string => `${name} ${seed}`;
  const taken = new Set<string>();
  await Promise.all(Array.from({ length: Math.min(total, Math.max(1, Number(process.env.CORES ?? availableParallelism()))) }, () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(fileURLToPath(import.meta.url));
    let had = '';
    const next = (): void => {
      // Those of one place and one seed go to the same worker, which has the place then, as long as there are others for the rest.
      const mine = jobs.findIndex((j) => keyOf(j) === had);
      const fresh = jobs.findIndex((j) => !taken.has(keyOf(j)));
      const job = jobs.splice(mine >= 0 ? mine : Math.max(0, fresh), 1)[0];
      if (job) {
        had = keyOf(job);
        taken.add(had);
        return worker.postMessage(job);
      }
      void worker.terminate().then(() => resolve());
    };
    worker.on('message', (one: (typeof done)[number]) => {
      done.push(one);
      const { lived: l } = one;
      if (process.argv.includes('log')) writeFileSync(`out/weeks/${one.name}-${l.who}-${l.seed}.txt`, `${l.log.join('\n')}\n`);
      console.error(`${done.length}/${total} ${one.name} ${l.who} ${l.seed}: ${l.days.toFixed(1)} days, ${l.died ? `${l.died} ${l.how}` : 'alive'} (${(one.took / 1000).toFixed(0)} s)`);
      next();
    });
    worker.on('error', reject);
    next();
  })));
  report(done, places, who, Number(days));
}

function report(done: readonly { name: Landmark; lived: Lived }[], places: readonly Landmark[], who: readonly Who[], days: number): void {
  const mean = (list: readonly number[], digits = 1): string => (list.length === 0 ? '-' : (list.reduce((a, b) => a + b, 0) / list.length).toFixed(digits));
  const share = (list: readonly Lived[], test: (l: Lived) => boolean): string => (list.length === 0 ? '-' : `${Math.round((100 * list.filter(test).length) / list.length)}%`);
  const table = (head: string[], rows: string[][]): string => [`| ${head.join(' | ')} |`, `|${'---|'.repeat(head.length)}`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
  const of = (name: Landmark | null, w: Who): Lived[] => done.filter((d) => (name === null || d.name === name) && d.lived.who === w).map((d) => d.lived);
  const rows = [...places, ...(places.length > 1 ? [null] : [])].flatMap((name) => who.map((w) => ({ name, w, list: of(name, w) })));
  const alive = (d: number) => (l: Lived): boolean => l.died === null || l.days >= d;
  const why = (list: readonly Lived[]): string => [...Map.groupBy(list.filter((l) => l.died), (l) => l.died as string)].sort((a, b) => b[1].length - a[1].length).map(([of_, ls]) => `${of_} ${ls.length} (day ${ls.map((l) => Math.ceil(l.days)).sort((a, b) => a - b).join(', ')})`).join('; ');
  const lives = table(['', '', 'Lives', ...[3, 7, 14].filter((d) => d <= days).map((d) => `alive after ${d} days`), 'Died of'], rows.map(({ name, w, list }) => [name ?? '**all**', w, `${list.length}`, ...[3, 7, 14].filter((d) => d <= days).map((d) => share(list, alive(d))), why(list)]));
  const found = table(['', '', 'Food found within 100 m, 300 m, 800 m (days)', 'drink', 'Wounds', 'bites', 'fevers', 'treated', 'Nights', 'broken', 'shut in', 'Times out', 'before water fails', 'Fights', 'put down', 'ran', 'km on foot', 'on wheels'], rows.map(({ name, w, list }) => [
    name ?? '**all**', w, [0, 1, 2].map((i) => mean(list.map((l) => l.food[i] as number))).join(', '), [0, 1, 2].map((i) => mean(list.map((l) => l.water[i] as number))).join(', '),
    mean(list.map((l) => l.wounds)), mean(list.map((l) => l.bites)), mean(list.map((l) => l.fevers)), mean(list.map((l) => l.treated)), mean(list.map((l) => l.nights)), mean(list.map((l) => l.broken)), mean(list.map((l) => l.closed)),
    mean(list.map((l) => l.outings)), mean(list.filter((l) => l.outWet !== null).map((l) => l.outWet as number)), mean(list.map((l) => l.fought)), mean(list.map((l) => l.downed)), mean(list.map((l) => l.fled)), mean(list.map((l) => l.feet)), mean(list.map((l) => l.wheels)),
  ]));
  console.log(`\n**Who lives**\n\n${lives}\n\n**What they had, on average of a life**\n\n${found}`);
  // `write` keeps them as those of now for the page of part 2, `write-before` as those from before the tables were turned.
  const key = process.argv.includes('write') ? 'now' : process.argv.includes('write-before') ? 'before' : null;
  if (key) {
    const kept = existsSync('scripts/weeks-numbers.json') ? (JSON.parse(readFileSync('scripts/weeks-numbers.json', 'utf8')) as object) : {};
    const lines = done.map(({ name, lived: { log: _, ...l } }) => ({ name, ...l })).sort((a, b) => places.indexOf(a.name) - places.indexOf(b.name) || a.who.localeCompare(b.who) || a.seed - b.seed);
    writeFileSync('scripts/weeks-numbers.json', `${JSON.stringify({ ...kept, [key]: lines }, (_, v: unknown) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v))}\n`);
  }
}
