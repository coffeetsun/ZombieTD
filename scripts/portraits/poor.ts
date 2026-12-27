import type { Kind, Sex } from './face.ts';

/** Parts judged by eye, from the pictures on the page. Weak ones are used all the same. */
export interface Poor { readonly sex: Sex; readonly kind: Kind; readonly n: number; readonly why: string; readonly weak?: true }
export const POOR: readonly Poor[] = [
  { sex: 'f', kind: 'makeup', n: 3, why: 'the eyeliner cannot be told from the lashes that everybody has: with it and without it a face is the same' },
  { sex: 'f', kind: 'eyes', n: 22, why: 'a good drawing, but of crying. Keep it for a mood, not as somebody’s eyes' },
  { sex: 'f', kind: 'dead-eyes', n: 4, why: 'green rather than a dull yellow, and so round and large that she looks like an owl', weak: true },
  { sex: 'm', kind: 'dead-eyes', n: 4, why: 'green rather than a dull yellow, and rounder than any other eyes', weak: true },
  { sex: 'm', kind: 'dead-eyes', n: 3, why: 'the dark eye was drawn as an empty black hole', weak: true },
  { sex: 'm', kind: 'dead-mouth', n: 5, why: 'the blood is bright and lies like lipstick; hers is dark and runs down', weak: true },
  { sex: 'm', kind: 'dead-wound', n: 4, why: 'purple with white stitches: it looks sewn, not bitten', weak: true },
  { sex: 'f', kind: 'mark', n: 1, why: 'freckles so faint that they are hardly seen, and not at all on darker skin', weak: true },
  { sex: 'm', kind: 'mark', n: 1, why: 'freckles so faint that they are hardly seen, and not at all on darker skin', weak: true },
  { sex: 'f', kind: 'mark', n: 7, why: 'the scar on the lip is too small to be seen at the size of a portrait', weak: true },
  { sex: 'f', kind: 'nose', n: 12, why: 'the line of the bent bridge hangs in the air beside the nose', weak: true },
  { sex: 'f', kind: 'brows', n: 3, why: 'so low that it runs into the lid; an angry look more than a kind of brow', weak: true },
  { sex: 'm', kind: 'brows', n: 2, why: 'the same: runs into the lid, and is an angry look', weak: true },
  { sex: 'f', kind: 'mouth', n: 23, why: 'asked for as healed, drawn as a fresh red cut', weak: true },
];

/** Parts of one kind that can hardly be told apart at the size of a portrait: by measure, and looked at. */
export const ALIKE: readonly { readonly sex: Sex; readonly kind: Kind; readonly groups: readonly (readonly number[])[] }[] = [
  { sex: 'f', kind: 'nose', groups: [[2, 15], [7, 20]] },
  { sex: 'f', kind: 'eyes', groups: [[8, 26], [4, 14, 17], [11, 25], [7, 9, 24]] },
  { sex: 'f', kind: 'brows', groups: [[2, 4, 17], [8, 10, 22], [1, 18, 20]] },
  { sex: 'f', kind: 'mouth', groups: [[9, 15, 30], [6, 29], [18, 23]] },
  { sex: 'm', kind: 'brows', groups: [[1, 6, 7]] },
  { sex: 'm', kind: 'eyes', groups: [[1, 9], [6, 8]] },
  { sex: 'm', kind: 'nose', groups: [[2, 7], [3, 4]] },
];
