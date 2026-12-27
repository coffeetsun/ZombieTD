import { S } from '../content/strings/zh.ts';
import { button, h } from './dom.ts';

/** What a floor is called on a lift's buttons: the ground floor is 1, and basements count down as B1, B2. */
export const floorLabel = (floor: number): string => (floor < 0 ? `B${-floor}` : `${floor + 1}`);

export interface LiftPanel {
  readonly element: HTMLElement;
  /**
   * Shows the floors of the lift that somebody is in, the highest first, or nothing. While one rides there are no
   * buttons, only which floor goes by and which way.
   */
  show(lift: { floors: readonly number[]; floor: number; platform?: number } | null, ride?: { at: number; way: -1 | 0 | 1 } | null): void;
}

/** The buttons in a lift. */
export function liftPanel(onChoose: (floor: number) => void): LiftPanel {
  const keys = h('div', 'keys');
  const element = h('section', 'lift', h('h2', '', S.lift), keys);
  element.setAttribute('aria-label', S.lift);
  element.hidden = true;
  let shown = '';
  return {
    element,
    show(lift, ride = null) {
      if (ride) {
        const now = `${ride.way > 0 ? '▲' : ride.way < 0 ? '▼' : ''} ${floorLabel(Math.round(ride.at))}`;
        if (now === shown) return;
        shown = now;
        element.hidden = false;
        return void keys.replaceChildren(h('p', 'passing', now));
      }
      const name = lift ? `${lift.floor}: ${lift.floors.join()}` : '';
      if (name === shown) return;
      shown = name;
      element.hidden = lift === null;
      if (!lift) return;
      const buttons = lift.floors.toSorted((a, b) => b - a).map((floor) => {
        const key = button(floor === lift.platform ? S.platformFloor : floorLabel(floor), () => onChoose(floor));
        // The floor one is on cannot be ridden to.
        key.disabled = floor === lift.floor;
        if (key.disabled) key.ariaCurrent = 'true';
        return key;
      });
      keys.replaceChildren(...buttons);
      keys.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
    },
  };
}
