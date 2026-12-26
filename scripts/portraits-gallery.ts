import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { createRng } from '../src/core/rng.ts';
import { COUNTS, KINDS, nameOf, pickFace, type Face, type Kind, type Sex } from './portraits/face.ts';
import { ALIKE, POOR, type Poor } from './portraits/poor.ts';
import { stack } from './portraits/store.ts';

/**
 * Makes `docs/look/portraits.html`: random faces from a seed, then every part on one plain face, then the parts that did not
 * come out. Run `scripts/portraits-cut.ts` first, then `node scripts/portraits-gallery.ts [folder of the parts] [seed] [page]`.
 */
const [folder = 'art/portraits/cut', seedText = '1', page = 'docs/look/portraits.html'] = process.argv.slice(2);
const seed = Number(seedText);
const GROUND = [92, 100, 108] as const;
/** What the page shows of the square, in parts of its side: left, top, width, height. */
type View = readonly [number, number, number, number];
const WHOLE: View = [0.05, 0, 0.9, 1];
const NEAR: View = [0.36, 0.33, 0.28, 0.28];
const EYES: View = [0.31, 0.27, 0.38, 0.19];
const VIEWS: Readonly<Record<Kind, View>> = { eyes: EYES, brows: EYES, nose: NEAR, mouth: NEAR, hair: WHOLE, beard: [0.2, 0.1, 0.6, 0.7], clothes: WHOLE };
const NAMES: Readonly<Record<Kind, string>> = { eyes: 'Eyes', brows: 'Eyebrows', nose: 'Nose', mouth: 'Mouth', hair: 'Hair', beard: 'Beard', clothes: 'Clothes' };

/** The one face that parts are shown on. */
const PLAIN: Readonly<Record<Sex, Face>> = {
  f: { sex: 'f', parts: { eyes: 5, brows: 4, nose: 2, mouth: 4, hair: 10, beard: 0, clothes: 12 }, tones: { skin: 2, hair: 2, eyes: 1, hat: 0 } },
  m: { sex: 'm', parts: { eyes: 7, brows: 3, nose: 1, mouth: 1, hair: 5, beard: 0, clothes: 3 }, tones: { skin: 2, hair: 2, eyes: 1, hat: 0 } },
};

async function picture(face: Face, [left, top, width, height]: View, wide: number): Promise<string> {
  const { data, size } = await stack(folder, face, GROUND);
  const cut = { left: Math.round(left * size), top: Math.round(top * size), width: Math.round(width * size), height: Math.round(height * size) };
  const webp = await sharp(data, { raw: { width: size, height: size, channels: 3 } }).extract(cut).resize(wide).webp({ quality: 82 }).toBuffer();
  return `<img alt="" loading="lazy" width="${wide}" height="${Math.round((wide * height) / width)}" src="data:image/webp;base64,${webp.toString('base64')}">`;
}

const poor = new Set(POOR.filter(({ weak }) => !weak).map(({ sex, kind, n }) => nameOf(sex, kind, n)));
const two = (n: number): string => String(n).padStart(2, '0');

async function people(sex: Sex, count: number): Promise<string> {
  const all: string[] = [];
  for (let i = 1; i <= count; i++) {
    const face = pickFace(sex, createRng(seed).fork('portraits', sex, i), poor);
    const parts = KINDS.filter((kind) => face.parts[kind] > 0).map((kind) => `<span>${NAMES[kind].toLowerCase()} <b>${two(face.parts[kind])}</b></span>`).join('');
    all.push(`<figure>${await picture(face, WHOLE, 420)}<figcaption><strong>${sex === 'f' ? 'Woman' : 'Man'} ${i}</strong>${parts}</figcaption></figure>`);
  }
  return `<div class="people">${all.join('\n')}</div>`;
}

async function row(sex: Sex, kind: Kind): Promise<string> {
  const all: string[] = [];
  for (let n = 1; n <= COUNTS[sex][kind]; n++) {
    const plain = PLAIN[sex];
    // Hair in a lighter brown than usual, so that its drawing can be judged.
    const tones = kind === 'hair' || kind === 'beard' ? { ...plain.tones, hair: 3 } : plain.tones;
    const face: Face = { sex, parts: { ...plain.parts, [kind]: n }, tones };
    const bad = poor.has(nameOf(sex, kind, n));
    all.push(`<figure${bad ? ' class="bad"' : ''}>${await picture(face, VIEWS[kind], kind === 'hair' || kind === 'clothes' ? 340 : 300)}<figcaption>${two(n)}${bad ? ' (left out)' : ''}</figcaption></figure>`);
  }
  return `<h3>${sex === 'f' ? 'Women' : 'Men'}: ${NAMES[kind].toLowerCase()}, ${COUNTS[sex][kind]}</h3>\n<div class="parts">${all.join('\n')}</div>`;
}

/** One line for each reason, with all the parts it is true of. */
function list(all: readonly Poor[]): string {
  const lines = new Map<string, number[]>();
  for (const { sex, kind, n, why } of all) {
    const key = `${sex === 'f' ? 'Woman' : 'Man'}, ${NAMES[kind].toLowerCase()}|${why}`;
    lines.set(key, [...(lines.get(key) ?? []), n]);
  }
  return `<ul>${[...lines].map(([key, ns]) => { const [who, why] = key.split('|'); return `<li><b>${who} ${ns.map(two).join(', ')}</b>: ${why}</li>`; }).join('\n')}</ul>`;
}
const alike = `<ul>${ALIKE.map(({ sex, kind, groups }) => `<li><b>${sex === 'f' ? 'Women' : 'Men'}, ${NAMES[kind].toLowerCase()}</b>: ${groups.map((group) => group.map(two).join(' and ')).join('; ')}</li>`).join('\n')}</ul>`;

const [women, men] = [await people('f', 60), await people('m', 30)];
const rows: string[] = [];
for (const sex of ['f', 'm'] as const) for (const kind of KINDS) if (COUNTS[sex][kind] > 0) rows.push(await row(sex, kind));

const html = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Drawn portraits, a trial</title>
<style>
  body { margin: 0 auto; padding: 24px 16px 64px; max-width: 1194px; background: #14161a; color: #d8d6cf; font: 16px/1.5 system-ui, sans-serif; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 19px; margin: 40px 0 8px; }
  h3 { font-size: 16px; margin: 28px 0 8px; }
  p { margin: 0 0 16px; color: #9b9a94; max-width: 70ch; }
  a { color: #a9c1d9; margin-right: 16px; }
  figure { margin: 0; }
  img { display: block; width: 100%; height: auto; border-radius: 4px; }
  .people { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 20px 12px; }
  .people figcaption { margin-top: 6px; font-size: 13px; line-height: 1.45; color: #9b9a94; }
  .people strong { display: block; color: #d8d6cf; }
  .people span { display: inline-block; margin-right: 8px; white-space: nowrap; }
  .people b { color: #d8d6cf; }
  .parts { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; }
  .parts figcaption { text-align: center; font-size: 15px; }
  .bad img { outline: 3px solid #c8604c; }
  .bad figcaption { color: #d98a7a; }
  li { margin-bottom: 6px; max-width: 80ch; }
</style>
<h1>Drawn portraits, a trial</h1>
<p>Every face here is put together by code from cut parts, in colours the code chose. Say which faces work and which do not, by their numbers. A part can be named the same way: “woman, nose 08”.</p>
<p><a href="#women">60 women</a><a href="#men">30 men</a><a href="#parts">Every part</a><a href="#out">Parts to drop or redraw</a></p>
<h2 id="women">60 women by chance</h2>
${women}
<h2 id="men">30 men by chance</h2>
${men}
<h2 id="parts">Every part on one plain face</h2>
<p>Look for parts that are too much alike, or that came out badly. The ones framed in red are already left out of the faces above.</p>
${rows.join('\n')}
<h2 id="out">Parts to drop or redraw</h2>
<h3>Not usable</h3>
<p>These are left out of the faces above.</p>
${list(POOR.filter(({ weak }) => !weak))}
<h3>Usable, but not clean</h3>
<p>These are in the faces above. A better drawing would help.</p>
${list(POOR.filter(({ weak }) => weak))}
<h3>Nearly the same</h3>
<p>These work, but two of a group look like one at this size. The women’s noses differ least of all parts.</p>
${alike}
`;
await writeFile(page, html);
console.log(`${page}: ${(html.length / 1e6).toFixed(1)} MB`);
