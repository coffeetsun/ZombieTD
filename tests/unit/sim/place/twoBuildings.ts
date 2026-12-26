import type { PlaceFile } from '../../../../src/sim/place/shape.ts';

/** A small place written by hand: a tower on a podium with a pharmacy, and a shed. */
export function twoBuildings(): PlaceFile {
  return {
    formatVersion: 1,
    centre: { lat: 0, lon: 0 },
    radius: 800,
    source: { name: 'overture', release: '2026-12-16.0' },
    buildings: [
      {
        id: 'tower',
        rings: [
          [0, 0, 20, 0, 20, 20, 0, 20],
          [8, 8, 12, 8, 12, 12, 8, 12],
        ],
        parts: [
          { rings: [[0, 0, 20, 0, 20, 20, 0, 20]], base: 0, height: 4.5 },
          { rings: [[5, 5, 15, 5, 15, 15, 5, 15]], base: 4.5, height: 10.5 },
        ],
        height: 10.5,
        heightFrom: 'real',
        floors: [4.5, 3, 3],
        basements: 0,
        kind: 'flats',
        kindFrom: 'data',
        sort: null,
        name: 'Tower',
        shops: [0],
      roof: null,
      },
      {
        id: 'shed',
        rings: [[30, 0, 33, 0, 33, 3, 30, 3]],
        parts: [],
        height: 3,
        heightFrom: 'guessed',
        floors: [3],
        basements: 0,
        kind: 'misc',
        kindFrom: 'guessed',
        sort: 'shed',
        name: null,
        shops: [],
      roof: null,
      },
    ],
    streets: [{ pts: [-50, -5, 50, -5], cls: 'street', width: 8, level: 'ground', use: null, oneWay: 0, tier: 0 }],
    ground: [{ rings: [[-50, 50, 50, 50, 50, 90, -50, 90]], cls: 'water', use: null }],
    structures: [],
    spots: [],
    fences: [],
    points: [
      { x: 2, z: 2, cls: 'shop', kind: 'shop', gives: 'medicine', trade: null, name: 'Pharmacy', building: 0 },
      { x: -10, z: 10, cls: 'tree', kind: null, gives: null, trade: null, name: null, building: null },
    ],
  };
}
