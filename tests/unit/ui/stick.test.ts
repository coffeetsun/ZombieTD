import { expect, test } from 'vitest';
import { codeOf, inStickCorner, steer } from '../../../src/ui/stick.ts';

const keys = (...codes: string[]) => ({ drag: null, keys: new Set(codes) });
const push = (dx: number, dy: number) => ({ drag: { dx, dy }, keys: new Set<string>() });
const speed = (s: { dx: number; dz: number }): number => Math.hypot(s.dx, s.dz);

test('up is away from the camera, whichever way it looks', () => {
  const north = steer(push(0, -0.5), 0);
  expect(north.dx).toBeCloseTo(0);
  expect(north.dz).toBeCloseTo(-1.4);
  // The camera at yaw 90 stands in the east and looks west.
  const west = steer(push(0, -0.5), Math.PI / 2);
  expect(west.dx).toBeCloseTo(-1.4);
  expect(west.dz).toBeCloseTo(0);
  const right = steer(push(0.5, 0), 0);
  expect(right.dx).toBeCloseTo(1.4);
  expect(right.dz).toBeCloseTo(0);
});

test('keys do the same, and corners are not faster', () => {
  expect(steer(keys('KeyW'), 0).dz).toBeCloseTo(-1.4);
  expect(steer(keys('ArrowLeft'), 0).dx).toBeCloseTo(-1.4);
  expect(speed(steer(keys('KeyW', 'KeyD'), 0.7))).toBeCloseTo(1.4);
  expect(speed(steer(keys('KeyW', 'ArrowUp'), 0.7))).toBeCloseTo(1.4);
  expect(speed(steer(keys('KeyW', 'KeyS'), 0))).toBe(0);
});

test('a keyboard that does not say which key it is, but only what it writes, steers too', () => {
  // As some keyboards of tablets do, or while Chinese is being written.
  expect(codeOf({ code: 'KeyW', key: 'w' })).toBe('KeyW');
  expect(codeOf({ code: '', key: 'w' })).toBe('KeyW');
  expect(codeOf({ code: 'Unidentified', key: 'D' })).toBe('KeyD');
  expect(codeOf({ code: '', key: 'ArrowLeft' })).toBe('ArrowLeft');
  expect(codeOf({ code: '', key: 'Shift' })).toBe('ShiftLeft');
  expect(codeOf({ code: '', key: 'x' })).toBe('');
});

test('pushed past 70% or with shift, they run', () => {
  expect(steer(push(0, -0.69), 0)).toMatchObject({ run: false });
  expect(steer(push(0, -0.71), 0)).toMatchObject({ run: true });
  expect(speed(steer(push(0.6, -0.8), 1))).toBeCloseTo(3.6);
  expect(speed(steer(keys('KeyS', 'ShiftRight'), 0))).toBeCloseTo(3.6);
});

test('a thumb that only rests does not walk', () => {
  expect(steer(push(0.05, 0.05), 0)).toEqual({ dx: 0, dz: 0, run: false });
  expect(steer(keys(), 0)).toEqual({ dx: 0, dz: 0, run: false });
  expect(steer(keys('ShiftLeft', 'KeyQ'), 0)).toEqual({ dx: 0, dz: 0, run: false });
});

test('the stick is in the lower left of the screen', () => {
  const screen = { width: 1200, height: 800 };
  expect(inStickCorner(100, 700, screen)).toBe(true);
  expect(inStickCorner(390, 410, screen)).toBe(true);
  expect(inStickCorner(410, 700, screen)).toBe(false);
  expect(inStickCorner(100, 300, screen)).toBe(false);
});
