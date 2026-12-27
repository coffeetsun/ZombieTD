import { RATES } from '../content/time.ts';
import { S } from '../content/strings/zh.ts';
import { fill } from '../core/fill.ts';
import type { Clock } from '../sim/world/clock.ts';
import { h, thumbButton } from './dom.ts';
import { hourText } from './lookPanel.ts';

/** The hour as it is told, to ten minutes: nobody counts the minutes any more. */
export const clockText = ({ day, minute }: Clock): string => fill(S.dayHour, { day, hour: hourText(Math.floor(minute / 10) / 6) });

export interface ClockPanel {
  readonly element: HTMLElement;
  show(now: { clock: Clock; paused: boolean; rate: number; hidden?: boolean }): void;
}

/** The day and the hour, the button that stops everything, and how fast time goes. */
export function clockPanel(on: { pause(): void; rate(rate: number): void; body(): void }): ClockPanel {
  const told = thumbButton('', on.body);
  told.className = 'hour';
  const pause = thumbButton('❚❚', on.pause);
  pause.className = 'pause';
  const rates = RATES.map((rate) => {
    const b = thumbButton(`${rate}×`, () => on.rate(rate));
    b.ariaLabel = fill(S.timesFast, { n: rate });
    return { rate, b };
  });
  const row = h('div', 'rates', pause, ...rates.map((r) => r.b));
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', S.speed);
  const element = h('section', 'clock', told, row);
  let shown = '';
  return {
    element,
    show({ clock, paused, rate, hidden = false }) {
      const text = clockText(clock);
      const name = `${text} ${paused} ${rate} ${hidden}`;
      if (name === shown) return;
      shown = name;
      element.hidden = hidden;
      told.textContent = text;
      pause.textContent = paused ? '▶' : '❚❚';
      pause.ariaLabel = paused ? S.resume : S.pause;
      pause.ariaPressed = `${paused}`;
      element.classList.toggle('paused', paused);
      for (const r of rates) r.b.ariaPressed = `${!paused && r.rate === rate}`;
    },
  };
}
