import { h } from './dom.ts';

const SHOWN_MS = 4000;
const FADE_MS = 400;

let layer: HTMLElement | null = null;

/** Shows one line that goes away by itself. */
export function notify(text: string): void {
  if (layer === null) {
    layer = h('div', 'notices');
    layer.setAttribute('role', 'status');
    document.body.append(layer);
  }
  const line = h('p', 'notice', text);
  layer.replaceChildren(line);
  setTimeout(() => line.classList.add('gone'), SHOWN_MS);
  setTimeout(() => line.remove(), SHOWN_MS + FADE_MS);
}

/** Fills the screen with a message and stays: the game cannot go on. */
export function fatal(text: string): void {
  const screen = h('div', 'fatal', h('p', '', text));
  screen.setAttribute('role', 'alert');
  document.body.append(screen);
}
