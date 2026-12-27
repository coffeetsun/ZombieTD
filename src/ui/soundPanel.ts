import { S } from '../content/strings/zh.ts';
import { button, h } from './dom.ts';

export interface SoundSetting {
  muted: boolean;
  volume: number;
}

/**
 * A small HUD button and panel for sound on/off and volume, styled like `lookPanel`.
 * Persisted in device settings, not in the save.
 */
export function soundPanel(
  initial: SoundSetting,
  onChange: (next: SoundSetting) => void,
): { toggle: HTMLButtonElement; panel: HTMLElement; sync(next: SoundSetting): void } {
  let now: SoundSetting = { ...initial };
  const slider = h('input', '');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '100';
  slider.step = '5';
  slider.ariaLabel = S.volume;
  const told = h('output', '');

  const onBtn = button(S.soundOn, () => set({ muted: false }));
  const offBtn = button(S.soundOff, () => set({ muted: true }));

  const paint = (): void => {
    const pct = Math.round(now.volume * 100);
    slider.value = String(pct);
    told.textContent = `${pct}%`;
    onBtn.ariaPressed = String(!now.muted);
    offBtn.ariaPressed = String(now.muted);
    toggle.textContent = now.muted ? `${S.sound} ${S.soundOff}` : S.sound;
  };

  const set = (patch: Partial<SoundSetting>): void => {
    now = { ...now, ...patch };
    paint();
    onChange(now);
  };

  slider.addEventListener('input', () => {
    const volume = Math.max(0, Math.min(1, Number(slider.value) / 100));
    set({ volume, muted: volume === 0 ? true : now.muted && volume > 0 ? false : now.muted });
  });

  const panel = h(
    'div',
    'sound-panel',
    h('div', 'row', h('span', '', S.sound), onBtn, offBtn),
    h('div', 'row', h('span', '', S.volume), slider, told),
  );
  panel.hidden = true;

  const toggle = button(S.sound, () => {
    panel.hidden = !panel.hidden;
    toggle.ariaExpanded = String(!panel.hidden);
    paint();
  });
  toggle.ariaExpanded = 'false';
  paint();

  return {
    toggle,
    panel,
    sync(next) {
      now = { ...next };
      paint();
    },
  };
}
