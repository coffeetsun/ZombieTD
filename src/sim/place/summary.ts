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
}

export function summarise(place: PlaceFile): PlaceSummary {
  const byKind = Object.fromEntries(KINDS.map((kind) => [kind, 0])) as Record<Kind, number>;
  const heightFrom = { real: 0, floors: 0, guessed: 0 };
  const essentials = { food: 0, medicine: 0, tools: 0 };
  let tallest = 0;
  for (const b of place.buildings) {
    byKind[b.kind]++;
    heightFrom[b.heightFrom]++;
    tallest = Math.max(tallest, b.height);
    const gives = new Set([kindGives(b.kind, b.kindFrom), ...b.shops.map((i) => place.points[i]?.gives)]);
    for (const need of NEEDS) if (gives.has(need)) essentials[need]++;
  }
  for (const p of place.points) if (p.building === null && p.gives !== null) essentials[p.gives]++;
  return { buildings: place.buildings.length, byKind, heightFrom, tallest, essentials };
}
