import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { KINDS } from '../src/content/kinds.ts';
import { sizeOf } from '../src/core/planar.ts';
import { planFloor } from '../src/sim/building/rules/index.ts';
import { frameIn } from '../tests/helpers/city.ts';
import { type Landmark, RECORDED } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';

/**
 * The stairs and lifts of every building of the landmarks as a new game makes them, by kind:
 *   node scripts/stairs.ts [landmarks, by commas] [plans]
 * How many floors have no stair though the building has others, how many pieces of floors nobody gets to, how many stairs
 * end before the lowest or the highest floor of the outline they stand in, lifts in buildings of fewer than four floors
 * and none in those of more than six; and with `plans` how many floors could only be made as one open room (a tower's
 * lowest four, every seventh and its top are planned, and none over 10,000 square metres but the ground). Each landmark
 * is counted by a process of its own.
 */
const [names = '', plans = ''] = process.argv.slice(2);
const wanted = names === '' ? [...RECORDED] : RECORDED.filter((l) => names.split(',').includes(l));

export interface Row {
  buildings: number;
  floors: number;
  noStair: string[];
  shut: string[];
  ends: string[];
  lowLift: string[];
  noLift: string[];
  planned: number;
  fellBack: string[];
  escalators: number;
}
const none = (): Row => ({ buildings: 0, floors: 0, noStair: [], shut: [], ends: [], lowLift: [], noLift: [], planned: 0, fellBack: [], escalators: 0 });

/** Square metres of a piece of floor that is missed when nobody gets there. */
const MISSED = 25;

function count(name: Landmark): Record<string, Row> {
  const rows: Record<string, Row> = {};
  placeOf(name).buildings.forEach((b, i) => {
    const frame = frameIn(name, i);
    if (!frame) return;
    const row = (rows[b.kind] ??= none());
    const { storeys, cores } = frame;
    const at = (floor?: number): string => `${name} ${i}${floor === undefined ? '' : `/${floor}`}`;
    row.buildings++;
    row.floors += storeys.length;
    for (const s of storeys) if (storeys.length > 1 && !cores.some((c) => c.from <= s.floor && c.to >= s.floor)) row.noStair.push(at(s.floor));
    for (const s of frame.shut) if (sizeOf(s.shape) > MISSED) row.shut.push(at(s.floor));
    const [low, high] = [storeys[0]?.floor ?? 0, storeys.at(-1)?.floor ?? 0];
    // One of the stairs has to go all the way: if none does, somebody changes from one to another on the way.
    if (storeys.length > 1 && !cores.some((c) => c.from <= low && c.to >= high)) row.ends.push(at());
    const above = storeys.filter((s) => s.floor >= 0).length;
    const lifts = cores.some((c) => c.lift !== 0);
    if (lifts && above < 4) row.lowLift.push(at());
    if (!lifts && above > 6) row.noLift.push(at());
    if (plans !== 'plans') return;
    for (const s of storeys) {
      if ((s.floor > 3 && s.floor % 7 !== 0 && s.floor !== high) || (s.area > 10_000 && s.floor !== 0) || s.area < 2) continue;
      row.planned++;
      if (planFloor(frame, s.floor, 1)?.fellBack) row.fellBack.push(at(s.floor));
    }
  });
  return rows;
}

if (process.env.STAIRS_CHILD) console.log(JSON.stringify(count(wanted[0] as Landmark)));
else {
  const run = promisify(execFile);
  const all: Record<string, Row> = {};
  const queue = [...wanted];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const { stdout } = await run('node', [fileURLToPath(import.meta.url), next, plans], { env: { ...process.env, STAIRS_CHILD: '1' }, maxBuffer: 1e8 });
      for (const [kind, row] of Object.entries(JSON.parse(stdout) as Record<string, Row>)) {
        const to = (all[kind] ??= none());
        for (const [key, value] of Object.entries(row) as [keyof Row, number | string[]][]) {
          if (typeof value === 'number') (to[key] as number) += value;
          else (to[key] as string[]).push(...value);
        }
      }
    }
  }));
  console.log('| Kind | Buildings | Floors | No stair | Nobody gets there | No stair all the way | Lift under 4 floors | No lift over 6 | Planned | One open room |\n|---|---|---|---|---|---|---|---|---|---|');
  for (const kind of KINDS) {
    const r = all[kind];
    if (r) console.log(`| ${kind} | ${r.buildings} | ${r.floors} | ${r.noStair.length} | ${r.shut.length} | ${r.ends.length} | ${r.lowLift.length} | ${r.noLift.length} | ${r.planned} | ${r.fellBack.length} |`);
  }
  for (const what of ['noStair', 'shut', 'ends', 'lowLift', 'noLift', 'fellBack'] as const) {
    const list = Object.entries(all).flatMap(([kind, r]) => r[what].map((s) => `${kind} ${s}`));
    console.log(`\n${what} (${list.length}): ${list.slice(0, 60).join(', ')}${list.length > 60 ? ', …' : ''}`);
  }
}
