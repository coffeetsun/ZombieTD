import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { makePage, type Still } from './stills.ts';

/**
 * Makes `docs/look/locks.html`: ways through a locked door, what is locked inside, the dead searched, clothes that
 * protect, guns, their drawings, and the tables. Start `npm run preview` first, then
 * `node scripts/locks-gallery.ts [address of the preview]`. The tables are `scripts/locks-numbers.json`.
 */
const STREET = 'place=shibuya-crossing&x=20&z=10&after=0.02&hour=10&pitch=38&hud=play&ui=1';
const HOUSE = 'place=levittown&x=96&z=-155&after=26&hour=10&distance=9&pitch=32&yaw=180&hud=play&ui=1';
const ROOM = 'place=levittown&building=13c3ebfc-9deb-4399-9195-47b38b7fa1ad&floor=1&after=26&hour=10&distance=9&pitch=46&hud=play&ui=1';
const POLICE = 'place=bowdoin-square&building=1f34378b-6250-434e-85c2-064a8e4fc731&floor=0&after=26&hour=10&distance=9&pitch=50&yaw=200&hud=play&ui=1';
const SHOP = 'place=digbeth&building=4b84b8c3-dca0-41f7-a43d-98e98a66f1dc&floor=0&after=26&hour=10&distance=9&pitch=50&hud=play&ui=1';
const STILLS: readonly Still[] = [
  ['A front door that is locked. Whoever is sent in comes to it, and the menu says what can be done with what they have: a key if it is the right one, picks, a lever, a shoulder, and knocking to hear who is behind it.', `${HOUSE}&lock=home&carry=crowbar:1,lock-picks:1`],
  ['Forcing it. The ring is how far it is. All who are within 40 m hear it, and whoever moves off stops.', `${HOUSE}&lock=home&carry=crowbar:1&force=1`],
  ['Inside, a room with a real lock, picked with tweezers, badly. A bedroom that is only bolted opens with a coin.', `${ROOM}&lock=room&carry=tweezers:1&pick=1`],
  ['A gun rack at a police station: steel, half a minute with a crowbar, or the key of the station.', `${POLICE}&x=280&z=-6&lock=rack-guns&carry=crowbar:1`],
  ['A safe in the back of a shop. Without its key only a crowbar and a minute and a half do anything.', `${SHOP}&lock=safe&carry=crowbar:1`],
  ['Those who were put down can be searched. Some have the key of their home on them, and the key says where that is; this one had none.', `${STREET}&distance=12&dead=3&open=dead`],
  ['What protects is worn from the bag: gloves, a helmet, knee pads, boots, a leather jacket. What each covers stands under it.', `${ROOM}&open=bag&worn=motorcycle-helmet,leather-jacket,work-gloves,knee-pads,work-boots&hold=crowbar&choose=1`],
  ['It shows on the person, also in a fight. It costs a little pace and breath, and hands in gloves are slower at a lock.', `${STREET}&distance=8&yaw=60&worn=motorcycle-helmet,leather-jacket,work-gloves,knee-pads,work-boots&hold=baseball-bat&foes=2&fight=hits`],
  ['A pistol. A tap on one of them that can be seen aims and shoots until it lies, or nothing is left in it.', `${STREET}&distance=14&yaw=250&hold=pistol&foes=3&far=7&fight=aims`],
  ['The shot. Everything within 250 m hears it; the bars at the right say so. The rounds that are left stand below them.', `${STREET}&distance=14&yaw=250&hold=pistol&foes=3&far=7&fight=shoots`],
  ['A shotgun close by throws down whom it hits, and gives some of it to those beside.', `${STREET}&distance=11&yaw=250&hold=shotgun&rounds=5&foes=3&far=4&fight=shoots`],
  ['Loading: round after round out of the box, and whatever comes between stops it.', `${STREET}&distance=9&yaw=320&hold=hunting-rifle&rounds=1&carry=rifle-ammo:1&fight=loads`],
];

const folder = mkdtempSync(join(tmpdir(), 'locks-'));
execFileSync('node', ['scripts/fight-sheet.ts', folder, '3'], { stdio: 'inherit' });
execFileSync('node', ['scripts/people-sheet.ts', folder, '3'], { stdio: 'inherit' });
/** Pictures as they are would make the page many times as large. With `last` only so many of the columns, the last ones. */
const browser = await chromium.launch();
const figure = async (name: string, caption: string, wide: number, [last, of]: readonly [number, number] = [1, 1]): Promise<string> => {
  const page = await browser.newPage({ viewport: { width: wide, height: 200 } });
  await page.setContent(`<body style="margin:0;overflow-x:hidden"><img style="display:block;width:${(100 * of) / last}%;margin-left:${(-100 * (of - last)) / last}%" src="data:image/png;base64,${readFileSync(join(folder, `${name}.png`)).toString('base64')}">`);
  await page.waitForFunction(() => document.images[0]?.complete);
  const picture = await page.screenshot({ type: 'jpeg', quality: 86, fullPage: true });
  await page.close();
  return `<figure><img alt="" src="data:image/jpeg;base64,${picture.toString('base64')}"><figcaption>${caption}</figcaption></figure>`;
};
interface Table { heading: string; text: string; rows: string[][] }
const tables = (JSON.parse(readFileSync(new URL('./locks-numbers.json', import.meta.url), 'utf8')) as Table[]).map(({ heading, text, rows: [head = [], ...rows] }) =>
  `<h2>${heading}</h2><p>${text}</p><div style="overflow-x:auto"><table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`);
const figures = [
  '<h2>Drawings</h2><p>Aiming, shooting and loading, from in front, from half way round, from the side, and from behind; and everything that can be worn against teeth.</p>',
  await figure('fight-pistol', 'With a pistol or a revolver.', 1008, [3, 13]),
  await figure('fight-rifle', 'With a shotgun or a rifle.', 1008, [3, 13]),
  await figure('gear', 'Worn on hands, head, knees and body.', 1194),
];
await browser.close();
await makePage('locks', {
  title: 'Locks, clothes that protect and guns, part 2 step 5',
  heading: 'Locks, clothes that protect, and guns',
  intro: 'Stills from the game itself at High, from the recorded public landmarks. Doors are locked by what happened behind them, and there are ways through every one; clothes turn teeth; and a gun kills at a distance and calls everything.',
  stills: STILLS,
  after: `${tables.join('\n')}\n${figures.join('\n')}`,
});
