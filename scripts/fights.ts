import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { promisify } from 'node:util';
import { THING_WORDS } from '../src/content/strings/things.ts';
import type { ThingId } from '../src/content/things.ts';
import { BOTTOMS, SHOES, TOPS } from '../src/content/looks.ts';
import { GUNS, WEAPONS_BY_ID } from '../src/content/weapons.ts';
import { TAKES_SO_MUCH } from '../src/content/zombies.ts';
import { createRng } from '../src/core/rng.ts';
import { blowOf, freshSkills, lands, type Skills, type Striker, worn } from '../src/sim/fight/blow.ts';
import { type Bout, type BoutOf, bout } from '../tests/helpers/bout.ts';

/**
 * How fights come out, for tuning `src/content/weapons.ts` and `src/content/zombies.ts`: `node scripts/fights.ts` fights
 * one, two and three of them three hundred times each with bare hands, something grabbed and something proper, with the
 * rules of the game, each weapon in a process of its own (`node scripts/fights.ts fights 200 baseball-bat,hands` only so many, and only with these; `stays`
 * at the end for somebody who never runs), and `node scripts/fights.ts blows` strikes one that only stands there with
 * each thing a thousand times. `node scripts/fights.ts clothes 200 baseball-bat,hands` fights the same in different clothes, and
 * `node scripts/fights.ts guns 200` with each gun, full and with no time to load it, at one, three and five who come from some way off.
 */
const [what = 'fights', many = '300', only = '', how = ''] = process.argv.slice(2);

const middle = (list: readonly number[], share = 0.5): number => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))] as number;

/** One that stands there is struck until it lies for good, or the thing is broken. */
function finish(id: ThingId | null, seed: number, skills: Skills): { blows: number; seconds: number; breath: number; broke: boolean } {
  const luck = createRng(seed).fork('one that stands there');
  const tough = TAKES_SO_MUCH[0] + (TAKES_SO_MUCH[1] - TAKES_SO_MUCH[0]) * luck.next();
  let striker: Striker = { held: id && { id, n: 1 }, blows: 1, stamina: 1, winded: false, skills, beside: 0, handFull: false };
  let [taken, blows, seconds, lies] = [0, 0, 0, 0];
  while (taken < tough && blows < 500) {
    const isDown = lies > 0;
    const blow = blowOf(id ? 'blow' : isDown ? 'kick' : 'shove', striker);
    const hit = lands(blow, { away: false, lies: isDown }, luck);
    taken += hit?.harm ?? 0;
    lies = hit?.does === 'falls' ? 4.8 : Math.max(0, lies - blow.takes);
    const held = hit && striker.held ? worn(striker.held) : striker.held;
    const stamina = Math.max(0, striker.stamina - blow.tires);
    striker = { ...striker, held, stamina, winded: stamina <= 0 };
    [blows, seconds] = [blows + 1, seconds + blow.takes];
    if (id && !held) return { blows, seconds, breath: 1 - stamina, broke: taken < tough };
  }
  return { blows, seconds, breath: 1 - striker.stamina, broke: false };
}

if (what === 'blows') {
  console.log('| With | Rank | Blows until it lies for good (half, one in ten, nine in ten) | Seconds | Breath | Broke before | After 200 blows of practice, seconds |\n|---|---|---|---|---|---|---|');
  const ids: (ThingId | null)[] = [null, ...(Object.keys(WEAPONS_BY_ID) as ThingId[])];
  for (const id of ids) {
    const all = Array.from({ length: 1000 }, (_, seed) => finish(id, seed, freshSkills()));
    const skilled = Array.from({ length: 300 }, (_, seed) => finish(id, seed, { hands: 0.6, blunt: 0.6, blade: 0.6, long: 0.6, gun: 0.6, treat: 0, pick: 0, wire: 0 }));
    const done = all.filter((o) => !o.broke);
    const of = (get: (o: (typeof all)[number]) => number, share = 0.5, digits = 0): string => (done.length === 0 ? '–' : middle(done.map(get), share).toFixed(digits));
    console.log(`| ${id ? `${id} ${THING_WORDS[id][0]}` : 'bare hands 空手'} | ${id ? WEAPONS_BY_ID[id]?.rank : 'hands'} | ${of((o) => o.blows)} (${of((o) => o.blows, 0.1)}, ${of((o) => o.blows, 0.9)}) | ${of((o) => o.seconds, 0.5, 1)} | ${of((o) => o.breath * 100)}% | ${Math.round((100 * (all.length - done.length)) / all.length)}% | ${middle(skilled.map((o) => o.seconds)).toFixed(1)} |`);
  }
}

/** What somebody may have on: hardly anything, what one goes out in, and all that turns teeth. */
const CLOTHES: Readonly<Record<string, BoutOf['wears']>> = {
  'a T-shirt, shorts and trainers': { look: { top: TOPS.indexOf('tee'), bottom: BOTTOMS.indexOf('shorts'), shoes: SHOES.indexOf('trainers') } },
  'a jacket, jeans and trainers': { look: { top: TOPS.indexOf('jacket'), bottom: BOTTOMS.indexOf('jeans'), shoes: SHOES.indexOf('trainers') } },
  'the same with work gloves': { look: { top: TOPS.indexOf('jacket'), bottom: BOTTOMS.indexOf('jeans'), shoes: SHOES.indexOf('trainers') }, worn: { hands: 'work-gloves' } },
  'a leather jacket, jeans, work boots, gloves, motorcycle helmet, knee pads': { look: { top: TOPS.indexOf('jacket'), bottom: BOTTOMS.indexOf('jeans'), shoes: SHOES.indexOf('boots') }, worn: { top: 'leather-jacket', bottom: 'jeans', shoes: 'work-boots', hands: 'work-gloves', head: 'motorcycle-helmet', knees: 'knee-pads' } },
};

const HEAD = '| With | Against | Won | Won with a bruise or less | Got away | Died | Has a wound | Has a bite | Weapon broke | Half took less than | Health left | Breath left | Put down | Shots |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|';
const percent = (n: number): string => `${Math.round(100 * n)}%`;
/** A gun, from where, and with how much practice. */
const GUN_ROWS = [['4 m off', { from: 4 }], ['12 m off', { from: 12 }], ['20 m off', { from: 20 }], ['12 m off, practised', { from: 12, skills: { gun: 0.6 } }]] as const;
if (what === 'fights' || what === 'clothes' || what === 'guns') {
  const with_: (ThingId | null)[] = only === '' && what === 'guns' ? (Object.keys(GUNS) as ThingId[]) : only === '' && what === 'clothes' ? [null, 'baseball-bat'] : only === '' ? [null, 'umbrella', 'frying-pan', 'scissors', 'kitchen-knife', 'hammer', 'baseball-bat', 'crowbar', 'machete', 'axe', 'homemade-spear'] : only.split(',').map((id) => (id === 'hands' ? null : (id as ThingId)));
  if (with_.length > 1) {
    const run = promisify(execFile);
    const queue = with_.map((id, at) => ({ id: id ?? 'hands', at }));
    const rows: string[] = [];
    await Promise.all(Array.from({ length: availableParallelism() }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) rows[next.at] = (await run(process.execPath, [import.meta.filename, what, many, next.id, how])).stdout.split('\n').slice(2).join('\n').trimEnd();
    }));
    console.log(HEAD);
    console.log(rows.join('\n'));
    process.exit();
  }
  const row = (name: string, against: number, of: Omit<BoutOf, 'seed' | 'against'>): void => {
    const all: Bout[] = Array.from({ length: Number(many) }, (_, seed) => bout({ ...of, against, seed, stays: how === 'stays' }));
    const share = (is: (b: Bout) => boolean): string => percent(all.filter(is).length / all.length);
    const light = (b: Bout): boolean => b.wounds.every((k) => k === 'bruise');
    const bitten = (b: Bout): boolean => b.wounds.includes('bite');
    const mean = (get: (b: Bout) => number): number => all.reduce((s, b) => s + get(b), 0) / all.length;
    console.log(`| ${name} | ${against} | ${share((b) => b.end === 'won')} | ${share((b) => b.end === 'won' && light(b))} | ${share((b) => b.end === 'away')} | ${share((b) => b.end === 'dead')} | ${share((b) => !light(b))} | ${share(bitten)} | ${share((b) => b.broke)} | ${middle(all.map((b) => b.seconds)).toFixed(0)} s | ${mean((b) => b.health).toFixed(2)} | ${percent(mean((b) => b.stamina))} | ${mean((b) => b.downs).toFixed(1)} | ${mean((b) => b.shots).toFixed(1)} |`);
  };
  console.log(HEAD);
  if (what === 'clothes') for (const id of with_) for (const [name, wears] of Object.entries(CLOTHES)) for (const against of [1, 2]) row(`${id ? THING_WORDS[id][0] : '空手'}, ${name}`, against, { held: id, ...(wears ? { wears } : {}) });
  else if (what === 'guns') for (const id of with_) for (const [name, more] of GUN_ROWS) for (const against of [1, 3, 5]) row(`${id} ${THING_WORDS[id as ThingId][0]}, ${name}`, against, { held: id, ...more });
  else for (const id of with_) for (const against of [1, 2, 3]) row(id ? `${id} ${THING_WORDS[id][0]}` : 'bare hands 空手', against, { held: id });
}
