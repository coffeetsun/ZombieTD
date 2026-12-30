import { type Effect, HEALTH, STAMINA } from '../content/body.ts';
import { S } from '../content/strings/zh.ts';
import { fill } from '../core/fill.ts';
import { type Body, isIll, isWorse, type NeedName, stagesOf } from '../sim/body/body.ts';
import { bleeding } from '../sim/body/wounds.ts';
import { drawWounds } from './woundFigure.ts';
import type { Face } from '../sim/person/face.ts';
import { type Seen, shownFace } from '../sim/person/faceLook.ts';
import type { Clock } from '../sim/world/clock.ts';
import type { Tap } from '../sim/world/utilities.ts';
import { button, h } from './dom.ts';
import { hourText } from './lookPanel.ts';
import { type Icon, icon } from './icons.ts';
import { portrait } from './portrait.ts';

/** How bad something is, for its colour. */
type Tone = 'good' | 'low' | 'bad' | 'worst';
interface Sign { icon: Icon; word: string; tone: Tone }

const TONE = { fine: 'good', low: 'low', bad: 'bad', worst: 'worst', dying: 'worst' } as const;
const needWord = (need: NeedName, stage: keyof typeof TONE): string => S[`${need}_${need === 'rest' && stage === 'dying' ? 'worst' : stage}` as keyof typeof S];
const healthOf = ({ health }: Body): { word: string; tone: Tone } => (health < HEALTH.bad ? { word: S.health_bad, tone: 'worst' } : health < HEALTH.low ? { word: S.health_low, tone: 'bad' } : { word: S.health_fine, tone: 'good' });

/** What is worth a word on the screen just now: nothing while somebody is well. */
export function signsOf(body: Body, minute: number): Sign[] {
  const stages = stagesOf(body);
  const out: Sign[] = [];
  for (const need of ['water', 'food', 'rest'] as const) if (isWorse(stages[need], 'fine')) out.push({ icon: need, word: needWord(need, stages[need]), tone: TONE[stages[need]] });
  if (bleeding(body, minute) > 0) out.push({ icon: 'blood', word: S.bleeding, tone: 'worst' });
  if (isIll(body, minute, 'fever')) out.push({ icon: 'fever', word: S.fever, tone: 'bad' });
  if (isIll(body, minute, 'fester')) out.push({ icon: 'fester', word: S.fester, tone: 'bad' });
  if (isIll(body, minute)) out.push({ icon: 'ill', word: S.ill, tone: 'bad' });
  const health = healthOf(body);
  if (health.tone !== 'good') out.push({ icon: 'health', ...health });
  return out;
}

export interface Signs {
  readonly element: HTMLElement;
  show(body: Body, minute: number, hidden?: boolean): void;
}
/** Words with a small sign under the clock, only while they matter. A tap opens the panel of the body. */
export function signs(open: () => void): Signs {
  const element = h('div', 'signs');
  element.setAttribute('role', 'status');
  let shown = '';
  return {
    element,
    show(body, minute, hidden = false) {
      const now = hidden ? [] : signsOf(body, minute);
      const name = now.map((s) => s.word).join();
      if (name === shown) return;
      shown = name;
      element.replaceChildren(...now.map((s) => {
        const b = button('', open);
        b.className = `sign ${s.tone}`;
        b.append(icon(s.icon), s.word);
        return b;
      }));
    },
  };
}

/** A wound in words, and what can be done about it with what is at hand. */
export interface WoundLine {
  title: string;
  tone: Tone;
  /** How it is, and what it takes from them. */
  states: string;
  takes: string;
  hint?: string | null;
  choices: readonly { label: string; can: boolean; does(): void }[];
}

export interface BodyFacts {
  body: Body;
  minute: number;
  effect: Effect;
  power: 'on' | 'failing' | 'off';
  tap: Tap;
  /** The moment that the game would go back to, or null while there is none. */
  kept: Clock | null;
  wounds?: readonly WoundLine[];
  /** Pills that they have which would do something now. */
  pills?: WoundLine['choices'];
}

export interface BodyPanel {
  readonly element: HTMLElement;
  show(now: BodyFacts): void;
  stop(): void;
}

/** The body in full, in words: how each need is, what it does to them, and whether there is power and water in the town. */
export function bodyPanel(face: Face, seen: Omit<Seen, 'wounds'>, close: () => void): BodyPanel {
  const drawn = portrait(360);
  const marks = h('canvas', 'marks');
  marks.setAttribute('aria-hidden', 'true');
  const hurts = h('div', 'hurts');
  const rows = h('dl', '');
  const line = h('p', '');
  const town = h('p', 'quiet');
  const shut = button(S.close, close);
  const element = h('section', 'bodily', h('header', '', h('h2', '', S.body), shut), h('div', 'inner', drawn.element, marks, rows), line, hurts, town);
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', S.body);
  let shown = '';
  return {
    element,
    stop: drawn.stop,
    show({ body, minute, effect, power, tap, kept, wounds = [], pills = [] }) {
      drawn.show(shownFace(face, { ...seen, wounds: body.wounds }));
      const stages = stagesOf(body);
      const health = healthOf(body);
      const all: [Icon, string, string, Tone][] = [
        ['food', S.need_food, needWord('food', stages.food), TONE[stages.food]],
        ['water', S.need_water, needWord('water', stages.water), TONE[stages.water]],
        ['rest', S.need_rest, needWord('rest', stages.rest), TONE[stages.rest]],
        ['breath', S.need_stamina, body.winded ? S.stamina_winded : body.stamina < 0.6 ? S.stamina_low : S.stamina_fine, body.winded ? 'bad' : body.stamina < 0.6 ? 'low' : 'good'],
        ['health', S.need_health, health.word, health.tone],
      ];
      const [ill, fever, fester] = [isIll(body, minute), isIll(body, minute, 'fever'), isIll(body, minute, 'fester')];
      const goes = !effect.runs && !body.winded ? S.goesOnlyWalks : effect.pace < 0.97 || effect.breath > 1.2 ? S.goesSlow : S.goesAsUsual;
      const facts = [`${S.powerIs}：${S[`power_${power}`]}`, `${S.waterIs}：${S[`water_${tap}`]}`, ...(kept ? [fill(S.sleptLast, { day: kept.day, hour: hourText(kept.minute / 60) })] : [])];
      const says = [...(fever ? [`${S.fever}。${S.feverLine}`] : []), ...(fester ? [`${S.fester}。${S.festerLine}`] : []), ...(ill ? [`${S.ill}。${S.illLine}`] : [])];
      const name = JSON.stringify([all, says, goes, facts, wounds, pills]);
      if (name === shown) return;
      shown = name;
      rows.replaceChildren(...all.map(([sign, what, word, tone]) => h('div', tone, icon(sign), h('dt', '', what), h('dd', '', word))));
      line.textContent = says.length > 0 ? says.join(' ') : goes;
      // Whoever is hurt sees where.
      marks.hidden = body.wounds.length === 0;
      element.classList.toggle('hurt', !marks.hidden);
      if (body.wounds.length > 0) drawWounds(marks, body.wounds, minute);
      const buttons = (choices: WoundLine['choices']): HTMLElement | null => (choices.length === 0 ? null : h('div', 'choices', ...choices.map((c) => {
        const b = button(c.label, c.does);
        b.disabled = !c.can;
        return b;
      })));
      hurts.replaceChildren(
        ...wounds.map((w) => h('section', w.tone, h('h3', '', w.title, h('span', '', w.states)), h('p', 'quiet', w.takes), w.hint ? h('p', 'quiet', w.hint) : null, buttons(w.choices))),
        ...(pills.length > 0 ? [h('section', '', buttons(pills))] : []),
      );
      town.textContent = facts.join(' · ');
    },
  };
}
/** How much breath is left as it is shown: nothing while all of it is there. */
export const breathShown = ({ stamina, winded }: Body): { share: number; winded: boolean } | null => (stamina > 0.97 ? null : { share: stamina, winded: winded || stamina < STAMINA.again * 0.5 });
