import { drawCell } from '../art/person/sheet.ts';
import { BOTTOMS, BUILDS, CARRIED, CLOTH_COLOURS, EYE_COLOURS, FACE_SHAPES, GENDERS, HAIR_COLOURS, HAIRS, MARKS, SHOES, SKINS, STARTERS, TOPS } from '../content/looks.ts';
import { S } from '../content/strings/zh.ts';
import type { Rng } from '../core/rng.ts';
import { defaultLook, type Look, randomLook } from '../sim/person/look.ts';
import { followFingers } from '../render/fingers.ts';
import { button, h } from './dom.ts';
import { dragged, toward, turnFor } from './turning.ts';

export type RowKey = 'gender' | 'build' | 'skin' | 'faceShape' | 'eyeColour' | 'hair' | 'hairColour' | 'top' | 'topColour' | 'bottom' | 'bottomColour' | 'shoes' | 'carried' | 'marks';

/** One row of choices. */
export interface Row {
  key: RowKey;
  /** Places in the row's list. -1 is none. */
  choices(look: Look): number[];
  /** Whether somebody who looks like this has that choice. */
  has(look: Look, choice: number): boolean;
  /** What it is called, for whoever cannot see it. */
  name(look: Look, choice: number): string;
  /** A swatch of one colour, or the part of the person to show. */
  shows: { colour: (choice: number) => string } | { part: Part };
}

/** A piece of a drawing of the person, in its pixels. */
type Part = readonly [x: number, y: number, w: number, h: number];
const [WHOLE, HEAD, FACE, BODY, LEGS, FEET, BAGS] = [[4, 0, 40, 72], [9, 0, 30, 30], [12, 5, 24, 24], [6, 22, 36, 32], [9, 42, 30, 30], [11, 50, 26, 22], [4, 20, 40, 36]] as const satisfies readonly Part[];

const each = (list: { length: number }): number[] => Array.from({ length: list.length }, (_, at) => at);
const numbered = (key: RowKey) => (_: Look, choice: number): string => `${S[`row_${key}`]} ${choice + 1}`;
type Plain = Exclude<RowKey, 'gender' | 'carried' | 'marks'>;
const plain = (key: Plain, list: (look: Look) => { length: number }, shows: Row['shows'], name: Row['name'] = numbered(key)): Row => ({ key, choices: (look) => each(list(look)), has: (look, choice) => look[key] === choice, name, shows });
const BEARD = MARKS.indexOf('beard');

export const ROWS: readonly Row[] = [
  { key: 'gender', choices: () => each(GENDERS), has: (look, choice) => look.gender === GENDERS[choice], name: (_, choice) => S[`gender_${GENDERS[choice] ?? 'male'}`], shows: { part: WHOLE } },
  plain('build', (look) => BUILDS[look.gender], { part: WHOLE }),
  plain('skin', () => SKINS, { colour: (at) => SKINS[at] ?? '' }),
  // The portrait will know more shapes than the pixel person can show: somebody with one of those has the one that they go by here.
  { ...plain('faceShape', () => FACE_SHAPES, { part: FACE }, (_, at) => S[`face_${FACE_SHAPES[at]?.name ?? 'oval'}`]), has: (look, choice) => look.faceShape % FACE_SHAPES.length === choice },
  plain('eyeColour', () => EYE_COLOURS, { colour: (at) => EYE_COLOURS[at] ?? '' }),
  plain('hair', (look) => HAIRS[look.gender], { part: HEAD }),
  plain('hairColour', () => HAIR_COLOURS, { colour: (at) => HAIR_COLOURS[at] ?? '' }),
  plain('top', () => TOPS, { part: BODY }, (_, at) => S[`top_${TOPS[at] ?? 'jacket'}`]),
  plain('topColour', () => CLOTH_COLOURS, { colour: (at) => CLOTH_COLOURS[at] ?? '' }),
  plain('bottom', () => BOTTOMS, { part: LEGS }, (_, at) => S[`bottom_${BOTTOMS[at] ?? 'trousers'}`]),
  plain('bottomColour', () => CLOTH_COLOURS, { colour: (at) => CLOTH_COLOURS[at] ?? '' }),
  plain('shoes', () => SHOES, { part: FEET }, (_, at) => S[`shoes_${SHOES[at] ?? 'boots'}`]),
  {
    key: 'carried',
    choices: () => [-1, ...each(CARRIED).slice(0, STARTERS)],
    has: (look, choice) => (choice < 0 ? look.carried.length === 0 : look.carried.includes(choice)),
    name: (_, choice) => S[`carried_${choice < 0 || choice >= STARTERS ? 'none' : (CARRIED[choice] as (typeof CARRIED)[0 | 1])}`],
    shows: { part: BAGS },
  },
  {
    key: 'marks',
    choices: (look) => each(MARKS).filter((at) => look.gender === 'male' || at !== BEARD),
    has: (look, choice) => look.marks.includes(choice),
    name: (_, choice) => S[`mark_${MARKS[choice] ?? 'glasses'}`],
    shows: { part: HEAD },
  },
];

/** The same person with this chosen. A mark that is there already is taken off again. */
export function pick(look: Look, key: RowKey, choice: number): Look {
  switch (key) {
    case 'gender': {
      const gender = GENDERS[choice] ?? look.gender;
      return { ...look, gender, hair: look.hair % HAIRS[gender].length, build: look.build % BUILDS[gender].length, marks: look.marks.filter((at) => gender === 'male' || at !== BEARD) };
    }
    case 'carried':
      return { ...look, carried: choice < 0 ? [] : [choice] };
    case 'marks':
      return { ...look, marks: look.marks.includes(choice) ? look.marks.filter((at) => at !== choice) : [...look.marks, choice].sort((a, b) => a - b) };
    default:
      return { ...look, [key]: choice };
  }
}

/** What somebody wears and carries, which in play is put on and taken off as things. */
const OF_THINGS: ReadonlySet<RowKey> = new Set<RowKey>(['top', 'topColour', 'bottom', 'bottomColour', 'shoes', 'carried']);
const WORN_MARKS: ReadonlySet<number> = new Set((['cap', 'glasses', 'mask'] as const).map((m) => MARKS.indexOf(m)));
/** Another head and body in the same clothes. */
export function dressedAs(worn: Look, other: Look): Look {
  const { top, topColour, bottom, bottomColour, shoes, carried } = worn;
  return { ...other, top, topColour, bottom, bottomColour, shoes, carried, marks: [...other.marks.filter((m) => !WORN_MARKS.has(m)), ...worn.marks.filter((m) => WORN_MARKS.has(m))].sort((a, b) => a - b) };
}

/** Anybody at all. */
export const randomise = (rng: Rng): Look => randomLook(rng);

export interface Maker {
  element: HTMLElement;
  look(): Look;
  /** While the choice is being kept nothing can be pressed. */
  busy(is: boolean): void;
  /** A line of warning, or null for none. */
  tell(warning: string | null): void;
  /** Lets the person walk and the small pictures be painted, and rest. */
  start(): void;
  stop(): void;
}

const [W, H] = [48, 72];
/** All the way around, from toward to the right, away and to the left: the row of the sheet, and whether it is turned over. */
const TURNS = [[0, false], [3, false], [2, false], [4, false], [1, false], [4, true], [2, true], [3, true]] as const;
/** Seconds for each eighth when they turn by themselves, and drawings a second. */
const EIGHTH = 0.09;
const STEPS = 8;

/** How much of what is different between two looks each side shows, in pixels. */
export const shownBy = (was: Look, now: Look): number[] =>
  TURNS.map(([row]) => {
    const [a, b] = [drawCell(was, row, 0), drawCell(now, row, 0)];
    let n = 0;
    for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) n++;
    return n;
  });

function paint(canvas: HTMLCanvasElement, look: Look, row: number, col: number, [x, y, w, h_]: Part, flip = false): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h_) canvas.height = h_;
  const whole = new OffscreenCanvas(W, H);
  whole.getContext('2d')?.putImageData(new ImageData(drawCell(look, row, col), W, H), 0, 0);
  ctx.setTransform(flip ? -1 : 1, 0, 0, 1, flip ? w : 0, 0);
  ctx.clearRect(0, 0, w, h_);
  ctx.drawImage(whole, x, y, w, h_, 0, 0, w, h_);
}

/** The screen where somebody makes their person: large on one side, walking on the spot; what can be chosen on the other. They face whoever looks and turn by a finger. */
export function makePerson(from: Look | null, rng: Rng, on: { note: string; done(look: Look): void; back(): void; /** Whether they can choose clothes and bags too: only before a game begins. In play these are things. */ clothes?: boolean }): Maker {
  let look: Look = structuredClone(from ?? defaultLook());
  let turning = false;
  const { clothes = true } = on;
  const own = clothes ? ROWS : ROWS.filter((r) => !OF_THINGS.has(r.key)).map((r) => (r.key === 'marks' ? { ...r, choices: (l: Look) => r.choices(l).filter((at) => !WORN_MARKS.has(at)) } : r));
  const figure = h('canvas', 'figure');
  figure.setAttribute('aria-hidden', 'true');
  const stand = h('div', 'stand', figure, h('div', 'turns', arrow('left', S.turnLeft, -1), arrow('right', S.turnRight, 1)));
  const rows = h('div', 'rows');
  const warning = h('p', 'warning');
  warning.setAttribute('role', 'alert');
  warning.hidden = true;
  const buttons = [
    button(S.done, () => on.done(structuredClone(look)), 'primary'),
    button(S.random, () => change(clothes ? randomise(rng) : dressedAs(look, randomise(rng)))),
    button(S.back, on.back),
  ];
  const element = h('main', 'maker', stand, h('section', 'panel', h('h2', '', S.personTitle), h('p', 'quiet', on.note), rows, warning, h('div', 'choices', ...buttons)));

  /** Small pictures that are still to be drawn. They come a few at a time, so that a tap is answered at once. */
  let waiting: (() => void)[] = [];
  let working: number | null = null;
  const work = (): void => {
    working = null;
    const until = performance.now() + 6;
    while (waiting.length > 0 && performance.now() < until) waiting.shift()?.();
    if (waiting.length > 0) working = requestAnimationFrame(work);
  };

  const made = new Map<string, HTMLButtonElement>();
  function show(): void {
    waiting = [];
    for (const row of own) {
      const { key, shows } = row;
      const choices = row.choices(look);
      const old = rows.querySelector<HTMLElement>(`[data-row="${key}"]`);
      const list = old ?? h('div', 'options');
      if (!old) {
        list.dataset.row = key;
        list.setAttribute('role', 'group');
        list.setAttribute('aria-label', S[`row_${key}`]);
        rows.append(h('h3', '', S[`row_${key}`]), list);
      }
      const options = choices.map((choice) => {
        const name = `${key} ${choice}`;
        let el = made.get(name);
        if (!el) {
          el = button('', () => change(pick(look, key, choice)));
          el.className = 'colour' in shows ? 'option colour' : `option ${key}`;
          if ('colour' in shows) el.style.setProperty('--colour', shows.colour(choice));
          else el.append(h('canvas', ''));
          made.set(name, el);
        }
        el.setAttribute('aria-label', row.name(look, choice));
        el.setAttribute('aria-pressed', String(row.has(look, choice)));
        const picture = el.querySelector('canvas');
        if (picture && 'part' in shows) {
          // Everybody else in the row is this person with that one thing changed. A mark is shown alone.
          const as = key === 'marks' ? { ...look, marks: [choice] } : pick(look, key, choice);
          waiting.push(() => paint(picture, as, 0, 0, shows.part));
        }
        return el;
      });
      if (list.children.length !== options.length || options.some((el, i) => list.children[i] !== el)) list.replaceChildren(...options);
    }
    if (working === null) work();
  }

  /** The way they face, the one that they are turning to, and when they turn on. */
  let [facing, goal, turnsAt] = [0, 0, 0];
  function arrow(side: 'left' | 'right', name: string, by: number): HTMLButtonElement {
    const el = button(side === 'left' ? '‹' : '›', () => {
      facing = goal = (facing + by + TURNS.length) % TURNS.length;
    });
    el.setAttribute('aria-label', name);
    return el;
  }
  followFingers<{ x: number; from: number }>(stand, {
    down(e) {
      // Only the first finger turns them, and none that is on an arrow.
      if (turning || (e.target instanceof Element && e.target.closest('button'))) return null;
      turning = true;
      if (e.isTrusted) stand.setPointerCapture(e.pointerId);
      goal = facing;
      return { x: e.clientX, from: facing };
    },
    move(e, was) {
      facing = goal = dragged(was.from, e.clientX - was.x);
    },
    gone: () => void (turning = false),
  });

  let loop: number | null = null;
  let began = 0;
  let shown = '';
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const walk = (now: number): void => {
    loop = requestAnimationFrame(walk);
    began ||= now;
    const seconds = calm ? 0 : (now - began) / 1000;
    if (facing !== goal && now >= turnsAt) [facing, turnsAt] = [calm ? goal : toward(facing, goal), now + EIGHTH * 1000];
    const [row, flip] = TURNS[facing] as (typeof TURNS)[number];
    const col = calm ? 0 : 2 + (Math.floor(seconds * STEPS) % 6);
    const next = `${row} ${col} ${flip}`;
    if (next === shown) return;
    shown = next;
    paint(figure, look, row, col, [0, 0, W, H], flip);
  };
  function change(to: Look): void {
    goal = turnFor(shownBy(look, to), goal);
    look = to;
    shown = '';
    show();
  }
  show();
  return {
    element,
    look: () => structuredClone(look),
    busy: (is) => {
      for (const b of buttons) b.disabled = is;
    },
    tell(text) {
      warning.hidden = text === null;
      warning.textContent = text;
    },
    start() {
      loop ??= requestAnimationFrame(walk);
      // What was left when they last went away.
      if (waiting.length > 0) working ??= requestAnimationFrame(work);
    },
    stop() {
      if (loop !== null) cancelAnimationFrame(loop);
      if (working !== null) cancelAnimationFrame(working);
      [loop, working] = [null, null];
    },
  };
}
