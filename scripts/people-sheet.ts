import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { drawCell } from '../src/art/person/sheet.ts';
import { BOTTOMS, BUILDS, CARRIED, type Gender, HAIRS, MARKS, SHOES, TOPS } from '../src/content/looks.ts';
import { createRng } from '../src/core/rng.ts';
import { defaultLook, type Look, randomLook } from '../src/sim/person/look.ts';

/**
 * People on contact sheets, for looking: `node scripts/people-sheet.ts [out folder] [scale]`. Forty by chance (twenty
 * men, twenty women), every choice of every list, and one of each running and walking.
 */
const [folder = 'out', scaleText = '4'] = process.argv.slice(2);
const scale = Number(scaleText);
const [W, H] = [48, 72];
const GROUND = [122, 126, 122];

function sheet(name: string, rows: readonly (readonly [look: Look, row: number, col: number][])[]): void {
  const png = new PNG({ width: Math.max(...rows.map((r) => r.length)) * W * scale, height: rows.length * (H + 4) * scale });
  for (let i = 0; i < png.data.length; i += 4) png.data.set([...GROUND, 255], i);
  rows.forEach((list, r) =>
    list.forEach(([look, row, col], n) => {
      const cell = drawCell(look, row, col);
      for (let y = 0; y < H * scale; y++) {
        for (let x = 0; x < W * scale; x++) {
          const at = (Math.floor(y / scale) * W + Math.floor(x / scale)) * 4;
          if (cell[at + 3]) png.data.set(cell.slice(at, at + 4), ((r * (H + 4) * scale + y) * png.width + n * W * scale + x) * 4);
        }
      }
    }),
  );
  mkdirSync(folder, { recursive: true });
  writeFileSync(`${folder}/${name}.png`, PNG.sync.write(png));
}

const rng = createRng(2026);
const some = (gender: Gender): Look[] => {
  const found: Look[] = [];
  while (found.length < 20) {
    const look = randomLook(rng);
    if (look.gender === gender) found.push(look);
  }
  return found;
};
const [men, women] = [some('male'), some('female')];
const front = (looks: readonly Look[]): [Look, number, number][] => looks.map((look) => [look, 0, 0]);
sheet('people', [front(men.slice(0, 10)), front(men.slice(10)), front(women.slice(0, 10)), front(women.slice(10))]);

const of = (gender: Gender): Look => ({ ...defaultLook(), gender, ...(gender === 'female' ? { hair: 2 } : {}) });
const each = (list: { length: number }, more: (at: number) => Partial<Look>, base: Look): Look[] => Array.from({ length: list.length }, (_, at) => ({ ...base, ...more(at) }));
const ways = (looks: readonly Look[]): [Look, number, number][][] => [0, 1, 2].map((row) => looks.map((look) => [look, row, 0]));
for (const gender of ['male', 'female'] as const) sheet(`hair-${gender}`, ways(each(HAIRS[gender], (hair) => ({ hair }), of(gender))));
sheet('clothes', [
  ...ways(each(TOPS, (top) => ({ top }), of('male'))),
  ...ways([
    ...each(BOTTOMS, (bottom) => ({ bottom, top: 2 }), of('female')),
    ...each(SHOES, (shoes) => ({ shoes, bottom: 1 }), of('female')),
  ]),
]);
sheet('marks', ways([...each(MARKS, (at) => ({ marks: [at], hair: 3 }), of('male')), ...each(CARRIED, (at) => ({ carried: [at] }), of('female')), ...each(BUILDS.male, (build) => ({ build }), of('male')), ...each(BUILDS.female, (build) => ({ build }), of('female'))]));
sheet('moving', [of('male'), women[0] as Look].flatMap((look) => [0, 1, 2].map((row) => Array.from({ length: 12 }, (_, n): [Look, number, number] => [look, row, n + 2]))));
