import { NOISES } from '../content/zombies.ts';
import { S } from '../content/strings/zh.ts';
import { fill } from '../core/fill.ts';
import { h, thumbButton } from './dom.ts';

/** What the right thumb can do just now, and how loud the person is. */
export interface ActionsShown {
  /** The door they stand beside: whether it is open, and whether nobody stands in it. Null for none. */
  door: { open: boolean; free: boolean; /** Locked, and not from this side. */ locked?: boolean } | null;
  /** They could lock it. */
  lock?: boolean;
  /** The gun in their hand: rounds in it, how many it has room for, and how many more they carry. */
  gun?: { in: number; holds: number; more: number } | null;
  crouched: boolean;
  /** What can be used from where they stand, by its word; whether the lamp of the room and their own are on. Null for none. */
  use?: string | null;
  /** What can be climbed from there, or done for climbing, by its word. */
  climb?: string | null;
  lamp?: boolean | null;
  torch?: boolean | null;
  /** How much breath is left, while it is not all there. */
  breath?: { share: number; winded: boolean } | null;
  /** Metres that they can be heard. */
  loud: number;
}

export interface Actions {
  readonly element: HTMLElement;
  show(now: ActionsShown): void;
}

/** From so many metres on each bar of the meter is lit: a crouching step lights one, a walk two, a door three, running four, and what is louder than that all. */
const BARS = [0.5, NOISES.walk - 0.5, NOISES.door - 1, NOISES.run - 0.5, NOISES.run + 0.5] as const;
export const barsOf = (loud: number): number => BARS.filter((from) => loud >= from).length;

/** The buttons at the lower right, where the right thumb rests, and over them the meter of how loud one is. */
export function actions(on: { door(): void; lock?(): void; crouch(): void; use?(): void; lamp?(): void; torch?(): void; load?(): void; climb?(): void }): Actions {
  const more = (act: (() => void) | undefined): HTMLButtonElement => {
    const b = thumbButton('', () => act?.());
    b.hidden = true;
    return b;
  };
  const [use, climb, lamp, torch, lock, load] = [more(on.use), more(on.climb), more(on.lamp), more(on.torch), more(on.lock), more(on.load)];
  lock.textContent = S.lockDoor;
  const breath = h('div', 'breath', h('i', ''));
  breath.setAttribute('role', 'meter');
  breath.setAttribute('aria-label', S.need_stamina);
  breath.hidden = true;
  const door = thumbButton(S.shutDoor, on.door);
  door.hidden = true;
  const crouch = thumbButton(S.crouch, on.crouch);
  const bars = BARS.map(() => h('i', ''));
  const meter = h('div', 'loud', h('span', '', S.loudness), ...bars);
  meter.setAttribute('role', 'meter');
  meter.setAttribute('aria-label', S.loudness);
  meter.ariaValueMin = '0';
  meter.ariaValueMax = `${BARS.length}`;
  const element = h('div', 'actions-right', breath, meter, load, climb, use, lamp, torch, lock, door, crouch);
  let shown = '';
  return {
    element,
    show(now) {
      breath.hidden = !now.breath;
      if (now.breath) {
        breath.style.setProperty('--left', `${Math.round(now.breath.share * 100)}%`);
        breath.classList.toggle('winded', now.breath.winded);
        breath.ariaValueNow = `${Math.round(now.breath.share * 100)}`;
      }
      const lit = barsOf(now.loud);
      const name = `${lit} ${now.crouched} ${now.door?.open} ${now.door?.free} ${now.door?.locked} ${now.lock} ${now.use} ${now.climb} ${now.lamp} ${now.torch} ${now.gun?.in} ${now.gun?.holds} ${(now.gun?.more ?? 0) > 0}`;
      if (name === shown) return;
      shown = name;
      door.hidden = now.door === null;
      door.textContent = now.door?.open ? S.shutDoor : now.door?.locked ? S.doorLocked : S.openDoor;
      lock.hidden = !now.lock;
      door.disabled = now.door !== null && now.door.open && !now.door.free;
      load.hidden = !now.gun;
      if (now.gun) {
        load.disabled = now.gun.in >= now.gun.holds || now.gun.more === 0;
        load.textContent = fill(load.disabled ? S.roundsShown : S.loadShown, { n: now.gun.in, of: now.gun.holds });
      }
      climb.hidden = !now.climb;
      climb.textContent = now.climb ?? '';
      use.hidden = !now.use;
      use.textContent = now.use ?? '';
      lamp.hidden = now.lamp == null;
      lamp.textContent = now.lamp ? S.lampOff : S.lampOn;
      torch.hidden = now.torch == null;
      torch.textContent = S.torchOn;
      torch.ariaPressed = `${now.torch ?? false}`;
      crouch.textContent = now.crouched ? S.standUp : S.crouch;
      crouch.ariaPressed = `${now.crouched}`;
      bars.forEach((b, i) => b.classList.toggle('lit', i < lit));
      meter.classList.toggle('high', lit >= 4);
      meter.ariaValueNow = `${lit}`;
    },
  };
}
