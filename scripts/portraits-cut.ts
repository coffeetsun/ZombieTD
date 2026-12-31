import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { cutHead, cutPart } from './portraits/cut.ts';
import type { Kind, Sex } from '../src/content/faces.ts';
import { readMaster, type Master } from './portraits/master.ts';
import { readPicture } from './portraits/raster.ts';
import { SEXES, writeHole, writeSheet } from './portraits/store.ts';

/**
 * Cuts the drawn portrait pictures into parts that stack. The pictures lie on the branch `portraits/full`; fetch them with
 *   git fetch origin portraits/full && mkdir -p out && git archive FETCH_HEAD art/portraits/raw | tar x -C out
 * Beside `f` and `m` it has `f-again` and `m-again` with face parts drawn once more, and `f-green` and `m-green` with long hair
 * drawn on a green vest, `f-worn` and `m-worn` with what is worn and with wounds, by name (`WORN` says which number each is),
 * and `f-again2` and `m-again2` with the last ones drawn again; each is taken in place of what was drawn before.
 * Then: `node scripts/portraits-cut.ts [folder of the pictures] [folder for the parts] [size] [names, as a pattern]`.
 */
const WORN: Readonly<Record<Sex, Readonly<Record<string, string>>>> = {
  f: {
    'wear-11': 'wear-cap', 'wear-12': 'wear-bike', 'wear-13': 'wear-hardhat', 'wear-14': 'wear-gasmask', 'wear-15': 'wear-sunglasses',
    'clothes-31': 'clothes-tee', 'clothes-32': 'clothes-vest', 'clothes-33': 'clothes-overall', 'clothes-34': 'clothes-hooded-raincoat', 'clothes-35': 'clothes-winter', 'clothes-36': 'clothes-guard', 'clothes-37': 'clothes-fire',
    'hurt-01': 'hurt-bite', 'hurt-02': 'hurt-stitches', 'hurt-03': 'hurt-rag', 'hurt-04': 'hurt-bandage',
  },
  m: {
    'wear-07': 'wear-motorcycle', 'wear-08': 'wear-bike', 'wear-09': 'wear-hardhat', 'wear-10': 'wear-gasmask', 'wear-11': 'wear-sunglasses',
    'clothes-13': 'clothes-tee', 'clothes-14': 'clothes-vest', 'clothes-15': 'clothes-overall', 'clothes-16': 'clothes-hooded-raincoat', 'clothes-17': 'clothes-winter', 'clothes-18': 'clothes-guard', 'clothes-19': 'clothes-fire', 'clothes-20': 'clothes-sweater',
    'hurt-01': 'hurt-bite', 'hurt-02': 'hurt-stitches', 'hurt-03': 'hurt-rag',
  },
};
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
  const names = [...readdirSync(`${from}/${sex}`).filter((file) => /^[a-z-]+-\d+\.png$/.test(file)).map((file) => file.slice(0, -4)), ...Object.keys(WORN[sex])]
    .filter((name) => new RegExp(only).test(`${sex}/${name}`)).filter((_, i) => i % of === mine);
  if (names.length === 0) return;
  const master = readMaster(sex, await readPicture(`${from}/${sex}/master.png`));
  let green: Master | undefined;
  if (mine === 0) await writeSheet(`${to}/${sex}/head`, cutHead(master).front, Number(size));
  for (const name of names) {
    const kind = name.replace(/-\d+$/, '') as Kind;
    const worn = WORN[sex][name];
    const folder = worn ? `${sex}-worn` : [`${sex}-again2`, `${sex}-green`, `${sex}-again`].find((other) => existsSync(`${from}/${other}/${name}.png`)) ?? sex;
    const raw = await readPicture(`${from}/${folder}/${worn ?? name}.png`);
    if (folder.endsWith('green')) green ??= readMaster(sex, await readPicture(`${from}/${folder}/master.png`));
    const { cut: { front, back, hole, torn }, shift } = cutPart(kind, `${sex}/${name}`, raw, folder.endsWith('green') && green ? green : master);
    let bytes = await writeSheet(`${to}/${sex}/${name}`, front, Number(size));
    if (back) bytes += await writeSheet(`${to}/${sex}/${name}.back`, back, Number(size));
    if (torn) bytes += await writeSheet(`${to}/${sex}/${name}.torn`, torn, Number(size));
    if (hole) bytes += await writeHole(`${to}/${sex}/${name}.hole`, hole, Number(size));
    console.log(`${folder}/${name}  moved ${shift.map((v) => v.toFixed(2)).join(' ')}  ${Math.round(bytes / 1024)} KB${back ? '  with hair behind' : ''}`);
  }
}
