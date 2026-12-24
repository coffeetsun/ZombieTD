import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { drawSheet } from '../src/art/person/sheet.ts';
import { drawTile, TILE } from '../src/art/surfaces/index.ts';
import { FRONTS, GROUNDS, INSIDES, STYLES, type SurfaceId, THINGS, WALL_PARTS } from '../src/content/surfaces.ts';
import { defaultLook } from '../src/sim/person/look.ts';

/**
 * Every tile on one picture, for looking: `node scripts/surface-sheet.ts [out folder] [scale]`. Wall styles stand in
 * rows, one column a part. Ground tiles are laid two by two, so that a seam would show. The person stands beside five.
 */
const [folder = 'out', scaleText = '2'] = process.argv.slice(2);
const scale = Number(scaleText);
const GAP = 6;

class Sheet {
  readonly png: PNG;
  constructor(w: number, h: number) {
    this.png = new PNG({ width: w * scale, height: h * scale });
    this.png.data.fill(255);
    for (let i = 0; i < this.png.data.length; i += 4) this.png.data.set([30, 30, 34], i);
  }
  put(rgba: Uint8ClampedArray, w: number, h: number, x: number, y: number, from = 0, stride = w): void {
    for (let j = 0; j < h * scale; j++) {
      for (let i = 0; i < w * scale; i++) {
        const at = (from + Math.floor(j / scale) * stride + Math.floor(i / scale)) * 4;
        if (rgba[at + 3] === 0) continue;
        this.png.data.set(rgba.slice(at, at + 4), ((y * scale + j) * this.png.width + x * scale + i) * 4);
      }
    }
  }
  save(name: string): void {
    writeFileSync(`${folder}/${name}.png`, PNG.sync.write(this.png));
  }
}

mkdirSync(folder, { recursive: true });
const STEP = TILE + GAP;
for (let half = 0; half < 3; half++) {
  const styles = STYLES.slice(half * 9, half * 9 + 9);
  const walls = new Sheet(WALL_PARTS.length * STEP, styles.length * STEP);
  styles.forEach((style, row) => WALL_PARTS.forEach((part, col) => walls.put(drawTile(`${style}-${part}`).rgba, TILE, TILE, col * STEP, row * STEP)));
  walls.save(`walls-${half + 1}`);
}
const flat = [...FRONTS.flatMap((f): SurfaceId[] => [`${f}-open`, `${f}-shut`]), ...GROUNDS];
const ground = new Sheet(7 * (TILE * 2 + GAP), Math.ceil(flat.length / 7) * (TILE * 2 + GAP));
flat.forEach((id, n) => {
  const { rgba } = drawTile(id);
  const [x, y] = [(n % 7) * (TILE * 2 + GAP), Math.floor(n / 7) * (TILE * 2 + GAP)];
  for (const [dx, dy] of [[0, 0], [TILE, 0], [0, TILE], [TILE, TILE]] as const) ground.put(rgba, TILE, TILE, x + dx, y + dy);
});
ground.save('ground');

const inside = new Sheet(6 * (TILE * 2 + GAP), Math.ceil(INSIDES.length / 6) * (TILE * 2 + GAP));
INSIDES.forEach((id, n) => {
  const { rgba } = drawTile(id);
  const [x, y] = [(n % 6) * (TILE * 2 + GAP), Math.floor(n / 6) * (TILE * 2 + GAP)];
  // Walls stand on their foot, so they repeat only to the side.
  for (const [dx, dy] of id.startsWith('wall') ? [[0, 0], [TILE, 0]] as const : [[0, 0], [TILE, 0], [0, TILE], [TILE, TILE]] as const) inside.put(rgba, TILE, TILE, x + dx, y + dy);
});
inside.save('inside');

const things = new Sheet(THINGS.length * STEP, TILE);
THINGS.forEach((id, n) => {
  const { rgba, glow } = drawTile(id);
  if (id === 'leaf' || id === 'needle' || id === 'cards') glow.forEach((v, i) => (rgba[i * 4 + 3] = v));
  things.put(rgba, TILE, TILE, n * STEP, 0);
});
things.save('things');

const beside = new Sheet(5 * TILE, TILE * 2);
(['front-awning-open', 'flats-tiled-door', 'house-siding-door', 'front-stall-shut', 'pencil-brick-door'] as const).forEach((id, n) => beside.put(drawTile(id).rgba, TILE, TILE, n * TILE, 0));
for (let n = 0; n < 5; n++) beside.put(drawTile('pavement-a').rgba, TILE, TILE, n * TILE, TILE);
const person = drawSheet(defaultLook());
// The person is 41 texels a metre and the walls 32.
const [pw, ph] = [Math.round((48 * 32 * 1.75) / 72), Math.round(32 * 1.75)];
const small = new Uint8ClampedArray(pw * ph * 4);
for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) small.set(person.pixels.slice((Math.floor((j * 72) / ph) * person.width + Math.floor((i * 48) / pw)) * 4).slice(0, 4), (j * pw + i) * 4);
for (let n = 0; n < 5; n++) beside.put(small, pw, ph, n * TILE + 62, TILE - ph + 14);
beside.save('beside');
