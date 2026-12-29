import type { Part } from '../people.ts';
import { draws, type Fill } from './kit.ts';
import type { PoolId } from './pools.ts';

type Rare = Fill<PoolId>['rare'];
const fill = (text: string, empty: number, rare: Rare = []): Fill<PoolId> => ({ draws: draws<PoolId>(text), empty, rare });

/** What people have in their pockets that morning, by why they were where they are. Whoever is at home has little there. A key is for their own door. */
export const POCKETS: Readonly<Record<Part, Fill<PoolId>>> = {
  resident: fill('pockets 0-2', 0.3, [['house-key', 0.45], ['wedding-ring', 0.03]]),
  worker: fill('pockets 1-3', 0.06, [['key-card', 0.45], ['house-key', 0.5]]),
  staff: fill('pockets 0-3', 0.12, [['key-ring', 0.12], ['house-key', 0.4]]),
  customer: fill('pockets 1-3', 0.08, [['house-key', 0.5]]),
  patient: fill('pockets 0-1', 0.5, [['house-key', 0.1]]),
  nurse: fill('pockets 0-2 + homeMedicine 0-1', 0.12, [['key-card', 0.4], ['key-ring', 0.06], ['house-key', 0.25]]),
  teacher: fill('pockets 1-3', 0.1, [['key-ring', 0.15], ['house-key', 0.45]]),
  student: fill('pockets 1-2', 0.1, [['house-key', 0.4], ['headphones', 0.12]]),
  guest: fill('pockets 0-2', 0.25, [['passport', 0.08]]),
  traveller: fill('pockets 1-3', 0.08, [['house-key', 0.5], ['passport', 0.02]]),
  visitor: fill('pockets 1-3', 0.08, [['house-key', 0.45]]),
  // How often one of them has a gun goes by country, like all guns (`GUNS` in `things/kit.ts`).
  officer: fill('pockets 0-1', 0, [['police-baton', 0.6], ['pepper-spray', 0.45], ['walkie-talkie', 0.5], ['key-ring', 0.35], ['torch', 0.4], ['pistol', 0.2], ['pistol-ammo', 0.06]]),
  firefighter: fill('pockets 0-1', 0.1, [['work-gloves', 0.6], ['torch', 0.4], ['key-ring', 0.2]]),
  mechanic: fill('pockets 0-2', 0.12, [['work-gloves', 0.3], ['screwdriver', 0.25], ['pliers', 0.12], ['key-ring', 0.12], ['house-key', 0.4]]),
  passer: fill('pockets 1-3', 0.08, [['house-key', 0.5]]),
};
