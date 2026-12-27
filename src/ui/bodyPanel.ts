import { drawCell } from '../art/person/sheet.ts';
import { type Effect, HEALTH, STAMINA } from '../content/body.ts';
import { S } from '../content/strings/zh.ts';
import { fill } from '../core/fill.ts';
import { type Body, isIll, isWorse, type NeedName, stagesOf } from '../sim/body/body.ts';
import type { Look } from '../sim/person/look.ts';
import type { Clock } from '../sim/world/clock.ts';
import type { Tap } from '../sim/world/utilities.ts';
import { button, h } from './dom.ts';
import { hourText } from './lookPanel.ts';
import { type Icon, icon } from './icons.ts';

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

export interface BodyFacts {
  body: Body;
  minute: number;
  effect: Effect;
  power: 'on' | 'failing' | 'off';
  tap: Tap;
  /** The moment that the game would go back to, or null while there is none. */
  kept: Clock | null;
}

export interface BodyPanel {
  readonly element: HTMLElement;
  show(now: BodyFacts): void;
}

/** The body in full, in words: how each need is, what it does to them, and whether there is power and water in the town. */
export function bodyPanel(look: Look, close: () => void): BodyPanel {
  const figure = h('canvas', 'figure');
  figure.width = 48;
  figure.height = 72;
  figure.setAttribute('aria-hidden', 'true');
  figure.getContext('2d')?.putImageData(new ImageData(drawCell(look, 0, 0), 48, 72), 0, 0);
  const rows = h('dl', '');
  const line = h('p', '');
  const town = h('p', 'quiet');
  const shut = button(S.close, close);
  const element = h('section', 'bodily', h('header', '', h('h2', '', S.body), shut), h('div', 'inner', figure, rows), line, town);
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', S.body);
  let shown = '';
  return {
    element,
    show({ body, minute, effect, power, tap, kept }) {
      const stages = stagesOf(body);
      const health = healthOf(body);
      const all: [Icon | null, string, string, Tone][] = [
        ['food', S.need_food, needWord('food', stages.food), TONE[stages.food]],
        ['water', S.need_water, needWord('water', stages.water), TONE[stages.water]],
        ['rest', S.need_rest, needWord('rest', stages.rest), TONE[stages.rest]],
        [null, S.need_stamina, body.winded ? S.stamina_winded : body.stamina < 0.6 ? S.stamina_low : S.stamina_fine, body.winded ? 'bad' : body.stamina < 0.6 ? 'low' : 'good'],
        ['health', S.need_health, health.word, health.tone],
      ];
      const ill = isIll(body, minute);
      const goes = !effect.runs && !body.winded ? S.goesOnlyWalks : effect.pace < 0.97 || effect.breath > 1.2 ? S.goesSlow : S.goesAsUsual;
      const facts = [`${S.powerIs}：${S[`power_${power}`]}`, `${S.waterIs}：${S[`water_${tap}`]}`, ...(kept ? [fill(S.sleptLast, { day: kept.day, hour: hourText(kept.minute / 60) })] : [])];
      const name = JSON.stringify([all, ill, goes, facts]);
      if (name === shown) return;
      shown = name;
      rows.replaceChildren(...all.map(([sign, what, word, tone]) => h('div', tone, sign ? icon(sign) : h('i', 'icon none'), h('dt', '', what), h('dd', '', word))));
      line.textContent = ill ? `${S.ill}。${S.illLine}` : goes;
      town.textContent = facts.join(' · ');
    },
  };
}
/** How much breath is left as it is shown: nothing while all of it is there. */
export const breathShown = ({ stamina, winded }: Body): { share: number; winded: boolean } | null => (stamina > 0.97 ? null : { share: stamina, winded: winded || stamina < STAMINA.again * 0.5 });
