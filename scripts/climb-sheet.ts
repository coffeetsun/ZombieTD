import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { CLIMBS, drawClimbingSlots, drawSheet, OVER, paletteInks } from '../src/art/person/sheet.ts';
import { createRng } from '../src/core/rng.ts';
import { defaultLook, randomLook } from '../src/sim/person/look.ts';

/**
 * Somebody on a ladder on a sheet, for looking: `node scripts/climb-sheet.ts [out folder] [scale]`. Four people, each
 * from before, half before, the side, half behind and behind: how they stand, one hand over the other, and over a sill.
 */
const [folder = 'out', scaleText = '3'] = process.argv.slice(2);
const scale = Number(scaleText);
const [W, H] = [48, 72];
const looks = [defaultLook(), ...[1, 2, 3].map((n) => randomLook(createRng(n)))];
mkdirSync(folder, { recursive: true });
const png = new PNG({ width: W * scale * (CLIMBS + 2) * looks.length, height: H * scale * 5 });
for (let i = 0; i < png.data.length; i += 4) png.data.set([122, 126, 122, 255], i);
for (const [n, look] of looks.entries()) {
  const [stands, climbs, inks] = [drawSheet(look), drawClimbingSlots(look), paletteInks(look)];
  for (const [r, row] of [0, 3, 2, 4, 1].entries()) for (let col = 0; col <= OVER + 1; col++) {
    for (let y = 0; y < H * scale; y++) for (let x = 0; x < W * scale; x++) {
      const [px, py] = [Math.floor(x / scale), row * H + Math.floor(y / scale)];
      const to = ((r * H * scale + y) * png.width + (n * (CLIMBS + 2) + col) * W * scale + x) * 4;
      if (col === 0) {
        const at = (py * stands.width + px) * 4;
        if (stands.pixels[at + 3]) png.data.set(stands.pixels.slice(at, at + 4), to);
      } else {
        const slot = climbs.slots[py * climbs.width + (col - 1) * W + px] as number;
        if (slot > 0) png.data.set(inks.slice(slot * 4, slot * 4 + 4), to);
      }
    }
  }
}
writeFileSync(`${folder}/climb.png`, PNG.sync.write(png));
