import { readFileSync } from 'node:fs';
import { makePage, type Still } from './stills.ts';

/**
 * Makes `docs/look/part2.html`: part 2 on one page, a first fortnight in the order in which somebody lives it, and below it
 * who lives through it, before the numbers were turned and since (`scripts/weeks-numbers.json`, by `scripts/weeks.ts`).
 * Start `npm run preview` first, then `node scripts/part2-gallery.ts [address of the preview]`.
 */
const HOUSE = 'place=levittown&building=13c3ebfc-9deb-4399-9195-47b38b7fa1ad';
const [BED, KITCHEN] = [`${HOUSE}&floor=1&distance=9&pitch=48`, `${HOUSE}&floor=0&x=97&z=-159&distance=9&pitch=48`];
const CROSSING = 'place=shibuya-crossing&x=203&z=88&distance=34&pitch=42&yaw=20';
const FIGHT = 'place=shibuya-crossing&x=20&z=10&after=0.02&hour=10&distance=8&pitch=40';
const ROAD = 'place=levittown&x=0&z=0';
const PLAY = 'hud=play&ui=1';

const STILLS: readonly Still[] = [
  ['Day 1, eight in the morning. Everybody is where they would be at that hour. It begins an hour and a half later.', `${CROSSING}&hour=8`],
  ['Half past nine. Somebody was bitten here, and whoever could run has run.', `${CROSSING}&after=0.5&hour=9.5`],
  ['One in the afternoon.', `${CROSSING}&after=4&hour=13`],
  ['A door to be had. Whoever comes to a lock sees what can be done with what they carry.', `place=levittown&x=96&z=-155&after=5&hour=14&distance=9&pitch=32&yaw=180&${PLAY}&lock=home&carry=crowbar:1,lock-picks:1`],
  ['What a kitchen holds. Every cupboard, fridge and boot in the place holds something, the same each time.', 'ui=1&place=sapporo-station&building=f626ddb6-b0e0-498b-95cf-291ebc583a05&floor=4&x=-132.5&z=-198.4&distance=8&pitch=50&yaw=30&after=6&carry=school-bag,water-bottle-small,torch&open=fridge'],
  ['The bag, with much in it: what is at their feet on the left, what they have on the right.', `ui=1&${HOUSE}&floor=0&x=97&z=-160&open=bag&carry=hiking-rucksack,messenger-bag,tin-beans:14,rice-bag:2,axe,book:3,water-bottle-large:4&lay=tin-soup:30,apple:2,teddy-bear&choose=9`],
  ['The first evening. The doors are shut and locked, and a night in a bed takes nine seconds, unless something comes.', `ui=1&${BED}&after=16&hour=1&hud=asleep&pose=lie`],
  ['Day 2. Something hot while there is power, and water out of the tap while it runs.', `ui=1&${KITCHEN}&after=24&hour=9&${PLAY}&use=cook&carry=raw-meat-pack,rice-bag,water-bottle-large`],
  ['Out for food. One of them draws back for a lurch: that is the moment to strike, to shove, or to step away.', `${FIGHT}&yaw=60&hold=kitchen-knife&foes=1&fight=winds`],
  ['It lands.', `${FIGHT}&yaw=120&hold=baseball-bat&foes=1&fight=hits`],
  ['Held by two. How soon they are free says the bar, and how much breath they have left. Three are a fight that is lost.', `place=shibuya-crossing&building=d51414f3-f1dc-485b-934f-1c1651012526&floor=8&x=252.1&z=-121.35&after=0.02&hour=10&distance=8&pitch=48&yaw=110&foes=2&fight=held&${PLAY}`],
  ['A bite. Cleaned within the hour it hardly ever brings the fever, and with medicine within a day it never does.', `${BED}&after=26&hour=11&hud=body&ui=1&wounds=bite:arm-left:0.6,scratch:hand-right:0.4&carry=disinfectant:1,bandage-roll:1`],
  ['The fever, for whoever did neither: slow, thirsty, and dark at the edges, for days.', `${BED}&after=50&hour=11&${PLAY}&fever=1&wounds=bite:hand-right:0.8&treated=1`],
  ['A bicycle is hardly heard, and faster than anybody.', `${ROAD}&vehicle=bicycle&ride=1&turn=0&go=2&yaw=0&pitch=30&distance=7&after=74`],
  ['A car carries more and goes further, and all who are within a hundred metres hear it.', `place=shibuya-crossing&x=20&z=10&after=4&hour=12&vehicle=estate&ride=1&turn=60&engine=1&go=2.5&yaw=210&pitch=40&distance=18&hud=drive&ui=1`],
  ['A window is a way in as well, and a ladder reaches the first floor.', 'place=levittown&z=247&x=-29.9&distance=12&pitch=30&yaw=30&climb=ladder&share=0.45&after=74&hour=10'],
  ['And a rope the way out when the stairs are full.', `place=levittown&building=eff1acf2-650e-4184-a201-04fac61420f2&floor=1&x=-30&z=243&after=74&hour=11&distance=11&pitch=35&yaw=30&climb=rope&share=0.45&${PLAY}`],
  ['A platform between two trains. One that has an engine of its own still goes when the power is gone.', 'place=jurong-east&deck=1&x=100&z=140&distance=26&pitch=34&yaw=50&after=30&hour=10'],
  ['Day 6. The power is gone.', `${CROSSING}&hour=22&after=130&carry=torch:1&torch=1&distance=17`],
  ['The same evening in a block of flats, with a torch.', 'place=toa-payoh&building=0&floor=2&distance=14&yaw=20&pitch=52&after=130&hour=21&carry=torch:1&torch=1'],
  ['A pistol ends one bad moment, and calls everybody within 250 m to the next.', `place=shibuya-crossing&x=20&z=10&after=100&hour=13&pitch=38&${PLAY}&distance=14&yaw=250&hold=pistol&foes=3&far=7&fight=shoots`],
  ['Day 14. By now the taps are dry as well, and what is left to eat is in tins, or in somebody else’s cupboard.', `place=levittown&x=-120&z=-150&after=314&hour=11&distance=34&pitch=36&yaw=30&${PLAY}`],
];

interface Life { name: string; who: string; days: number; died: string | null; bites: number; fevers: number; outWet: number | null; feet: number; wheels: number }
const { before = [], now = [] } = JSON.parse(readFileSync(new URL('./weeks-numbers.json', import.meta.url), 'utf8')) as { before?: Life[]; now?: Life[] };
const share = (list: readonly Life[], day: number): string => (list.length === 0 ? '–' : `${list.filter((l) => l.died === null || l.days >= day).length} of ${list.length}`);
const WHO = { careful: 'Careful: crouches, keeps away, shuts doors, treats at once', plain: 'Plain: walks, fights one or two, runs from three', careless: 'Careless: runs, fights all, sleeps anywhere' };
const PLACES: Readonly<Record<string, string>> = { 'toa-payoh': 'Toa Payoh', 'marina-bay-sands': 'Marina Bay', 'shibuya-crossing': 'Shibuya', 'jurong-east': 'Jurong East', levittown: 'Levittown', lalibela: 'Lalibela, hardly any map' };
const table = Object.entries(WHO).map(([who, words]) => `<h3>${words}</h3><table><tr><th></th><th>lives</th><th>alive after 3 days, before</th><th>now</th><th>after 7, before</th><th>now</th><th>after 14, before</th><th>now</th></tr>${[...new Set(now.map((l) => l.name))].map((name) => {
  const [was, is] = [before, now].map((all) => all.filter((l) => l.name === name && l.who === who)) as [Life[], Life[]];
  return `<tr><td>${PLACES[name] ?? name}</td><td>${is.length}</td>${[3, 7, 14].map((d) => `<td>${share(was, d)}</td><td>${share(is, d)}</td>`).join('')}</tr>`;
}).join('')}</table>`).join('\n');

await makePage('part2', {
  title: 'Part 2, survival',
  heading: 'Part 2, survival',
  intro: 'Stills from the game itself at High, from the recorded public landmarks: a first fortnight, in the order in which somebody lives it. Below them stands who lives through it.',
  stills: STILLS,
  most: 330_000,
  after: `<h2>Who lives two weeks</h2><p>Lives played by a program with the real rules and no screen, the same ones before the numbers were turned in step 8 and since. It plays by plain habits: a person sees more than it does, and makes other mistakes. In quiet places nearly everybody lives who is careful or plain. In the middle of a large city hardly anybody does, before and now: there are too many of them, in the streets and behind the doors.</p>${table}`,
});
