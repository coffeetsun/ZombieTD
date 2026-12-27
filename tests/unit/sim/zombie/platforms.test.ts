import { expect, test } from 'vitest';
import { runAll } from '../../../../src/core/steps.ts';
import { at as inCore, type Core, isEscalator, longOf } from '../../../../src/sim/building/cores.ts';
import type { Frame } from '../../../../src/sim/building/frame.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import type { Stray } from '../../../../src/sim/zombie/crowd.ts';
import { hallOf, stationsOf } from '../../../helpers/boarding.ts';
import { sceneAt, type Scene, strayAt } from '../../../helpers/crowd.ts';

/** One that is after somebody whom it saw there a moment ago. */
const after = (n: number, at: Spot, spot: Spot): Stray => ({ ...strayAt(n, at), state: 'hunting', after: spot, knew: 0 });
const far = (scene: Scene, to: Spot): number => Math.min(Infinity, ...scene.crowd.bodies.map((b) => (b.at.level === to.level && b.at.inside?.building === to.inside?.building && b.at.inside?.floor === to.inside?.floor && !b.climb ? Math.hypot(b.at.x - to.x, b.at.z - to.z) : Infinity)));

test.each([['jurong-east', false], ['sapporo-station', false], ['sapporo-station', true]] as const)('%s: one that hunts comes up out of the hall onto the platform (escalator: %s)', (name, moving) => {
  const { wells, hall, platform } = hallOf(name);
  const well = wells.find((c) => isEscalator(c) === moving) as Core;
  const person = platform(well, 4);
  const scene = sceneAt(name, person, { empty: true, strays: [after(0, hall(well, 3), person)] });
  expect(scene.crowd.bodies.length).toBe(1);
  scene.play(100);
  expect(scene.crowd.bodies.length).toBe(1);
  expect(scene.crowd.bodies[0]?.state).toBe('hunting');
  expect(far(scene, person)).toBeLessThan(1.1);
}, 60_000);

test.each(['jurong-east', 'sapporo-station'] as const)('%s: one that hunts comes down from the platform into the hall', (name) => {
  const { wells, hall, platform } = hallOf(name);
  const well = wells.find((c) => !isEscalator(c)) as Core;
  const person = hall(well, 3);
  const scene = sceneAt(name, person, { empty: true, strays: [after(0, platform(well, 3), person)] });
  expect(scene.crowd.bodies.length).toBe(1);
  scene.play(100);
  expect(scene.crowd.bodies[0]?.state).toBe('hunting');
  expect(far(scene, person)).toBeLessThan(1.1);
}, 60_000);

test('one in the street before a station goes in and up to somebody on its platform', () => {
  const { building, frame, wells, platform } = hallOf('sapporo-station');
  // The stair whose head is nearest to a door.
  const pairs = wells.filter((w) => w.from === 0).flatMap((w) => frame.doors.map((d) => ({ w, d, off: Math.hypot(d.x - platform(w, 2).x, d.z - platform(w, 2).z) })));
  const { w, d } = pairs.sort((a, b) => a.off - b.off)[0] as (typeof pairs)[number];
  const person = platform(w, 2);
  const scene = sceneAt('sapporo-station', person, { empty: true, strays: [after(0, { x: d.x + d.nx * 3, z: d.z + d.nz * 3, level: 0 }, person)] });
  expect(scene.crowd.bodies.length).toBe(1);
  // The doors of the hall stand open.
  for (const door of scene.insides.floors().flatMap((f) => f.doors)) if (door.outer !== null) scene.states.set(door, true);
  let wasInside = false;
  scene.play(220, () => (wasInside ||= scene.crowd.bodies[0]?.at.inside?.building === building));
  expect(wasInside).toBe(true);
  expect(far(scene, person)).toBeLessThan(1.1);
}, 60_000);

test('one that only heard something on the stairs comes off them and looks about, and does not go up and down', () => {
  const { building, wells, hall, platform } = hallOf('jurong-east');
  const well = wells.find((c) => !isEscalator(c)) as Core;
  const [x, z] = inCore(well, longOf(well) / 2, 0);
  const noise: Spot = { x, z, level: 0, inside: { building, floor: well.from, stair: { core: well.id, turn: 0, landing: false } } };
  // The person is around, and silent.
  const scene = sceneAt('jurong-east', { ...platform(well, 8) }, { empty: true, strays: [{ ...strayAt(0, hall(well, 3)), state: 'drawn', after: noise, knew: null }] });
  let turns = 0;
  let had = false;
  scene.play(120, () => {
    const on = scene.crowd.bodies[0]?.climb != null;
    if (on && !had) turns++;
    had = on;
  });
  expect(turns).toBe(1);
}, 60_000);

test('over a hall they see somebody on the same platform, though the walls of the hall lie below', () => {
  const { wells, platform } = hallOf('jurong-east');
  const well = wells.find((c) => !isEscalator(c)) as Core;
  const [a, b] = [platform(well, 3), platform(well, 9)];
  const scene = sceneAt('jurong-east', a, { empty: true, strays: [strayAt(0, b, a.x - b.x, a.z - b.z)] });
  scene.play(12);
  expect(scene.crowd.bodies[0]?.state).toBe('hunting');
  expect(far(scene, a)).toBeLessThan(1.1);
}, 60_000);

test('below ground they come down from the hall to the platform, and up again', () => {
  const { insides } = stationsOf('bowdoin-square');
  const building = 150;
  const frame = runAll(insides.houseSteps(building))?.frame as Frame;
  const { metro } = frame;
  if (!metro) throw new Error('no platform below it');
  const core = frame.cores.find((c) => c.from === metro.floor && !isEscalator(c)) as Core;
  const spot = (floor: number, u: number): Spot => {
    const [x, z] = inCore(core, u, 0);
    return { x, z, level: 0, inside: { building, floor, stair: null } };
  };
  const [low, high] = [spot(metro.floor, -2.5), spot(metro.hall, longOf(core) + 2.5)];
  for (const [from, to] of [[high, low], [low, high]] as const) {
    const scene = sceneAt('bowdoin-square', to, { empty: true, strays: [after(0, from, to)] });
    expect(scene.crowd.bodies.length).toBe(1);
    scene.play(100);
    expect([scene.crowd.bodies[0]?.at.inside?.floor, scene.crowd.bodies[0]?.state]).toEqual([to.inside?.floor, 'hunting']);
    expect(far(scene, to)).toBeLessThan(1.1);
  }
}, 60_000);

