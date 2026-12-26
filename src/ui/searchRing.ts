import { h } from './dom.ts';

export interface SearchRing {
  element: HTMLElement;
  /** How far the search is, and where on the screen, in points. Null for none. */
  show(now: { share: number; x: number; y: number } | null): void;
}

/** A ring that fills while somebody searches, over the thing that they search. */
export function searchRing(): SearchRing {
  const element = h('div', 'searching');
  element.setAttribute('aria-hidden', 'true');
  element.hidden = true;
  return {
    element,
    show(now) {
      element.hidden = now === null;
      if (!now) return;
      element.style.setProperty('--share', `${(now.share * 360).toFixed(1)}deg`);
      element.style.transform = `translate(${now.x.toFixed(1)}px, ${now.y.toFixed(1)}px)`;
    },
  };
}
