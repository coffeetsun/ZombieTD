import { FALLS_ON_STAIRS, partOf, type Place, TAKES_FROM } from '../content/wounds.ts';
import { heightIn, type Ways } from '../sim/building/house.ts';
import { type Accident, Accidents, type Mishap } from '../sim/body/accidents.ts';
import { type Body, isWorse, stagesOf } from '../sim/body/body.ts';
import { type GivenWound, weightOf } from '../sim/body/wounds.ts';
import type { Walk } from './walker.ts';

/** What hurts the person as they go about, with nobody near: glass, and stairs that they fall on. */
export interface Mishaps {
  /** One frame, after they walked. */
  step(dt: number): void;
  /** They got free of those who held them. */
  freed(): void;
  /** Something else threw them down for so many seconds. */
  thrown(seconds: number): void;
  /** They came down from higher up, and lie there for a moment. */
  lies(): void;
  /** Whether they lie on a stair just now, and go nowhere. */
  isDown(): boolean;
}

export interface MishapsOf {
  seed: number;
  ways: Ways;
  walk(): Walk;
  body(): Body;
  crouched(): boolean;
  /** They ride a lift, sleep, or are held: then they do not walk by themselves. */
  carried(): boolean;
  outbreak: { isOnGlass(at: ReturnType<Walk['at']>): boolean; paneAt(at: ReturnType<Walk['at']>): string | null };
  guard(place: Place): number;
  on: {
    wound(one: GivenWound, by: Mishap): void;
    /** They fell, and stop whatever they were at. It costs them breath. */
    fell(breath: number): void;
  };
}

/** Whoever goes further than this in one frame did not walk there. */
const LEAPS = 1;

export function createMishaps({ seed, ways, walk, body, crouched, carried, outbreak, guard, on }: MishapsOf): Mishaps {
  const luck = new Accidents(seed);
  let last = walk().at();
  let high = heightIn(ways, last);
  let down = 0;
  const comes = (one: Accident | null): void => {
    if (!one) return;
    if (one.what === 'stairs') {
      down = FALLS_ON_STAIRS.lies;
      on.fell(FALLS_ON_STAIRS.takes);
    }
    for (const w of one.wounds) on.wound(w, one.what);
  };
  return {
    isDown: () => down > 0,
    thrown: (seconds) => void (down = Math.max(down, seconds)),
    lies: () => void (down = FALLS_ON_STAIRS.lies * 1.4),
    freed() {
      if (walk().at().inside?.stair) comes(luck.shaken());
    },
    step(dt) {
      down = Math.max(0, down - dt);
      const [at, was] = [walk().at(), last];
      const metres = Math.hypot(at.x - was.x, at.z - was.z);
      last = at;
      // On a wall there is no stair and no glass.
      if (at.air || was.air) return void (high = heightIn(ways, at));
      if (metres < 1e-6) return;
      const y = heightIn(ways, at);
      const rises = y - high;
      high = y;
      // Whoever is taken along by an escalator stands.
      const speed = walk().speed();
      if (metres > LEAPS || speed < 0.1 || carried()) return;
      const own = body();
      const { inside } = at;
      comes(luck.step({
        metres,
        how: crouched() ? 'creeps' : speed > RUNS ? 'runs' : 'walks',
        stair: inside?.stair && !inside.stair.landing && Math.abs(rises) > 1e-6 ? (rises > 0 ? 'up' : 'down') : null,
        breath: own.stamina,
        winded: own.winded,
        worn: isWorse(stagesOf(own).rest, 'bad'),
        limps: own.wounds.some((w) => (partOf(w.place) === 'leg' || partOf(w.place) === 'foot') && weightOf(w) >= TAKES_FROM[partOf(w.place)].noRun),
        glass: () => outbreak.isOnGlass(at),
        pane: outbreak.paneAt(at),
        guard,
      }));
    },
  };
}
/** Metres a second from which on somebody runs. */
const RUNS = 2.2;
