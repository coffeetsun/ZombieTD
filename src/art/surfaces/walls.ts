import { type FrontId, HALL_GLASS, hasWideDoor, type StyleId, type WallPart } from '../../content/surfaces.ts';
import { balconyDoor, type Behind, boards, bricks, concrete, coolerBox, cornice, corrugated, doorIn, doorLamp, glass, type Paint, panels, pipe, plinth, render, shutter, slabLine, stone, tiling, washing, windowIn } from './parts.ts';
import { DIM, type Ink, LIT, SIGN, TILE, type Tile } from './tile.ts';

/** How to draw one style of wall. Every part begins with `wall`. */
interface Recipe {
  wall: Paint;
  /** One storey of windows, and one with something of its own going on. */
  upper: Paint;
  odd: Paint;
  /** Toward a yard or a gap: fewer and smaller windows. */
  side: Paint;
  ground: Paint;
  door: Paint;
  top: Ink;
}


const WHITE: Ink = ['paint', 1];
const DARK: Ink = ['metal', 0];
const STEEL: Ink = ['metal', 2];

const all = (...paints: Paint[]): Paint => (t) => paints.forEach((p) => p(t));

/** A small frosted window with a fan beside it. */
const bathroom = (wall: Ink, frame: Ink, sill: Ink): Paint => (t) => {
  windowIn(t, { x: 34, y: 30, w: 26, h: 24, frame, behind: 'frosted', panes: 2, sill, wall });
  t.rect(70, 32, 10, 10, ['metal', 2]);
  t.frame(70, 32, 10, 10, ['metal', 0]);
  for (let j = 34; j < 41; j += 2) t.rect(72, j, 6, 1, ['metal', 0]);
  t.stain(71, 43, 8, 18);
};

const twoWindows = (wall: Ink, frame: Ink, sill: Ink, a: Behind, b: Behind, cloth?: Ink): Paint => (t) => {
  for (const [x, behind] of [[8, a], [54, b]] as const) windowIn(t, { x, y: 28, w: 34, h: 42, frame, behind, sill, wall, panes: 2, ...(cloth ? { cloth } : {}) });
};

const RECIPES: Record<StyleId, Recipe> = {
  // Poured concrete with a balcony along every floor.
  'flats-slab': {
    wall: all(concrete(3), (t) => slabLine(t, ['concrete', 4])),
    upper: (t) => {
      balconyDoor(t, 6, 58, WHITE, 'curtain');
      coolerBox(t, 68, 68);
      t.rect(76, 32, 1, 36, ['metal', 3]);
    },
    odd: (t) => {
      balconyDoor(t, 6, 58, WHITE, 'dark');
      washing(t, 2, 36, 90);
    },
    side: bathroom(['concrete', 3], WHITE, ['concrete', 4]),
    ground: (t) => {
      windowIn(t, { x: 10, y: 30, w: 76, h: 34, frame: STEEL, panes: 4, behind: 'frosted', sill: ['concrete', 4], wall: ['concrete', 3] });
      plinth(t, ['concrete', 1]);
    },
    door: (t) => {
      t.rect(10, 26, 76, 70, ['concrete', 1]);
      doorIn(t, 19, 2, ['metal', 2], 'glazed');
      plinth(t, ['concrete', 1], 4);
      t.rect(30, 24, 36, 2, ['warmLight', 3], SIGN);
    },
    top: ['concrete', 4],
  },
  // Small glazed tiles, cream, with a window and a cooler to each room.
  'flats-tiled': {
    wall: all(tiling('plaster', 2, 8, 4, 0.05), (t) => slabLine(t, ['plaster', 1], 4)),
    upper: (t) => {
      windowIn(t, { x: 8, y: 28, w: 52, h: 42, frame: STEEL, behind: 'curtains', sill: ['plaster', 3], wall: ['plaster', 2] });
      coolerBox(t, 66, 48);
    },
    odd: (t) => {
      windowIn(t, { x: 8, y: 28, w: 52, h: 42, frame: STEEL, behind: 'blind', cloth: ['tile', 2], sill: ['plaster', 3], wall: ['plaster', 2] });
      for (let i = 10; i < 60; i += 6) t.rect(i, 50, 1, 20, ['metal', 1]);
      t.rect(8, 49, 52, 2, ['metal', 1]);
      // Pots on the ledge.
      for (const x of [14, 26, 44]) {
        t.rect(x, 64, 7, 5, ['brick', 3]);
        t.rect(x - 1, 58, 9, 6, ['leaf', 2]);
        t.wear(4, 1, [x - 1, 58, 9, 6], 2);
      }
    },
    side: bathroom(['plaster', 2], STEEL, ['plaster', 3]),
    ground: (t) => {
      windowIn(t, { x: 12, y: 30, w: 72, h: 40, frame: STEEL, panes: 3, behind: 'net', sill: ['plaster', 3], wall: ['plaster', 2] });
      plinth(t, ['brick', 1], 14);
    },
    door: (t) => {
      doorIn(t, 19, 2, ['wood', 1], 'glazed');
      plinth(t, ['brick', 1], 3);
      t.rect(10, 24, 76, 3, ['plaster', 0]);
      t.rect(10, 27, 76, 1, ['ink', 0]);
    },
    top: ['plaster', 3],
  },
  // Painted walls, tinted by the building, with plain hung windows.
  'flats-render': {
    wall: all(render('paint', 1), (t) => t.rect(0, 0, TILE, 2, ['paint', 0])),
    upper: twoWindows(['paint', 1], WHITE, ['paint', 2], 'curtain', 'dark'),
    odd: (t) => {
      twoWindows(['paint', 1], WHITE, ['paint', 2], 'net', 'blind', ['blue', 1])(t);
      coolerBox(t, 58, 74 - 3);
    },
    side: all(bathroom(['paint', 1], WHITE, ['paint', 2]), (t) => pipe(t, 12, ['paint', 1])),
    ground: all(twoWindows(['paint', 1], WHITE, ['paint', 2], 'blind', 'net'), (t) => plinth(t, ['concrete', 2], 12)),
    door: (t) => {
      doorIn(t, 34, 1, ['blue', 1], 'panel');
      t.rect(28, 24, 41, 3, ['paint', 0]);
      t.rect(28, 27, 41, 1, ['ink', 0]);
      t.rect(74, 38, 12, 16, ['metal', 2]);
      for (let j = 40; j < 53; j += 4) t.rect(76, j, 8, 2, ['metal', 0]);
      plinth(t, ['concrete', 2], 3);
    },
    top: ['paint', 1],
  },
  // An old shophouse: shutters of wood, a moulding over each window.
  'flats-shophouse': {
    wall: all(render('plaster', 2), (t) => {
      t.rect(0, 0, TILE, 5, ['plaster', 3]);
      t.rect(0, 5, TILE, 1, ['plaster', 1]);
      t.rect(0, 0, 4, TILE, ['plaster', 3]);
      t.rect(4, 0, 1, TILE, ['plaster', 1]);
    }),
    upper: shuttered('open'),
    odd: shuttered('shut'),
    side: bathroom(['plaster', 2], ['wood', 1], ['plaster', 3]),
    ground: (t) => {
      windowIn(t, { x: 18, y: 32, w: 66, h: 38, frame: ['wood', 1], panes: 4, behind: 'dark', sill: ['plaster', 3], wall: ['plaster', 2] });
      plinth(t, ['tile', 1], 18);
    },
    door: (t) => {
      doorIn(t, 19, 2, ['green', 0], 'panel');
      t.rect(17, 24, 62, 3, ['plaster', 3]);
      t.rect(17, 27, 62, 1, ['ink', 0]);
      plinth(t, ['tile', 1], 3);
    },
    top: ['plaster', 3],
  },
  // Boards, white windows with side shutters.
  'house-siding': {
    wall: boards('paint', 1),
    upper: (t) => cottage(t, 34, 'curtains', ['blue', 0]),
    odd: (t) => cottage(t, 34, 'blind', ['blue', 0]),
    side: (t) => windowIn(t, { x: 30, y: 30, w: 34, h: 38, frame: WHITE, panes: 1, bar: 0.5, behind: 'net', sill: ['paint', 2], wall: ['paint', 1] }),
    ground: (t) => {
      windowIn(t, { x: 14, y: 30, w: 68, h: 44, frame: ['paint', 2], panes: 3, behind: 'curtains', cloth: ['plaster', 2], sill: ['paint', 2], wall: ['paint', 1] });
      plinth(t, ['concrete', 2], 7);
    },
    door: (t) => {
      doorIn(t, 34, 1, ['red', 1], 'panel');
      lantern(t, 74, 38);
      plinth(t, ['concrete', 2], 3);
    },
    top: ['paint', 2],
  },
  'house-brick': {
    wall: bricks(),
    upper: (t) => {
      windowIn(t, { x: 24, y: 28, w: 48, h: 42, frame: WHITE, bar: 0.45, behind: 'curtains', cloth: ['tile', 2], sill: ['plaster', 2] });
      lintel(t, 20, 56);
    },
    odd: (t) => {
      windowIn(t, { x: 24, y: 28, w: 48, h: 42, frame: WHITE, bar: 0.45, behind: 'blind', sill: ['plaster', 2] });
      lintel(t, 20, 56);
      t.rect(26, 62, 44, 8, ['wood', 1]);
      t.rect(24, 56, 48, 7, ['leaf', 2]);
      t.wear(16, 1, [24, 56, 48, 7], 2);
      for (const x of [30, 41, 55, 66]) t.rect(x, 57, 2, 2, ['red', 1]);
    },
    side: (t) => {
      windowIn(t, { x: 34, y: 32, w: 28, h: 30, frame: WHITE, panes: 1, bar: 0.5, behind: 'frosted', sill: ['plaster', 2] });
      lintel(t, 31, 34);
    },
    ground: (t) => {
      windowIn(t, { x: 14, y: 30, w: 68, h: 42, frame: WHITE, panes: 3, bar: 0.3, behind: 'net', sill: ['plaster', 2] });
      lintel(t, 10, 76);
      plinth(t, ['brick', 0], 6);
    },
    door: (t) => {
      doorIn(t, 34, 1, ['green', 0], 'panel');
      lintel(t, 28, 42);
      lantern(t, 74, 40);
    },
    top: ['plaster', 2],
  },
  'house-render': {
    wall: render('plaster', 3),
    upper: (t) => {
      windowIn(t, { x: 18, y: 28, w: 60, h: 40, frame: ['wood', 1], behind: 'curtain', cloth: ['paint', 1], sill: ['wood', 2], wall: ['plaster', 3] });
    },
    odd: (t) => {
      shutter(t, 18, 26, 60, 44, ['metal', 2]);
      t.rect(16, 70, 64, 2, ['wood', 2]);
      t.rect(16, 72, 64, 1, ['ink', 0]);
    },
    side: bathroom(['plaster', 3], ['wood', 1], ['wood', 2]),
    ground: (t) => {
      windowIn(t, { x: 10, y: 28, w: 76, h: 62, frame: ['wood', 1], panes: 2, behind: 'curtains', cloth: ['paint', 1], wall: ['plaster', 3] });
      plinth(t, ['concrete', 2], 5);
    },
    door: (t) => {
      doorIn(t, 34, 1, ['wood', 2], 'solid');
      lantern(t, 69, 40);
      t.rect(76, 46, 10, 8, ['metal', 3]);
      t.rect(77, 48, 8, 1, ['ink', 0]);
      plinth(t, ['concrete', 2], 3);
    },
    top: ['wood', 1],
  },
  // A wall of glass.
  'office-glass': {
    wall: (t) => {
      t.fill(['glass', 1]);
      grid(t, false);
    },
    upper: (t) => grid(t, true),
    odd: (t) => {
      grid(t, true);
      for (let j = 28; j < 70; j++) t.rect(33, j, 29, 1, ['plaster', j % 3 === 0 ? 1 : 2], DIM);
    },
    side: (t) => grid(t, true),
    ground: (t) => {
      lobby(t, false);
      t.rect(0, 8, TILE, 16, ['glass', 1]);
    },
    door: (t) => {
      lobby(t, true);
      t.rect(0, 8, TILE, 16, ['glass', 1]);
    },
    top: ['metal', 1],
  },
  // Bands of window between bands of panel.
  'office-banded': {
    wall: panels('concrete', 3, 48, 16),
    upper: (t) => ribbonWindow(t, 'office'),
    odd: (t) => {
      ribbonWindow(t, 'office');
      for (let j = 30; j < 62; j++) t.rect(50, j, 44, 1, ['concrete', j % 3 === 0 ? 2 : 4], DIM);
    },
    side: (t) => {
      for (const x of [8, 54]) windowIn(t, { x, y: 30, w: 34, h: 32, frame: DARK, panes: 1, behind: 'dark', sill: ['concrete', 4], wall: ['concrete', 3] });
    },
    ground: all((t) => lobby(t, false), (t) => t.rect(0, 24, TILE, 2, ['concrete', 1])),
    door: all((t) => lobby(t, true), (t) => t.rect(0, 24, TILE, 2, ['concrete', 1])),
    top: ['concrete', 4],
  },
  'office-stone': {
    wall: stone('plaster', 2),
    upper: (t) => tall(t, 'office'),
    odd: (t) => tall(t, 'blind'),
    side: (t) => windowIn(t, { x: 32, y: 28, w: 32, h: 46, frame: DARK, panes: 1, bar: 0.35, behind: 'dark', sill: ['plaster', 3] }),
    ground: (t) => {
      t.rect(12, 26, 72, 60, ['metal', 0]);
      glass(t, 14, 28, 68, 56, 'office');
      for (const x of [36, 59]) t.rect(x, 28, 2, 56, DARK);
      plinth(t, ['concrete', 1], 10);
    },
    door: (t) => {
      t.rect(12, 24, 72, 72, ['concrete', 1]);
      doorIn(t, 19, 2, ['wood', 1], 'glazed');
      for (const x of [6, 86]) lantern(t, x, 40);
    },
    top: ['plaster', 3],
  },
  // Narrow blocks of small shops and bars, one above the other.
  'pencil-tiled': {
    wall: all(tiling('tile', 2, 8, 4, 0.05), (t) => slabLine(t, ['tile', 3], 4)),
    upper: (t) => {
      windowIn(t, { x: 6, y: 26, w: 84, h: 46, frame: STEEL, panes: 4, behind: 'dark', sill: ['tile', 3], wall: ['tile', 2] });
    },
    odd: (t) => {
      windowIn(t, { x: 6, y: 26, w: 84, h: 46, frame: STEEL, panes: 4, behind: 'blind', cloth: ['paint', 1], sill: ['tile', 3], wall: ['tile', 2] });
      posters(t, 10, 50);
    },
    side: all(bathroom(['tile', 2], STEEL, ['tile', 3]), (t) => pipe(t, 10)),
    ground: (t) => {
      windowIn(t, { x: 8, y: 26, w: 80, h: 58, frame: DARK, panes: 3, behind: 'dark', wall: ['tile', 2] });
      plinth(t, ['asphalt', 2], 8);
    },
    door: (t) => {
      stairway(t);
    },
    top: ['tile', 3],
  },
  'pencil-panel': {
    wall: panels('paint', 1, 48, 16),
    upper: (t) => {
      for (const x of [4, 52]) windowIn(t, { x, y: 26, w: 40, h: 48, frame: DARK, panes: 2, behind: x === 4 ? 'dark' : 'curtain', sill: ['paint', 2], wall: ['paint', 1] });
    },
    odd: (t) => {
      windowIn(t, { x: 4, y: 26, w: 40, h: 48, frame: DARK, panes: 2, behind: 'blind', sill: ['paint', 2], wall: ['paint', 1] });
      windowIn(t, { x: 52, y: 26, w: 40, h: 48, frame: DARK, panes: 2, behind: 'dark', sill: ['paint', 2], wall: ['paint', 1] });
      posters(t, 56, 44);
    },
    side: all(bathroom(['paint', 1], DARK, ['paint', 2]), (t) => coolerBox(t, 4, 66)),
    ground: (t) => {
      windowIn(t, { x: 6, y: 26, w: 84, h: 60, frame: DARK, panes: 2, behind: 'net', wall: ['paint', 1] });
      plinth(t, ['asphalt', 2], 7);
    },
    door: (t) => stairway(t),
    top: ['metal', 2],
  },
  'pencil-brick': {
    wall: bricks('brick', 1),
    upper: (t) => {
      for (const x of [8, 54]) {
        windowIn(t, { x, y: 28, w: 34, h: 46, frame: DARK, panes: 2, bar: 0.4, behind: x === 8 ? 'curtain' : 'dark', cloth: ['red', 1], sill: ['concrete', 3] });
        lintel(t, x - 2, 38, ['concrete', 3]);
      }
    },
    odd: (t) => {
      windowIn(t, { x: 8, y: 28, w: 34, h: 46, frame: DARK, panes: 2, bar: 0.4, behind: 'dark', sill: ['concrete', 3] });
      lintel(t, 6, 38, ['concrete', 3]);
      coolerBox(t, 60, 44);
      pipe(t, 90);
    },
    side: all(bathroom(['brick', 1], DARK, ['concrete', 3]), (t) => pipe(t, 14)),
    ground: (t) => {
      windowIn(t, { x: 8, y: 26, w: 80, h: 56, frame: ['wood', 1], panes: 4, bar: 0.25, behind: 'dark' });
      plinth(t, ['concrete', 1], 10);
    },
    door: (t) => stairway(t),
    top: ['concrete', 3],
  },
  // Large closed fronts, windows only here and there.
  'mall-panel': {
    wall: panels('paint', 1, 32, 16),
    upper: (t) => {
      t.rect(0, 40, TILE, 22, DARK);
      glass(t, 0, 42, TILE, 18, 'office');
      for (let x = 0; x < TILE; x += 32) t.rect(x, 42, 2, 18, DARK);
    },
    odd: (t) => {
      // A picture as large as the bay.
      t.rect(8, 28, 80, 60, ['metal', 0]);
      t.rect(10, 30, 76, 56, ['blue', 0], SIGN);
      t.rect(10, 62, 76, 24, ['red', 1], SIGN);
      for (let i = 0; i < 26; i++) t.rect(48 - i, 34 + i, i * 2, 1, ['warmLight', i < 12 ? 2 : 1], SIGN);
      t.rect(18, 70, 40, 4, ['paint', 2], SIGN);
      t.rect(18, 77, 24, 3, ['paint', 1], SIGN);
    },
    side: (t) => {
      windowIn(t, { x: 32, y: 34, w: 32, h: 20, frame: DARK, panes: 2, behind: 'frosted' });
      pipe(t, 80);
    },
    ground: (t) => display(t, false),
    door: (t) => display(t, true),
    top: ['metal', 1],
  },
  'mall-glass': {
    wall: (t) => {
      panels('metal', 2, 48, 16)(t);
      slabLine(t, ['metal', 3], 7);
    },
    upper: (t) => {
      t.rect(0, 24, TILE, 70, ['metal', 1]);
      for (const x of [0, 48]) glass(t, x + 2, 26, 45, 60, 'office');
      t.rect(0, 74, TILE, 2, ['metal', 2]);
    },
    odd: (t) => {
      t.rect(0, 24, TILE, 70, ['metal', 1]);
      glass(t, 2, 26, 45, 60, 'dark');
      t.rect(50, 26, 45, 60, ['warmLight', 1], SIGN);
      t.rect(56, 34, 33, 6, ['red', 0], SIGN);
      t.rect(56, 44, 22, 4, ['red', 0], SIGN);
      t.rect(62, 56, 20, 22, ['warmLight', 3], SIGN);
    },
    side: (t) => ribbonWindow(t, 'dark'),
    ground: (t) => display(t, false),
    door: (t) => display(t, true),
    top: ['metal', 3],
  },
  hospital: {
    wall: all(tiling('paint', 1, 16, 8, 0.02), (t) => t.rect(0, 82, TILE, 4, ['green', 1])),
    upper: twoWindows(['paint', 1], STEEL, ['paint', 2], 'blind', 'curtain', ['tile', 3]),
    odd: twoWindows(['paint', 1], STEEL, ['paint', 2], 'net', 'dark'),
    side: (t) => windowIn(t, { x: 32, y: 30, w: 32, h: 30, frame: STEEL, behind: 'frosted', sill: ['paint', 2], wall: ['paint', 1] }),
    ground: all((t) => lobby(t, false), (t) => plinth(t, ['green', 0], 6)),
    door: all((t) => lobby(t, true), (t) => {
      t.rect(40, 32, 16, 14, ['paint', 2], SIGN);
      t.rect(46, 34, 4, 10, ['green', 1], SIGN);
      t.rect(43, 37, 10, 4, ['green', 1], SIGN);
    }),
    top: ['green', 1],
  },
  school: {
    wall: render('plaster', 3),
    upper: (t) => {
      windowIn(t, { x: 2, y: 26, w: 92, h: 46, frame: STEEL, panes: 4, bar: 0.3, behind: 'curtains', cloth: ['plaster', 1], sill: ['plaster', 1], wall: ['plaster', 3] });
      t.rect(0, 78, TILE, 12, ['plaster', 1]);
      t.rect(0, 78, TILE, 1, ['plaster', 0]);
    },
    odd: (t) => {
      windowIn(t, { x: 2, y: 26, w: 92, h: 46, frame: STEEL, panes: 4, bar: 0.3, behind: 'dark', sill: ['plaster', 1], wall: ['plaster', 3] });
      // Paper shapes stuck to the glass.
      for (const [x, y, ink] of [[10, 46, 'red'], [32, 50, 'warmLight'], [56, 44, 'blue'], [78, 52, 'green']] as const) t.rect(x, y, 8, 8, [ink, 1], DIM);
      t.rect(0, 78, TILE, 12, ['plaster', 1]);
      t.rect(0, 78, TILE, 1, ['plaster', 0]);
    },
    side: all(bathroom(['plaster', 3], STEEL, ['plaster', 1]), (t) => pipe(t, 88, ['plaster', 1])),
    ground: (t) => {
      windowIn(t, { x: 2, y: 28, w: 92, h: 42, frame: STEEL, panes: 4, behind: 'net', sill: ['plaster', 1], wall: ['plaster', 3] });
      plinth(t, ['brick', 1], 16);
    },
    door: (t) => {
      t.rect(8, 24, 80, 72, ['brick', 1]);
      doorIn(t, 19, 2, ['metal', 2], 'glazed');
      t.rect(8, 24, 80, 1, ['ink', 0]);
    },
    top: ['brick', 2],
  },
  police: {
    wall: all(tiling('concrete', 4, 16, 8, 0.05), (t) => t.rect(0, 80, TILE, 5, ['blue', 1])),
    upper: twoWindows(['concrete', 4], DARK, ['concrete', 3], 'blind', 'dark', ['concrete', 3]),
    odd: twoWindows(['concrete', 4], DARK, ['concrete', 3], 'blind', 'blind', ['concrete', 3]),
    side: (t) => {
      windowIn(t, { x: 32, y: 30, w: 32, h: 26, frame: DARK, behind: 'frosted', sill: ['concrete', 3] });
      for (let x = 35; x < 63; x += 5) t.rect(x, 30, 1, 26, DARK);
    },
    ground: (t) => {
      // The wide door of a garage.
      shutter(t, 4, 24, 88, 72, ['red', 1]);
      for (let x = 12; x < 84; x += 20) t.rect(x, 44, 12, 7, ['glass', 2], DIM);
    },
    door: all((t) => lobby(t, true), (t) => t.rect(41, 32, 14, 13, ['red', 1], SIGN), (t) => t.rect(44, 34, 4, 4, ['warmLight', 2], SIGN)),
    top: ['blue', 1],
  },
  'industrial-sheet': {
    wall: corrugated('metal', 2),
    upper: (t) => {
      t.rect(0, 30, TILE, 18, ['metal', 1]);
      for (let x = 0; x < TILE; x += 24) glass(t, x + 1, 31, 22, 16, 'frosted');
    },
    odd: (t) => {
      t.rect(0, 30, TILE, 18, ['metal', 1]);
      for (let x = 0; x < TILE; x += 24) glass(t, x + 1, 31, 22, 16, x === 48 ? 'dark' : 'frosted');
      t.crack(54, 33, 1, 1, 12, ['glass', 4]);
      for (let x = 20; x < 30; x++) t.stain(x, 49, 1, 40);
    },
    side: (t) => {
      t.rect(30, 32, 36, 24, ['metal', 1]);
      for (let j = 33; j < 55; j += 4) {
        t.rect(31, j, 34, 2, ['metal', 3]);
        t.rect(31, j + 2, 34, 1, ['ink', 0]);
      }
    },
    ground: (t) => {
      shutter(t, 6, 24, 84, 72, ['metal', 2]);
      t.rect(4, 24, 2, 72, ['yellow', 1]);
      t.rect(90, 24, 2, 72, ['yellow', 1]);
      for (let j = 28; j < 96; j += 12) for (const x of [4, 90]) t.rect(x, j, 2, 6, ['ink', 0]);
    },
    door: (t) => {
      doorIn(t, 34, 1, ['blue', 1], 'solid');
      t.rect(42, 24, 12, 3, ['warmLight', 3], SIGN);
      plinth(t, ['concrete', 1], 5);
    },
    top: ['metal', 1],
  },
  'industrial-block': {
    wall: tiling('concrete', 3, 16, 8, 0.07),
    upper: (t) => {
      windowIn(t, { x: 8, y: 26, w: 80, h: 30, frame: ['metal', 1], panes: 5, bar: 0.5, behind: 'frosted', sill: ['concrete', 4] });
    },
    odd: (t) => {
      windowIn(t, { x: 8, y: 26, w: 80, h: 30, frame: ['metal', 1], panes: 5, bar: 0.5, behind: 'dark', sill: ['concrete', 4] });
      t.rect(26, 30, 14, 11, ['wood', 2]);
      t.rect(26, 34, 14, 1, ['wood', 1]);
    },
    side: (t) => windowIn(t, { x: 32, y: 28, w: 32, h: 18, frame: ['metal', 1], panes: 2, behind: 'frosted', sill: ['concrete', 4] }),
    ground: (t) => {
      shutter(t, 8, 26, 80, 70, ['green', 1]);
    },
    door: (t) => {
      doorIn(t, 34, 1, ['metal', 2], 'solid');
      plinth(t, ['concrete', 1], 6);
      t.rect(72, 34, 14, 10, ['yellow', 1]);
      t.frame(72, 34, 14, 10, ['ink', 0]);
      t.rect(75, 38, 8, 2, ['ink', 0]);
    },
    top: ['concrete', 4],
  },
  'hotel-tiled': {
    wall: tiling('brick', 3, 8, 4, 0.08),
    upper: (t) => {
      for (const x of [8, 54]) windowIn(t, { x, y: 26, w: 34, h: 48, frame: ['plaster', 3], panes: 1, behind: x === 8 ? 'curtains' : 'net', cloth: ['plaster', 3], sill: ['plaster', 3] });
    },
    odd: (t) => {
      for (const x of [8, 54]) windowIn(t, { x, y: 26, w: 34, h: 48, frame: ['plaster', 3], panes: 1, behind: x === 8 ? 'curtain' : 'curtains', cloth: ['brick', 2], sill: ['plaster', 3] });
    },
    side: (t) => windowIn(t, { x: 35, y: 30, w: 26, h: 34, frame: ['plaster', 3], panes: 1, behind: 'frosted', sill: ['plaster', 3] }),
    ground: all((t) => lobby(t, false, ['wood', 1]), (t) => plinth(t, ['brick', 0], 6)),
    door: all((t) => lobby(t, true, ['wood', 1]), (t) => t.rect(16, 24, 64, 2, ['warmLight', 3], SIGN)),
    top: ['plaster', 3],
  },
  'hotel-panel': {
    wall: panels('concrete', 4, 32, 16),
    upper: (t) => {
      windowIn(t, { x: 8, y: 26, w: 34, h: 58, frame: DARK, panes: 1, behind: 'curtains', cloth: ['plaster', 2], wall: ['concrete', 4] });
      windowIn(t, { x: 54, y: 26, w: 34, h: 58, frame: DARK, panes: 1, behind: 'dark', wall: ['concrete', 4] });
      t.rect(44, 0, 8, TILE, ['wood', 2]);
      t.rect(44, 0, 1, TILE, ['wood', 1]);
      t.rect(51, 0, 1, TILE, ['wood', 0]);
    },
    odd: (t) => {
      windowIn(t, { x: 8, y: 26, w: 34, h: 58, frame: DARK, panes: 1, behind: 'blind', cloth: ['paint', 1], wall: ['concrete', 4] });
      windowIn(t, { x: 54, y: 26, w: 34, h: 58, frame: DARK, panes: 1, behind: 'curtains', cloth: ['plaster', 2], wall: ['concrete', 4] });
      t.rect(44, 0, 8, TILE, ['wood', 2]);
      t.rect(44, 0, 1, TILE, ['wood', 1]);
      t.rect(51, 0, 1, TILE, ['wood', 0]);
    },
    side: (t) => windowIn(t, { x: 34, y: 26, w: 28, h: 58, frame: DARK, panes: 1, behind: 'net', wall: ['concrete', 4] }),
    ground: (t) => lobby(t, false, DARK),
    door: all((t) => lobby(t, true, DARK), (t) => t.rect(12, 24, 72, 2, ['warmLight', 3], SIGN)),
    top: ['wood', 1],
  },
  station: {
    wall: all(panels('metal', 3, 48, 16), (t) => t.rect(0, 84, TILE, 5, ['green', 1])),
    upper: (t) => {
      ribbonWindow(t, 'dark');
      t.rect(0, 84, TILE, 5, ['green', 1]);
    },
    odd: (t) => {
      ribbonWindow(t, 'net');
      t.rect(0, 84, TILE, 5, ['green', 1]);
      t.rect(36, 30, 24, 24, ['paint', 2], SIGN);
      for (let a = 0; a < 40; a++) t.dot(48 + Math.round(10 * Math.cos(a / 6.4)), 42 + Math.round(10 * Math.sin(a / 6.4)), ['ink', 0], SIGN);
      t.line(48, 42, 48, 35, ['ink', 0]);
      t.line(48, 42, 53, 44, ['ink', 0]);
    },
    side: (t) => {
      windowIn(t, { x: 16, y: 32, w: 64, h: 18, frame: DARK, panes: 3, behind: 'frosted' });
      t.rect(0, 84, TILE, 5, ['green', 1]);
    },
    ground: (t) => lobby(t, false, STEEL),
    door: (t) => {
      lobby(t, true, STEEL);
      t.rect(8, 26, 80, 13, ['green', 0], SIGN);
      t.rect(12, 29, 7, 7, ['paint', 2], SIGN);
      for (let x = 24; x < 78; x += 8) t.rect(x, 30, 5, 5, ['paint', 2], SIGN);
    },
    top: ['metal', 1],
  },
  'public-stone': {
    wall: all(stone('concrete', 4), (t) => {
      // A flat column at each side of the bay.
      t.rect(0, 0, 9, TILE, ['concrete', 4]);
      t.rect(9, 0, 1, TILE, ['concrete', 2]);
      t.rect(88, 0, 8, TILE, ['concrete', 4]);
      t.rect(87, 0, 1, TILE, ['concrete', 2]);
    }),
    upper: (t) => arched(t, 'dark'),
    odd: (t) => arched(t, 'curtains'),
    side: (t) => windowIn(t, { x: 34, y: 28, w: 28, h: 48, frame: ['wood', 1], panes: 2, bar: 0.4, behind: 'dark', sill: ['concrete', 3] }),
    ground: all((t) => arched(t, 'dark'), (t) => plinth(t, ['concrete', 2], 12)),
    door: (t) => {
      t.rect(14, 24, 68, 72, ['concrete', 2]);
      doorIn(t, 19, 2, ['wood', 1], 'panel');
      lantern(t, 3, 44);
    },
    top: ['concrete', 4],
  },
  'public-brick': {
    wall: bricks('brick', 2),
    upper: (t) => {
      windowIn(t, { x: 30, y: 26, w: 36, h: 62, frame: ['concrete', 3], panes: 2, bar: 0.3, behind: 'dark', sill: ['concrete', 4] });
      lintel(t, 26, 44, ['concrete', 4]);
    },
    odd: (t) => {
      windowIn(t, { x: 30, y: 26, w: 36, h: 62, frame: ['concrete', 3], panes: 2, bar: 0.3, behind: 'dark', sill: ['concrete', 4] });
      lintel(t, 26, 44, ['concrete', 4]);
      const ivy: Ink[] = [['leaf', 1], ['leaf', 2], ['leaf', 2], ['leaf', 3]];
      for (let n = 0; n < 150; n++) {
        const y = t.rng.int(26, 94);
        t.rect(70 + t.rng.int(0, Math.floor((y - 20) / 4)), y, 2, 2, ivy[n % 4] as Ink);
      }
    },
    side: (t) => {
      windowIn(t, { x: 38, y: 30, w: 20, h: 40, frame: ['concrete', 3], panes: 1, bar: 0.5, behind: 'frosted', sill: ['concrete', 4] });
      lintel(t, 35, 26, ['concrete', 4]);
    },
    ground: (t) => {
      windowIn(t, { x: 20, y: 28, w: 56, h: 48, frame: ['concrete', 3], panes: 3, bar: 0.3, behind: 'net', sill: ['concrete', 4] });
      lintel(t, 16, 64, ['concrete', 4]);
      plinth(t, ['concrete', 2], 10);
    },
    door: (t) => {
      t.rect(13, 24, 70, 72, ['concrete', 3]);
      t.frame(13, 24, 70, 72, ['concrete', 1]);
      doorIn(t, 19, 2, ['red', 1], 'panel');
      t.rect(13, 95, 70, 1, ['concrete', 1]);
    },
    top: ['concrete', 4],
  },
  // Open decks: a low wall, and the dark behind it with a lamp and the backs of cars.
  parking: {
    wall: concrete(2),
    upper: (t) => deckOf(t, false),
    odd: (t) => deckOf(t, true),
    side: (t) => {
      for (let x = 6; x < 92; x += 9) {
        t.rect(x, 26, 5, 50, ['ink', 0]);
        t.rect(x + 5, 26, 1, 50, ['concrete', 3]);
      }
    },
    ground: (t) => {
      deckOf(t, true);
      plinth(t, ['concrete', 1], 6);
    },
    door: (t) => {
      doorIn(t, 34, 1, ['metal', 2], 'solid');
      t.rect(42, 24, 12, 3, ['warmLight', 3], SIGN);
      // Stripes on the wall beside it, as at every way in for cars.
      for (const from of [4, 72]) for (let x = 0; x < 20; x++) for (let j = 0; j < 8; j++) t.dot(from + x, 60 + j, [(x + j) % 8 < 4 ? 'yellow' : 'ink', (x + j) % 8 < 4 ? 1 : 0]);
      plinth(t, ['concrete', 1], 3);
    },
    top: ['concrete', 3],
  },
  misc: {
    wall: boards('wood', 1, 8),
    upper: (t) => windowIn(t, { x: 30, y: 30, w: 36, h: 28, frame: ['wood', 0], panes: 2, bar: 0.5, behind: 'dark', sill: ['wood', 2] }),
    odd: (t) => {
      windowIn(t, { x: 30, y: 30, w: 36, h: 28, frame: ['wood', 0], panes: 2, bar: 0.5, behind: 'frosted', sill: ['wood', 2] });
      t.rect(70, 50, 14, 20, ['paint', 1]);
      t.rect(72, 54, 10, 1, ['ink', 0]);
      t.rect(72, 58, 8, 1, ['ink', 0]);
    },
    side: (t) => windowIn(t, { x: 38, y: 32, w: 20, h: 16, frame: ['wood', 0], panes: 1, behind: 'frosted', sill: ['wood', 2] }),
    ground: (t) => {
      windowIn(t, { x: 30, y: 32, w: 36, h: 28, frame: ['wood', 0], panes: 2, bar: 0.5, behind: 'dark', sill: ['wood', 2] });
      plinth(t, ['concrete', 2], 6);
    },
    door: (t) => {
      doorIn(t, 34, 1, ['wood', 2], 'panel');
      plinth(t, ['concrete', 2], 3);
    },
    top: ['wood', 0],
  },
};

function shuttered(how: 'open' | 'shut'): Paint {
  return (t) => {
    if (how === 'open') windowIn(t, { x: 34, y: 28, w: 34, h: 52, frame: ['wood', 1], panes: 2, bar: 0.3, behind: 'dark', sill: ['plaster', 3], wall: ['plaster', 2] });
    for (const x of how === 'open' ? [17, 68] : [34, 51]) {
      t.rect(x, 28, 17, 52, ['green', 0]);
      for (let j = 31; j < 78; j += 3) t.rect(x + 2, j, 13, 2, ['green', j % 6 === 1 ? 1 : 1]);
      for (let j = 33; j < 78; j += 3) t.rect(x + 2, j, 13, 1, ['green', 0]);
      t.rect(x + 16, 28, 1, 52, ['ink', 0]);
    }
    if (how === 'shut') t.rect(32, 80, 38, 2, ['plaster', 3]);
    t.rect(14, 24, 74, 3, ['plaster', 3]);
    t.rect(14, 27, 74, 1, ['ink', 0]);
  };
}

/** A house's window with a painted shutter on each side. */
function cottage(t: Tile, w: number, behind: Behind, paint: Ink): void {
  const x = 48 - w / 2;
  windowIn(t, { x, y: 28, w, h: 42, frame: ['paint', 2], panes: 1, bar: 0.5, behind, cloth: ['plaster', 2], sill: ['paint', 2], wall: ['paint', 1] });
  for (const sx of [x - 13, x + w + 1]) {
    t.rect(sx, 27, 12, 44, paint);
    for (let j = 30; j < 69; j += 3) t.rect(sx + 2, j, 8, 1, [paint[0], paint[1] + 1]);
    t.rect(sx + 11, 27, 1, 44, ['ink', 0]);
    t.rect(sx, 71, 12, 1, ['ink', 0]);
  }
}

/** The stone over an opening. */
function lintel(t: Tile, x: number, w: number, ink: Ink = ['plaster', 2]): void {
  t.rect(x, 24, w, 3, ink);
  t.rect(x, 24, w, 1, [ink[0], ink[1] + 1]);
  t.rect(x, 27, w, 1, ['ink', 0]);
}

function lantern(t: Tile, x: number, y: number): void {
  t.rect(x, y, 6, 1, ['ink', 0]);
  t.rect(x, y + 1, 6, 7, ['warmLight', 2], SIGN);
  t.frame(x, y + 1, 6, 8, ['metal', 0]);
  t.rect(x + 2, y - 3, 2, 3, ['metal', 0]);
}

/** Glass from edge to edge, held by thin upright bars. */
function grid(t: Tile, clear: boolean): void {
  if (clear) glass(t, 0, 24, TILE, 56, 'office');
  // A darker strip hides the edge of each floor.
  t.rect(0, 0, TILE, 8, ['glass', 0]);
  t.rect(0, 0, TILE, 1, ['metal', 1]);
  if (!clear) t.wear(20, 1, [0, 24, TILE, 70], 9);
  t.rect(0, 24, TILE, 1, ['metal', 1]);
  t.rect(0, 72, TILE, 1, ['metal', 1]);
  for (let x = 0; x < TILE; x += 32) {
    t.rect(x, 0, 1, TILE, ['metal', 2]);
    t.rect(x + 1, 0, 1, TILE, ['ink', 0]);
  }
}

function ribbonWindow(t: Tile, behind: Behind): void {
  t.rect(0, 26, TILE, 38, DARK);
  glass(t, 0, 28, TILE, 34, behind);
  for (let x = 0; x < TILE; x += 24) {
    t.rect(x, 28, 2, 34, DARK);
    t.rect(x + 2, 28, 1, 34, ['glass', 0]);
  }
  t.rect(0, 64, TILE, 1, ['ink', 0]);
  t.stain(0, 65, 6, 16);
  t.stain(46, 65, 5, 14);
}

function tall(t: Tile, behind: Behind): void {
  for (const x of [8, 54]) windowIn(t, { x, y: 26, w: 34, h: 56, frame: DARK, panes: 1, bar: 0.3, behind, cloth: ['concrete', 3], sill: ['plaster', 3] });
}

function arched(t: Tile, behind: Behind): void {
  windowIn(t, { x: 28, y: 28, w: 40, h: 54, frame: ['wood', 1], panes: 2, bar: 0.3, behind, cloth: ['red', 1], sill: ['concrete', 4] });
  // The corners are filled in, a step at a time, into an arch.
  for (const [w, h] of [[10, 2], [6, 5], [3, 9], [1, 13]] as const) {
    t.rect(28, 28, w, h, ['concrete', 3]);
    t.rect(68 - w, 28, w, h, ['concrete', 3]);
  }
  t.rect(24, 24, 48, 4, ['concrete', 4]);
  t.rect(43, 24, 10, 7, ['concrete', 3]);
}

/** The ground floor of something large: glass, and doors that slide. */
export function lobby(t: Tile, doors: boolean, frame: Ink = DARK): void {
  t.rect(0, 24, TILE, 72, frame);
  if (!doors) {
    for (const x of [0, 48]) {
      glass(t, x + 2, 27, 44, 62, x === 0 ? 'office' : 'dark');
      // A plant behind the glass.
      if (x !== 0) continue;
      t.rect(x + 9, 78, 9, 10, ['plaster', 1], DIM);
      for (const [lx, ly] of [[7, 66], [12, 60], [17, 67], [10, 71]] as const) t.rect(x + lx, ly, 6, 9, ['leaf', 1], DIM);
    }
    t.rect(0, 89, TILE, 7, ['concrete', 1]);
    t.rect(0, 89, TILE, 1, ['concrete', 3]);
    return;
  }
  glass(t, 2, 27, 15, 62, 'dark');
  glass(t, 79, 27, 15, 62, 'dark');
  for (const x of [19, 49]) {
    glass(t, x + 1, 30, 27, 64, 'dark');
    t.rect(x, 30, 1, 66, ['metal', 3]);
    t.rect(x + 28, 30, 1, 66, ['metal', 3]);
    // Tape at eye height, so that nobody walks into it.
    for (let i = 3; i < 26; i += 6) t.rect(x + i, 52, 3, 2, ['paint', 2]);
  }
  t.rect(18, 26, 60, 4, ['metal', 3]);
  t.rect(45, 27, 6, 2, ['ink', 0]);
  t.rect(0, 94, TILE, 2, ['concrete', 3]);
}

/** A shop's window on the ground floor of a mall. */
function display(t: Tile, doors: boolean): void {
  lobby(t, doors);
  if (doors) return;
  t.rect(2, 60, 92, 29, ['glass', 0], DIM);
  for (const [x, ink] of [[12, 'red'], [32, 'paint'], [58, 'blue'], [78, 'plaster']] as const) {
    // Somebody made of wood, in this year's coat.
    t.rect(x + 2, 44, 5, 6, ['plaster', 3], DIM);
    t.rect(x, 51, 9, 18, [ink, 1], DIM);
    t.rect(x + 1, 69, 3, 19, ['asphalt', 1], DIM);
    t.rect(x + 5, 69, 3, 19, ['asphalt', 1], DIM);
  }
  t.rect(47, 27, 2, 62, DARK);
  t.rect(2, 28, 92, 2, ['warmLight', 3], SIGN);
}

/** Bills stuck in a window. */
export function posters(t: Tile, x: number, y: number): void {
  for (const [dx, w, h, ink] of [[0, 14, 18, 'red'], [18, 12, 16, 'warmLight'], [34, 15, 18, 'blue']] as const) {
    if (x + dx + w > 90) break;
    t.rect(x + dx, y, w, h, [ink, 1], DIM);
    t.rect(x + dx + 2, y + 3, w - 4, 2, ['paint', 2], DIM);
    t.rect(x + dx + 2, y + 8, w - 6, 1, ['paint', 1], DIM);
    t.rect(x + dx + 2, y + 11, w - 5, 1, ['paint', 1], DIM);
  }
}

/** The way up to the shops above: steps in the dark, a lamp, letter boxes, and a board of names. */
function stairway(t: Tile): void {
  t.rect(34, 28, 29, 68, ['ink', 0]);
  for (let n = 0; n < 7; n++) {
    t.rect(34, 90 - n * 7, 29, 5, ['asphalt', Math.max(0, 3 - Math.floor(n / 2))]);
    t.rect(34, 90 - n * 7, 29, 1, ['asphalt', Math.max(1, 4 - Math.floor(n / 2))]);
  }
  t.rect(41, 30, 15, 2, ['warmLight', 3], SIGN);
  for (const x of [31, 63]) t.rect(x, 25, 3, 71, ['metal', 1]);
  t.rect(31, 25, 35, 3, ['metal', 1]);
  t.rect(31, 25, 35, 1, ['metal', 2]);
  t.rect(31, 95, 35, 1, ['concrete', 3]);
  t.rect(72, 32, 16, 40, ['metal', 0]);
  for (const [n, ink] of [[0, 'red'], [1, 'paint'], [2, 'blue'], [3, 'warmLight'], [4, 'green']] as const) t.rect(73, 33 + n * 8, 14, 7, [ink, 1], SIGN);
  t.rect(9, 48, 14, 20, ['metal', 3]);
  for (let j = 50; j < 67; j += 5) t.rect(10, j, 12, 1, ['ink', 0]);
}

function deckOf(t: Tile, cars: boolean): void {
  t.rect(0, 24, TILE, 40, ['ink', 0]);
  t.rect(0, 24, TILE, 5, ['asphalt', 0]);
  t.rect(36, 27, 26, 2, ['warmLight', 3], SIGN);
  t.rect(28, 29, 42, 12, ['asphalt', 1], DIM);
  if (cars) {
    for (const [x, ink] of [[10, 'metal'], [56, 'red']] as const) {
      t.rect(x + 5, 47, 20, 8, ['glass', 1]);
      t.rect(x, 54, 30, 10, [ink, 1]);
      t.rect(x, 54, 30, 1, [ink, 2]);
      t.rect(x + 1, 57, 4, 3, ['red', 1]);
      t.rect(x + 25, 57, 4, 3, ['red', 1]);
    }
  }
  t.rect(0, 0, 8, TILE, ['concrete', 3]);
  t.rect(8, 0, 1, TILE, ['concrete', 1]);
  t.rect(0, 64, TILE, 24, ['concrete', 3]);
  t.rect(0, 64, TILE, 1, ['concrete', 4]);
  t.stain(20, 66, 8, 22);
  t.stain(66, 66, 5, 18);
  t.rect(0, 88, TILE, 1, ['ink', 0]);
}

/** Only the plain wall of a style, for whoever draws something else on it. */
export const plainWall = (t: Tile, style: StyleId): void => RECIPES[style].wall(t);

export function drawWall(t: Tile, style: StyleId, part: WallPart): void {
  const r = RECIPES[style];
  r.wall(t);
  if (part === 'blank') {
    t.stain(20, 26, 6, 40);
    t.stain(70, 26, 4, 30);
    return;
  }
  if (part === 'top') {
    r.upper(t);
    cornice(t, r.top);
    return;
  }
  r[part](t);
  if (part === 'door') doorLamp(t, hasWideDoor(style) ? 15 : 9);
}

const FASCIA: Record<FrontId, Ink> = { 'front-glass': ['metal', 1], 'front-shutter': ['blue', 1], 'front-awning': ['green', 0], 'front-stall': ['wood', 1] };

/** What a shop shows to the street. The board with its name is hung above. */
export function drawFront(t: Tile, front: FrontId, open: boolean): void {
  const ink = FASCIA[front];
  panels(ink[0], ink[1] + 1, 96, 16)(t);
  t.rect(0, 0, TILE, 3, [ink[0], ink[1] - 1]);
  t.rect(0, 24, TILE, 1, ['ink', 0]);
  if (front === 'front-glass') {
    lobby(t, !open, ['metal', 0]);
    if (open) {
      shelves(t, 4, 50, 88, 38, false);
      t.rect(47, 27, 2, 62, ['metal', 0]);
      t.rect(2, 28, 92, 2, ['warmLight', 3], SIGN);
      posters(t, 52, 34);
    }
  }
  if (front === 'front-shutter') {
    shutter(t, 4, 24, 88, 72, ['metal', 2]);
    t.rect(0, 24, 4, 72, ink);
    t.rect(92, 24, 4, 72, ink);
    if (open) {
      // Half way up, with the light on inside.
      t.rect(4, 50, 88, 46, ['ink', 0]);
      t.rect(6, 52, 84, 2, ['warmLight', 3], SIGN);
      shelves(t, 6, 56, 84, 38, false);
      t.rect(4, 48, 88, 2, ['metal', 3]);
    } else {
      // Somebody has been at it with a spray can, on both sides of the door.
      t.crack(8, 66, 1, -1, 16, ['blue', 2]);
      t.crack(16, 54, 1, 1, 14, ['blue', 2]);
      t.crack(72, 72, 1, -1, 14, ['red', 1]);
      t.rect(29, 24, 39, 72, ink);
      t.rect(29, 24, 1, 72, [ink[0], ink[1] - 1]);
      t.rect(67, 24, 1, 72, [ink[0], ink[1] - 1]);
      doorIn(t, 34, 1, ['metal', 2], 'glazed');
    }
  }
  if (front === 'front-awning') {
    if (open) {
      windowIn(t, { x: 4, y: 26, w: 88, h: 52, frame: ['wood', 1], panes: 3, behind: 'curtains', cloth: ['plaster', 2] });
      for (const x of [20, 48, 74]) {
        t.rect(x, 28, 1, 8, ['ink', 0]);
        t.rect(x - 3, 36, 7, 4, ['warmLight', 2], SIGN);
      }
      plinth(t, ['wood', 1], 18);
      for (let x = 0; x < TILE; x += 16) t.rect(x + 3, 82, 10, 10, ['wood', 2]);
    } else {
      plinth(t, ['wood', 1], 18);
      doorIn(t, 34, 1, ['wood', 2], 'glazed');
      // The day's dishes on a board.
      t.rect(74, 58, 16, 30, ['ink', 0]);
      t.frame(73, 57, 18, 32, ['wood', 2]);
      for (let j = 61; j < 84; j += 4) t.rect(76, j, 7 + (j % 3) * 2, 1, ['paint', 2]);
      windowIn(t, { x: 4, y: 28, w: 24, h: 48, frame: ['wood', 1], panes: 1, behind: 'curtain', cloth: ['red', 1] });
    }
  }
  if (front === 'front-stall') {
    t.rect(4, 24, 88, 72, ['ink', 0]);
    t.rect(8, 27, 80, 2, ['warmLight', 3], SIGN);
    if (open) {
      shelves(t, 6, 34, 84, 34, true);
      // Crates out in front.
      for (const [x, fruit] of [[4, 'red'], [34, 'yellow'], [64, 'leaf']] as const) {
        t.rect(x, 76, 28, 20, ['wood', 2]);
        for (const j of [76, 83, 90]) t.rect(x, j, 28, 1, ['wood', 0]);
        for (let i = 0; i < 28; i += 4) for (let j = 0; j < 2; j++) t.rect(x + i, 70 + j * 3, 3, 3, [fruit, i % 8 === 0 ? 1 : fruit === 'leaf' ? 3 : 1]);
      }
    } else {
      // A cloth across the door, cut in strips, and what is for sale on both sides of it.
      for (const x of [4, 66]) {
        shelves(t, x, 34, 26, 34, true);
        t.rect(x, 70, 26, 26, ['wood', 2]);
        for (const j of [70, 78, 87]) t.rect(x, j, 26, 1, ['wood', 0]);
      }
      doorIn(t, 34, 1, ['wood', 2], 'glazed');
      for (const x of [34, 49]) {
        t.rect(x, 30, 14, 18, ['blue', 0], DIM);
        t.rect(x, 30, 1, 18, ['blue', 1], DIM);
        t.rect(x + 4, 36, 6, 6, ['paint', 1], DIM);
      }
      for (const x of [30, 63]) t.rect(x, 28, 4, 68, ink);
      t.rect(30, 28, 37, 2, ink);
    }
    t.rect(0, 24, 4, 72, ink);
    t.rect(92, 24, 4, 72, ink);
  }
  if (!open) doorLamp(t, front === 'front-glass' ? 15 : 9);
}

/** Goods in rows. */
export function shelves(t: Tile, x: number, y: number, w: number, h: number, bright: boolean): void {
  t.rect(x, y, w, h, ['glass', 0], DIM);
  const inks: Ink[] = [['red', 1], ['paint', 1], ['blue', 1], ['warmLight', 1], ['green', 1], ['plaster', 2], ['blue', 2]];
  for (let j = y; j + 11 <= y + h; j += 12) {
    for (let i = x + 1; i < x + w - 4; ) {
      const wide = t.rng.int(3, 6);
      const high = t.rng.int(5, 9);
      if (t.rng.next() < 0.9) t.rect(i, j + 10 - high, wide, high, inks[t.rng.int(0, inks.length - 1)] as Ink, bright ? LIT : DIM);
      i += wide + 1;
    }
    t.rect(x, j + 10, w, 1, ['metal', 3], DIM);
  }
}

/** A strip of glass as high as a hall. The rows that a high storey takes more than once are like those around them, so that it goes on without a seam. */
export function drawHallGlass(t: Tile): void {
  const { from, to } = HALL_GLASS;
  t.fill(['concrete', 2]);
  for (let x = from; x < to; x++) {
    const i = x - from;
    const edge = i < 3 || i >= to - from - 3;
    const bar = i === 23 || i === 24;
    if (edge || bar) t.rect(x, 0, 1, TILE, ['metal', edge && (i === 0 || i === to - from - 1) ? 0 : 1]);
    else for (let y = 0; y < TILE; y++) t.dot(x, y, ['glass', i % 13 === 5 ? 3 : i % 13 < 4 ? 2 : 1], LIT);
  }
  for (const y of [36, 60, 84]) t.rect(from, y, to - from, 2, ['metal', 1]);
}
