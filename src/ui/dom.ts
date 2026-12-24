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

export const randomId = (): string => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
