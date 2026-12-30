import { mkdirSync } from 'node:fs';
import sharp, { type OverlayOptions } from 'sharp';
import { drawCell } from '../src/art/person/sheet.ts';
import type { Colour } from '../src/core/colour.ts';
import { WARDROBES } from '../src/content/wear.ts';
import { createRng } from '../src/core/rng.ts';
import { lookFor } from '../src/sim/person/crowd.ts';
import type { Face } from '../src/sim/person/face.ts';
import { faceFor, faceOfDead, faceOfSave, shownFace } from '../src/sim/person/faceLook.ts';
import { defaultLook, type Look } from '../src/sim/person/look.ts';
import { stack } from './portraits/store.ts';

/**
 * Forty people by chance as the game sees them, each as a portrait, as a pixel person, and as their face would be if they
 * were put down: `node scripts/portrait-sheet.ts [folder] [seed]`. Twenty seconds. The faces, their order of layers and
 * their colours are the game's own code; only the pictures are opened by another program than a browser.
 */
const GROUND: Colour = [78, 86, 94];
const SEED = 1;

export async function portraitOf(face: Face, high: number): Promise<Buffer> {
  const { data, size } = await stack('art/portraits/cut', face, GROUND);
  return sharp(data, { raw: { width: size, height: size, channels: 3 } }).extract({ left: Math.round(size * 0.05), top: 0, width: Math.round(size * 0.9), height: size }).resize({ height: high }).png().toBuffer();
}
export const pixelsOf = (look: Look, high: number): Promise<Buffer> =>
  sharp(Buffer.from(drawCell(look, 0, 0)), { raw: { width: 48, height: 72, channels: 4 } }).resize({ height: high, kernel: 'nearest' }).png().toBuffer();

export interface Somebody { look: Look; living: Face; dead: Face }
/** The one of so many, as the outbreak would have them. */
export function somebody(n: number, seed = SEED): Somebody {
  const who = { id: `sheet/${n}`, wardrobe: WARDROBES[n % WARDROBES.length] as (typeof WARDROBES)[number], old: n % 6 === 5 };
  const player = { look: defaultLook(), face: faceOfSave(defaultLook(), seed) };
  const { look } = lookFor(seed, who.id, who.wardrobe, { avoid: player.look, old: who.old });
  return { look, living: shownFace(faceFor(look, createRng(seed).fork('face', who.id), { old: who.old, avoid: player.face }), { look }), dead: faceOfDead(seed, who, player) };
}

if (process.argv[1]?.endsWith('portrait-sheet.ts')) {
  const [folder = 'out', seed = '1'] = process.argv.slice(2);
  const [W, H, ACROSS] = [400, 180, 5];
  const all: OverlayOptions[] = [];
  for (let n = 0; n < 40; n++) {
    const { look, living, dead } = somebody(n, Number(seed));
    const [left, top] = [(n % ACROSS) * W, Math.floor(n / ACROSS) * H];
    all.push({ input: await portraitOf(living, H - 4), left, top }, { input: await pixelsOf(look, 104), left: left + 160, top: top + 60 }, { input: await portraitOf(dead, H - 4), left: left + 232, top });
  }
  mkdirSync(folder, { recursive: true });
  await sharp({ create: { width: W * ACROSS, height: H * 8, channels: 3, background: '#14161a' } }).composite(all).png().toFile(`${folder}/portraits.png`);
  console.log(`${folder}/portraits.png`);
}
