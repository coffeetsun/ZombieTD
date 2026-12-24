import { expect, test } from 'vitest';
import { followStep } from '../../../src/render/follow.ts';
import { DEFAULT_ORBIT } from '../../../src/render/orbit.ts';

const person = { x: 10, z: -4 };

test('the camera is nine tenths of the way there after a quarter of a second, at any frame rate', () => {
  for (const frames of [1, 5, 30]) {
    let cam = DEFAULT_ORBIT;
    for (let i = 0; i < frames; i++) cam = followStep(cam, person, 0.25 / frames);
    expect(cam.target.x).toBeCloseTo(9, 5);
    expect(cam.target.z).toBeCloseTo(-3.6, 5);
  }
});

test('it comes to rest and never goes past', () => {
  let cam = DEFAULT_ORBIT;
  for (let i = 0; i < 200; i++) {
    cam = followStep(cam, person, 0.05);
    expect(cam.target.x).toBeLessThanOrEqual(10);
  }
  expect(cam.target.x).toBeCloseTo(10, 6);
  expect(followStep(DEFAULT_ORBIT, person, 60).target.x).toBeCloseTo(10, 6);
  expect(followStep(DEFAULT_ORBIT, person, 0)).toEqual(DEFAULT_ORBIT);
});

test('only what is looked at changes', () => {
  expect(followStep(DEFAULT_ORBIT, person, 0.1)).toMatchObject({ yaw: DEFAULT_ORBIT.yaw, pitch: DEFAULT_ORBIT.pitch, distance: DEFAULT_ORBIT.distance });
});
