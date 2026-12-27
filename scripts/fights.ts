import { THING_WORDS } from '../src/content/strings/things.ts';
import type { ThingId } from '../src/content/things.ts';
import { WEAPONS_BY_ID } from '../src/content/weapons.ts';
import { TAKES_SO_MUCH } from '../src/content/zombies.ts';
import { createRng } from '../src/core/rng.ts';
import { blowOf, freshSkills, lands, type Skills, type Striker, worn } from '../src/sim/fight/blow.ts';

/**
 * How fights come out, for tuning `src/content/weapons.ts` and `src/content/zombies.ts`: `node scripts/fights.ts blows`
 * strikes one that only stands there with each thing a thousand times.
 */
const [what = 'blows'] = process.argv.slice(2);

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
    const skilled = Array.from({ length: 300 }, (_, seed) => finish(id, seed, { hands: 0.6, blunt: 0.6, blade: 0.6, long: 0.6, treat: 0 }));
    const done = all.filter((o) => !o.broke);
    const of = (get: (o: (typeof all)[number]) => number, share = 0.5, digits = 0): string => (done.length === 0 ? '–' : middle(done.map(get), share).toFixed(digits));
    console.log(`| ${id ? `${id} ${THING_WORDS[id][0]}` : 'bare hands 空手'} | ${id ? WEAPONS_BY_ID[id]?.rank : 'hands'} | ${of((o) => o.blows)} (${of((o) => o.blows, 0.1)}, ${of((o) => o.blows, 0.9)}) | ${of((o) => o.seconds, 0.5, 1)} | ${of((o) => o.breath * 100)}% | ${Math.round((100 * (all.length - done.length)) / all.length)}% | ${middle(skilled.map((o) => o.seconds)).toFixed(1)} |`);
  }
}
