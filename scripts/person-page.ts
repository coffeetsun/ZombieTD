import { readFileSync, writeFileSync } from 'node:fs';

/**
 * Makes `docs/look/person.html` from two folders of sheets that `node scripts/people-sheet.ts <folder> 4` made, one
 * with an older version of the game and one with this one: `node scripts/person-page.ts <before> <after>`.
 */
const [before = 'out/before', after = 'out/after'] = process.argv.slice(2);
const picture = (file: string, caption: string): string => `<figure><img alt="" src="data:image/png;base64,${readFileSync(file).toString('base64')}"><figcaption>${caption}</figcaption></figure>`;
writeFileSync(
  'docs/look/person.html',
  `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>The person, step 9</title>
<style>
  body { margin: 0 auto; padding: 24px 16px 64px; max-width: 1194px; background: #14161a; color: #d8d6cf; font: 16px/1.5 system-ui, sans-serif; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  p { margin: 0 0 24px; color: #9b9a94; }
  figure { margin: 0 0 32px; }
  img { display: block; width: 100%; border-radius: 4px; image-rendering: pixelated; }
  figcaption { margin-top: 8px; }
</style>
<h1>The person, before and after</h1>
<p>Twelve people as chance made them, the same twelve in both. Nobody in a save looks like anybody else than before.</p>
${[
  picture(`${before}/twelve.png`, 'Before: from in front, from the side, from behind.'),
  picture(`${after}/twelve.png`, 'After: from in front, half turned, from the side, half away, from behind.'),
  picture(`${after}/moving.png`, 'Walking and running, all five ways, six drawings each. To the left they are turned over.'),
  picture(`${after}/faces.png`, 'Five shapes of face and six colours of eyes, which 外貌 offers now.'),
].join('\n')}
</html>
`,
);
