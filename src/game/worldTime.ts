import type { Weather } from '../content/sky.ts';
import { advance, type Clock } from '../sim/world/clock.ts';
import { blendSky, type Sky, skyAt } from '../sim/world/sun.ts';
import { weatherAt } from '../sim/world/weather.ts';

/** What is shown in place of the game's own hour and weather. Null leaves it to the game. */
export interface Override {
  hour: number | null;
  weather: Weather | null;
}

export interface WorldTime {
  /** One frame. A long one was a stop, not play. */
  step(dt: number): void;
  /** The save's own clock. Nothing that is only shown changes it. */
  clock(): Clock;
  /** Another day and hour at once: for looking around by hand. */
  set(clock: Clock): void;
  show(override: Override, atOnce?: boolean): void;
  override(): Override;
  /** The minute of the day and the sky, as they are drawn. */
  shown(): { minute: number; sky: Sky };
}

/** Seconds. */
const LONGEST = 0.5;
/** Seconds for one weather to turn into the next. */
const TURNS = 5;

export function createWorldTime(start: Clock, seed: number): WorldTime {
  let clock: Clock = { ...start };
  let over: Override = { hour: null, weather: null };
  const wanted = (): Weather => over.weather ?? weatherAt(seed, clock.day, clock.minute);
  let to = wanted();
  /** The weathers that are still leaving, each with its share. */
  let left: { weather: Weather; share: number }[] = [];
  const minute = (): number => (over.hour === null ? clock.minute : Math.min(1439.99, over.hour * 60));
  const turn = (atOnce = false): void => {
    const next = wanted();
    if (next !== to) {
      const own = 1 - left.reduce((sum, l) => sum + l.share, 0);
      left = [...left.filter((l) => l.weather !== next), { weather: to, share: own }];
      to = next;
    }
    if (atOnce) left = [];
  };
  return {
    step(dt) {
      const time = Math.min(LONGEST, Math.max(0, dt));
      clock = advance(clock, time);
      turn();
      left = left.map((l) => ({ ...l, share: l.share - time / TURNS })).filter((l) => l.share > 0);
    },
    clock: () => clock,
    set(next) {
      clock = { ...next };
      turn(true);
    },
    show(override, atOnce) {
      over = { ...override };
      turn(atOnce);
    },
    override: () => over,
    shown() {
      const at = minute();
      let sky = skyAt(at, to);
      for (const { weather, share } of left) sky = blendSky(sky, skyAt(at, weather), share);
      return { minute: at, sky };
    },
  };
}
