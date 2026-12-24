import { S } from '../content/strings/zh.ts';
import { nextQuality, type Quality } from '../render/quality.ts';
import { button } from './dom.ts';

/** A small button that goes round the levels. */
export function qualityButton(quality: Quality, onChange: (quality: Quality) => void): HTMLButtonElement {
  let now = quality;
  const label = (): string => `${S.quality} ${S[`quality_${now}`]}`;
  const el = button(label(), () => {
    now = nextQuality(now);
    el.textContent = label();
    onChange(now);
  });
  return el;
}
