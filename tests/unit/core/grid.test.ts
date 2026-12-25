import { expect, test } from 'vitest';
import { type Box, BoxGrid } from '../../../src/core/grid.ts';
import { createRng } from '../../../src/core/rng.ts';

const rng = createRng(5);
const between = (a: number, b: number): number => a + (b - a) * rng.next();
const boxes = Array.from({ length: 800 }, (): Box => {
  const [x, z] = [between(-800, 800), between(-800, 800)];
  return [x, z, x + between(1, 90), z + between(1, 90)];
});
const grid = new BoxGrid(boxes);

test('every box that touches another is found, in order, and few others are', () => {
  let [asked, right] = [0, 0];
  for (let i = 0; i < 300; i++) {
    const [x, z] = [between(-900, 900), between(-900, 900)];
    const near: Box = [x, z, x + between(0, 60), z + between(0, 60)];
    const touching = boxes.flatMap((b, n) => (b[0] <= near[2] && b[2] >= near[0] && b[1] <= near[3] && b[3] >= near[1] ? [n] : []));
    const found = grid.within(near);
    expect(found.filter((n) => touching.includes(n))).toEqual(touching);
    [asked, right] = [asked + found.length, right + touching.length];
  }
  expect(asked).toBeLessThan(right * 6);
});

test('every box on a line is found, whichever way it goes', () => {
  for (let i = 0; i < 400; i++) {
    const [ax, az] = [between(-900, 900), between(-900, 900)];
    // Some go straight along one side, and some are only a spot.
    const [bx, bz] = [i % 5 === 0 ? ax : between(-900, 900), i % 7 === 0 ? az : between(-900, 900)];
    const found = new Set(grid.along(ax, az, bx, bz));
    boxes.forEach((b, n) => {
      for (let k = 0; k <= 400; k++) {
        const [x, z] = [ax + ((bx - ax) * k) / 400, az + ((bz - az) * k) / 400];
        if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3]) return expect(found.has(n), `line ${i}, box ${n}`).toBe(true);
      }
    });
  }
});

test('a box with nothing in it is nowhere', () => {
  const some = new BoxGrid([[Infinity, Infinity, -Infinity, -Infinity], [0, 0, 1, 1]]);
  expect(some.within([-10, -10, 10, 10])).toEqual([1]);
});
