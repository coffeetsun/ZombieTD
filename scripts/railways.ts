import { readFileSync, writeFileSync } from 'node:fs';
import { Ground } from '../src/sim/vehicle/ground.ts';
import { Railway } from '../src/sim/vehicle/railway.ts';
import { runsOf } from '../src/sim/city/runs.ts';
import { cityOf } from '../tests/helpers/city.ts';
import { RECORDED } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';

/** Which trains of each landmark can be driven, how far, and to what: `node scripts/railways.ts [landmarks] [write]`; with `write` they go beside the numbers of `drives.ts`, for the gallery. */
const names = process.argv[2] && process.argv[2] !== 'write' ? RECORDED.filter((l) => (process.argv[2] as string).split(',').includes(l)) : RECORDED;
const head = ['', 'Trains in the open', 'Can go some way', 'To another platform', 'Metres, on average and at the most', 'What stops them, one way or the other'];
const rows: string[][] = [];
console.log(`| ${head.join(' | ')} |\n|---|---|---|---|---|---|`);
for (const name of names) {
  const place = placeOf(name);
  const { map } = cityOf(name);
  const railway = new Railway(place, new Ground(map, new Map()));
  const all = railway.trains.flatMap((t) => ([1, -1] as const).map((way) => ({ t, way, comes: railway.ahead(t, way) })));
  const goes = all.filter((a) => a.comes);
  const kinds = new Map<string, number>();
  for (const { comes } of goes) kinds.set(comes?.what ?? '', (kinds.get(comes?.what ?? '') ?? 0) + 1);
  const metres = goes.map((a) => a.comes?.metres ?? 0);
  rows.push([name, `${railway.trains.length}`, `${railway.trains.filter((t) => goes.some((a) => a.t === t)).length}`, `${new Set(goes.filter((a) => a.comes?.what === 'platform').map((a) => a.t.id)).size}`, metres.length ? `${Math.round(metres.reduce((a, b) => a + b, 0) / metres.length)}, ${Math.round(Math.max(...metres))}` : '-', [...kinds].map(([k, n]) => `${n} ${k}`).join(', ') || (runsOf(place).length === 0 ? 'no rails' : '-')]);
  console.log(`| ${rows.at(-1)?.join(' | ')} |`);
}
if (process.argv.includes('write')) {
  const file = 'scripts/driving-numbers.json';
  writeFileSync(file, `${JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), Trains: { head, rows } }, null, 1)}\n`);
}
