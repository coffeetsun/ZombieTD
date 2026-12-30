import { askPortrait, type View } from '../render/portraits.ts';
import type { Face } from '../sim/person/face.ts';
import { h } from './dom.ts';

/** What a portrait shows of the drawn square: all but its sides. */
const WHOLE: View = [0.05, 0, 0.9, 1];

export interface Portrait {
  readonly element: HTMLCanvasElement;
  /** Makes the picture when it is another face than the one that is there. The old one stays until then. */
  show(face: Face): void;
  /** Nobody waits for it any more. */
  stop(): void;
}
/** A drawn portrait on a screen, so many pixels high. */
export function portrait(high = 640, of = 'portrait'): Portrait {
  const element = h('canvas', of);
  element.height = high;
  element.width = Math.round(high * WHOLE[2]);
  element.setAttribute('aria-hidden', 'true');
  let shown = '';
  let forget = (): void => undefined;
  return {
    element,
    show(face) {
      const name = JSON.stringify(face);
      if (name === shown) return;
      shown = name;
      delete element.dataset.made;
      forget();
      forget = askPortrait({
        face, view: WHOLE, w: element.width, h: element.height,
        done: (picture) => {
          element.getContext('2d')?.putImageData(picture, 0, 0);
          element.dataset.made = '1';
        },
      }, true);
    },
    stop() {
      forget();
      // One that was not finished is asked for again.
      if (!element.dataset.made) shown = '';
    },
  };
}
