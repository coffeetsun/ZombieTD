import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { BOX_BREAKS, type Breaks, DOOR_BREAKS, type LockKind } from '../src/content/locks.ts';
import { runAll } from '../src/core/steps.ts';
import { leavesIn } from '../src/sim/building/leaves.ts';
import { lockUp } from '../src/sim/building/locks.ts';
import { planFloor } from '../src/sim/building/rules/index.ts';
import { doorsOf, type HungDoor } from '../src/sim/building/shutting.ts';
import { KnownHomes } from '../src/sim/outbreak/homes.ts';
import { beginSteps, spreadUntil } from '../src/sim/outbreak/spread.ts';
import { storiesOf } from '../src/sim/outbreak/story.ts';
import { goesAt, pickChance, pickSeconds, secondsFor } from '../src/sim/things/breaking.ts';
import type { Stack } from '../src/sim/things/stack.ts';
import { cityOf, frameIn } from '../tests/helpers/city.ts';
import type { Landmark } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';

/**
 * Locks in two tables, for tuning `src/content/locks.ts`: `node scripts/locks.ts ways` says how long each way takes
 * through every kind of door and into every kind of cupboard, and `node scripts/locks.ts doors [landmarks] [hours]` how
 * many doors are found locked, by what is behind them, so many hours after it began.
 */
const [what = 'ways', names = 'levittown,harvard-yard,digbeth,shibuya-crossing,toa-payoh', hoursText = '1,26'] = process.argv.slice(2);
const PICK = { set: 1, wire: 0.42 } as const;

if (what === 'ways') {
  const hand = (id: Stack['id']): Stack[] => [{ id, n: 1 }];
  const time = (n: number): string => (n < 90 ? `${Math.round(n)} s` : `${(n / 60).toFixed(1)} min`);
  /** Seconds until it is open, on the mean: every try is as sure as the one before and a little surer. */
  const picks = (lock: LockKind, good: number, skill: number): string => {
    if (pickChance(lock, good, skill) <= 0) return '–';
    let [sum, left] = [0, 1];
    for (let n = 0; n < 400; n++) {
      sum += left * pickSeconds(lock, skill);
      left *= 1 - pickChance(lock, good, skill, n);
    }
    return time(sum);
  };
  const force = (breaks: Breaks, lock: LockKind, how: 'body' | 'blow' | 'pry' | 'cut', id: Stack['id'] | null): string => {
    const go = goesAt(breaks, lock, id ? hand(id) : [], id ? 0 : -1, 1).find((g) => g.how === how);
    return go ? time(secondsFor(go)) : '–';
  };
  const rows: [string, LockKind, Breaks][] = [
    ['A bedroom or bathroom, bolted', 'privacy', DOOR_BREAKS.inner], ['An office or a store', 'room', DOOR_BREAKS.inner], ['A house', 'home', DOOR_BREAKS.house], ['A flat', 'home', DOOR_BREAKS.front],
    ['The door of a block', 'street', DOOR_BREAKS.street], ['A shop with a glass door', 'shop', DOOR_BREAKS.shop], ['A steel door', 'steel', DOOR_BREAKS.steel], ['A rolled-down shutter', 'shutter', DOOR_BREAKS.shutter], ['A cell', 'cell', DOOR_BREAKS.bars],
    ['A locker, a till', 'small', BOX_BREAKS.small], ['A steel cabinet', 'cabinet', BOX_BREAKS.cabinet], ['A glass case', 'glass', BOX_BREAKS.glass], ['A vending machine', 'machine', BOX_BREAKS.machine], ['A gun rack', 'guns', BOX_BREAKS.guns], ['A safe', 'safe', BOX_BREAKS.safe],
  ];
  console.log('| | Lock picks, never done it | Lock picks, practised | A piece of wire | Crowbar | Bat | Bolt cutters | Shoulder |\n|---|---|---|---|---|---|---|---|');
  for (const [name, lock, breaks] of rows) console.log(`| ${name} | ${picks(lock, PICK.set, 0)} | ${picks(lock, PICK.set, 0.6)} | ${picks(lock, PICK.wire, 0)} | ${force(breaks, lock, 'pry', 'crowbar')} | ${force(breaks, lock, 'blow', 'baseball-bat')} | ${force(breaks, lock, 'cut', 'bolt-cutters')} | ${force(breaks, lock, 'body', null)} |`);
} else if (names.includes(',')) {
  const run = promisify(execFile);
  const all = await Promise.all(names.split(',').map((n) => run(process.execPath, [import.meta.filename, 'doors', n, hoursText]).then((o) => o.stdout.trimEnd())));
  console.log('| Place | Hours | Houses, front door | Blocks of flats, street door | Flats, their own door | Shops | Offices and all else, street door | Rooms with a lock, inside those |\n|---|---|---|---|---|---|---|---|');
  console.log(all.join('\n'));
} else {
  const place = placeOf(names as Landmark);
  cityOf(names as Landmark);
  const spread = runAll(beginSteps(place, 1));
  const homes = new KnownHomes();
  for (const hours of hoursText.split(',').map(Number)) {
    spreadUntil(spread, spread.began + hours * 60);
    const got: Record<string, [locked: number, of: number]> = {};
    const seen: Record<string, number> = {};
    for (const [i, b] of place.buildings.entries()) {
      seen[b.kind] = (seen[b.kind] ?? 0) + 1;
      if ((seen[b.kind] as number) > 24) continue;
      const frame = frameIn(names as Landmark, i);
      for (const floor of b.kind === 'flats' ? [0, 2] : [0]) {
        const plan = frame?.storeys.some((s) => s.floor === floor) ? planFloor(frame, floor, 1) : null;
        if (!frame || !plan) continue;
        const stories = storiesOf(spread, plan, frame, homes);
        const doors: HungDoor[] = doorsOf(plan, frame, 1, leavesIn(plan, frame, 1, []), stories, true);
        lockUp(doors, plan, frame, 1, stories, spread.began + hours * 60);
        for (const d of doors) {
          if (d.lock === undefined || d.lock === 'privacy') continue;
          const of = d.outer !== null ? (b.kind === 'house' ? 'house' : b.kind === 'flats' ? 'block' : ['shop', 'supermarket', 'mall'].includes(b.kind) ? 'shop' : 'other') : d.lock === 'home' ? 'flat' : 'room';
          const own = (got[of] ??= [0, 0]);
          own[1]++;
          if (d.locked && !d.found) own[0]++;
        }
      }
    }
    const share = (of: string): string => (got[of] ? `${Math.round((100 * got[of][0]) / got[of][1])}% of ${got[of][1]}` : '–');
    console.log(`| ${names} | ${hours} | ${['house', 'block', 'flat', 'shop', 'other', 'room'].map(share).join(' | ')} |`);
  }
}
