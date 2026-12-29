import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { makePage, type Still } from './stills.ts';

/**
 * Makes `docs/look/driving.html`: getting into cars, driving them, two wheels, a train, their drawings, and the tables.
 * Start `npm run preview` first, then `node scripts/driving-gallery.ts [address of the preview]`. The tables are
 * `scripts/driving-numbers.json`, which `node scripts/drives.ts all write` and `node scripts/railways.ts write` make.
 */
const ROAD = 'place=levittown&x=0&z=0';
const STILLS: readonly Still[] = [
  ['A car that is locked. A tap walks up to it, and the menu says what can be done with what they carry: a key, a pick, an elbow through the window, a can of petrol to pour in, a hose to draw some out.', `${ROAD}&vehicle=car&hud=drive&yaw=20&pitch=40&distance=10&carry=petrol-can:1,siphon-hose:1&ui=1`],
  ['In the seat of one with no key. It starts by its wires, which takes long for whoever never did it. The seats, the boot and a nap are here too.', `${ROAD}&vehicle=saloon&ride=1&turn=0&hud=drive-more&yaw=300&pitch=35&distance=11&after=30&hour=9&ui=1`],
  ['Driving. The left thumb steers wherever it is put down, the right one has the pedals; the camera comes round behind the car. Speed, petrol and, once it is hurt, the engine stand over the pedals.', `${ROAD}&vehicle=van&ride=1&turn=0&engine=1&go=5&hud=drive&yaw=270&pitch=35&distance=16&ui=1`],
  ['An engine is heard over a hundred metres, and those who hear it come.', 'place=shibuya-crossing&x=20&z=10&after=4&hour=12&vehicle=estate&ride=1&turn=60&engine=1&go=2.5&yaw=210&pitch=40&distance=18&hud=drive&ui=1'],
  ['By night, two weeks in, with the power long gone: head lamps light the road, and are seen from 60 m.', `${ROAD}&vehicle=van&ride=1&turn=0&engine=1&go=3&hud=drive&yaw=300&pitch=35&distance=16&hour=22&after=300&ui=1`],
  ['Down a ramp into a car park below an office. Cars left there stay there.', 'place=sapporo-station&x=102.1&z=-93.5&vehicle=hatchback&ride=1&turn=-100&engine=1&go=3.2&yaw=30&pitch=45&distance=15&hud=drive&ui=1'],
  ['The same without power.', 'place=harvard-yard&x=-4.3&z=231.5&vehicle=tall&ride=1&turn=-69&engine=1&go=3.4&yaw=20&pitch=45&distance=15&hud=drive&after=400&ui=1'],
  ['A bicycle: hardly heard, no petrol, and no faster than their breath.', `${ROAD}&vehicle=bicycle&ride=1&turn=0&go=2&yaw=0&pitch=30&distance=7`],
  ['A motorbike: quick, loud, and nothing around them.', `${ROAD}&vehicle=motorbike&ride=1&turn=40&engine=1&yaw=20&pitch=30&distance=7`],
  ['A scooter.', 'place=shibuya-crossing&x=0&z=0&vehicle=scooter&ride=1&turn=0&engine=1&yaw=90&pitch=25&distance=6'],
  ['The boot, the glove box and the seats hold what is put there, and it goes along.', `${ROAD}&open=car&yaw=20&pitch=40&distance=10&hud=play&ui=1`],
  ['The cab of a train that stands at a platform. One lever starts it.', 'place=digbeth&x=-14&z=266&vehicle=train&hud=drive&yaw=30&pitch=35&distance=14&ui=1'],
  ['On its way along a viaduct, with whoever else is aboard. It goes to the next platform on its track, to the end of the rails, or to the edge of the place.', 'place=jurong-east&x=100&z=150&deck=1&vehicle=train&go=9&yaw=-30&pitch=30&distance=26&after=4'],
  ['Out of a station under its roofs.', 'place=sapporo-station&x=0&z=0&deck=1&vehicle=train&go=8&yaw=60&pitch=35&distance=22'],
];

const folder = mkdtempSync(join(tmpdir(), 'driving-'));
execFileSync('node', ['scripts/riding-sheet.ts', folder, '3'], { stdio: 'inherit' });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1194, height: 200 } });
await page.setContent(`<body style="margin:0"><img style="display:block;width:100%" src="data:image/png;base64,${readFileSync(join(folder, 'riding.png')).toString('base64')}">`);
await page.waitForFunction(() => document.images[0]?.complete);
const riding = (await page.screenshot({ type: 'jpeg', quality: 86, fullPage: true })).toString('base64');
await browser.close();

const NOTES: Readonly<Record<string, string>> = {
  'What each is': 'An hour of the game is a hundred seconds of play, so a tank lasts for so many minutes of real driving.',
  'Into a wall': 'What 2,000 crashes of each did to the machine and to whoever sat in it, whole and rested before.',
  'Into one of the turned': 'They take 78 to 128 before they lie for good. A car keeps most of its pace; two wheels throw their rider off when they are fast.',
  'How a car is found': 'By what happened at the building it belongs to, over many cars.',
  'What stands in each landmark': 'Cars stand where they always stood. Bicycles, scooters and motorbikes are new, beside doors.',
  Trains: 'Those in the open, by the run of rails that each stands on. Below ground none can be driven: a tunnel is no run.',
};
const numbers = JSON.parse(readFileSync(new URL('./driving-numbers.json', import.meta.url), 'utf8')) as Record<string, { head: string[]; rows: string[][] }>;
const tables = Object.entries(numbers).map(([name, { head, rows }]) =>
  `<h2>${name}</h2><p>${NOTES[name] ?? ''}</p><div style="overflow-x:auto"><table><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`);
await makePage('driving', {
  title: 'Ridden and driven, part 2 step 7',
  heading: 'Things that are ridden and driven',
  intro: 'Stills from the game itself at High, from the recorded public landmarks. Every car in the street can be got into and driven, there are bicycles, scooters and motorbikes, and a train that stands at a platform can be taken along its track.',
  stills: STILLS,
  after: `${tables.join('\n')}\n<h2>Drawings</h2><figure><img alt="" src="data:image/jpeg;base64,${riding}"><figcaption>Three people on two wheels, without the wheels, from five sides. The last column has its feet on a board.</figcaption></figure>`,
});
