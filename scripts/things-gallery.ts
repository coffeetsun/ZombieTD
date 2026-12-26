import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { PICTURE } from '../src/art/things/atlas.ts';
import { DRAWN } from '../src/art/things/drawn.ts';
import { drawThing, SKETCH } from '../src/art/things/picture.ts';
import { pieceName } from '../src/content/strings/pieces.ts';
import { THING_WORDS } from '../src/content/strings/things.ts';
import { SUBJECTS, type Subject, type ThingId } from '../src/content/things.ts';
import { containersIn, contentsOf } from '../src/sim/things/contents.ts';
import { furnishedIn } from '../tests/helpers/furnished.ts';
import { placeOf } from '../tests/helpers/places.ts';
import { makePage, type Still } from './stills.ts';

/**
 * Makes `docs/look/things.html`: what step 1 of part 2 put into the place, for the owner to judge.
 * Start `npm run preview` first, then `node scripts/things-gallery.ts [address of the preview]`. The sheets it shows come from
 * `scripts/things-sheet.ts` and `scripts/people-sheet.ts`, which it runs into `out/`.
 */
const KITCHEN = 'ui=1&place=sapporo-station&building=f626ddb6-b0e0-498b-95cf-291ebc583a05&floor=4&x=-132.5&z=-198.4&distance=8&pitch=50&yaw=30&carry=school-bag,water-bottle-small,torch';
const HOUSE = 'place=levittown&building=13c3ebfc-9deb-4399-9195-47b38b7fa1ad&floor=0&x=97&z=-160';
const STILLS: readonly Still[] = [
  ['A kitchen in a flat in Sapporo. A tap on a cupboard walks there and looks into it. Below it stands open, one piece after another.', KITCHEN.replace('ui=1&', '')],
  ['The fridge.', `${KITCHEN}&open=fridge`],
  ['The worktop beside it.', `${KITCHEN}&open=worktop`],
  ['The cupboard on the wall.', `${KITCHEN}&open=wall-cupboard`],
  ['The shelf in the corner.', `${KITCHEN}&open=shelf-metal`],
  ['The trolley. A tap takes a thing or puts it back; a hold asks how many.', `${KITCHEN}&open=trolley`],
  ['The bag screen, with much carried: what is at their feet on the left, what they have on the right, by where it is.', `ui=1&${HOUSE}&open=bag&carry=hiking-rucksack,messenger-bag,tin-beans:14,rice-bag:2,axe,book:3,water-bottle-large:4&lay=tin-soup:30,apple:2,teddy-bear&choose=9`],
  ['Things put down in a living room. They stay where they are.', `${HOUSE}&lay=tin-soup:30,book:3,axe,apple:2,teddy-bear,rice-bag:2,petrol-can,torch,shirt:2&distance=7&pitch=50&carry=hiking-rucksack,holdall`],
];

const inPage = async (file: string | Buffer, quality = 80): Promise<string> => `data:image/webp;base64,${(await sharp(file).webp({ quality }).toBuffer()).toString('base64')}`;
const run = (...args: string[]): void => void execFileSync(process.execPath, args, { stdio: 'ignore' });
run('scripts/things-sheet.ts', 'out');
run('scripts/people-sheet.ts', 'out');

/** The picture of a thing, small: the drawn one where there is one. */
async function pictureOf(id: ThingId): Promise<string> {
  const at = DRAWN[id];
  if (!at) return `data:image/png;base64,${(await sharp(Buffer.from(drawThing(id).buffer), { raw: { width: SKETCH, height: SKETCH, channels: 4 } }).png().toBuffer()).toString('base64')}`;
  return inPage(await sharp(`src/art/things/drawn/sheet-${at[0]}.webp`).extract({ left: at[1], top: at[2], width: PICTURE, height: PICTURE }).resize(64, 64).png().toBuffer());
}

/** What lies on some of a supermarket's shelves, each kind of piece in turn. */
async function shelves(): Promise<string> {
  const building = placeOf('levittown').buildings.findIndex((b) => b.kind === 'supermarket');
  const { plan, frame, placed } = furnishedIn('levittown', building, 0) as NonNullable<ReturnType<typeof furnishedIn>>;
  const seen = new Map<string, number>();
  const pictures = new Map<ThingId, string>();
  const rows: string[] = [];
  for (const c of containersIn(plan, frame, 1, placed)) {
    const had = seen.get(c.piece) ?? 0;
    const list = contentsOf(c, 1);
    if (had >= 3 || list.length === 0) continue;
    seen.set(c.piece, had + 1);
    for (const { id } of list) if (!pictures.has(id)) pictures.set(id, await pictureOf(id));
    rows.push(`<tr><th>${pieceName(c.piece)}<td>${list.map((s) => `<span><i class="${s.id}"></i>${THING_WORDS[s.id][0]}${s.n > 1 ? ` ${s.n}` : ''}</span>`).join('')}</tr>`);
  }
  const styles = [...pictures].map(([id, url]) => `i.${id}{background-image:url(${url})}`).join('\n');
  return `<style>table{border-collapse:collapse;width:100%}th{text-align:left;font-weight:normal;color:#9b9a94;white-space:nowrap;vertical-align:top;padding:10px 16px 0 0}td span{display:inline-block;margin:2px 14px 2px 0;white-space:nowrap}i{display:inline-block;width:32px;height:32px;vertical-align:middle;margin-right:4px;background-size:100% 100%}h2{font-size:18px;margin:40px 0 12px}
${styles}</style><table>${rows.join('\n')}</table>`;
}

const NAMES: Record<Subject, string> = { food: 'Food that keeps', fresh: 'Fresh food', drink: 'Drink', medicine: 'Medicine', tools: 'Tools', weapons: 'Weapons', clothes: 'Clothes', bags: 'Bags', power: 'Light and power', fuel: 'Fuel', trade: 'Worth something', keys: 'Keys', stories: 'What people keep', household: 'Household' };
const sheets = await Promise.all((Object.keys(SUBJECTS) as Subject[]).map(async (s) => `<figure><img alt="" src="${await inPage(readFileSync(`out/things-${s}.png`))}"><figcaption>${NAMES[s]}</figcaption></figure>`));

await makePage('things', {
  title: 'Things, part 2 step 1',
  heading: 'Things',
  intro: 'Stills from the game itself at High, from the recorded public landmarks. What is in a cupboard is made from the building and the seed; the save keeps only what the player changed.',
  stills: STILLS,
  after: `<h2>A supermarket’s shelves</h2>
${await shelves()}
<h2>The person with each bag</h2>
<figure><img alt="" src="${await inPage(readFileSync('out/bags.png'))}"></figure>
<h2>Every thing, beside a hand of 19 cm and a cube of its bulk</h2>
${sheets.join('\n')}
`,
});
