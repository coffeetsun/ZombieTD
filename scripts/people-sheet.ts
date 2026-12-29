import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { drawFightSlots, FIGHT, FIGHT_COLUMNS, fightCell } from '../src/art/person/fight.ts';
import { drawHurts, type WoundMark } from '../src/art/person/hurt.ts';
import { drawCell, drawCrouchedSlots, drawSheet, drawSheetSlots, jointsOf, paletteInks } from '../src/art/person/sheet.ts';
import { type Joints, personOf } from '../src/art/person/slots.ts';
import { PLACES } from '../src/content/wounds.ts';
import { GEAR_LOOKS } from '../src/content/gear.ts';
import { BOTTOMS, BUILDS, CARRIED, EYE_COLOURS, FACE_SHAPES, type Gender, HAIRS, MARKS, SHOES, TOPS } from '../src/content/looks.ts';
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
const ways = (looks: readonly Look[]): [Look, number, number][][] => [0, 3, 2, 4, 1].map((row) => looks.map((look) => [look, row, 0]));
for (const gender of ['male', 'female'] as const) sheet(`hair-${gender}`, ways(each(HAIRS[gender], (hair) => ({ hair }), of(gender))));
sheet('clothes', [
  ...ways(each(TOPS, (top) => ({ top }), of('male'))),
  ...ways([
    ...each(BOTTOMS, (bottom) => ({ bottom, top: 2 }), of('female')),
    ...each(SHOES, (shoes) => ({ shoes, bottom: 1 }), of('female')),
  ]),
]);
sheet('marks', ways([...each(MARKS, (at) => ({ marks: [at], hair: 3 }), of('male')), ...each(CARRIED, (at) => ({ carried: [at] }), of('female')), ...each(BUILDS.male, (build) => ({ build }), of('male')), ...each(BUILDS.female, (build) => ({ build }), of('female'))]));
sheet('gear', [...ways([...GEAR_LOOKS.map((what): Look => ({ ...of('male'), top: 2, gear: [what] })), ...GEAR_LOOKS.map((what): Look => ({ ...of('female'), top: 4, gear: [what] })), { ...of('male'), gear: ['fullHelmet', 'workGloves', 'kneePads'] }]), ...[2, 3].map((row) => Array.from({ length: 12 }, (_, n): [Look, number, number] => [{ ...of('male'), gear: ['hardHat', 'workGloves', 'kneePads'] }, row, n + 2]))]);
sheet('bags', [...ways([...each(CARRIED, (at) => ({ carried: [at] }), of('male')), { ...of('female'), carried: [2, 1, 4] }]), ...each(CARRIED, (at) => ({ carried: [at] }), of('male')).flatMap((look) => [0, 2, 4].map((row) => Array.from({ length: 12 }, (_, n): [Look, number, number] => [look, row, n + 2])))]);
sheet('moving', [of('male'), women[0] as Look].flatMap((look) => [0, 3, 2, 4, 1].map((row) => Array.from({ length: 12 }, (_, n): [Look, number, number] => [look, row, n + 2]))));
sheet('faces', (['male', 'female'] as const).flatMap((gender) => ways([...each(FACE_SHAPES, (faceShape) => ({ faceShape }), of(gender)), ...each(EYE_COLOURS, (eyeColour) => ({ eyeColour }), of(gender))])));

// For the owner: six men and six women as chance made them, seen every way they can face.
const twelve = [...men.slice(0, 6), ...women.slice(0, 6)];
const order = ['down', 'near', 'side', 'far', 'up'];
const rows: string[] = drawSheet(defaultLook()).rows;
sheet('twelve', order.filter((way) => rows.includes(way)).map((way) => twelve.map((look) => [look, rows.indexOf(way), 0])));

// Blood and bandages at every place, on somebody who walks, runs, crouches and strikes: each has to go with its arm or leg.
const all = (bound: boolean): WoundMark[] => PLACES.map((place) => ({ place, bound }));
const hurt = new PNG({ width: 20 * FIGHT.w * 2, height: 5 * (FIGHT.h + 2) * 2 });
for (let i = 0; i < hurt.data.length; i += 4) hurt.data.set([...GROUND, 255], i);
const inks = paletteInks(of('male'));
const [standing, low, fights] = [drawSheetSlots(of('male')), drawCrouchedSlots(of('male')), drawFightSlots(of('male'), 'club', true)];
const poses: { on: typeof standing | typeof low | typeof fights; col: number; joints: (row: number) => Joints }[] = [
  ...[0, 2, 3, 5, 8, 9, 11].map((col) => ({ on: standing, col, joints: (row: number) => jointsOf(of('male'), row, col, 'stands') })),
  { on: low, col: 2, joints: (row: number) => jointsOf(of('male'), row, 2, 'crouches') },
  ...[0, 2].map((col) => ({ on: fights, col, joints: (row: number) => {
    const found: Joints = {};
    fightCell(personOf(of('male')), row, FIGHT_COLUMNS[col] as (typeof FIGHT_COLUMNS)[number], 'club', true, found);
    return found;
  } })),
];
const over = new Uint8Array(FIGHT.w * FIGHT.h * 4);
for (const [k, bound] of [false, true].entries()) for (const [n, { on, col, joints }] of poses.entries()) for (const [r, row] of [0, 3, 2, 4, 1].entries()) {
  drawHurts(over, all(bound), joints(row), { slots: on.slots, width: on.width, cell: on.cell, row, col }, false);
  const [left, top] = on.cell.w === FIGHT.w ? [0, 0] : [(FIGHT.w - W) / 2, FIGHT.h - H];
  for (let y = 0; y < FIGHT.h * 2; y++) for (let x = 0; x < FIGHT.w * 2; x++) {
    const [px, py] = [x >> 1, y >> 1];
    const [u, v] = [px - left, py - top];
    const slot = u >= 0 && v >= 0 && u < on.cell.w && v < on.cell.h ? (on.slots[(row * on.cell.h + v) * on.width + col * on.cell.w + u] as number) : 0;
    const from = (py * FIGHT.w + px) * 4;
    const ink = over[from + 3] ? over.subarray(from, from + 4) : slot > 0 ? inks.subarray(slot * 4, slot * 4 + 4) : null;
    if (ink) hurt.data.set(ink, ((r * (FIGHT.h + 2) * 2 + y) * hurt.width + (k * 10 + n) * FIGHT.w * 2 + x) * 4);
  }
}
writeFileSync(`${folder}/wounds.png`, PNG.sync.write(hurt));
