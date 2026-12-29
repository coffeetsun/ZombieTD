import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { makePage, type Still } from './stills.ts';

/**
 * Makes `docs/look/fight.html`: a fight in six pictures, wounds and treating, the dead in a street after a day, what
 * lies in the hand, every drawing, and the tables. Start `npm run preview` first, then
 * `node scripts/fight-gallery.ts [address of the preview]`. The table of fights is `scripts/fight-numbers.json`.
 */
const [STREET, HOUSE] = ['place=shibuya-crossing&x=20&z=10&after=0.02&hour=10&distance=8&pitch=40', 'place=levittown&building=13c3ebfc-9deb-4399-9195-47b38b7fa1ad&floor=1&after=0.02&hour=10&distance=9&pitch=46'];
const CORRIDOR = 'place=shibuya-crossing&building=d51414f3-f1dc-485b-934f-1c1651012526&floor=8&x=252.1&z=-121.35&after=0.02&hour=10&distance=8&pitch=48&yaw=110';
const STILLS: readonly Still[] = [
  ['A fight, 1 of 6. It is near, and draws back for a lurch. That is the moment to shove it, or to step away.', `${STREET}&yaw=60&hold=baseball-bat&foes=1&fight=winds`],
  ['2 of 6. The bat goes back. A blow with it takes most of a second.', `${STREET}&yaw=60&hold=baseball-bat&foes=1&fight=back`],
  ['3 of 6. It lands. One that is hit well staggers and does not strike.', `${STREET}&yaw=120&hold=baseball-bat&foes=1&fight=hits`],
  ['4 of 6. It goes down. It gets up again in some seconds, unless it is beaten where it lies.', `${STREET}&yaw=60&hold=baseball-bat&foes=1&fight=falls`],
  ['5 of 6. Bare hands only shove. It costs breath, and gives a moment to get away.', `${STREET}&yaw=60&foes=1&fight=shove`],
  ['6 of 6. Held by two. They get free by themselves; how soon says the bar, and how much breath they have left.', `${CORRIDOR}&foes=2&fight=held&hud=play&ui=1`],
  ['身体 with three wounds: where they are, how they stand, what each takes, and what they have to treat it with.', `${HOUSE}&hud=body&wounds=bite:arm-left:0.6,deep:leg-right:0.7,bruise:chest:0.4&carry=disinfectant:1,towel:1,painkillers:1&ui=1`],
  ['A bandage goes on. Whoever moves off, or is grabbed, stops.', `${HOUSE}&hud=play&wounds=bite:arm-left:0.6&carry=bandage-roll:1&treats=bind&ui=1`],
  ['The fever that may come of a bite: slow, weak, thirsty, and dark at the edges, for days.', `${HOUSE}&hud=play&fever=1&wounds=bite:hand-right:0.8&treated=1&ui=1`],
  ['A street on the second day, with those whom somebody put down there. They stay where they fell, also in the save.', 'place=shibuya-crossing&x=20&z=10&after=24&hour=10&yaw=30&pitch=44&distance=20&dead=24&hold=crowbar'],
];

const folder = mkdtempSync(join(tmpdir(), 'fight-'));
execFileSync('node', ['scripts/fight-sheet.ts', folder, '3'], { stdio: 'inherit' });
execFileSync('node', ['scripts/turned-sheet.ts', folder, '3'], { stdio: 'inherit' });
/** Pictures as they are would make the page many times as large. */
const browser = await chromium.launch();
const figure = async (name: string, caption: string, wide: number): Promise<string> => {
  const page = await browser.newPage({ viewport: { width: wide, height: 200 } });
  await page.setContent(`<body style="margin:0"><img style="display:block;width:100%" src="data:image/png;base64,${readFileSync(join(folder, `${name}.png`)).toString('base64')}">`);
  await page.waitForFunction(() => document.images[0]?.complete);
  const picture = await page.screenshot({ type: 'jpeg', quality: 84, fullPage: true });
  await page.close();
  return `<figure><img alt="" src="data:image/jpeg;base64,${picture.toString('base64')}"><figcaption>${caption}</figcaption></figure>`;
};
interface Table { heading: string; text: string; rows: string[][] }
const tables = (JSON.parse(readFileSync(new URL('./fight-numbers.json', import.meta.url), 'utf8')) as Table[]).map(({ heading, text, rows: [head = [], ...rows] }) =>
  `<h2>${heading}</h2><p>${text}</p><table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`);
const figures = [
  '<h2>What lies in the hand</h2><p>One thing of each of the sixteen shapes: as it lies in the bag, as somebody carries it about, and as it comes down. 48 things can be fought with, four of them guns.</p>',
  await figure('fight-weapons', 'Golf club, bat, pipe; kitchen knife, machete, hammer; hatchet, pan, bottle; umbrella, spear, garden fork; shovel, wrench, pistol; shotgun.', 1560),
  '<h2>Every drawing of a fight</h2><p>On guard, the arm back, the blow, and through; a shove, a kick, and being held, two each. From in front, from half way round, from the side, and from behind.</p>',
  await figure('fight-drawings', 'With a bat.', 1680),
  await figure('fight-hands', 'With bare hands.', 1680),
  await figure('turned-moving', 'Theirs: the last three are drawn back to lurch, reeling from a blow, and lying, on the back and on the face.', 1440),
];
await browser.close();
await makePage('fight', {
  title: 'Fighting, wounds and treating, part 2 step 4',
  heading: 'Fighting, wounds and treating',
  intro: 'Stills from the game itself at High, from the recorded public landmarks. A tap on one of the turned sends the person at it, and they fight by themselves until it lies for good, they are told something else, or they are held.',
  stills: STILLS,
  after: `${tables.join('\n')}\n${figures.join('\n')}`,
});
