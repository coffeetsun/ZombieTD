/** Seconds that the doors take to close, and that a ride lasts: a little longer for many floors. */
const DOORS = 0.35;
const [RIDE, EACH, LONGEST] = [0.7, 0.09, 2.6];

/** A ride in a lift. Nobody walks meanwhile. */
export interface Ride {
  /** The floor that one rides to. */
  readonly to: number;
  /** Goes on by so many seconds. True once, when the car is at the other floor. */
  step(dt: number): boolean;
  /** Whether the doors may open again. */
  done(): boolean;
}

export function createRide(from: number, to: number): Ride {
  const long = DOORS + Math.min(LONGEST, RIDE + EACH * Math.abs(to - from));
  let time = 0;
  let there = false;
  return {
    to,
    step(dt) {
      time += dt;
      if (there || time < long) return false;
      there = true;
      return true;
    },
    done: () => there,
  };
}
