import { S } from '../content/strings/zh.ts';
import type { Death } from '../sim/body/body.ts';
import type { Clock } from '../sim/world/clock.ts';
import { clockText } from './clockPanel.ts';
import type { Face } from '../sim/person/face.ts';
import { button, h } from './dom.ts';
import { portrait } from './portrait.ts';

export interface Night {
  readonly element: HTMLElement;
  /** Null while nobody sleeps. Whoever fell down for want of sleep has no button to wake by. */
  show(clock: Clock | null, wakes?: boolean): void;
}
/** The dark over the picture while somebody sleeps, with the hours going by. */
export function night(wake: () => void): Night {
  const hour = h('p', 'hour');
  const up = button(S.wakeUp, wake);
  const element = h('div', 'asleep', h('p', '', S.asleep), hour, up);
  element.setAttribute('role', 'status');
  element.hidden = true;
  let shown = '';
  return {
    element,
    show(clock, wakes = true) {
      up.hidden = !wakes;
      const text = clock ? clockText(clock) : '';
      if (text === shown) return;
      shown = text;
      element.hidden = clock === null;
      hour.textContent = text;
    },
  };
}

/** The end of a life, with the face of whoever it was, and the moment that it goes back to. */
export function deathScreen({ of, clock, back, face }: { of: Death; clock: Clock; back: Clock; face: Face }, again: () => void, words: (text: string, of: Clock) => string): HTMLElement {
  const go = button(S.goBack, () => {
    go.disabled = true;
    again();
  }, 'primary');
  const drawn = portrait(480);
  drawn.show(face);
  const element = h('div', 'dead', drawn.element, h('h1', '', S.died), h('p', '', words(S[`died_${of}`], clock)), h('p', '', S.goesBack.replace('{when}', words(S.whenDay, back))), go);
  element.setAttribute('role', 'alertdialog');
  return element;
}
