import { NOISES } from '../content/zombies.ts';
import { S } from '../content/strings/zh.ts';
import { h, thumbButton } from './dom.ts';

/** What the right thumb can do just now, and how loud the person is. */
export interface ActionsShown {
  /** The door they stand beside: whether it is open, and whether nobody stands in it. Null for none. */
  door: { open: boolean; free: boolean } | null;
  crouched: boolean;
  /** Metres that they can be heard. */
  loud: number;
}

export interface Actions {
  readonly element: HTMLElement;
  show(now: ActionsShown): void;
}

/** From so many metres on each bar of the meter is lit: a crouching step lights one, a walk two, a door three, and running all. */
const BARS = [0.5, NOISES.walk - 0.5, NOISES.door - 1, 10, NOISES.run - 1] as const;
export const barsOf = (loud: number): number => BARS.filter((from) => loud >= from).length;

/** The buttons at the lower right, where the right thumb rests, and over them the meter of how loud one is. */
export function actions(on: { door(): void; crouch(): void }): Actions {
  const door = thumbButton(S.shutDoor, on.door);
  door.hidden = true;
  const crouch = thumbButton(S.crouch, on.crouch);
  const bars = BARS.map(() => h('i', ''));
  const meter = h('div', 'loud', h('span', '', S.loudness), ...bars);
  meter.setAttribute('role', 'meter');
  meter.setAttribute('aria-label', S.loudness);
  meter.ariaValueMin = '0';
  meter.ariaValueMax = `${BARS.length}`;
  const element = h('div', 'actions-right', meter, door, crouch);
  let shown = '';
  return {
    element,
    show(now) {
      const lit = barsOf(now.loud);
      const name = `${lit} ${now.crouched} ${now.door?.open} ${now.door?.free}`;
      if (name === shown) return;
      shown = name;
      door.hidden = now.door === null;
      door.textContent = now.door?.open ? S.shutDoor : S.openDoor;
      door.disabled = now.door !== null && now.door.open && !now.door.free;
      crouch.textContent = now.crouched ? S.standUp : S.crouch;
      crouch.ariaPressed = `${now.crouched}`;
      bars.forEach((b, i) => b.classList.toggle('lit', i < lit));
      meter.classList.toggle('high', lit >= 4);
      meter.ariaValueNow = `${lit}`;
    },
  };
}
