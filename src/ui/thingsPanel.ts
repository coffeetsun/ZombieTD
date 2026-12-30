import { drawCell } from '../art/person/sheet.ts';
import { LOADS } from '../content/carry.ts';
import { BOTTOMS, CLOTH_COLOURS, SHOES, TOPS } from '../content/looks.ts';
import { pieceName } from '../content/strings/pieces.ts';
import { THING_WORDS } from '../content/strings/things.ts';
import { S } from '../content/strings/zh.ts';
import { THINGS } from '../content/things.ts';
import { fill } from '../core/fill.ts';
import { followFingers } from '../render/fingers.ts';
import { isWeapon } from '../sim/fight/blow.ts';
import type { Face } from '../sim/person/face.ts';
import { shownFace } from '../sim/person/faceLook.ts';
import type { Look } from '../sim/person/look.ts';
import type { Wound } from '../sim/body/wounds.ts';
import type { WornSlot } from '../content/gear.ts';
import { felt, type Hold, HOLDS, isWorn, listIn, litresIn, paceOf, type Place, PLACES, usedIn, wornIn } from '../sim/things/carry.ts';
import type { Moves, Ref } from '../sim/things/moves.ts';
import { bulkOf, bulkOfAll, cutOf, type Stack, weightOf } from '../sim/things/stack.ts';
import { button, h } from './dom.ts';
import { portrait } from './portrait.ts';
import { thingPicture } from './thingPicture.ts';

export interface ThingsPanel {
  element: HTMLElement;
  /** Shows everything as it is now. */
  refresh(): void;
  /** Shows it anew when something came, went or moved that nobody did here. To be asked every frame. */
  sync(): void;
  /** Chooses one of the tiles, counted from the first: for stills. */
  choose(nth: number): void;
  /** Lets go of fingers and timers. */
  stop(): void;
}

/** What else can be done with a thing that is chosen, and what there is to say of how it is. Whoever knows the body and the hour gives them. */
export interface Doing {
  label: string;
  primary?: boolean;
  can?: boolean;
  does(): void;
}
export interface Knows {
  actions(s: Stack, ref: Ref, many: number): readonly Doing[];
  /** A few words on how it is: how fresh, how full. */
  state(s: Stack, ref: Ref | null): string;
  /** What it is called where that says more than its kind: a key and what it opens. Null for its usual name. */
  named?(s: Stack, ref: Ref | null): string | null;
  /** For what stands open and can be used as well, such as a basin with a cabinet. */
  use?: Doing | null;
}

/** What is chosen: a thing that lies somewhere, a garment that is worn, or a bag that is carried. */
type Chosen = Ref | { from: 'worn'; slot: WornSlot } | { from: 'bag'; place: Place };

/** Milliseconds that a finger stays for a hold, and points that it may move meanwhile. */
const [HOLD_MS, STILL] = [380, 10];

const kilos = (grams: number): string => (grams < 1000 ? fill(S.grams, { n: Math.round(grams) }) : fill(S.kilos, { n: (grams / 1000).toFixed(1) }));
const litres = (l: number): string => (l >= 10 ? String(Math.round(l)) : l >= 1 || l === 0 ? String(Math.round(l * 10) / 10) : String(Math.max(0.01, Math.round(l * 100) / 100)));
const CUTS = { top: ['top', TOPS], bottom: ['bottom', BOTTOMS], shoes: ['shoes', SHOES] } as const;

/** What a thing is called. A garment of another cut than the usual has that one's name. */
export function nameOf({ id, v }: Pick<Stack, 'id' | 'v'>): string {
  const [name] = THING_WORDS[id];
  const { garment } = THINGS[id];
  if (!garment || v === undefined || !(garment.slot in CUTS)) return name;
  const [key, list] = CUTS[garment.slot as keyof typeof CUTS];
  const style = list[cutOf(v).style] as string | undefined;
  return style === undefined || style === garment.styles[0] ? name : (S[`${key}_${style}` as keyof typeof S] ?? name);
}
/** The line about it. One with a story says how many people are on it. */
export const lineOf = ({ id, v }: Pick<Stack, 'id' | 'v'>): string => fill(THING_WORDS[id][1], { n: v ?? 2 });
/** The colour of a garment, for a dot beside its picture. */
const colourOf = ({ id, v }: Pick<Stack, 'id' | 'v'>): string | null => {
  const slot = THINGS[id].garment?.slot;
  return v === undefined || (slot !== 'top' && slot !== 'bottom') ? null : (CLOTH_COLOURS[cutOf(v).colour] ?? null);
};
export const inWords = (s: Pick<Stack, 'id' | 'v' | 'n' | 'c'>): string => {
  const name = s.c ? fill(S.cooked, { name: nameOf(s) }) : nameOf(s);
  return s.n > 1 ? `${name} ×${s.n}` : name;
};

const sameChoice = (a: Chosen | null, b: Chosen): boolean => a !== null && JSON.stringify(a) === JSON.stringify(b);

/**
 * What lies before somebody on one side, what they carry on the other. With a container open a tap moves a pile over, and a
 * hold asks how many. With only the floor before them it is the bag screen: a tap chooses, and what can be done stands below.
 */
export function thingsPanel(moves: Moves, on: { close(): void; say(text: string): void; knows?: Knows; /** The face of whoever carries all this, with their wounds, and that of one of the dead whose pockets lie open. */ face: Face; wounds?: () => readonly Wound[]; dead?: Face | null }): ThingsPanel {
  const looting = moves.sources.length > 1;
  let source = 0;
  let chosen: Chosen | null = null;
  let many = 1;
  /** What lay where when it was drawn last. */
  let drawnAs = '';
  /** Which thing the chosen one is, so that no other takes its place. */
  let chosenId: string | undefined;
  const groundAt = (): number => moves.sources.length - 1;

  const tabs = h('div', 'tabs');
  tabs.setAttribute('role', 'tablist');
  const takeAll = button(S.takeAll, () => {
    const all = moves.takeAll(source);
    if (moves.inSource(source).length > 0) on.say(all > 0 ? fill(S.someLeft, { n: all }) : S.noRoom);
    chosen = null;
    refresh();
  });
  const close = button(S.close, on.close);
  const there = h('div', 'pile');
  const mine = portrait(320);
  const theirs = on.dead ? portrait(480) : null;
  if (on.dead) theirs?.show(on.dead);
  const showMine = (): void => mine.show(shownFace(on.face, { look: moves.look, worn: moves.carry.worn, wounds: on.wounds?.() ?? [] }));
  const room = h('span', 'quiet');
  const load = h('div', 'load', h('span', ''), h('i', '', h('b', '')), h('span', 'quiet'));
  const worn = h('div', 'worn');
  const figure = h('canvas', 'figure');
  figure.width = 48;
  figure.height = 72;
  figure.setAttribute('aria-hidden', 'true');
  const holds = h('div', 'holds');
  const detail = h('div', 'detail');
  const element = h(
    'section',
    looting ? 'things looting' : 'things',
    h('header', '', tabs, room, on.knows?.use ? button(on.knows.use.label, on.knows.use.does) : null, takeAll, close),
    h('div', 'there', theirs?.element ?? null, there),
    h('div', 'mine', load, h('div', 'body', mine.element, figure, worn), holds),
    detail,
  );
  element.setAttribute('aria-label', looting ? pieceName((moves.sources[0] as { container: { piece: string } }).container.piece) : S.bagTitle);
  element.setAttribute('role', 'dialog');

  /** What each button stands for, for whoever taps it. */
  const refs = new WeakMap<Element, Chosen>();
  const called = (s: Stack, ref: Chosen): string | null => on.knows?.named?.(s, ref.from === 'worn' || ref.from === 'bag' ? null : ref) ?? null;
  const tile = (s: Stack, ref: Chosen): HTMLButtonElement => {
    const dot = colourOf(s);
    const el = h('button', 'thing', thingPicture(s.id, dot), h('span', 'name', called(s, ref) ?? nameOf(s)), s.n > 1 ? h('span', 'n', String(s.n)) : null, dot ? h('i', 'dot') : null, s.in?.length && ref.from !== 'bag' ? h('span', 'n', '…') : null);
    el.type = 'button';
    const fresh = ref.from === 'worn' || ref.from === 'bag' ? null : moves.freshness(ref)?.is;
    if (fresh && fresh !== 'fresh') el.dataset.fresh = fresh;
    if (s.q !== undefined) el.append(h('i', 'left'));
    el.style.setProperty('--left', `${(s.q ?? 1000) / 10}%`);
    if (dot) el.style.setProperty('--colour', dot);
    el.setAttribute('aria-label', called(s, ref) ?? inWords(s));
    el.setAttribute('aria-pressed', String(sameChoice(chosen, ref)));
    refs.set(el, ref);
    return el;
  };
  const stackOf = (c: Chosen): Stack | undefined => (c.from === 'worn' ? wornIn(moves.look, moves.carry.worn)[c.slot] : c.from === 'bag' ? (moves.carry[c.place] ?? undefined) : moves.stackAt(c));

  /** Nothing is made anew here: the finger is still on the button, and Safari loses one whose button goes. */
  const choose = (c: Chosen | null): void => {
    chosen = c;
    const s = c && stackOf(c);
    chosenId = s?.id;
    many = s ? s.n : 1;
    for (const el of element.querySelectorAll('button.thing')) el.setAttribute('aria-pressed', String(sameChoice(chosen, refs.get(el) as Chosen)));
    showDetail();
  };
  /** A change moves places: what was chosen is let go of unless it is still there. */
  const act = (does: () => unknown): void => {
    const did = does();
    if (did === 0 || did === false) on.say(S.noRoom);
    chosen = null;
    refresh();
  };
  const tap = (c: Chosen): void => {
    if (!looting || c.from === 'worn' || c.from === 'bag') return choose(sameChoice(chosen, c) ? null : c);
    const s = moves.stackAt(c);
    if (!s) return;
    chosen = null;
    const n = c.from === 'source' ? moves.take(c.source, c.at, s.n) : moves.give(c.from, c.at, s.n, source);
    if (n === 0) on.say(S.noRoom);
    else if (n < s.n) on.say(fill(S.someLeft, { n }));
    refresh();
  };

  function showDetail(): void {
    const s = chosen && stackOf(chosen);
    if (!chosen || !s) return void detail.replaceChildren(h('p', 'quiet', looting ? S.lootHint : S.bagHint));
    const c = chosen;
    const { bag } = THINGS[s.id];
    many = Math.max(1, Math.min(many, s.n));
    const count = h('output', '', `${many}`);
    const actions = h('div', 'actions');
    /** What can be done by how they are, which says how many it is about. */
    const own = h('span', 'own');
    const fillOwn = (): void => {
      own.replaceChildren(
        ...(c.from === 'worn' || c.from === 'bag' ? [] : (on.knows?.actions(s, c, many) ?? [])).map((d) => {
          const b = button(d.label, d.does, d.primary ? 'primary' : '');
          b.disabled = d.can === false;
          return b;
        }),
      );
    };
    const slider = h('input', '');
    slider.type = 'range';
    slider.min = '1';
    slider.max = String(s.n);
    slider.value = String(many);
    slider.ariaLabel = S.howMany;
    const set = (n: number): void => {
      many = Math.max(1, Math.min(s.n, n));
      slider.value = String(many);
      count.textContent = `${many}`;
      fillOwn();
    };
    slider.addEventListener('input', () => set(Number(slider.value)));
    const add = (label: string, does: () => unknown, look: '' | 'primary' = '', can = true): void => {
      const b = button(label, () => act(does), look);
      b.disabled = !can;
      actions.append(b);
    };
    const one: Stack = { ...s, n: 1 };
    if (c.from === 'worn') {
      if (c.slot !== 'top' && c.slot !== 'bottom' && c.slot !== 'shoes') add(S.takeOff, () => moves.bare(c.slot), 'primary');
      else actions.append(h('p', 'quiet', S.onlyChanged));
    } else if (c.from === 'bag') {
      add(S.setDown, () => moves.setDown(c.place), 'primary');
      add(S.putDown, () => moves.setDown(c.place, true));
    } else {
      if (c.from === 'source') add(S.take, () => moves.take(c.source, c.at, many), 'primary', moves.room(one, null) > 0);
      else if (source !== groundAt()) add(S.putIn, () => moves.give(c.from as Hold, c.at, many, source), 'primary', moves.room(one, { source }) > 0);
      fillOwn();
      actions.append(own);
      if (isWorn(s.id)) add(S.putOn, () => moves.putOn(c));
      if (bag) add(S.carryIt, () => moves.putOn(c));
      if (c.from !== 'source') {
        // A weapon is taken in the hand by a button of its own.
        for (const hold of HOLDS) if (hold !== c.from && !(hold === 'hands' && isWeapon(s.id)) && litresIn(moves.carry, moves.look, hold) > 0) add(fill(S.moveTo, { hold: S[`hold_${hold}`] }), () => moves.shift(c.from as Hold, c.at, many, hold), '', moves.room(one, hold) > 0);
        add(S.putDown, () => moves.give(c.from as Hold, c.at, many, groundAt()));
      }
    }
    const [less, more] = [button('−', () => set(many - 1)), button('+', () => set(many + 1))];
    less.ariaLabel = S.lessOne;
    more.ariaLabel = S.moreOne;
    const amount = s.n > 1 && c.from !== 'worn' && c.from !== 'bag' ? h('div', 'amount', less, slider, more, count) : null;
    detail.replaceChildren(
      thingPicture(s.id, colourOf(s)),
      h('div', 'words', h('h3', '', called(s, c) ?? inWords(s)), h('p', '', lineOf(s)), h('p', 'state', on.knows?.state(s, c.from === 'worn' || c.from === 'bag' ? null : c) ?? ''), h('p', 'quiet', `${fill(S.each, { w: kilos(weightOf(one)), l: litres(bulkOf(one)) })}${bag ? ` · ${fill(S.holdsLitres, { l: bag.holds })}` : ''}`)),
      h('div', 'does', amount, actions),
    );
  }

  const lies = (): string => [...HOLDS.map((hold) => listIn(moves.carry, hold)), ...moves.sources.map((_, i) => moves.inSource(i))].map((list) => list.map((s) => `${s.id}${s.n}`).join()).join(';');
  let drawn: Look | null = null;
  function refresh(): void {
    source = Math.min(source, groundAt());
    drawnAs = lies();
    chosenId = chosen ? stackOf(chosen)?.id : undefined;
    const { carry, look } = moves;
    tabs.replaceChildren(
      ...moves.sources.map((o, i) => {
        const tab = button(o.kind === 'ground' ? S.onGround : pieceName(o.container.piece), () => {
          source = i;
          chosen = null;
          refresh();
        });
        tab.setAttribute('role', 'tab');
        tab.ariaSelected = String(i === source);
        return tab;
      }),
    );
    const now = moves.sources[source];
    const list = moves.inSource(source);
    room.textContent = now?.kind === 'container' ? fill(S.litres, { used: litres(bulkOfAll(list)), all: now.container.litres }) : '';
    takeAll.disabled = list.length === 0;
    there.replaceChildren(...(list.length > 0 ? list.map((s, at) => tile(s, { from: 'source', source, at })) : [h('p', 'quiet', now?.kind === 'ground' ? S.nothingOnGround : S.nothingHere)]));

    const grams = felt(carry);
    const { runs } = paceOf(grams);
    const [say, bar, state] = [...load.children] as [HTMLElement, HTMLElement, HTMLElement];
    say.textContent = fill(S.burden, { kg: (grams / 1000).toFixed(1) });
    bar.style.setProperty('--full', `${Math.min(100, (grams / LOADS.most) * 100)}%`);
    load.dataset.state = grams <= LOADS.easy ? 'easy' : runs ? 'slow' : grams < LOADS.most * 0.97 ? 'heavy' : 'full';
    state.textContent = S[`load_${load.dataset.state as 'easy' | 'slow' | 'heavy' | 'full'}`];

    worn.replaceChildren(...Object.entries(wornIn(look, carry.worn)).map(([slot, s]) => tile(s, { from: 'worn', slot: slot as WornSlot })));
    if (drawn !== look) {
      drawn = look;
      figure.getContext('2d')?.putImageData(new ImageData(drawCell(look, 0, 0), 48, 72), 0, 0);
    }
    showMine();
    if (theirs) theirs.element.hidden = source !== 0;
    holds.replaceChildren(
      // What they hold to fight with comes first.
      ...(['held', ...HOLDS.filter((o) => o !== 'held')] as const).flatMap((hold): HTMLElement[] => {
        const all = litresIn(carry, look, hold);
        const held = listIn(carry, hold);
        if (all === 0 && held.length === 0) return [];
        const place = (PLACES as readonly Hold[]).includes(hold) ? (hold as Place) : null;
        const title = h('h3', '', place ? `${S[`hold_${hold}`]} · ${nameOf(carry[place] as Stack)}` : S[`hold_${hold}`], hold === 'held' ? null : h('span', 'quiet', fill(S.litres, { used: litres(usedIn(carry, hold)), all: litres(all) })));
        const bag = place && tile(carry[place] as Stack, { from: 'bag', place });
        bag?.classList.add('bag');
        return [h('section', '', title, h('div', 'pile', bag, ...held.map((s, at) => tile(s, { from: hold, at }))))];
      }),
    );
    showDetail();
  }

  const off = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** A finger on a thing: a short one taps, one that stays chooses. */
  followFingers<{ el: Element; ref: Chosen; x: number; y: number; held: boolean }>(
    element,
    {
      down(e) {
        clearTimeout(timer);
        const el = e.button === 0 ? (e.target as Element | null)?.closest('button.thing') : null;
        const ref = el && refs.get(el);
        if (!el || !ref) return null;
        const was = { el, ref, x: e.clientX, y: e.clientY, held: false };
        timer = setTimeout(() => {
          was.held = true;
          choose(ref);
        }, HOLD_MS);
        return was;
      },
      move(e, was) {
        if (Math.hypot(e.clientX - was.x, e.clientY - was.y) > STILL) clearTimeout(timer);
      },
      gone(_, was, lifted) {
        clearTimeout(timer);
        if (lifted && !was.held && Math.hypot(lifted.clientX - was.x, lifted.clientY - was.y) <= STILL) tap(was.ref);
      },
    },
    off.signal,
  );
  // Whoever goes by keys presses a button without any finger.
  element.addEventListener('click', (e) => {
    const el = e.detail === 0 ? (e.target as Element | null)?.closest('button.thing') : null;
    const ref = el && refs.get(el);
    if (ref) tap(ref);
  }, { signal: off.signal });
  element.addEventListener('contextmenu', (e) => e.preventDefault(), { signal: off.signal });

  refresh();
  return {
    element,
    refresh,
    sync() {
      showMine();
      if (lies() === drawnAs) return;
      if (chosen && stackOf(chosen)?.id !== chosenId) chosen = null;
      refresh();
    },
    choose(nth) {
      const el = element.querySelectorAll('button.thing')[nth];
      const ref = el && refs.get(el);
      if (ref) choose(ref);
    },
    stop() {
      clearTimeout(timer);
      off.abort();
      mine.stop();
      theirs?.stop();
    },
  };
}
