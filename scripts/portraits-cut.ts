import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { cutHead, cutPart, readMaster, settle } from './portraits/cut.ts';
import type { Kind, Sex } from './portraits/face.ts';
import { readPicture } from './portraits/raster.ts';
import { SEXES, writeSheet } from './portraits/store.ts';

/**
 * Cuts the drawn portrait pictures into parts that stack. The pictures lie on the branch `portraits/full`; fetch them with
 *   git fetch origin portraits/full && mkdir -p out && git archive FETCH_HEAD art/portraits/raw/f art/portraits/raw/m | tar x -C out
 * then: `node scripts/portraits-cut.ts [folder of the pictures] [folder for the parts] [size] [names, as a pattern]`.
 */
const [from = 'out/art/portraits/raw', to = 'art/portraits/cut', size = '640', only = '', share] = process.argv.slice(2);

if (share === undefined) {
  const workers = Math.min(4, availableParallelism());
  const codes = await Promise.all(Array.from({ length: workers }, (_, n) => new Promise<number>((done) => {
    spawn(process.execPath, [fileURLToPath(import.meta.url), from, to, size, only, `${n}/${workers}`], { stdio: 'inherit' }).on('exit', (code) => done(code ?? 1));
  })));
  process.exitCode = Math.max(...codes);
} else {
  const [mine = 0, of = 1] = share.split('/').map(Number);
  for (const sex of SEXES) await cutAll(sex, mine, of);
}

async function cutAll(sex: Sex, mine: number, of: number): Promise<void> {
  const names = readdirSync(`${from}/${sex}`).filter((file) => /^[a-z]+-\d+\.png$/.test(file)).map((file) => file.slice(0, -4))
    .filter((name) => new RegExp(only).test(`${sex}/${name}`)).filter((_, i) => i % of === mine);
  if (names.length === 0) return;
  const master = readMaster(sex, await readPicture(`${from}/${sex}/master.png`));
  if (mine === 0) await writeSheet(`${to}/${sex}/head`, cutHead(master).front, Number(size));
  for (const name of names) {
    const kind = name.split('-')[0] as Kind;
    const { picture, shift } = settle(kind, await readPicture(`${from}/${sex}/${name}.png`), master);
    const { front, back } = cutPart(kind, `${sex}/${name}`, picture, master);
    let bytes = await writeSheet(`${to}/${sex}/${name}`, front, Number(size));
    if (back) bytes += await writeSheet(`${to}/${sex}/${name}.back`, back, Number(size));
    console.log(`${sex}/${name}  moved ${shift.map((v) => v.toFixed(2)).join(' ')}  ${Math.round(bytes / 1024)} KB${back ? '  with hair behind' : ''}`);
  }
}
