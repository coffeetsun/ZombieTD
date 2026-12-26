import { STORIES, type Story } from '../../content/outbreak.ts';
import { contains } from '../../core/poly.ts';
import type { Frame } from '../building/frame.ts';
import { homesOf } from '../building/home.ts';
import { hasHomes } from '../building/household.ts';
import type { FloorPlan } from '../building/plan.ts';
import type { Stories } from '../building/shutting.ts';

/** The homes of a floor by their rooms, and whether it is a floor of a house, which is one home from the cellar to the roof. */
interface Lived {
  of: ReadonlyMap<number, number>;
  house: boolean;
}
const LIVED = new WeakMap<FloorPlan, Lived>();
export function livedOn(plan: FloorPlan, frame: Frame): Lived {
  let known = LIVED.get(plan);
  if (!known) {
    const homes = hasHomes(plan, frame) ? homesOf(plan, frame) : [];
    LIVED.set(plan, (known = { of: new Map(homes.flatMap((h) => h.rooms.map((r) => [r, h.id] as const))), house: homes[0]?.number === null }));
  }
  return known;
}

/** The home of a floor that a spot is in, or null. */
export function homeAt(plan: FloorPlan, frame: Frame, x: number, z: number): number | null {
  const { of } = livedOn(plan, frame);
  if (of.size === 0) return null;
  const room = plan.rooms.find((r) => of.has(r.id) && contains([r.ring, ...r.holes], x, z));
  return room ? (of.get(room.id) ?? null) : null;
}

/** As it is kept: which of the counted were in it, and its story by the place in the list. By the name of its floor and its own number. */
export type KeptHomes = Record<string, [there: number[], story: number]>;
interface Known {
  there: Set<number>;
  story: Story;
}

/**
 * The homes that the person has been in. The rule takes no notice of them, so it goes on to count people into homes
 * whose door they have shut. In these nobody comes to be out of a number: who was there when they came in is all there
 * is, and what happened in them stays what they saw. Whoever wants to be in one has to come in by its door.
 */
export class KnownHomes {
  private readonly floors = new Map<string, Map<number, Known>>();

  constructor(kept: KeptHomes = {}) {
    for (const [name, [there, story]] of Object.entries(kept)) {
      const cut = name.lastIndexOf('/');
      this.set(name.slice(0, cut), Number(name.slice(cut + 1)), there, STORIES[story] ?? 'none');
    }
  }

  private set(floor: string, home: number, there: Iterable<number>, story: Story): void {
    const own = this.floors.get(floor) ?? new Map<number, Known>();
    own.set(home, { there: new Set(there), story });
    this.floors.set(floor, own);
  }

  has(floor: string, home: number): boolean {
    return this.floors.get(floor)?.has(home) ?? false;
  }

  /** They have come into it. Only the first time counts. */
  enter(floor: string, home: number, there: Iterable<number>, story: Story): void {
    if (!this.has(floor, home)) this.set(floor, home, there, story);
  }

  /** Whether the how-manieth of a floor may be in that home. */
  mayBeIn(floor: string, home: number | null, nth: number): boolean {
    const known = home === null ? undefined : this.floors.get(floor)?.get(home);
    return known === undefined || known.there.has(nth);
  }

  /** The how-manieth of a floor went away from it, and does not come back by the counts. */
  left(floor: string, nth: number): void {
    for (const { there } of this.floors.get(floor)?.values() ?? []) there.delete(nth);
  }

  /** The stories of a floor, but for these homes what they were. */
  tell(floor: string, stories: Stories): Stories {
    const own = this.floors.get(floor);
    return own ? { building: stories.building, home: (home) => own.get(home)?.story ?? stories.home(home) } : stories;
  }

  kept(): KeptHomes {
    return Object.fromEntries([...this.floors].flatMap(([floor, homes]) => [...homes].map(([home, { there, story }]) => [`${floor}/${home}`, [[...there], STORIES.indexOf(story)]] as const)));
  }
}
