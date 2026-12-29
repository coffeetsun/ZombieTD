import type { Story } from '../../content/outbreak.ts';
import { FOUND, type VehicleKind, VEHICLES } from '../../content/vehicles.ts';
import { createRng } from '../../core/rng.ts';

/** How a vehicle is, beside where it stands. */
export interface Condition {
  /** Its doors, or the bars of two wheels. A window that is broken locks nothing. */
  locked: boolean;
  /** Its key: in it, on the ground beside its door, or somewhere else. */
  key: 'in' | 'by' | 'away';
  /** Somebody has put its wires together: it needs no key any more. */
  wired: boolean;
  /** Litres in its tank. */
  fuel: number;
  /** Whether its battery has something in it. */
  battery: boolean;
  /** How many of its tyres are flat. */
  flat: number;
  /** What is left of its engine and of its body, from 1 to 0. Without either it never goes again. */
  engine: number;
  /** Which of its panes are broken: 1 for the windscreen, 2 for a window at its side. */
  glass: number;
}

/** What a vehicle is like that nobody has touched, by the first rule: by the seed, by what it is, and by what happened where it stands. `days` have gone by since it began. */
export function foundLike(seed: number, id: string, kind: VehicleKind, story: Story, days: number): Condition {
  const { is, tank } = VEHICLES[kind];
  const luck = createRng(seed).fork('vehicle', id);
  const [open, keyIn, dropped, fuel, dry, battery, tyre, chained, hurt] = Array.from({ length: 9 }, () => luck.next()) as [number, number, number, number, number, number, number, number, number];
  const isOpen = is === 'bicycle' ? chained >= FOUND.chained : open < FOUND.open[story];
  const own = is === 'bicycle' ? 'away' : isOpen && keyIn < FOUND.keyIn[story] / FOUND.open[story] ? 'in' : dropped < FOUND.dropped[story] ? 'by' : 'away';
  const [least, most] = FOUND.fuel;
  return {
    locked: !isOpen,
    key: own,
    wired: false,
    fuel: tank === 0 ? 0 : Math.round(tank * (dry < FOUND.dry ? 0.01 : least + (most - least) * fuel ** FOUND.leans) * 100) / 100,
    battery: is === 'bicycle' || battery >= FOUND.flat + FOUND.dies * Math.max(0, days),
    flat: tyre < FOUND.tyre[is] ? 1 : 0,
    // Where people fled some of them ran into something.
    engine: is !== 'bicycle' && (story === 'hurry' || story === 'died') && hurt < 0.08 ? 0.35 : 1,
    glass: (story === 'died' || story === 'turned') && hurt > 0.9 && is === 'car' ? 2 : 0,
  };
}
