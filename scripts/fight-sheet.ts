import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import sharp from 'sharp';
import { FIGHT, FIGHT_COLUMNS, drawFight } from '../src/art/person/fight.ts';
import { drawSheet } from '../src/art/person/sheet.ts';
import { DRAWN } from '../src/art/things/drawn.ts';
import { THING_WORDS } from '../src/content/strings/things.ts';
import type { ThingId } from '../src/content/things.ts';
import { SHAPES, WEAPONS_BY_ID, type WeaponShape } from '../src/content/weapons.ts';
import { defaultLook } from '../src/sim/person/look.ts';

/**
 * A fight on sheets, for looking: `node scripts/fight-sheet.ts [out folder] [scale]`. `fight-weapons` has one thing of
 * every shape beside somebody who carries it and strikes with it, `fight-drawings` every drawing of a fight from every
 * side with a bat, `fight-hands` the same with bare hands, and `fight-pistol` and `fight-rifle` with guns. What is printed says what is where.
 */
const [folder = 'out', scaleText = '3'] = process.argv.slice(2);
const scale = Number(scaleText);
const GROUND = [122, 126, 122];
const PICTURE = 144;
mkdirSync(folder, { recursive: true });

const canvas = (width: number, height: number): PNG => {
  const png = new PNG({ width, height });
  for (let i = 0; i < png.data.length; i += 4) png.data.set([...GROUND, 255], i);
  return png;
};
/** One drawing of a sheet, put down so many times as large. */
function put(to: PNG, { pixels, width, cell }: { pixels: Uint8ClampedArray; width: number; cell: { w: number; h: number } }, row: number, col: number, left: number, top: number): void {
  for (let y = 0; y < cell.h * scale; y++) for (let x = 0; x < cell.w * scale; x++) {
    const at = ((row * cell.h + Math.floor(y / scale)) * width + col * cell.w + Math.floor(x / scale)) * 4;
    if (pixels[at + 3]) to.data.set(pixels.slice(at, at + 4), ((top + y) * to.width + left + x) * 4);
  }
}
const save = (name: string, png: PNG): void => writeFileSync(`${folder}/${name}.png`, PNG.sync.write(png));

// One of every shape: the thing itself, somebody who has it with them, and the moment in which it comes down.
const looks = defaultLook();
const shapes = SHAPES.filter((s) => s !== 'none');
const thingOf = (shape: WeaponShape): ThingId => Object.entries(WEAPONS_BY_ID).filter(([, w]) => w.shape === shape).sort(([, a], [, b]) => (a.rank === 'proper' ? 0 : 1) - (b.rank === 'proper' ? 0 : 1))[0]?.[0] as ThingId;
const [wide, high, across] = [PICTURE + (48 + FIGHT.w) * scale, FIGHT.h * scale, 3];
const weapons = canvas(wide * across, high * Math.ceil(shapes.length / across));
for (const [n, shape] of shapes.entries()) {
  const [left, top] = [(n % across) * wide, Math.floor(n / across) * high];
  const id = thingOf(shape);
  const drawn = DRAWN[id];
  if (drawn) {
    const picture = await sharp(`src/art/things/drawn/sheet-${drawn[0]}.webp`).extract({ left: drawn[1], top: drawn[2], width: 192, height: 192 }).resize(PICTURE, PICTURE).ensureAlpha().raw().toBuffer();
    for (let y = 0; y < PICTURE; y++) for (let x = 0; x < PICTURE; x++) {
      const [at, to] = [(y * PICTURE + x) * 4, ((top + high - PICTURE + y) * weapons.width + left + x) * 4];
      const a = (picture[at + 3] as number) / 255;
      for (let k = 0; k < 3; k++) weapons.data[to + k] = (picture[at + k] as number) * a + (GROUND[k] as number) * (1 - a);
    }
  }
  const carried = drawSheet(looks, false, shape);
  put(weapons, carried, 3, 0, left + PICTURE, top + high - carried.cell.h * scale);
  put(weapons, drawFight(looks, shape, WEAPONS_BY_ID[id]?.both), 2, FIGHT_COLUMNS.indexOf(shape === 'pistol' || shape === 'rifle' ? 'aims' : 'hits'), left + PICTURE + 40 * scale, top);
  console.log(`row ${Math.floor(n / across) + 1}, ${(n % across) + 1}: ${THING_WORDS[id][0]} ${id} (${shape})`);
}
save('fight-weapons', weapons);

for (const [name, shape] of [['drawings', 'club'], ['hands', 'none'], ['pistol', 'pistol'], ['rifle', 'rifle']] as const) {
  const sheet = drawFight(looks, shape, shape === 'club' || shape === 'rifle');
  const png = canvas(FIGHT.w * FIGHT_COLUMNS.length * scale, FIGHT.h * 5 * scale);
  for (const [r, row] of [0, 3, 2, 4, 1].entries()) for (let col = 0; col < FIGHT_COLUMNS.length; col++) put(png, sheet, row, col, col * FIGHT.w * scale, r * FIGHT.h * scale);
  save(`fight-${name}`, png);
}
console.log(`drawings from left to right: ${FIGHT_COLUMNS.join(', ')}`);
