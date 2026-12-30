import { drawCell } from '../art/person/sheet.ts';
import { FRAMES, PATCH } from '../content/faceJoins.ts';
import { COUNTS, EYES as EYE_TONES, HAIRS as HAIR_TONES, SKINS as SKIN_TONES, type Sex } from '../content/faces.ts';
import { BOTTOMS, BUILDS, CARRIED, CLOTH_COLOURS, FACE_SHAPES, GENDERS, HAIRS, MARKS, SHOES, STARTERS, TOPS } from '../content/looks.ts';
import { S } from '../content/strings/zh.ts';
import type { Colour } from '../core/colour.ts';
import type { Rng } from '../core/rng.ts';
import { askPortrait, keepParts, type View } from '../render/portraits.ts';
import type { Face } from '../sim/person/face.ts';
import { choicesOf, facePlayer, hairsFor, lookWithFace, lookWithPart, type Seen, sexOf, shownFace } from '../sim/person/faceLook.ts';
import { defaultLook, type Look, randomLook } from '../sim/person/look.ts';
import { followFingers } from '../render/fingers.ts';
import { button, h } from './dom.ts';
import { portrait } from './portrait.ts';
import { dragged, toward, turnFor } from './turning.ts';

export type RowKey = 'gender' | 'build' | 'faceShape' | 'hair' | 'top' | 'topColour' | 'bottom' | 'bottomColour' | 'shoes' | 'carried' | 'marks';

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
  // A look knows more shapes than the pixel person can show: somebody with one of those has the one that they go by here.
  { ...plain('faceShape', () => FACE_SHAPES, { part: FACE }, (_, at) => S[`face_${FACE_SHAPES[at]?.name ?? 'oval'}`]), has: (look, choice) => look.faceShape % FACE_SHAPES.length === choice },
  plain('hair', (look) => HAIRS[look.gender], { part: HEAD }),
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

/** Somebody as they are made: the pixel person, and the drawn face that leads it in skin, hair and eyes. */
export interface Made {
  look: Look;
  face: Face;
}
/** The tones that both have. */
const TONES = { skin: ['row_skin', SKIN_TONES], hair: ['row_hairColour', HAIR_TONES], eyes: ['row_eyeColour', EYE_TONES] } as const satisfies Record<string, readonly [string, readonly Colour[]]>;
export type Tone = keyof typeof TONES;
export function pickTone({ look, face }: Made, tone: Tone, choice: number): Made {
  const next = { ...face, tones: { ...face.tones, [tone]: choice } };
  return { look: lookWithFace(look, next), face: next };
}

/** The kinds of drawn parts in the order in which they are offered, each with what a small picture shows of the face, and its size on the screen. */
const KINDS = {
  hair: { view: [0.05, 0, 0.9, 1], w: 76, h: 84 },
  eyes: { view: [0.31, 0.27, 0.38, 0.19], w: 104, h: 52 },
  brows: { view: [0.31, 0.27, 0.38, 0.19], w: 104, h: 52 },
  nose: { view: [0.36, 0.33, 0.28, 0.28], w: 72, h: 72 },
  mouth: { view: [0.36, 0.33, 0.28, 0.28], w: 72, h: 72 },
  beard: { view: [0.2, 0.1, 0.6, 0.6], w: 76, h: 76 },
  mark: { view: [0.27, 0.16, 0.46, 0.46], w: 84, h: 84 },
  makeup: { view: [0.29, 0.25, 0.42, 0.35], w: 90, h: 75 },
  ornament: { view: [0.25, 0.36, 0.5, 0.5], w: 84, h: 84 },
  wear: { view: [0.27, 0.16, 0.46, 0.46], w: 84, h: 84 },
} as const satisfies Record<string, { view: View; w: number; h: number }>;
export type PartKind = keyof typeof KINDS;
const GLASSES = MARKS.indexOf('glasses');
/** Those that somebody may be without. */
const OPTIONAL: ReadonlySet<PartKind> = new Set<PartKind>(['beard', 'mark', 'makeup', 'ornament', 'wear']);
export const kindsFor = (sex: Sex): PartKind[] => (Object.keys(KINDS) as PartKind[]).filter((kind) => COUNTS[sex][kind] > 0);

/** What of a kind can be chosen, 0 for nothing. Glasses are a thing: where clothes are not chosen, somebody who wears some chooses the frame, and nobody else has any. */
export function partsFor({ look, face: { sex } }: Made, kind: PartKind, clothes = true): number[] {
  if (kind !== 'wear') return [...(OPTIONAL.has(kind) ? [0] : []), ...choicesOf(sex, kind)];
  if (clothes) return [0, ...FRAMES[sex], PATCH[sex]];
  return look.marks.includes(GLASSES) ? [...FRAMES[sex]] : [0, PATCH[sex]];
}
/** Whether a part is the one that shows. */
export function hasPart({ look, face: { sex, parts } }: Made, kind: PartKind, choice: number): boolean {
  if (kind !== 'wear') return parts[kind] === choice;
  const frame = FRAMES[sex].includes(parts.wear);
  return look.marks.includes(GLASSES) ? (frame ? parts.wear : FRAMES[sex][0]) === choice : (frame ? 0 : parts.wear) === choice;
}
export function pickPart({ look, face }: Made, kind: PartKind, choice: number, clothes = true): Made {
  const next: Face = { ...face, parts: { ...face.parts, [kind]: choice } };
  if (kind === 'hair') return { look: lookWithFace(look, next), face: next };
  if (kind === 'beard' || kind === 'ornament' || kind === 'mark') return { look: lookWithPart(look, next, kind), face: next };
  if (kind !== 'wear' || !clothes) return { look, face: next };
  const marks = look.marks.filter((m) => m !== GLASSES);
  return { look: { ...look, marks: FRAMES[face.sex].includes(choice) ? [GLASSES, ...marks].sort((a, b) => a - b) : marks }, face: next };
}
/** Clothes that hide no necklace. */
const OPEN_NECK: Readonly<Record<Sex, number>> = { f: 12, m: 4 };
/** The face on which a part is shown before it is chosen: with nothing before the eyes, the mouth or on the head that would hide it. */
function sampleOf({ look, face }: Made, kind: PartKind, choice: number): Face {
  const own = shownFace({ ...face, parts: { ...face.parts, [kind]: choice } }, { look: { ...look, marks: [] } });
  const { cloth: _, ...tones } = own.tones;
  if (kind === 'ornament') return { ...own, parts: { ...own.parts, ornament: choice, clothes: OPEN_NECK[face.sex] }, tones };
  return kind === 'wear' ? { ...own, parts: { ...own.parts, wear: choice } } : own;
}

export interface Maker {
  element: HTMLElement;
  made(): Made;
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

/** The screen where somebody makes their person: on one side their portrait and the pixel person, walking on the spot; what can be chosen on the other. They face whoever looks and turn by a finger. */
export function makePerson(from: Made | null, rng: Rng, on: Omit<Seen, 'look'> & { note: string; done(made: Made): void; back(): void; /** Whether they can choose clothes and bags too: only before a game begins. In play these are things. */ clothes?: boolean }): Maker {
  let look: Look = structuredClone(from?.look ?? defaultLook());
  let face: Face = structuredClone(from?.face ?? facePlayer(look, rng));
  /** The last face that each sex had here, for whoever only looks at the other. */
  const had: Partial<Record<Sex, Face>> = {};
  let turning = false;
  const { clothes = true } = on;
  const own = clothes ? ROWS : ROWS.filter((r) => !OF_THINGS.has(r.key)).map((r) => (r.key === 'marks' ? { ...r, choices: (l: Look) => r.choices(l).filter((at) => !WORN_MARKS.has(at)) } : r));
  const figure = h('canvas', 'figure');
  figure.setAttribute('aria-hidden', 'true');
  const drawn = portrait(640);
  const stand = h('div', 'stand', drawn.element, figure, h('div', 'turns', arrow('left', S.turnLeft, -1), arrow('right', S.turnRight, 1)));
  const rows = h('div', 'rows');
  const warning = h('p', 'warning');
  warning.setAttribute('role', 'alert');
  warning.hidden = true;
  const buttons = [
    button(S.done, () => on.done(structuredClone({ look, face })), 'primary'),
    button(S.random, () => {
      const other = randomise(rng);
      change({ look: clothes ? other : dressedAs(look, other), face: facePlayer(other, rng.fork('face', rng.next())) });
    }),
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

  /** The tones, which the drawn face and the pixel person have in common. */
  const toneRows = (Object.keys(TONES) as Tone[]).map((tone) => {
    const [name, list] = TONES[tone];
    const swatches = list.map(([r, g, b], at) => {
      const el = button('', () => change(pickTone({ look, face }, tone, at)));
      el.className = 'option colour';
      el.style.setProperty('--colour', `rgb(${r} ${g} ${b})`);
      el.setAttribute('aria-label', `${S[name]} ${at + 1}`);
      return el;
    });
    const row = h('div', 'options', ...swatches);
    row.dataset.row = `tone-${tone}`;
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', S[name]);
    return { head: h('h3', '', S[name]), row, show: () => swatches.forEach((el, at) => el.setAttribute('aria-pressed', String(face.tones[tone] === at))) };
  });

  /** The drawn parts: a tab for each kind, and the grid of the one that is open. Only that one is painted. */
  let open: PartKind = 'hair';
  const tabs = h('div', 'kinds');
  tabs.setAttribute('role', 'tablist');
  const grid = h('div', 'options');
  grid.setAttribute('role', 'tabpanel');
  let asked: (() => void)[] = [];
  /** The small pictures of the kind that is open, and what each shows. */
  let small: { choice: number; el: HTMLButtonElement; canvas: HTMLCanvasElement; shows: string }[] = [];
  let gridOf = '';
  function showParts(): void {
    const kinds = kindsFor(face.sex);
    if (!kinds.includes(open)) open = 'hair';
    if (tabs.dataset.of !== kinds.join()) {
      tabs.dataset.of = kinds.join();
      tabs.replaceChildren(...kinds.map((kind) => {
        const tab = button(S[`kind_${kind}`], () => {
          open = kind;
          showParts();
        });
        tab.setAttribute('role', 'tab');
        tab.dataset.kind = kind;
        return tab;
      }));
    }
    for (const tab of tabs.children) tab.setAttribute('aria-selected', String((tab as HTMLElement).dataset.kind === open));
    const kind = open;
    const { view, w, h: high } = KINDS[kind];
    const choices = partsFor({ look, face }, kind, clothes);
    const name = `${face.sex} ${kind} ${choices.join()}`;
    if (name !== gridOf) {
      gridOf = name;
      small = choices.map((choice) => {
        const canvas = h('canvas', '');
        [canvas.width, canvas.height] = [w * 2, high * 2];
        const el = button('', () => change(pickPart({ look, face }, kind, choice, clothes)));
        el.className = 'option part';
        el.style.width = `${w}px`;
        el.style.height = `${high}px`;
        el.setAttribute('aria-label', choice === 0 ? `${S[`kind_${kind}`]} ${S.noPart}` : `${S[`kind_${kind}`]} ${choice}`);
        el.append(canvas);
        return { choice, el, canvas, shows: '' };
      });
      grid.dataset.kind = kind;
      grid.setAttribute('aria-label', S[`kind_${kind}`]);
      grid.replaceChildren(...small.map(({ el }) => el));
      grid.scrollTop = 0;
    }
    for (const stop of asked) stop();
    asked = [];
    for (const one of small) {
      one.el.setAttribute('aria-pressed', String(hasPart({ look, face }, kind, one.choice)));
      const sample = sampleOf({ look, face }, kind, one.choice);
      const shows = JSON.stringify(sample);
      if (shows === one.shows) continue;
      delete one.el.dataset.made;
      const { canvas } = one;
      asked.push(askPortrait({ face: sample, view, w: canvas.width, h: canvas.height, done(picture) {
        canvas.getContext('2d')?.putImageData(picture, 0, 0);
        one.shows = shows;
        one.el.dataset.made = '1';
      } }));
    }
  }
  const faceRows = h('div', 'face', tabs, grid);
  rows.append(h('h3', '', S.row_face), faceRows, ...toneRows.flatMap(({ head, row }) => [head, row]));

  const made = new Map<string, HTMLButtonElement>();
  function show(): void {
    waiting = [];
    drawn.show(shownFace(face, { ...on, look }));
    for (const row of toneRows) row.show();
    showParts();
    for (const row of own) {
      const { key, shows } = row;
      const choices = key === 'hair' ? hairsFor(face) : row.choices(look);
      const old = rows.querySelector<HTMLElement>(`[data-row="${key}"]`);
      const list = old ?? h('div', 'options');
      if (!old) {
        list.dataset.row = key;
        list.setAttribute('role', 'group');
        list.setAttribute('aria-label', S[`row_${key}`]);
        // Who they are comes before how they look.
        rows[key === 'gender' ? 'prepend' : 'append'](h('h3', '', S[`row_${key}`]), list);
      }
      const options = choices.map((choice) => {
        const name = `${key} ${choice}`;
        let el = made.get(name);
        if (!el) {
          el = button('', () => change(key === 'gender' ? asOther(choice) : { look: pick(look, key, choice), face }));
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
  /** The same person as a man or a woman: with the face that they had as one here, or one by chance, in the tones that they have now. */
  function asOther(choice: number): Made {
    const next = pick(look, 'gender', choice);
    const sex = sexOf(next);
    if (sex === face.sex) return { look, face };
    had[face.sex] = face;
    const { skin, hair, eyes } = face.tones;
    const other = had[sex] ?? facePlayer(next, rng);
    const same = { ...other, tones: { ...other.tones, skin, hair, eyes } };
    return { look: lookWithFace(next, same), face: same };
  }
  function change(to: Made): void {
    goal = turnFor(shownBy(look, to.look), goal);
    ({ look, face } = to);
    shown = '';
    show();
  }
  show();
  return {
    element,
    made: () => structuredClone({ look, face }),
    busy: (is) => {
      for (const b of buttons) b.disabled = is;
    },
    tell(text) {
      warning.hidden = text === null;
      warning.textContent = text;
    },
    start() {
      keepParts(true);
      loop ??= requestAnimationFrame(walk);
      // What was left when they last went away.
      if (waiting.length > 0) working ??= requestAnimationFrame(work);
      drawn.show(shownFace(face, { ...on, look }));
      showParts();
    },
    stop() {
      if (loop !== null) cancelAnimationFrame(loop);
      if (working !== null) cancelAnimationFrame(working);
      [loop, working] = [null, null];
      drawn.stop();
      for (const stop of asked) stop();
      keepParts(false);
    },
  };
}
