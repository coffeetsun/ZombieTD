import type { DoorId } from '../../content/surfaces.ts';
import { doorIn, doorLamp, glass, panels, plinth, shutter, slabLine, windowIn } from './parts.ts';
import { type Ink, LIT, SIGN, TILE, type Tile } from './tile.ts';
import { plainWall, posters, shelves } from './walls.ts';

const STEEL: Ink = ['metal', 2];
const DARK: Ink = ['metal', 0];

const PICTURES: Record<DoorId, (t: Tile) => void> = {
  // One glass door between two panes with goods behind them.
  'front-glass-single': (t) => {
    panels('metal', 2, 96, 16)(t);
    t.rect(0, 0, TILE, 3, ['metal', 0]);
    t.rect(0, 24, TILE, 72, DARK);
    for (const x of [2, 66]) {
      glass(t, x, 27, 28, 62, 'dark');
      shelves(t, x + 1, 52, 26, 36, false);
      t.rect(x, 28, 28, 2, ['warmLight', 3], SIGN);
    }
    posters(t, 70, 34);
    t.rect(0, 89, TILE, 7, ['concrete', 1]);
    t.rect(0, 89, TILE, 1, ['concrete', 3]);
    doorIn(t, 34, 1, ['metal', 1], 'glazed');
  },
  // The way into a block of flats: a glass door with fixed glass at one side, and the bells at the other.
  'flats-slab-single': (t) => {
    plainWall(t, 'flats-slab');
    t.rect(12, 26, 56, 70, ['concrete', 1]);
    windowIn(t, { x: 14, y: 29, w: 18, h: 63, frame: STEEL, panes: 1, behind: 'dark' });
    doorIn(t, 34, 1, STEEL, 'glazed');
    bells(t, 74, 44);
    plinth(t, ['concrete', 1], 4);
  },
  'flats-tiled-single': (t) => {
    plainWall(t, 'flats-tiled');
    windowIn(t, { x: 12, y: 29, w: 19, h: 64, frame: ['wood', 1], panes: 1, behind: 'net' });
    doorIn(t, 34, 1, ['wood', 1], 'glazed');
    bells(t, 73, 42);
    plinth(t, ['brick', 1], 3);
    t.rect(10, 24, 76, 3, ['plaster', 0]);
    t.rect(10, 27, 76, 1, ['ink', 0]);
  },
  'flats-shophouse-single': (t) => {
    plainWall(t, 'flats-shophouse');
    doorIn(t, 34, 1, ['green', 0], 'panel');
    t.rect(28, 24, 41, 3, ['plaster', 3]);
    t.rect(28, 27, 41, 1, ['ink', 0]);
    windowIn(t, { x: 72, y: 36, w: 16, h: 28, frame: ['wood', 1], panes: 1, bar: 0.5, behind: 'dark', sill: ['plaster', 3] });
    plinth(t, ['tile', 1], 3);
  },
  'police-single': (t) => {
    plainWall(t, 'police');
    slabLine(t, ['blue', 1]);
    windowIn(t, { x: 10, y: 30, w: 20, h: 40, frame: DARK, panes: 1, behind: 'blind', cloth: ['concrete', 3], sill: ['concrete', 3] });
    doorIn(t, 34, 1, ['blue', 1], 'glazed');
    t.rect(74, 32, 14, 13, ['red', 1], SIGN);
    t.rect(79, 35, 4, 4, ['warmLight', 2], SIGN);
    plinth(t, ['concrete', 1], 3);
  },
  // These are cut out and set into whatever wall their building has.
  'door-single': (t) => {
    t.fill(DARK);
    doorIn(t, 34, 1, STEEL, 'glazed');
  },
  'door-double': (t) => {
    t.fill(DARK);
    doorIn(t, 19, 2, STEEL, 'glazed');
  },
  'door-back': (t) => {
    t.fill(DARK);
    doorIn(t, 34, 1, ['metal', 1], 'solid');
    // Bare steel: no glass, three hinges, a kick plate and rust along the foot.
    t.rect(36, 32, 25, 56, ['metal', 1]);
    t.rect(36, 82, 25, 8, ['metal', 2]);
    for (const y of [36, 58, 78]) t.rect(34, y, 2, 5, ['metal', 0]);
    t.rect(58, 61, 3, 9, ['metal', 3]);
    t.rect(58, 70, 3, 1, ['ink', 0]);
    t.wear(14, -1, [37, 34, 20, 46], 4);
    for (const x of [37, 44, 55]) t.rect(x, 88, 4, 2, ['brick', 1]);
  },
  // A shutter as wide and high as a lorry, between posts with stripes.
  'door-bay': (t) => {
    t.fill(['concrete', 1]);
    shutter(t, 5, 7, 86, 89, STEEL);
    for (const y of [36, 66]) t.rect(6, y, 84, 1, ['metal', 0]);
    t.rect(0, 0, TILE, 6, ['metal', 1]);
    t.rect(0, 6, TILE, 1, ['ink', 0]);
    for (const x of [1, 92]) for (let j = 40; j < TILE; j++) t.rect(x, j, 3, 1, [Math.floor(j / 6) % 2 === 0 ? 'yellow' : 'ink', Math.floor(j / 6) % 2 === 0 ? 1 : 0]);
  },
  // The way into a mall or a station: sheets of glass from post to post that slide, under a beam with a lamp and an eye that sees who comes.
  'door-slide-two': (t) => sliding(t, 2),
  'door-slide-three': (t) => sliding(t, 3),
};

function sliding(t: Tile, leaves: 2 | 3): void {
  t.fill(DARK);
  t.rect(0, 8, TILE, 10, ['metal', 2]);
  t.rect(0, 8, TILE, 1, ['metal', 3]);
  t.rect(0, 17, TILE, 1, ['ink', 0]);
  t.rect(24, 11, 48, 3, ['warmLight', 3], SIGN);
  t.rect(45, 15, 6, 2, ['ink', 0]);
  const wide = 90 / leaves;
  for (let n = 0; n < leaves; n++) {
    const x = 3 + n * wide;
    glass(t, x, 18, wide, 76, 'dark');
    // A thin frame, dots so that nobody walks into it, and what the light inside shows of the floor.
    t.frame(x, 18, wide, 76, ['metal', 1]);
    t.rect(x, 90, wide, 4, ['metal', 2]);
    t.rect(x, 90, wide, 1, ['metal', 3]);
    for (let i = x + 4; i < x + wide - 4; i += 6) t.rect(i, 54, 3, 3, ['paint', 3]);
  }
  t.rect(0, 18, 3, 78, ['metal', 2]);
  t.rect(93, 18, 3, 78, ['metal', 2]);
  t.rect(0, 94, TILE, 2, ['metal', 0]);
}

/** A board with a bell for each flat. */
function bells(t: Tile, x: number, y: number): void {
  t.rect(x, y, 12, 16, ['metal', 2]);
  t.frame(x, y, 12, 16, ['metal', 0]);
  for (let j = y + 3; j < y + 14; j += 4) t.rect(x + 2, j, 8, 2, ['metal', 0]);
}

export function drawDoor(t: Tile, id: DoorId): void {
  PICTURES[id](t);
  if (id !== 'door-back' && id !== 'door-bay' && !id.startsWith('door-slide')) doorLamp(t, id === 'door-double' ? 15 : 9);
}

/** A lane that goes down into the dark under a beam with stripes, a lamp in its ceiling, an arrow on its floor, and the arm that shuts it. */
export function drawRampGate(t: Tile): void {
  t.fill(['concrete', 2]);
  t.rect(4, 14, 88, 82, ['asphalt', 0]);
  // The ceiling and both walls run away to the deck, darker as they go.
  for (let k = 0; k < 24; k++) {
    const tone = k < 7 ? 1 : 0;
    t.frame(4 + k, 14 + Math.floor(k * 0.9), 88 - k * 2, 82 - Math.floor(k * 1.3), [k % 8 === 7 ? 'ink' : 'concrete', k % 8 === 7 ? 0 : tone]);
  }
  t.rect(28, 35, 40, 31, ['ink', 0]);
  t.rect(36, 39, 24, 3, ['warmLight', 2], LIT);
  // The floor, which is lighter where the street's light still reaches it.
  for (let j = 66; j < TILE; j++) t.rect(28 - Math.floor((j - 66) * 0.8), j, 40 + Math.floor((j - 66) * 1.6), 1, ['asphalt', j > 84 ? 2 : j > 74 ? 1 : 0]);
  for (let j = 0; j < 14; j++) t.rect(48 - Math.max(1, 7 - Math.floor(j / 2)) + 1, 78 + j, Math.max(1, 7 - Math.floor(j / 2)) * 2, 1, ['paint', 1]);
  t.rect(0, 0, TILE, 14, ['concrete', 3]);
  for (let x = 0; x < TILE; x += 12) for (let j = 0; j < 6; j++) t.rect(x + j, 8 + j, 6, 1, ['ink', 0]);
  t.rect(0, 7, TILE, 1, ['yellow', 1]);
  for (let x = 0; x < TILE; x += 12) for (let j = 0; j < 6; j++) t.rect(x + 6 + j, 8 + j, 6, 1, ['yellow', 1]);
  t.rect(0, 14, TILE, 1, ['ink', 0]);
  for (const x of [0, 92]) for (let j = 40; j < TILE; j++) t.rect(x, j, 4, 1, [Math.floor(j / 6) % 2 === 0 ? 'yellow' : 'ink', Math.floor(j / 6) % 2 === 0 ? 1 : 0]);
}
