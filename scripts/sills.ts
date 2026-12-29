import { runAll } from '../src/core/steps.ts';
import { House } from '../src/sim/building/house.ts';
import type { Stories } from '../src/sim/building/shutting.ts';
import { groundBefore, gapOf, innerSpot, setLadder, sillClimb } from '../src/sim/climb/ways.ts';
import { windowsFound } from '../src/sim/climb/windows.ts';
import { cityOf, frameIn } from '../tests/helpers/city.ts';
import type { Landmark } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';

/**
 * How many of the panes that open somebody really gets through, and what stands in the way of the others:
 * `node scripts/sills.ts [landmarks, by commas] [so many buildings of each]`. At street level by hand, and on the first
 * floor by a ladder.
 */
const [names = 'levittown,digbeth,harvard-yard', most = '24'] = process.argv.slice(2);
const STORIES: Stories = { building: 'none', home: () => 'none' };
console.log('| Place | Panes at street level that open | behind bars | climbed through | furniture in the way | no ground before it | too high | Panes on the first floor | reached by a ladder | too high | no ground | furniture |\n|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const name of names.split(',') as Landmark[]) {
  const { map } = cityOf(name);
  const all = placeOf(name).buildings.map((_, i) => i).filter((i) => (placeOf(name).buildings[i]?.floors.length ?? 0) > 1);
  const got: Record<string, number> = {};
  const add = (k: string): void => void (got[k] = (got[k] ?? 0) + 1);
  for (let n = 0; n < Math.min(all.length, Number(most)); n++) {
    const frame = frameIn(name, all[Math.floor((n * all.length) / Math.min(all.length, Number(most)))] as number);
    if (!frame) continue;
    const house = new House(frame, 1);
    for (const floor of [0, 1]) {
      const plan = runAll(house.floorSteps(floor));
      if (!plan || plan.rooms.reduce((s, r) => s + r.area, 0) > 3000) continue;
      for (const p of windowsFound(plan, frame, 1, STORIES).filter((o) => o.opens)) {
        add(`all${floor}`);
        if (p.barred) add('bars');
        else if (floor === 0) add(sillClimb(gapOf(p), house, map) ? 'through' : !innerSpot(house, p) ? 'within' : !groundBefore(map, p, 0.5) ? 'before' : 'high');
        else {
          const rig = setLadder({ gap: gapOf(p), house }, map);
          add(typeof rig === 'string' ? rig : 'ladder');
        }
      }
    }
  }
  const share = (k: string, of: string): string => `${Math.round((100 * (got[k] ?? 0)) / Math.max(1, got[of] ?? 0))}%`;
  console.log(`| ${name} | ${got.all0 ?? 0} | ${['bars', 'through', 'within', 'before', 'high'].map((k) => share(k, 'all0')).join(' | ')} | ${got.all1 ?? 0} | ${['ladder', 'too-high', 'no-ground', 'no-room'].map((k) => share(k, 'all1')).join(' | ')} |`);
}
