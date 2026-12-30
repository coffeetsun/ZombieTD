import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { S } from '../src/content/strings/zh.ts';
import { fakeMap, tap, toConfirm } from '../tests/pictures/map.ts';
import { pixelsOf, portraitOf, somebody } from './portrait-sheet.ts';
import { makePage, type Still } from './stills.ts';

/**
 * Makes `docs/look/faces.html`: the screen on which a person is made, their portrait in play with and without things worn
 * and wounds, some of the dead, and people as pixels and as portraits. Start `npm run preview` first, then
 * `node scripts/faces-gallery.ts [address of the preview]`. A minute and a half.
 */
const [server = 'http://localhost:4173'] = process.argv.slice(2);
const STREET = 'ui=1&place=levittown&quality=high';
const HURT = `${STREET}&as=5&wounds=cut:head:0.5`;
const STILLS: readonly Still[] = [
  ['The bag. The portrait is beside the pixel person and wears what they wear.', `${STREET}&as=4&open=bag&carry=rucksack:1`],
  ['The same woman with a woolly hat, glasses and a dust mask put on.', `${STREET}&as=4&open=bag&carry=rucksack:1&worn=glasses,dust-mask,woolly-hat`],
  ['The screen of the body, when all is well.', `${STREET}&as=5&hud=body`],
  ['The same man with a cut on his head.', `${HURT}&hud=body`],
  ['And once it is cleaned and bound: a plaster.', `${HURT}&treated=1&hud=body`],
  ['One of the dead is searched. Their face is always the same, and nobody has yours.', `${STREET}&as=5&dead=3&open=dead&after=8`],
  ['The end. It is their own face. Say so if you do not want this.', `${STREET}&as=4&hud=dead`],
];

const jpeg = async (picture: Buffer, high: number): Promise<string> => `<img alt="" src="data:image/jpeg;base64,${(await sharp(picture).flatten({ background: '#14161a' }).jpeg({ quality: 84 }).toBuffer()).toString('base64')}" style="width:auto;height:${high}px">`;

/** The screen of making, as a finger gets there. */
async function making(): Promise<string> {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1194, height: 834 }, deviceScaleFactor: 2, hasTouch: true, reducedMotion: 'reduce', baseURL: server })).newPage();
  const out: string[] = [];
  const shot = async (caption: string): Promise<void> => {
    await page.locator('.maker .rows').evaluate((el) => (el.scrollTop = 0));
    await page.locator('.stand .portrait[data-made]').waitFor();
    await page.waitForFunction(() => document.querySelectorAll('.maker .part:not([data-made])').length === 0);
    out.push(`<figure><img alt="" src="data:image/jpeg;base64,${(await page.screenshot({ type: 'jpeg', quality: 78 })).toString('base64')}"><figcaption>${caption}</figcaption></figure>`);
  };
  const press = (name: string): Promise<void> => page.getByRole('button', { name, exact: true }).tap();
  await fakeMap(page);
  await page.goto('/');
  await toConfirm(page);
  await tap(page, S.next);
  await press(S.gender_female);
  await press(`${S.kind_hair} 13`);
  await shot('Making a person: hair. Skin, hair colour, eyes and the length of the hair move the pixel person as well.');
  await page.getByRole('tab', { name: S.kind_eyes, exact: true }).tap();
  await press(`${S.kind_eyes} 8`);
  await press(`${S.row_hairColour} 5`);
  await press(`${S.row_eyeColour} 4`);
  await shot('Eyes, with another colour of hair and eyes.');
  await page.getByRole('tab', { name: S.kind_wear, exact: true }).tap();
  await press(`${S.kind_wear} 3`);
  await shot('Glasses. They are a thing: in play they can be taken off, and the frame is remembered.');
  await press(S.random);
  await shot(`${S.random}: anybody.`);
  await browser.close();
  return out.join('\n');
}

async function people(): Promise<string> {
  const out: string[] = [];
  for (let n = 0; n < 12; n++) {
    const { look, living, dead } = somebody(n);
    out.push(`<div class="one">${await jpeg(await portraitOf(living, 400), 200)}${await jpeg(await pixelsOf(look, 288), 144)}${n < 6 ? await jpeg(await portraitOf(dead, 400), 200) : ''}</div>`);
  }
  return `<style>.many { display: flex; flex-wrap: wrap; gap: 16px 28px; } .one { display: flex; gap: 6px; align-items: flex-end; } .one img { flex: none; }</style><div class="many">${out.join('\n')}</div>`;
}

const [made, all] = await Promise.all([making(), people()]);
await makePage('faces', {
  title: 'Faces in the game',
  heading: 'Drawn portraits in the game',
  intro: 'Everything here is the game itself. All faces are put together from the drawn parts, and what is worn or hurt is shown where a part is drawn for it: helmets, a gas mask, sunglasses, stitches and bandages are not yet, and wait for pictures.',
  stills: STILLS,
  after: `<h2>Making a person</h2>\n${made}\n<h2>The same people as portraits and as pixels</h2><p>The first six also as they would be found.</p>\n${all}\n`,
});
