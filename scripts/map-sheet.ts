import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { KIND_TABLE } from '../src/content/kinds.ts';
import { propsAndMap } from '../src/sim/city/props.ts';
import { takenOut } from '../src/sim/place/make.ts';
import type { PlaceFile } from '../src/sim/place/shape.ts';
import { type Landmark, landmark } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';

/**
 * A landmark flat from above, as the game has it: every building in the colour of its kind with its place in the list,
 * and what the map calls a building and the game does not: decks (blue), roofs on posts (yellow), tanks and masts
 * (violet), and what is there already or never was (red). Bays for cars are white, green at the kerb, orange on drives,
 * yellow for loading, and the bays before large doors are pink. Prints a list of those, and how many buildings of each kind.
 *   node scripts/map-sheet.ts <landmark> [x,z,half] [file=out/map-<landmark>.png]
 */
const [name = 'jurong-east', window = '', file = `out/map-${name}.png`] = process.argv.slice(2);
const place: PlaceFile = placeOf(name as Landmark);
const { raw, centre, radius } = landmark(name as Landmark);
const [cx, cz, half] = window ? (window.split(',').map(Number) as [number, number, number]) : [0, 0, radius];
const gone = takenOut(raw, 1, centre, radius);

const path = (rings: readonly (readonly number[])[], close = true): string => rings.map((r) => `M${r.map((v, i) => `${i > 0 && i % 2 === 0 ? 'L' : ''}${v}`).join(' ')}${close ? 'Z' : ''}`).join('');
const parts: string[] = [];
/** Grounds that have a colour of their own. */
const USES: Readonly<Record<string, string>> = { parking: '#c9c6ee', platform: '#f0c878', playground: '#f09a70', fitness: '#e0b060', bed: '#e060a0', tennis: '#70b0a0', basketball: '#d08860', football: '#90d070', pitch: '#90d070', plaza: '#f4ecd0', graves: '#b8b8a8', site: '#d8c0a0' };
const GROUND = { water: '#9cc8e0', green: '#cfe6c4', wood: '#a9cf9c', field: '#e8dfb0', paved: '#e6e4de', rail: '#dcd2cc' } as const;
for (const g of place.ground) parts.push(`<path d="${path(g.rings)}" fill="${USES[g.use ?? ''] ?? GROUND[g.cls]}" ${g.use ? 'stroke="#7a8" stroke-width="0.4"' : ''}/>`);
for (const s of place.streets) {
  const colour = s.cls === 'rail' ? '#a040a0' : s.level === 'bridge' ? '#4080ff' : s.use === 'aisle' ? '#8a84c8' : s.use === 'path' ? '#a05020' : '#999';
  parts.push(`<path d="${path([s.pts], false)}" fill="none" stroke="${colour}" stroke-width="${s.cls === 'rail' ? 2 : s.width}" opacity="${s.level === 'tunnel' ? 0.15 : 0.55}"/>`);
}
for (const s of place.structures) parts.push(`<path d="${path(s.rings)}" fill="#e8d020" fill-opacity="0.6" stroke="#650" stroke-width="0.4"/>`);
const label = (rings: readonly (readonly number[])[], text: string, colour = '#000'): string => {
  const ring = rings[0] ?? [];
  const n = ring.length / 2;
  const [x, z] = [0, 1].map((k) => ring.reduce((sum, v, i) => sum + (i % 2 === k ? v : 0), 0) / n) as [number, number];
  return `<text x="${x}" y="${z}" font-size="${half / 48}" text-anchor="middle" fill="${colour}">${text}</text>`;
};
place.buildings.forEach((b, i) => parts.push(`<path d="${path(b.rings)}" fill="${KIND_TABLE[b.kind].colour}" stroke="#000" stroke-width="0.4"/>`, label(b.rings, `${i}`)));
const COLOURS = { deck: '#3060ff', canopy: '#e8d020', tank: '#9040d0', mast: '#9040d0', tower: '#9040d0', plinth: '#9040d0', drawn: '#ff2020' } as const;
gone.forEach(({ draft, verdict }, i) => {
  for (const rings of draft.pieces) parts.push(`<path d="${path(rings)}" fill="${COLOURS[verdict === 'drawn' ? 'drawn' : verdict.cls]}" fill-opacity="0.7" stroke="#000" stroke-width="0.4"/>`, label(rings, `r${i}`, '#a00'));
});
// Where cars may stand, and where people get out of them.
const { cars } = propsAndMap(place, 1);
const box = (x: number, z: number, turn: number, long: number, wide: number, fill: string): string => `<rect x="${-long / 2}" y="${-wide / 2}" width="${long}" height="${wide}" transform="translate(${x} ${z}) rotate(${(turn * 180) / Math.PI})" fill="${fill}" stroke="#333" stroke-width="0.15"/>`;
for (const { x, z, turn, kind } of cars.bays) parts.push(box(x, z, turn, 5, kind === 'lot' ? 2.5 : 2, { lot: '#fff', kerb: '#9f9', drive: '#fc8', load: '#ff6' }[kind]));
for (const i of cars.islands) parts.push(box(i.x, i.z, i.turn, 5, 2.5, '#4a4'));
for (const d of [...cars.drives, ...cars.lanes]) parts.push(`<path d="${path([d.pts], false)}" fill="none" stroke="#c60" stroke-width="${d.width}" opacity="0.35"/>`);
for (const d of cars.dropOffs) parts.push(box(d.x + (d.nx * Math.max(1, d.deep)) / 2, d.z + (d.nz * Math.max(1, d.deep)) / 2, Math.atan2(d.dz, d.dx), d.long, Math.max(1, d.deep), '#f3f'));
for (const p of place.spots) parts.push(`<circle cx="${p.x}" cy="${p.z}" r="${half / 250}" fill="${/^cars/.test(p.cls) ? '#f00' : '#060'}"/>`);
gone.forEach(({ draft: d, verdict }, i) => console.log(`r${i}: ${verdict === 'drawn' ? 'left out' : verdict.cls} at ${d.x.toFixed(0)}, ${d.z.toFixed(0)}, ${d.area.toFixed(0)} m², ${d.byMachine ? 'seen by a machine' : 'drawn by people'}, ${d.cls ?? d.subtype ?? 'no kind'}, height ${d.realHeight ?? '?'}, floors ${d.realFloors ?? '?'} ${d.name ?? ''}`));
const kinds = Map.groupBy(place.buildings, (b) => `${b.kind}${b.kindFrom === 'guessed' ? ' (guessed)' : ''}`);
console.log([...kinds].map(([k, list]) => `${list.length} ${k}`).sort().join(', '));

const page = `<body style="margin:0;background:#f6f4ee"><svg xmlns="http://www.w3.org/2000/svg" viewBox="${cx - half} ${cz - half} ${half * 2} ${half * 2}" width="1200" height="1200">${parts.join('')}</svg>`;
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 1200 } });
await tab.setContent(page);
mkdirSync('out', { recursive: true });
writeFileSync(file, await tab.screenshot());
await browser.close();
