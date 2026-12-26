import { S } from '../content/strings/zh.ts';
import { button, h } from './dom.ts';

/** What the right thumb can do just now. */
export interface ActionsShown {
  /** The door they stand beside: whether it is open, and whether nobody stands in it. Null for none. */
  door: { open: boolean; free: boolean } | null;
}

export interface Actions {
  readonly element: HTMLElement;
  show(now: ActionsShown): void;
}

/** The buttons at the lower right, where the right thumb rests. */
export function actions(on: { door(): void }): Actions {
  const door = button(S.shutDoor, on.door);
  door.hidden = true;
  const element = h('div', 'actions-right', door);
  let shown = '';
  return {
    element,
    show(now) {
      const name = JSON.stringify(now);
      if (name === shown) return;
      shown = name;
      door.hidden = now.door === null;
      door.textContent = now.door?.open ? S.shutDoor : S.openDoor;
      door.disabled = now.door !== null && now.door.open && !now.door.free;
    },
  };
}
