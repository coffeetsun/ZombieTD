import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { CLOTH_COLOURS } from '../src/content/looks.ts';
import { CUT_OF, CUTS_NOW } from '../src/content/faceJoins.ts';
import { byChance, COUNTS, type Sex } from '../src/content/faces.ts';
import type { Face } from '../src/sim/person/face.ts';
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
  ['A deep cut on his head, cleaned and bandaged. No clean bandage was drawn of a man, so he has the rag.', `${STREET}&as=5&wounds=deep:head:0.5&treated=1&hud=body`],
  ['A hard hat and a gas mask in the bag of the same woman.', `${STREET}&as=4&open=bag&carry=rucksack:1&worn=hard-hat,gas-mask`],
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

const NAMES: Readonly<Record<Sex, Readonly<Record<string, readonly string[]>>>> = {
  f: { wear: ['cap', 'bicycle helmet', 'hard hat', 'gas mask', 'sunglasses'], hurt: ['bite', 'stitches', 'rag', 'bandage'], clothes: ['t-shirt', 'waistcoat', 'dungarees', 'raincoat', 'winter coat', 'protective vest', 'firefighter’s coat'] },
  m: { wear: ['motorcycle helmet', 'bicycle helmet', 'hard hat', 'gas mask', 'sunglasses'], hurt: ['bite', 'stitches', 'rag, also for a bandage'], clothes: ['t-shirt', 'waistcoat', 'dungarees', 'raincoat', 'winter coat', 'protective vest', 'firefighter’s coat', 'sweater'] },
};
/** Hair on which each is shown: short, and one that is high or long. */
const HAIR: Readonly<Record<Sex, readonly number[]>> = { f: [0, 2, 13], m: [0, 6, 3] };
/** Every part that was drawn for things and wounds, on a bald head and with hair, and clothes as drawn and dyed. */
async function drawnSince(): Promise<string> {
  const out: string[] = [];
  for (const sex of ['f', 'm'] as const) {
    const plain: Face = { sex, parts: { eyes: 5, brows: 4, nose: 2, mouth: 4, hair: 0, beard: 0, clothes: sex === 'f' ? 12 : 3, wear: 0, ornament: 0, makeup: 0, mark: 0 }, tones: { skin: 2, hair: 1, eyes: 1, hat: 0 } };
    const cuts = [...Object.values(CUTS_NOW[sex]).flat(), ...Object.values(CUT_OF[sex])];
    for (const kind of ['wear', 'hurt', 'clothes'] as const) {
      const from = kind === 'hurt' ? 0 : byChance(sex, kind);
      const cells: string[] = [];
      for (let n = from + 1; n <= COUNTS[sex][kind]; n++) {
        const name = NAMES[sex][kind]?.[n - from - 1] ?? '';
        const light = cuts.find((cut) => cut.n === n)?.light;
        const faces = kind === 'clothes'
          ? [0, 1].filter((k) => k === 0 || light !== undefined).map((k): Face => ({ ...plain, parts: { ...plain.parts, hair: HAIR[sex][1] ?? 1, clothes: n }, tones: { ...plain.tones, ...(k && light ? { cloth: { colour: (n * 5) % CLOTH_COLOURS.length, light } } : {}) } }))
          : HAIR[sex].map((hair): Face => {
            const face = { ...plain, parts: { ...plain.parts, hair } };
            if (kind === 'hurt') return { ...face, hurts: [{ kind, n }] };
            if (name === 'sunglasses') return { ...face, parts: { ...face.parts, wear: n } };
            return name === 'gas mask' ? { ...face, mask: n } : { ...face, head: n, tones: { ...face.tones, hat: name === 'cap' ? 1 : name === 'hard hat' ? 6 : 5 } };
          });
        const pictures: string[] = [];
        for (const face of faces) pictures.push(await jpeg(await portraitOf(face, 400), 200));
        cells.push(`<figure><div class="one">${pictures.join('')}</div><figcaption>${name} (${kind} ${String(n).padStart(2, '0')})</figcaption></figure>`);
      }
      out.push(`<h3>${sex === 'f' ? 'Woman' : 'Man'}: ${kind === 'wear' ? 'worn on the head' : kind === 'hurt' ? 'wounds' : 'clothes, as drawn and dyed'}</h3><div class="many">${cells.join('\n')}</div>`);
    }
  }
  return out.join('\n');
}

const [made, all, since] = await Promise.all([making(), people(), drawnSince()]);
await makePage('faces', {
  title: 'Faces in the game',
  heading: 'Drawn portraits in the game',
  intro: 'Everything here is the game itself. All faces are put together from the drawn parts, and what is worn or hurt is shown where a part is drawn for it. Not drawn, so not shown: a motorcycle helmet on a woman, a cap on a man, and scabs. A man’s bandaged head has the rag.',
  stills: STILLS,
  after: `<h2 id="worn">Hats, helmets, wounds and clothes</h2><p>Each new part alone and with short and long hair. Hair that would stand higher than a hat is taken away. Hair over the forehead hides stitches.</p>\n${since}\n<h2>Making a person</h2>\n${made}\n<h2>The same people as portraits and as pixels</h2><p>The first six also as they would be found.</p>\n${all}\n`,
});
