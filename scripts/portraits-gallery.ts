import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { createRng } from '../src/core/rng.ts';
import { WORN_PARTS } from '../src/content/faceJoins.ts';
import { byChance, COUNTS, DEAD_KINDS, EXTRA_KINDS, FACE_KINDS, LIVING_KINDS, nameOf, type DeadKind, type Kind, type LivingKind, type Sex } from '../src/content/faces.ts';
import { type Dead, type Face, makeDead, pickFace } from '../src/sim/person/face.ts';
import { ALIKE, POOR, type Poor } from './portraits/poor.ts';
import { stack } from './portraits/store.ts';

/**
 * Makes `docs/look/portraits.html`: random faces from a seed, some of them beside themselves dead, then every part on one plain
 * face, and the parts that did not come out. Run `scripts/portraits-cut.ts` first, then
 * `node scripts/portraits-gallery.ts [folder of the parts] [seed] [page] [folder of parts cut before]`.
 * The last is for long hair before and now, and that part is left out without it. The cut from before the green vest:
 *   mkdir -p out/before && git archive e37871e art/portraits/cut | tar x -C out/before --strip-components=3
 */
const [folder = 'art/portraits/cut', seedText = '1', page = 'docs/look/portraits.html', before = 'out/before'] = process.argv.slice(2);
const seed = Number(seedText);
const GROUND = [92, 100, 108] as const;
/** What the page shows of the square, in parts of its side: left, top, width, height. */
type View = readonly [number, number, number, number];
const WHOLE: View = [0.05, 0, 0.9, 1];
const NEAR: View = [0.36, 0.33, 0.28, 0.28];
const EYES: View = [0.31, 0.27, 0.38, 0.19];
const HEAD: View = [0.22, 0.06, 0.56, 0.66];
/** Down to the collar bones and out to the shoulders. */
const BUST: View = [0.06, 0.2, 0.68, 0.68];
const VIEWS: Readonly<Record<Kind, View>> = { eyes: EYES, brows: EYES, nose: NEAR, mouth: NEAR, hair: WHOLE, beard: [0.2, 0.1, 0.6, 0.7], clothes: WHOLE,
  wear: HEAD, ornament: [0.27, 0.36, 0.46, 0.5], makeup: [0.29, 0.26, 0.42, 0.38], mark: HEAD, hurt: HEAD,
  'dead-eyes': EYES, 'dead-mouth': [0.33, 0.38, 0.34, 0.28], 'dead-wound': BUST, 'dead-skin': HEAD,
};
const NAMES: Readonly<Record<Kind, string>> = { eyes: 'Eyes', brows: 'Eyebrows', nose: 'Nose', mouth: 'Mouth', hair: 'Hair', beard: 'Beard', clothes: 'Clothes',
  wear: 'Worn on the face', ornament: 'Ornaments', makeup: 'Make-up', mark: 'Marks', hurt: 'Wounds of the living',
  'dead-eyes': 'Eyes of the dead', 'dead-mouth': 'Mouth of the dead', 'dead-wound': 'Wounds of the dead', 'dead-skin': 'Skin of the dead',
};

const NONE = { wear: 0, ornament: 0, makeup: 0, mark: 0 };
/** The one face that parts are shown on. */
const PLAIN: Readonly<Record<Sex, Face>> = {
  f: { sex: 'f', parts: { eyes: 5, brows: 4, nose: 2, mouth: 4, hair: 10, beard: 0, clothes: 12, ...NONE }, tones: { skin: 2, hair: 2, eyes: 1, hat: 0 } },
  m: { sex: 'm', parts: { eyes: 7, brows: 3, nose: 1, mouth: 1, hair: 5, beard: 0, clothes: 3, ...NONE }, tones: { skin: 2, hair: 2, eyes: 1, hat: 0 } },
};

async function picture(face: Face, [left, top, width, height]: View, wide: number, from = folder): Promise<string> {
  const { data, size } = await stack(from, face, GROUND);
  const cut = { left: Math.round(left * size), top: Math.round(top * size), width: Math.round(width * size), height: Math.round(height * size) };
  const webp = await sharp(data, { raw: { width: size, height: size, channels: 3 } }).extract(cut).resize(wide).webp({ quality: 80 }).toBuffer();
  return `<img alt="" loading="lazy" width="${wide}" height="${Math.round((wide * height) / width)}" src="data:image/webp;base64,${webp.toString('base64')}">`;
}

const poor = new Set(POOR.filter(({ weak }) => !weak).map(({ sex, kind, n }) => nameOf(sex, kind, n)));
const two = (n: number): string => String(n).padStart(2, '0');

const who = (sex: Sex, i: number): { readonly name: string; readonly face: Face; readonly dead: Face } => {
  const rng = createRng(seed).fork('portraits', sex, i);
  const face = pickFace(sex, rng, poor);
  return { name: `${sex === 'f' ? 'Woman' : 'Man'} ${i}`, face, dead: makeDead(face, rng.fork('dead'), poor) };
};
const spans = (parts: readonly (readonly [Kind, readonly number[]])[]): string =>
  parts.filter(([, ns]) => ns.some((n) => n > 0)).map(([kind, ns]) => `<span>${NAMES[kind].toLowerCase()} <b>${ns.map(two).join(', ')}</b></span>`).join('');

async function people(sex: Sex, count: number): Promise<string> {
  const all: string[] = [];
  for (let i = 1; i <= count; i++) {
    const { name, face } = who(sex, i);
    all.push(`<figure>${await picture(face, WHOLE, 380)}<figcaption><strong>${name}</strong>${spans(LIVING_KINDS.map((kind) => [kind, [face.parts[kind]]]))}</figcaption></figure>`);
  }
  return `<div class="people">${all.join('\n')}</div>`;
}

/** People from above, each beside themselves dead. */
async function pairs(sex: Sex, count: number): Promise<string> {
  const all: string[] = [];
  for (let i = 1; i <= count; i++) {
    const { name, face, dead } = who(sex, i);
    const became = dead.dead as Dead;
    const parts = spans([['dead-eyes', [became.eyes]], ['dead-mouth', [became.mouth]], ['dead-skin', [became.skin]], ['dead-wound', became.wounds]]);
    all.push(`<figure class="pair"><div>${await picture(face, WHOLE, 300)}${await picture(dead, WHOLE, 300)}</div><figcaption><strong>${name}, and dead</strong>${parts}</figcaption></figure>`);
  }
  return `<div class="pairs">${all.join('\n')}</div>`;
}

/** The plain face with one part. Of the dead, the rest is as plain as the dead can be. */
function withPart(sex: Sex, kind: Kind, n: number): Face {
  const plain = PLAIN[sex];
  // Hair in a lighter brown than usual, so that its drawing can be judged.
  const tones = kind === 'hair' || kind === 'beard' ? { ...plain.tones, hair: 3 } : plain.tones;
  const isDead = (DEAD_KINDS as readonly Kind[]).includes(kind);
  if (kind === 'hurt') return { sex, parts: plain.parts, tones, hurts: [{ kind, n }] };
  // What is worn as a thing lies where the game puts it: a hat and a gas mask over the hair.
  const worn = kind === 'wear' ? Object.values(WORN_PARTS[sex]).find(({ head, mask }) => head === n || (mask === n && n > byChance(sex, kind))) : undefined;
  if (worn) return { sex, parts: plain.parts, tones: { ...tones, hat: worn.tone ?? tones.hat }, ...(worn.head === n ? { head: n } : { mask: n }) };
  if (!isDead) return { sex, parts: { ...plain.parts, [kind as LivingKind]: n }, tones };
  const dead: Dead = { eyes: 1, mouth: 3, skin: 0, wounds: [] };
  return { sex, parts: plain.parts, tones, dead: kind === 'dead-wound' ? { ...dead, wounds: [n] } : { ...dead, [(kind as DeadKind).slice(5)]: n } };
}

async function row(sex: Sex, kind: Kind): Promise<string> {
  const all: string[] = [];
  const wide = VIEWS[kind] === WHOLE || VIEWS[kind] === BUST ? 280 : 240;
  for (let n = 1; n <= COUNTS[sex][kind]; n++) {
    const bad = poor.has(nameOf(sex, kind, n));
    all.push(`<figure${bad ? ' class="bad"' : ''}>${await picture(withPart(sex, kind, n), VIEWS[kind], wide)}<figcaption>${two(n)}${bad ? ' (left out)' : ''}</figcaption></figure>`);
  }
  return `<h3>${sex === 'f' ? 'Women' : 'Men'}: ${NAMES[kind].toLowerCase()}, ${COUNTS[sex][kind]}</h3>\n<div class="parts">${all.join('\n')}</div>`;
}
async function rowsOf(kinds: readonly Kind[]): Promise<string> {
  const out: string[] = [];
  for (const sex of ['f', 'm'] as const) for (const kind of kinds) if (COUNTS[sex][kind] > 0) out.push(await row(sex, kind));
  return out.join('\n');
}

/** The long hair that was drawn again on a green vest. */
const LONG: readonly (readonly [Sex, number])[] = [...[4, 5, 11, 12, 13, 18, 23, 25, 29, 38].map((n) => ['f', n] as const), ['m', 4]];
async function longHair(): Promise<string> {
  if (!existsSync(`${before}/f/head.webp`)) return '<p>The older cut is not there to compare with.</p>';
  const all: string[] = [];
  for (const [sex, n] of LONG) {
    const face = withPart(sex, 'hair', n);
    all.push(`<figure class="pair"><div>${await picture(face, WHOLE, 280, before)}${await picture(face, WHOLE, 280)}</div><figcaption>${sex === 'f' ? 'Women' : 'Men'}, ${two(n)}</figcaption></figure>`);
  }
  return `<div class="pairs">${all.join('\n')}</div>`;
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
const became = [await pairs('f', 8), await pairs('m', 4)];
const [added, long, face] = [await rowsOf([...EXTRA_KINDS, 'hurt', ...DEAD_KINDS]), await longHair(), await rowsOf(FACE_KINDS)];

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
  .pairs { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 20px 16px; margin-bottom: 20px; }
  .pair div { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
  .pair figcaption { margin-top: 6px; font-size: 13px; line-height: 1.45; color: #9b9a94; }
  .pair strong { display: block; color: #d8d6cf; }
  .pair span { display: inline-block; margin-right: 8px; white-space: nowrap; }
  .pair b { color: #d8d6cf; }
  .parts { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; }
  .parts figcaption { text-align: center; font-size: 15px; }
  .bad img { outline: 3px solid #c8604c; }
  .bad figcaption { color: #d98a7a; }
  li { margin-bottom: 6px; max-width: 80ch; }
</style>
<h1>Drawn portraits, a trial</h1>
<p>Every face here is put together by code from cut parts, in colours the code chose. Say which faces work and which do not, by their numbers. A part can be named the same way: “woman, nose 08”.</p>
<p><a href="#women">60 women</a><a href="#men">30 men</a><a href="#dead">Living and dead</a><a href="#new">New parts</a><a href="#long">Long hair, before and now</a><a href="#parts">Every part of the face</a><a href="#out">Parts to drop or redraw</a></p>
<h2 id="women">60 women by chance</h2>
${women}
<h2 id="men">30 men by chance</h2>
${men}
<h2 id="dead">The same people, dead</h2>
<p>Each keeps their own brows, nose, hair and clothes. The dead’s eyes, mouth and skin come over them, and a wound or two.</p>
${became.join('\n')}
<h2 id="new">The new parts: worn things, marks, and what the dead have</h2>
<p>Each on one plain face. The ones framed in red are left out of the faces above.</p>
${added}
<h2 id="long">Long hair, before and now</h2>
<p>Left the first drawing, right the one on a green vest.</p>
${long}
<h2 id="parts">Every part of the face</h2>
<p>Look for parts that are too much alike, or that came out badly.</p>
${face}
<h2 id="out">Parts to drop or redraw</h2>
<h3>Not usable</h3>
<p>These are left out of the faces above.</p>
${list(POOR.filter(({ weak }) => !weak))}
<h3>Usable, but not clean</h3>
<p>These are in the faces above. A better drawing would help.</p>
${list(POOR.filter(({ weak }) => weak))}
<h3>Nearly the same</h3>
<p>These work, but two of a group look like one at this size.</p>
${alike}
`;
await writeFile(page, html);
console.log(`${page}: ${(html.length / 1e6).toFixed(1)} MB`);
