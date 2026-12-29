import { describe, expect, it } from 'vitest';
import { CAR } from '../../../../src/content/trains.ts';
import { pieceOf } from '../../../../src/content/furniture.ts';
import { useOf } from '../../../../src/content/uses.ts';
import { leftInTrain } from '../../../../src/sim/outbreak/aftermath.ts';
import type { Train } from '../../../../src/sim/city/trains.ts';

function sampleTrain(): Train {
  return {
    id: 'test-train-1',
    livery: 0,
    side: 1,
    run: 0,
    from: 0,
    to: 40,
    platform: 0,
    building: null,
    up: 1.1,
    cars: [
      { x: 10, y: 5.5, z: 20, dx: 1, dz: 0, rise: 0.01, cabs: [true, false] },
      { x: 30, y: 5.7, z: 20, dx: 1, dz: 0, rise: 0.01, cabs: [false, true] },
    ],
  };
}

describe('leftInTrain', () => {
  it('places deterministic scenery bags and cases inside each car floor', () => {
    const train = sampleTrain();
    const first = leftInTrain(train, 42, 'died');
    const second = leftInTrain(train, 42, 'died');

    expect(first).toEqual(second);
    expect(first.length).toBeGreaterThanOrEqual(6);
    expect(first.length).toBeLessThanOrEqual(12);

    for (const item of first) {
      expect(pieceOf(item.piece)).toBeDefined();
      const car = train.cars.find((c) => Math.abs(item.x - c.x) <= CAR.cab && Math.abs(item.z - c.z) <= CAR.within);
      expect(car).toBeDefined();
      if (car) {
        const expectedY = car.y + (item.x - car.x) * car.rise;
        expect(item.y).toBeCloseTo(expectedY, 5);
      }
    }
  });

  it('leaves nothing in a train that nobody ran out of', () => {
    for (const story of ['none', 'early', 'shut'] as const) expect(leftInTrain(sampleTrain(), 42, story)).toEqual([]);
    for (let seed = 0; seed < 20; seed++) expect(leftInTrain(sampleTrain(), seed, 'hurry').some((p) => p.piece.startsWith('stain'))).toBe(false);
  });

  it('bench-station has a sit use for train benches', () => {
    expect(useOf('bench-station')?.does).toBe('sit');
  });
});
