import { S } from '../content/strings/zh.ts';
import { button, h } from './dom.ts';

/** One thing that can be done at a bed, a tap or a stove. */
export interface Choice {
  /** What it is about, where the label alone does not say: another one means another button. */
  key?: string;
  label: string;
  primary?: boolean;
  can?: boolean;
  does(): void;
}
export interface Menu {
  title: string;
  lines: readonly string[];
  choices: readonly Choice[];
}
export interface UseMenu {
  readonly element: HTMLElement;
  /** Null for none. */
  show(menu: Menu | null): void;
}

/** What can be done where somebody stands, sits or lies, in the middle below. The world goes on behind it. */
export function useMenu(close: () => void): UseMenu {
  const element = h('section', 'using');
  element.setAttribute('role', 'dialog');
  element.hidden = true;
  let shown = '';
  return {
    element,
    show(menu) {
      const name = menu ? JSON.stringify([menu.title, menu.lines, menu.choices.map((c) => [c.key, c.label, c.can, c.primary])]) : '';
      if (name === shown) return;
      shown = name;
      element.hidden = menu === null;
      if (!menu) return;
      element.setAttribute('aria-label', menu.title);
      const shut = button(S.getUp, close);
      const choices = menu.choices.map((c) => {
        const b = button(c.label, c.does, c.primary ? 'primary' : '');
        b.disabled = c.can === false;
        return b;
      });
      element.replaceChildren(h('header', '', h('h2', '', menu.title), shut), ...menu.lines.map((l) => h('p', '', l)), h('div', 'choices', ...choices));
      if (menu.title !== S.sitting && menu.title !== S.lying && menu.title !== S.onFloor) shut.textContent = S.close;
    },
  };
}
