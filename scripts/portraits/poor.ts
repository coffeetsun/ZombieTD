import type { Kind, Sex } from './face.ts';

/** Parts judged by eye, from the pictures on the page. Weak ones are used all the same. */
export interface Poor { readonly sex: Sex; readonly kind: Kind; readonly n: number; readonly why: string; readonly weak?: true }
const VEST = 'hair over the shoulders was drawn grey on the grey vest, so its edge there is a little ragged';
export const POOR: readonly Poor[] = [
  { sex: 'f', kind: 'nose', n: 6, why: 'the bump is a loose scratch beside the bridge' },
  { sex: 'f', kind: 'nose', n: 15, why: 'the crease makes the tip look like a ball stuck on' },
  { sex: 'f', kind: 'nose', n: 20, why: 'a lump was drawn between nose and lip; a trace of it is left' },
  { sex: 'f', kind: 'brows', n: 7, why: 'the outer end came out as a separate stroke, so each brow is in two pieces' },
  { sex: 'f', kind: 'eyes', n: 22, why: 'a good drawing, but of crying. Keep it for a mood, not as somebody’s eyes' },
  { sex: 'f', kind: 'hair', n: 5, why: 'the thin strands in front of the shoulders cannot be told from the vest; the edge is torn' },
  { sex: 'f', kind: 'hair', n: 23, why: 'the same, for the matted locks: badly torn when dark hair lies on light clothes' },
  { sex: 'm', kind: 'nose', n: 8, why: 'much too large, like a caricature' },
  ...[4, 11, 13, 18, 29, 38].map((n): Poor => ({ sex: 'f', kind: 'hair', n, why: VEST, weak: true })),
  { sex: 'm', kind: 'hair', n: 4, why: VEST, weak: true },
  { sex: 'f', kind: 'brows', n: 3, why: 'so low that it runs into the lid; an angry look more than a kind of brow', weak: true },
  { sex: 'm', kind: 'brows', n: 2, why: 'the same: runs into the lid, and is an angry look', weak: true },
  { sex: 'f', kind: 'mouth', n: 23, why: 'asked for as healed, drawn as a fresh red cut', weak: true },
  { sex: 'm', kind: 'mouth', n: 7, why: 'the same: a fresh cut up to the nose', weak: true },
  { sex: 'm', kind: 'mouth', n: 4, why: 'the cracks in the lips are scribbled and read as stitches when small', weak: true },
];

/** Parts of one kind that can hardly be told apart at the size of a portrait: by measure, and looked at. */
export const ALIKE: readonly { readonly sex: Sex; readonly kind: Kind; readonly groups: readonly (readonly number[])[] }[] = [
  { sex: 'f', kind: 'nose', groups: [[2, 7, 9, 12, 22, 24]] },
  { sex: 'f', kind: 'eyes', groups: [[8, 26], [4, 14, 17], [11, 25], [7, 9, 24]] },
  { sex: 'f', kind: 'brows', groups: [[2, 4, 17], [8, 10, 22], [1, 18, 20]] },
  { sex: 'f', kind: 'mouth', groups: [[9, 15, 30], [6, 29], [18, 23]] },
  { sex: 'm', kind: 'brows', groups: [[1, 6, 7]] },
  { sex: 'm', kind: 'eyes', groups: [[1, 9], [6, 8]] },
  { sex: 'm', kind: 'nose', groups: [[2, 7], [3, 4]] },
];
