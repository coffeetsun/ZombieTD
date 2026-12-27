import { S } from '../content/strings/zh.ts';
import { fill } from '../core/fill.ts';
import { BLEEDS, type Place } from '../content/wounds.ts';
import { bleedsOf, stageOf, type Wound } from '../sim/body/wounds.ts';
import { button, h } from './dom.ts';

/** Somebody as they stand toward whoever looks, 23 by 37 dots: their right side is to the left. */
const BODY = [
  '.........#####.........', '........#######........', '........#######........', '........#######........', '........#######........', '.........#####.........', '..........###..........',
  '......###########......', '....###############....', '...#################...', '...#################...', '...###.#########.###...', '...###.#########.###...', '...###.#########.###...', '...###.#########.###...',
  '...###.#########.###...', '...###.#########.###...', '...###.#########.###...', '...###.#########.###...', '...##..#########..##...', '..###..#########..###..', '..###..#########..###..', '..##...#########...##..',
  '.......####.####.......', '.......####.####.......', '.......####.####.......', '.......####.####.......', '.......####.####.......', '.......####.####.......', '.......####.####.......', '.......####.####.......',
  '.......###...###.......', '.......###...###.......', '.......###...###.......', '.......###...###.......', '......####...####......', '......####...####......',
] as const;
const [W, H] = [23, 37] as const;
/** The middle of each part. */
const SPOTS: Readonly<Record<Place, readonly [x: number, y: number]>> = {
  head: [11, 3], chest: [11, 11], belly: [11, 18], 'arm-right': [4, 13], 'arm-left': [18, 13], 'hand-right': [3, 21], 'hand-left': [19, 21], 'leg-right': [9, 27], 'leg-left': [14, 27], 'foot-right': [8, 35], 'foot-left': [15, 35],
};
const COLOURS = { body: '#8d8a83', bleeds: '#e0523f', fresh: '#c0503f', closing: '#d08a4a', mending: '#b9a36a', bound: '#ece8df', festers: '#9fb05a' } as const;

/** How a wound is marked: what is worst about it says the colour. */
export function markOf(w: Wound, minute: number): string {
  if (w.festers) return COLOURS.festers;
  if (bleedsOf(w, minute) > BLEEDS.least) return COLOURS.bleeds;
  return COLOURS[stageOf(w)];
}

/** Draws the figure with a mark for each wound: larger for a deep one, with a white band where it is bound. */
export function drawWounds(canvas: HTMLCanvasElement, wounds: readonly Wound[], minute: number): void {
  canvas.width = W;
  canvas.height = H;
  const ink = canvas.getContext('2d');
  if (!ink) return;
  ink.clearRect(0, 0, W, H);
  ink.fillStyle = COLOURS.body;
  BODY.forEach((row, y) => [...row].forEach((dot, x) => dot === '#' && ink.fillRect(x, y, 1, 1)));
  const seen = new Map<Place, number>();
  for (const w of wounds) {
    const nth = seen.get(w.place) ?? 0;
    seen.set(w.place, nth + 1);
    const [cx, cy] = SPOTS[w.place];
    const y = cy + nth * 3 - 1;
    const large = w.kind === 'deep' || w.kind === 'bite' || w.kind === 'break' ? 3 : 2;
    ink.fillStyle = markOf(w, minute);
    ink.fillRect(cx - 1, y, large, large);
    if (!w.bound) continue;
    ink.fillStyle = COLOURS.bound;
    ink.fillRect(cx - 2, y + 1, 5, 1);
  }
}

export interface WoundSign {
  readonly element: HTMLElement;
  show(wounds: readonly Wound[], minute: number, hidden?: boolean): void;
}
/** The figure beside the needs, while there is anything to see on it. A tap opens the panel of the body. */
export function woundSign(open: () => void): WoundSign {
  const canvas = h('canvas', '');
  const element = button('', open);
  element.className = 'wounds';
  element.append(canvas);
  element.hidden = true;
  let shown = '';
  return {
    element,
    show(wounds, minute, hidden = false) {
      const name = hidden ? '' : wounds.map((w) => `${w.place} ${w.kind} ${markOf(w, minute)} ${w.bound?.with}`).join();
      if (name === shown) return;
      shown = name;
      element.hidden = name === '';
      if (name === '') return;
      element.setAttribute('aria-label', fill(S.woundCount, { n: wounds.length }));
      drawWounds(canvas, wounds, minute);
    },
  };
}

export interface HeldSign {
  readonly element: HTMLElement;
  /** How many hold them, and how nearly they are free. Null for none. */
  show(held: { by: number; share: number } | null): void;
}
/** Says that they are held, and by how many. */
export function heldSign(): HeldSign {
  const words = h('span', '');
  const element = h('div', 'held', words, h('i', ''));
  element.setAttribute('role', 'alert');
  element.hidden = true;
  let shown = '';
  return {
    element,
    show(held) {
      if (held) element.style.setProperty('--out', `${Math.round(held.share * 100)}%`);
      const name = held ? fill(held.by > 1 ? S.heldByMany : S.heldByOne, { n: held.by }) : '';
      if (name === shown) return;
      shown = name;
      element.hidden = held === null;
      words.textContent = name;
    },
  };
}

/** The dimming at the edges of what somebody with a fever sees, and a short red one when they are hurt. */
export interface Veil {
  readonly element: HTMLElement;
  /** How far it is dimmed, from 0 to 1. */
  show(dim: number): void;
  struck(): void;
}
export function veil(): Veil {
  const [dims, red] = [h('i', 'dims'), h('i', 'red')];
  const element = h('div', 'veil', dims, red);
  element.setAttribute('aria-hidden', 'true');
  let shown = -1;
  return {
    element,
    show(dim) {
      const now = Math.round(dim * 50) / 50;
      if (now === shown) return;
      shown = now;
      dims.style.opacity = `${now}`;
    },
    struck() {
      red.classList.remove('now');
      // Begun again from the start, also when the last one is not over.
      void red.offsetWidth;
      red.classList.add('now');
    },
  };
}
