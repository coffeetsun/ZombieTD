type Child = Node | string | null;

/** Makes an element with a class and children. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className !== '') el.className = className;
  el.append(...children.filter((c) => c !== null));
  return el;
}

export function button(label: string, onTap: () => void, look: '' | 'primary' | 'danger' = ''): HTMLButtonElement {
  const el = h('button', look, label);
  el.type = 'button';
  el.addEventListener('click', onTap);
  return el;
}

/** Milliseconds after a finger was lifted within which a click is still that finger's. */
const SAME_TAP = 700;

/**
 * A button for one thumb while the other one steers. Browsers tell of a click only for the first finger on the glass,
 * so any finger counts as it is lifted from the button; a mouse, a key and a reader of the screen click.
 */
export function thumbButton(label: string, onTap: () => void): HTMLButtonElement {
  let lifted = Number.NEGATIVE_INFINITY;
  const el = button(label, () => undefined);
  el.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || el.disabled) return;
    const { left, right, top, bottom } = el.getBoundingClientRect();
    // It slid off the button: they thought better of it.
    if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) return;
    lifted = e.timeStamp;
    onTap();
  });
  el.addEventListener('click', (e) => {
    if (e.timeStamp - lifted > SAME_TAP) onTap();
  });
  return el;
}

export const randomId = (): string => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
