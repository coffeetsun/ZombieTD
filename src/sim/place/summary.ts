import { type Kind, KINDS } from '../../content/kinds.ts';
import { kindGives } from './essentials.ts';
import { type Building, NEEDS, type Need, type PlaceFile } from './shape.ts';

export interface PlaceSummary {
  buildings: number;
  byKind: Record<Kind, number>;
  heightFrom: Record<Building['heightFrom'], number>;
  /** Metres. */
  tallest: number;
  /** How many sources of each there are: buildings, and shops that stand in none. */
  essentials: Record<Need, number>;
  /** Whether all of them are guesses: nothing on the map says that there is any. */
  guessed: Record<Need, boolean>;
}

export function summarise(place: PlaceFile): PlaceSummary {
  const byKind = Object.fromEntries(KINDS.map((kind) => [kind, 0])) as Record<Kind, number>;
  const heightFrom = { real: 0, floors: 0, guessed: 0 };
  const essentials = { food: 0, medicine: 0, tools: 0 };
  const guessed = { food: true, medicine: true, tools: true };
  let tallest = 0;
  for (const b of place.buildings) {
    byKind[b.kind]++;
    heightFrom[b.heightFrom]++;
    tallest = Math.max(tallest, b.height);
    const gives = new Set([kindGives(b.kind, b.kindFrom), ...b.shops.map((i) => place.points[i]?.gives)]);
    const isGuess = (b.kindFrom === 'guessed' || b.kindFrom === 'essential') && b.shops.every((i) => place.points[i]?.name == null);
    for (const need of NEEDS) if (gives.has(need)) [essentials[need], guessed[need]] = [essentials[need] + 1, guessed[need] && isGuess];
  }
  for (const p of place.points) if (p.building === null && p.gives !== null) [essentials[p.gives], guessed[p.gives]] = [essentials[p.gives] + 1, false];
  return { buildings: place.buildings.length, byKind, heightFrom, tallest, essentials, guessed };
}
