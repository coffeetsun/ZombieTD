import { expect, test } from 'vitest';
import { defaultLook } from '../../../../src/sim/person/look.ts';
import { startingCarry } from '../../../../src/sim/things/carry.ts';
import type { Container } from '../../../../src/sim/things/contents.ts';
import { buildingKey, readKey, turns } from '../../../../src/sim/things/keys.ts';
import { createMoves } from '../../../../src/sim/things/moves.ts';
import { createStuff } from '../../../../src/sim/things/stuff.ts';

const STATION = buildingKey('station');

test('a key that nobody knows does not become one of the place whose cupboard it was put into', () => {
  const look = defaultLook();
  const moves = createMoves(createStuff(1), { carry: { ...startingCarry(look), pockets: [{ id: 'key-ring', n: 1 }] }, look }, () => ({ place: 'x', x: 0, z: 0 }));
  const desk: Container = { place: 'station:0', key: 'desk@1,1', piece: 'desk', goods: 'paper', litres: 30, fill: null, whose: null, region: 'europe', keys: STATION } as unknown as Container;
  moves.face([desk]);
  const inDesk = moves.inSource(0).filter((s) => s.id === 'key-ring').length;
  expect(moves.give('pockets', 0, 1, 0)).toBe(1);
  const at = moves.inSource(0).findIndex((s) => s.id === 'key-ring' && s.k === '');
  expect(at).toBeGreaterThanOrEqual(0);
  expect(moves.inSource(0).filter((s) => s.id === 'key-ring').length).toBe(inDesk + 1);
  expect(moves.take(0, at, 1)).toBe(1);
  const [key] = [...moves.carry.pockets, ...moves.carry.hands].filter((s) => s.id === 'key-ring');
  expect(readKey(key?.k)).toBeNull();
  expect(key && turns(key, 'key', STATION)).toBe(false);
});
