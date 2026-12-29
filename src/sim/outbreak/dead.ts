import type { Part } from '../../content/people.ts';
import { DEAD, NEAR } from '../../content/zombies.ts';
import type { Spot } from '../city/levels.ts';
import type { Origin, Who } from '../zombie/body.ts';

/**
 * Those who were put down. They stay where they fell, as who they were, and are out of the count that they came from for
 * good. Beyond so many of them the oldest that nobody is near are only a stain on the ground.
 */

/** One who lies for good. */
export interface Fallen {
  who: Who;
  origin: Origin;
  part: Part | null;
  /** Where their feet are. */
  at: Spot;
  /** The way from their feet to their head, one metre long. */
  hx: number;
  hz: number;
  /** They lie on their back. */
  up: boolean;
  /** The second of the crowd at which they fell. Long ago for those of a save. */
  since: number;
}

export interface KeptDead {
  lying: readonly Fallen[];
  /** Where others lay before them. */
  stains: readonly Spot[];
  /** Who of each count is dead, also those of whom nothing but a stain is left. */
  slain: Readonly<Record<string, readonly number[]>>;
}
export const NOBODY_DEAD: KeptDead = { lying: [], stains: [], slain: {} };

export class Dead {
  /** Goes up with every one, for whoever draws them. */
  version = 0;
  lying: Fallen[];
  stains: Spot[];
  private readonly slain = new Map<string, Set<number>>();

  constructor({ lying, stains, slain }: KeptDead = NOBODY_DEAD) {
    this.lying = [...lying];
    this.stains = [...stains];
    for (const [from, list] of Object.entries(slain)) this.slain.set(from, new Set(list));
    for (const { origin } of lying) this.note(origin);
  }

  private note({ from, nth }: Origin): void {
    const own = this.slain.get(from);
    if (own) own.add(nth);
    else this.slain.set(from, new Set([nth]));
  }

  add(one: Fallen, person: { x: number; z: number }): void {
    this.note(one.origin);
    this.lying.push(one);
    this.version++;
    if (this.lying.length <= DEAD.most) return;
    // The oldest that nobody is near. When all are near, the oldest.
    const far = this.lying.findIndex(({ at }) => Math.hypot(at.x - person.x, at.z - person.z) > NEAR.within / 2);
    const [gone] = this.lying.splice(Math.max(0, far), 1);
    if (!gone) return;
    const { at, hx, hz } = gone;
    // The stain is under the middle of them.
    this.stains.push({ ...at, x: at.x + hx * 0.9, z: at.z + hz * 0.9 });
    if (this.stains.length > DEAD.stains) this.stains.shift();
  }

  /** What they lie on goes along. */
  carry(over: (at: Spot, name: string) => Spot): void {
    let went = false;
    this.lying = this.lying.map((f) => {
      const at = over(f.at, `dead ${f.origin.from}/${f.origin.nth}`);
      if (at === f.at) return f;
      went = true;
      return { ...f, at };
    });
    this.stains = this.stains.map((at) => over(at, `stain ${at.x},${at.z}`));
    if (went) this.version++;
  }

  isSlain({ from, nth }: Origin): boolean {
    return this.slain.get(from)?.has(nth) ?? false;
  }

  /** How many of a count are dead, of its first so many. */
  among(from: string, count: number): number {
    let n = 0;
    for (const nth of this.slain.get(from) ?? []) if (nth < count) n++;
    return n;
  }

  /** The names of all of them, as `Crowd` has them. */
  *names(): Generator<string> {
    for (const [from, list] of this.slain) for (const nth of list) yield `${from}/${nth}`;
  }

  kept(): KeptDead {
    return { lying: this.lying, stains: this.stains, slain: Object.fromEntries([...this.slain].map(([from, list]) => [from, [...list].sort((a, b) => a - b)])) };
  }
}
