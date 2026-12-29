import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { drawRidingSlots, paletteInks } from '../src/art/person/sheet.ts';
import { createRng } from '../src/core/rng.ts';
import { defaultLook, randomLook } from '../src/sim/person/look.ts';

/** Every drawing of three people on two wheels, without the wheels: `node scripts/riding-sheet.ts [out folder] [scale]`. Rows: from in front, half turned, from the side, half away, from behind. The last column has its feet on a board. */
const [folder = 'out', scaleText = '4'] = process.argv.slice(2);
const scale = Number(scaleText);
const rng = createRng(2026);
const looks = [defaultLook(), randomLook(rng), randomLook(rng)];
const sheets = looks.map((look) => ({ sheet: drawRidingSlots(look), inks: paletteInks(look) }));
const { width, height } = (sheets[0] as (typeof sheets)[number]).sheet;
const png = new PNG({ width: width * scale * sheets.length, height: height * scale });
for (let i = 0; i < png.data.length; i += 4) png.data.set([122, 126, 122, 255], i);
const order = [0, 3, 2, 4, 1];
sheets.forEach(({ sheet, inks }, n) => {
  for (let y = 0; y < png.height; y++) for (let x = 0; x < width * scale; x++) {
    const [sx, sy] = [Math.floor(x / scale), Math.floor(y / scale)];
    const slot = sheet.slots[((order[Math.floor(sy / 72)] as number) * 72 + (sy % 72)) * width + sx] as number;
    if (slot > 0) png.data.set(inks.subarray(slot * 4, slot * 4 + 4), (y * png.width + n * width * scale + x) * 4);
  }
});
mkdirSync(folder, { recursive: true });
writeFileSync(`${folder}/riding.png`, PNG.sync.write(png));
