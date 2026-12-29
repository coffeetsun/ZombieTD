import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makePage, type Still } from './stills.ts';

/**
 * Makes `docs/look/climbing.html`: windows, ladders, ropes, roofs, low walls, and the tables. Start `npm run preview`
 * first, then `node scripts/climbing-gallery.ts [address of the preview]`. The tables are `scripts/climbing-numbers.json`,
 * which `node scripts/climb-costs.ts keep` writes.
 */
const HOUSE = 'place=levittown&building=eff1acf2-650e-4184-a201-04fac61420f2&floor=1&x=-30&z=243&after=5';
const STREET = 'place=levittown&z=247&after=5';
const FLATS = 'place=bowdoin-square&building=6e8c5358-fe52-4ccf-bc5b-f3b97cfeed1a&floor=2&x=4.6&z=121.3&after=5';
const PLAY = 'hud=play&ui=1';
const STILLS: readonly Still[] = [
  ['A window at street level that is latched. A button says what is near, and its menu what can be done. 弄开它 goes on to what is at hand: a lever under the frame, which is quiet, or the pane beaten in, which is not.', `${STREET}&x=-26.9&distance=9&pitch=30&yaw=20&climb=pane&carry=crowbar:1&${PLAY}`],
  ['Beaten in. It stays so, there is glass on both sides of it, and whoever climbs through may be cut.', `${STREET}&x=-26.9&distance=9&pitch=30&yaw=20&glass=broken`],
  ['With a blanket over the edges nobody is cut.', `${STREET}&x=-26.9&distance=9&pitch=30&yaw=20&glass=padded`],
  ['A ladder against the wall of a house, up to a bedroom. Two pieces that slide, 5 m: a first floor nearly always, a second hardly ever.', `${STREET}&x=-29.9&distance=12&pitch=30&yaw=30&climb=ladder&share=0.45`],
  ['At a window above the ground with a rope in the bag. It is tied to the nearest heavy thing in the room.', `${HOUSE}&distance=9&pitch=45&yaw=200&glass=open&climb=pane&carry=rope:1&${PLAY}`],
  ['Down it. The turned do not follow, but those below wait where it ends.', `${HOUSE}&distance=11&pitch=35&yaw=30&climb=rope&share=0.45&${PLAY}`],
  ['From a second floor in town.', `${FLATS}&distance=14&pitch=35&yaw=130&climb=rope&share=0.5`],
  ['The same by night.', `${FLATS}&distance=14&pitch=35&yaw=60&hour=22&climb=rope&share=0.5`],
  ['A balcony is reached by a ladder too: over its railing, and its door is the way in.', 'place=bowdoin-square&x=7.85&z=121&distance=13&pitch=30&yaw=60&after=5&climb=ladder&share=0.6'],
  ['Up on a low flat roof. The hatch, the tanks and the coolers are what a rope can be tied to there.', 'place=toa-payoh&x=203&z=-107.2&distance=12&pitch=35&yaw=300&after=5&climb=roof&share=0.5'],
  ['Over a fence, by hand. Whoever is sent past one goes over it when around it is much further.', 'place=bowdoin-square&x=91.8&z=-32.3&distance=8&pitch=35&yaw=210&after=5&climb=over&share=0.5'],
];

const folder = mkdtempSync(join(tmpdir(), 'climbing-'));
execFileSync('node', ['scripts/climb-sheet.ts', folder, '3'], { stdio: 'inherit' });
interface Table { heading: string; text: string; rows: string[][] }
const tables = (JSON.parse(readFileSync(new URL('./climbing-numbers.json', import.meta.url), 'utf8')) as Table[]).map(({ heading, text, rows: [head = [], ...rows] }) =>
  `<h2>${heading}</h2><p>${text}</p><div style="overflow-x:auto"><table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`);
const drawings = `<h2>Drawings</h2><figure><img alt="" src="data:image/png;base64,${readFileSync(join(folder, 'climb.png')).toString('base64')}"><figcaption>Two drawings of climbing, from every side, for a few people by chance.</figcaption></figure>`;
await makePage('climbing', {
  title: 'Windows, ladders and ropes, part 2 step 7b',
  heading: 'Windows, ladders and ropes',
  intro: 'Stills from the game itself at High, from the recorded public landmarks. Windows are a second way into and out of every building; a ladder reaches a first floor, a rope lets somebody down from higher up, and low fences are climbed over.',
  stills: STILLS,
  after: `${tables.join('\n')}\n${drawings}`,
});
