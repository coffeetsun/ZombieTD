import { FALLS_ON_STAIRS, GLASS, type Place, type WoundKind } from '../../content/wounds.ts';
import { createRng, type Rng } from '../../core/rng.ts';
import type { GivenWound } from './wounds.ts';

/**
 * What hurts somebody without anybody meaning it: broken glass under their feet and in the frame of a door, and a fall on
 * stairs. By the numbers in `src/content/wounds.ts`. Luck is drawn stride by stride and not frame by frame, so how fast
 * a machine draws changes nothing.
 */
export type Mishap = 'glass' | 'pane' | 'stairs' | 'height';
export interface Accident {
  what: Mishap;
  wounds: readonly GivenWound[];
}

/** Somebody on their way, for one frame. */
export interface Going {
  /** Metres since the last one. */
  metres: number;
  how: 'creeps' | 'walks' | 'runs';
  /** Which way they go on a stair, or null for the level. */
  stair: 'up' | 'down' | null;
  /** Their breath, from 0 to 1, whether they are out of it, and whether they have not slept for days. */
  breath: number;
  winded: boolean;
  worn: boolean;
  /** A leg or a foot is hurt so that they cannot run on it. */
  limps: boolean;
  /** Whether glass lies where they stand. Asked once a stride. */
  glass(): boolean;
  /** The name of a doorway with a broken pane that they stand in, or null. */
  pane: string | null;
  /** The share of what cuts that their clothes turn, there. */
  guard(place: Place): number;
}

/** The edges of a broken pane, for whoever climbs through it: one cut or none, by luck of its own. */
export function edgesCut(luck: Rng, { cuts, deep }: { cuts: number; deep: number }, guard: (place: Place) => number): GivenWound | null {
  if (luck.next() >= cuts) return null;
  const place = drawn(luck, GLASS.pane.where);
  if (luck.next() < guard(place)) return null;
  return { kind: luck.next() < deep ? 'deep' : 'cut', place, deep: luck.next(), luck: [luck.next(), luck.next()] };
}

export class Accidents {
  private readonly luck: Rng;
  private nth = 0;
  /** Metres since the last stride. */
  private gone = 0;
  private through: string | null = null;

  constructor(seed: number) {
    this.luck = createRng(seed).fork('accidents');
  }

  /** What comes of one frame of their way. Nothing, nearly always. */
  step(g: Going): Accident | null {
    const into = g.pane !== null && g.pane !== this.through;
    this.through = g.pane;
    if (into) {
      const luck = this.draw();
      if (luck.next() < GLASS.pane[g.how]) {
        const cut = this.cut(luck, GLASS.pane.where, g);
        if (cut) return { what: 'pane', wounds: [cut] };
      }
    }
    this.gone += Math.max(0, g.metres);
    while (this.gone >= GLASS.stride - 1e-9) {
      this.gone -= GLASS.stride;
      const luck = this.draw();
      const [steps, slips] = [luck.next(), luck.next()];
      if (g.stair) {
        if (slips < this.unsteady(g) * GLASS.stride) return this.falls(luck);
      } else if (steps < GLASS.step[g.how] && g.glass()) {
        const cut = this.cut(luck, GLASS.step.where, g);
        if (cut) return { what: 'glass', wounds: [cut] };
      }
    }
    return null;
  }

  /** They were thrown about on a stair, by those who held them. */
  shaken(): Accident | null {
    const luck = this.draw();
    return luck.next() < FALLS_ON_STAIRS.shaken ? this.falls(luck) : null;
  }

  private draw(): Rng {
    return this.luck.fork(this.nth++);
  }

  /** How often they fall, for each metre of a stair. */
  private unsteady({ how, stair, breath, winded, worn, limps }: Going): number {
    const { runs, spent, unslept, down, limping } = FALLS_ON_STAIRS;
    if (how === 'creeps') return 0;
    const often = (how === 'runs' && breath < FALLS_ON_STAIRS.breath ? runs : 0) + (winded ? spent : 0) + (worn ? unslept : 0);
    return often * (stair === 'down' ? down : 1) * (limps ? limping : 1);
  }

  private cut(luck: Rng, where: readonly (readonly [Place, number])[], { how, guard }: Pick<Going, 'how' | 'guard'>): GivenWound | null {
    const place = drawn(luck, where);
    if (luck.next() < guard(place)) return null;
    return { kind: luck.next() < GLASS.goesDeep[how] ? 'deep' : 'cut', place, deep: luck.next(), luck: [luck.next(), luck.next()] };
  }

  private falls(luck: Rng): Accident {
    const { comes, twice } = FALLS_ON_STAIRS;
    const one = (): GivenWound => {
      const [kind, place] = drawn(luck, comes.map(([k, p, often]) => [[k, p] as [WoundKind, Place], often] as const));
      return { kind, place, deep: luck.next(), luck: [luck.next(), luck.next()] };
    };
    const first = one();
    const more = luck.next() < twice ? one() : null;
    return { what: 'stairs', wounds: more && more.place !== first.place ? [first, more] : [first] };
  }
}

function drawn<T>(luck: Rng, list: readonly (readonly [T, number])[]): T {
  let left = luck.next() * list.reduce((s, [, often]) => s + often, 0);
  return (list.find(([, often]) => (left -= often) < 0) ?? (list[0] as readonly [T, number]))[0];
}
