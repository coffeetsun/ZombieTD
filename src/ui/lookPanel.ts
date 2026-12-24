import { S } from '../content/strings/zh.ts';
import { type Weather, WEATHERS } from '../content/sky.ts';
import { button, h } from './dom.ts';

/** What is chosen in the panel. Null leaves it to the game. */
export interface LookChoice {
  hour: number | null;
  weather: Weather | null;
}

export const hourText = (hour: number): string => {
  const minutes = Math.round((hour % 24) * 60);
  return `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
};

/**
 * A button, and a small panel to look at the place at any hour and in any weather. It only changes what is shown.
 * `hourNow` is what the slider begins from while the hour is the game's own.
 */
export function lookPanel(choice: LookChoice, hourNow: () => number, onChange: (choice: LookChoice) => void): { toggle: HTMLButtonElement; panel: HTMLElement } {
  let now: LookChoice = { ...choice };
  const slider = h('input', '');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '24';
  slider.step = '0.25';
  slider.ariaLabel = S.time;
  const told = h('output', '');
  const set = (next: Partial<LookChoice>): void => {
    now = { ...now, ...next };
    paint();
    onChange(now);
  };
  const autoTime = button(S.auto, () => set({ hour: null }));
  const weathers = ([null, ...WEATHERS] as const).map((weather) => ({ weather, el: button(weather === null ? S.auto : S[`weather_${weather}`], () => set({ weather })) }));
  const paint = (): void => {
    const hour = now.hour ?? hourNow();
    slider.value = String(hour);
    told.textContent = hourText(hour);
    autoTime.ariaPressed = String(now.hour === null);
    for (const { weather, el } of weathers) el.ariaPressed = String(weather === now.weather);
  };
  slider.addEventListener('input', () => set({ hour: Number(slider.value) }));
  const panel = h('div', 'look', h('div', 'row', h('span', '', S.time), slider, told, autoTime), h('div', 'row', h('span', '', S.weather), ...weathers.map((w) => w.el)));
  panel.hidden = true;
  const toggle = button(S.look, () => {
    panel.hidden = !panel.hidden;
    toggle.ariaExpanded = String(!panel.hidden);
    paint();
  });
  toggle.ariaExpanded = 'false';
  paint();
  return { toggle, panel };
}
