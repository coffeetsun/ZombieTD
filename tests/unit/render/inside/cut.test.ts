import { describe, expect, test } from 'vitest';
import { type Hanging, hangingToCut, wallsToCut, WallLevels, WHOLE } from '../../../../src/render/inside/cut.ts';
import { openness, type Swing, swingStep } from '../../../../src/render/inside/doors.ts';
import { INDOORS, zoomStep } from '../../../../src/render/follow.ts';
import { Cutaway } from '../../../../src/render/city/cutaway.ts';
import type { Standing } from '../../../../src/sim/building/insideMesh.ts';
import { solid, square, town } from '../../../helpers/places.ts';

const wall = (ax: number, az: number, bx: number, bz: number, rooms: [number, number], base = 9): Standing => ({ ax, az, bx, bz, base, top: base + 3, rooms });
/** Room 0 is 6 by 6 m around the middle, on floor 3. Beyond its south wall is room 1, and beyond that room 2. */
const walls = [
  wall(-3, 3, 3, 3, [0, 1]),
  wall(3, 3, 3, -3, [0, -1]),
  wall(3, -3, -3, -3, [0, -1]),
  wall(-3, -3, -3, 3, [0, -1]),
  wall(-3, 7, 3, 7, [1, 2]),
  wall(-3, 30, 3, 30, [2, -1]),
  wall(20, 3, 26, 3, [3, 4]),
];
const person = { x: 0, y: 9.05, z: 0 };
/** The camera to the south, so high over so far. */
const eye = (far: number, high: number) => ({ x: 0, y: 9.05 + high, z: far });

describe('the walls that are cut', () => {
  test('from above, the wall of the room on the camera side comes down and the others stand', () => {
    expect(wallsToCut(walls, eye(6, 7), person, 0)).toEqual([0]);
  });
  test('with a flat camera every wall between the two comes down', () => {
    expect(wallsToCut(walls, eye(9, 2), person, 0)).toEqual([0, 4]);
  });
  test('from the corner both near walls come down', () => {
    expect(wallsToCut(walls, { x: 5, y: 15, z: 5 }, person, 0)).toEqual([0, 1]);
  });
  test('nothing between is ever left standing, from any side and any tilt', () => {
    for (let k = 0; k < 24; k++) {
      for (const pitch of [0.21, 0.5, 0.9, 1.3]) {
        const [turn, away] = [(k * Math.PI) / 12, 9.5];
        const from = { x: Math.sin(turn) * Math.cos(pitch) * away, y: person.y + 0.9 + Math.sin(pitch) * away, z: Math.cos(turn) * Math.cos(pitch) * away };
        const cut = new Set(wallsToCut(walls, from, person, 0));
        walls.forEach((w, i) => {
          for (const high of [0.3, 1, 1.7]) {
            // Where the line of sight passes the wall's line.
            const [dx, dz] = [-from.x, -from.z];
            const across = dx * (w.bz - w.az) - dz * (w.bx - w.ax);
            if (Math.abs(across) < 1e-9) continue;
            const t = ((w.ax - from.x) * (w.bz - w.az) - (w.az - from.z) * (w.bx - w.ax)) / across;
            const u = ((w.ax - from.x) * dz - (w.az - from.z) * dx) / across;
            const y = from.y + (person.y + high - from.y) * t;
            if (t > 0.05 && t < 0.98 && u > 0 && u < 1 && y > w.base + 1 && y < w.top) expect(cut.has(i), `${k} ${pitch} ${i}`).toBe(true);
          }
        });
      }
    }
  });
});

test('walls go down to a metre in a moment, and come up again', () => {
  const levels = new WallLevels(walls, 128);
  expect(levels.update([0], 0.075)).toBe(true);
  expect(levels.levels[1]).toBeCloseTo(11);
  levels.update([0], 1);
  expect(levels.levels[1]).toBeCloseTo(10);
  expect(levels.update([0], 1)).toBe(false);
  expect(levels.levels[0]).toBe(WHOLE);
  levels.update([], 1);
  expect(levels.levels[1]).toBe(WHOLE);
});

test('somebody on floor 3 of 10 sees nothing of the building from that floor up, and what is under it as it was', () => {
  const place = town({ buildings: [solid('a', [square(0, 0, 20)], 30), solid('b', [square(0, 25, 20)], 30)] });
  const cutaway = new Cutaway(place, []);
  cutaway.enter(0, 9);
  expect(cutaway.levelOf(0)).toBe(9);
  expect(cutaway.levelOf(1)).toBeGreaterThan(1000);
  // Up a storey, and into another building.
  cutaway.enter(0, 12);
  expect(cutaway.levelOf(0)).toBe(12);
  cutaway.enter(1, 0);
  expect(cutaway.levelOf(0)).toBeGreaterThan(1000);
  expect(cutaway.levelOf(1)).toBe(0);
  cutaway.enter(1, null);
  expect(cutaway.levelOf(1)).toBeGreaterThan(1000);
});

test('a door opens for whoever stands before it, on its own floor, and closes behind them', () => {
  const door = { x: 0, z: 0, y: 0, nx: 0, nz: 1, width: 0.9 };
  expect(openness(0, door, { x: 0, y: 0, z: 1 }, 1)).toBe(1);
  expect(openness(0, door, { x: 0.2, y: 0.05, z: -1 }, 0.14)).toBeCloseTo(0.5);
  expect(openness(1, door, { x: 0, y: 0, z: 3 }, 0.14)).toBeCloseTo(0.5);
  expect(openness(0, door, { x: 2, y: 0, z: 0.5 }, 1)).toBe(0);
  expect(openness(0, door, { x: 0, y: 3, z: 1 }, 1)).toBe(0);
});

test('the camera comes closer and then leaves the distance to the player', () => {
  let [distance, goal] = [14.5, INDOORS as number | null];
  for (let i = 0; i < 200 && goal !== null; i++) ({ distance, goal } = zoomStep(distance, goal, 1 / 60));
  expect(distance).toBe(INDOORS);
  expect(goal).toBeNull();
});

test('a wall that was down when the floor was left stands again', () => {
  const list = [0, 1, 2].map((i): Standing => ({ ax: i, az: 0, bx: i + 1, bz: 0, base: 0, top: 3, rooms: [0, 1] }));
  const levels = new WallLevels(list, 8);
  levels.update([1], 1);
  expect(levels.levels[2]).toBeCloseTo(1);
  expect(levels.flatten(WHOLE)).toBe(true);
  expect([...levels.levels]).toEqual(Array.from({ length: 8 }, () => WHOLE));
  expect(levels.flatten(WHOLE)).toBe(false);
  // And one that is only lowered with all the others comes up on its own when somebody goes in.
  levels.flatten(1.2);
  levels.update([], 1);
  expect(levels.levels[2]).toBe(WHOLE);
});

/** A door between room a, north of it, and room b, south of it. */
const inner = { x: 0, z: 0, y: 0, nx: 0, nz: 1, width: 0.9, into: [true, true] as [boolean, boolean], rest: 0 };
const until = (s: Swing, leaf: typeof inner, z: number, seconds: number, x = 0): Swing => {
  let now = s;
  for (let t = 0; t < seconds; t += 1 / 60) now = swingStep(now, leaf, { x, y: 0, z }, 1 / 60);
  return now;
};

test('a door inside swings away from whoever comes, stays so while they pass, and goes back to how it was', () => {
  const shut: Swing = { angle: 0, way: 0 };
  expect(until(shut, inner, -2, 1).angle).toBe(0);
  // From room a it goes into b, and from b into a.
  const open = until(shut, inner, -0.9, 1);
  expect(open.angle).toBeGreaterThan(1.4);
  expect(until(shut, inner, 0.9, 1).angle).toBeLessThan(-1.4);
  expect(until(open, inner, 0.5, 1).angle).toBeGreaterThan(1.4);
  expect(until(open, inner, 3, 2).angle).toBe(0);
  // Beside it in the wall, or on another floor, nobody is before it.
  expect(until(shut, inner, -0.6, 1, 1.5).angle).toBe(0);
});

test('a door that may only swing one way does so, early enough to be out of the way', () => {
  const only = { ...inner, into: [false, true] as [boolean, boolean] };
  expect(until({ angle: 0, way: 0 }, only, 1.3, 1).angle).toBeGreaterThan(1.4);
});

test('one that stands ajar opens the rest of the way, and is ajar again after', () => {
  const ajar = { ...inner, rest: 0.7 };
  const open = until({ angle: 0.7, way: 0 }, ajar, -0.9, 1);
  expect(open.angle).toBeGreaterThan(1.4);
  expect(until(open, ajar, -4, 2).angle).toBeCloseTo(0.7);
});

describe('what hangs from the ceiling', () => {
  /** A lamp half a metre across, 1.8 to 2.2 m over the floor of the person. */
  const lamp = (x: number, z: number): Hanging => ({ x, z, half: 0.3, foot: person.y + 1.8, top: person.y + 2.2 });
  /** Whether a line of sight from the camera to some spot of the person's head or chest goes through a box. */
  const covers = (o: Hanging, from: { x: number; y: number; z: number }): boolean => {
    for (const high of [1, 1.3, 1.6, 1.75]) for (const side of [-0.25, 0, 0.25]) {
      const far = Math.hypot(from.x, from.z) || 1;
      const to = { x: (-from.z / far) * side, y: person.y + high, z: (from.x / far) * side };
      for (let t = 0; t < 1; t += 0.002) {
        const [x, y, z] = [from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, from.z + (to.z - from.z) * t];
        if (Math.abs(x - o.x) < o.half && Math.abs(z - o.z) < o.half && y > o.foot && y < o.top) return true;
      }
    }
    return false;
  };
  test('never covers the person, from any side and any tilt', () => {
    let covered = 0;
    for (let k = 0; k < 8; k++) for (const pitch of [0.3, 0.6, 0.9, 1.2, 1.45]) {
      const [turn, away] = [(k * Math.PI) / 4 + 0.1, 11];
      const from = { x: Math.sin(turn) * Math.cos(pitch) * away, y: person.y + 0.9 + Math.sin(pitch) * away, z: Math.cos(turn) * Math.cos(pitch) * away };
      for (let x = -4; x <= 4; x += 0.4) for (let z = -4; z <= 4; z += 0.4) {
        const own = lamp(x, z);
        if (!covers(own, from)) continue;
        covered++;
        expect(hangingToCut([own], from, person), `${k} ${pitch} ${x} ${z}`).toEqual([0]);
      }
    }
    expect(covered).toBeGreaterThan(100);
  });
  test('stays where it covers nobody', () => {
    expect(hangingToCut([lamp(0, -3), lamp(5, 0), lamp(-3, 6), lamp(0, 5)], eye(7, 9), person)).toEqual([]);
  });
});
