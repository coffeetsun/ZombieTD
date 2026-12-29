import { expect, test } from 'vitest';
import { APPEARS_INSIDE, MIND, NEAR, PACE, PACES } from '../../../../src/content/zombies.ts';
import { defaultLook } from '../../../../src/sim/person/look.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import { chartOf } from '../../../../src/sim/city/chart.ts';
import { indexAt, isFree, nearestFree } from '../../../../src/sim/city/walk.ts';
import { spreadUntil } from '../../../../src/sim/outbreak/spread.ts';
import type { Body, Stray } from '../../../../src/sim/zombie/crowd.ts';
import { cityOf } from '../../../helpers/city.ts';
import { flaws, sceneAt, sceneIn, strayAt } from '../../../helpers/crowd.ts';
import { placeOf, solid, square, town } from '../../../helpers/places.ts';

const at = (x: number, z: number): Spot => ({ x, z, level: 0 });
/** Open ground with one long wall of a house along z = 0, and nobody but those who are put there. */
const yard = (strays: readonly Stray[], person = at(0, 20)) => sceneIn(town({ buildings: [solid('house', [square(-30, -6, 60, 6)], 6, { kind: 'house' })], radius: 120 }), person, { strays, empty: true });

test('counts become bodies near the person, and the same ones on the same spots each time', () => {
  const scene = sceneAt('shibuya-crossing', at(60, 40));
  spreadUntil(scene.spread, scene.spread.began + 24 * 60);
  const look = (): Map<string, string> => {
    scene.stand(at(60, 40));
    // One goes a little further than one comes before they are numbers again.
    const near = scene.crowd.bodies.filter((b) => Math.hypot(b.at.x - 60, b.at.z - 40) < NEAR.within);
    return new Map(near.map((b) => [b.who.id, `${b.at.x.toFixed(2)} ${b.at.z.toFixed(2)} ${b.seen.figure} ${b.seen.look.skin} ${b.seen.look.topColour}`]));
  };
  const first = look();
  expect(first.size).toBeGreaterThan(40);
  expect(first.size).toBeLessThanOrEqual(NEAR.most);
  // Around in a circle, and back.
  for (let k = 0; k <= 5; k++) scene.stand(at(60 + 190 * Math.sin((k / 5) * Math.PI * 2), 40 - 190 * (1 - Math.cos((k / 5) * Math.PI * 2)) * 0.6));
  const again = look();
  // Behind the doors that they came past there may be more floors now than before.
  expect([...again.keys()].filter((id) => !first.has(id) && id.startsWith('s'))).toEqual([]);
  expect([...first].filter(([id, how]) => again.get(id) !== how)).toEqual([]);
  for (const b of scene.crowd.bodies) expect(Math.hypot(b.at.x - 60, b.at.z - 40)).toBeLessThan(NEAR.beyond);
  // Two of them never look the same, and none like the player.
  expect(new Set(scene.crowd.bodies.map((b) => JSON.stringify(b.seen.look))).size).toBe(scene.crowd.bodies.length);
  const player = defaultLook();
  expect(scene.crowd.bodies.filter(({ seen: { look: l } }) => l.gender === player.gender && l.hair === player.hair && l.skin === player.skin && l.hairColour === player.hairColour)).toEqual([]);
  expect(flaws(scene.crowd, scene.insides)).toEqual({ together: 0, walled: 0 });
});

test('there are as many of them as were counted', () => {
  const scene = sceneAt('sapporo-station', at(0, 60));
  spreadUntil(scene.spread, scene.spread.began + 30 * 60);
  scene.stand(at(0, 60));
  const { stretches } = scene.spread.streets;
  const houses = scene.spread.place.buildings.length;
  const near = stretches.flatMap((s, i) => (Math.hypot(s.x - 0, s.z - 60) < 60 ? [{ s, count: scene.spread.turned[houses + i] as number }] : []));
  let [counted, found] = [0, 0];
  for (const { s, count } of near) {
    counted += count;
    found += scene.crowd.bodies.filter((b) => b.origin.from === `s${s.col},${s.row}`).length;
  }
  expect(counted).toBeGreaterThan(10);
  // On a stretch with hardly any free ground one or the other finds no place.
  expect(found).toBeGreaterThan(counted * 0.9);
  expect(found).toBeLessThanOrEqual(counted);
});

test('a run is heard by those within reach, and behind a wall by those half as near', () => {
  // On this side of the house 8 m off, behind it 12 m and more, and one on this side further than it carries.
  const scene = yard([strayAt(0, at(8, 4), 1, 0), strayAt(1, at(0, -8.5), 0, -1), strayAt(2, at(-3, -7.4), 0, -1), strayAt(3, at(10.5, 4), 1, 0)], at(0, 2.5));
  scene.crowd.noise('run', at(0, 4), true);
  const state = (n: number): string | undefined => scene.crowd.bodies.find((b) => b.origin.nth === n)?.state;
  expect(state(0)).toBe('drawn');
  expect(state(1)).toBe('still');
  expect(state(3)).toBe('still');
  // Four and a half metres is as far as it carries through a wall: here one of a shed 2.5 m deep.
  const behind = (z: number): string | undefined => {
    const shed = sceneIn(town({ buildings: [solid('shed', [square(-30, -2.5, 60, 2.5)], 3, { kind: 'misc' })], radius: 120 }), at(0, 2.5), { strays: [strayAt(2, at(0, z), 0, -1)], empty: true });
    shed.crowd.noise('run', at(0, 0.9), true);
    return shed.crowd.bodies[0]?.state;
  };
  expect([behind(-3.2), behind(-4.2)]).toEqual(['drawn', 'still']);
});

test('who runs is heard and who creeps is not', () => {
  for (const [speed, crouched, state] of [[3.6, false, 'drawn'], [0.7, true, 'still']] as const) {
    const scene = yard([strayAt(0, at(8, 20), 1, 0)]);
    scene.person = { ...scene.person, speed, crouched };
    scene.play(1);
    expect(scene.crowd.bodies[0]?.state).toBe(state);
  }
});

test('whoever runs past one of them ten metres off in the open is not heard, and is seen as ever', () => {
  const past = (hx: number, hz: number): { heard: boolean; seen: boolean } => {
    // They run by along x, and it stands ten metres to the side.
    const scene = yard([strayAt(0, at(0, 30), hx, hz)], at(-12, 20));
    let [heard, seen] = [false, false];
    scene.play(24 / 3.6, (n) => {
      scene.person = { at: at(-12 + (n / 60) * 3.6, 20), speed: 3.6, crouched: false };
      const state = scene.crowd.bodies[0]?.state;
      heard ||= state === 'drawn';
      seen ||= state === 'hunting';
    });
    return { heard, seen };
  };
  expect(past(0, 1)).toEqual({ heard: false, seen: false });
  expect(past(0, -1).seen).toBe(true);
});

test('one that sees somebody comes after them, slower than a walk, and stops at arm\'s length', () => {
  const scene = yard([strayAt(0, at(12, 20), -1, 0)]);
  let noticed = 0;
  let fastest = 0;
  scene.play(20, () => {
    noticed += scene.crowd.happened.filter((h) => h.what === 'noticed').length;
    fastest = Math.max(fastest, scene.crowd.bodies[0]?.speed ?? 0);
  });
  const [b] = scene.crowd.bodies;
  expect(noticed).toBe(1);
  expect(b?.state).toBe('hunting');
  expect(b?.reaches).toBe(true);
  expect(scene.crowd.pressing).toBe(1);
  const far = Math.hypot((b?.at.x ?? 0) - 0, (b?.at.z ?? 0) - 20);
  expect(far).toBeGreaterThan(0.5);
  expect(far).toBeLessThan(1);
  expect(fastest).toBeLessThanOrEqual(PACE.hunt * PACES[1] + 0.02);
  expect(fastest).toBeLessThan(1.4);
});

test('at night somebody ten metres off is not seen', () => {
  for (const [night, state] of [[0, 'hunting'], [1, 'still']] as const) {
    const scene = yard([strayAt(0, at(10, 20), -1, 0)]);
    scene.air.night = night;
    scene.play(2.5);
    const [b] = scene.crowd.bodies;
    expect(b?.state === 'wandering' ? 'still' : b?.state).toBe(state);
  }
});

test('one that loses somebody goes to where they were last, looks about there, and stands still again', () => {
  const scene = yard([strayAt(0, at(14, 3), 1, 0)], at(28, 3));
  scene.play(3);
  expect(scene.crowd.bodies[0]?.state).toBe('hunting');
  // Around the corner of the house, and then away.
  scene.person = { at: at(32, -4), speed: 0, crouched: false };
  scene.play(MIND.knows + 1);
  scene.person = { at: at(0, -80), speed: 0, crouched: false };
  const [b] = scene.crowd.bodies;
  expect(b?.state).toBe('drawn');
  let nearest = Infinity;
  const states = new Set<string>();
  // They know the way for a moment longer than they saw it.
  const known = scene.crowd.kept()[0]?.after as Spot;
  scene.play(60, () => {
    nearest = Math.min(nearest, Math.hypot((b?.at.x ?? 0) - known.x, (b?.at.z ?? 0) - known.z));
    states.add(b?.state ?? '');
  });
  expect(Math.hypot(known.x - 32, known.z + 4)).toBeLessThan(0.1);
  expect(nearest).toBeLessThan(MIND.there + 0.2);
  expect(states).toContain('wandering');
  expect(states).not.toContain('hunting');
});

test('a hundred and fifty in a street go to one noise, none in another and none in a wall, inside the time there is', () => {
  const { map } = cityOf('shibuya-crossing');
  const chart = chartOf(map);
  // Where there is most room in the middle of Shibuya.
  const goal = nearestFree(map, 20, 60, 0.9);
  // Around a spot in a street, wherever there is room.
  const strays: Stray[] = [];
  for (let k = 0; strays.length < 150 && k < 4000; k++) {
    const [r, a] = [6 + (k % 397) / 9, k * 2.399];
    const [x, z] = [goal.x + Math.cos(a) * r, goal.z + Math.sin(a) * r];
    if (!isFree(map, x, z, 0.3) || chart.regionAt(indexAt(map, x, z), 0) !== chart.largest || strays.some((s) => Math.hypot(s.at.x - x, s.at.z - z) < 0.8)) continue;
    strays.push(strayAt(strays.length, at(x, z), Math.cos(a), Math.sin(a)));
  }
  expect(strays.length).toBe(150);
  const scene = sceneAt('shibuya-crossing', at(goal.x, goal.z + 95), { empty: true, strays });
  scene.air.night = 1;
  const far = (): number[] => scene.crowd.bodies.map((b) => Math.hypot(b.at.x - goal.x, b.at.z - goal.z)).sort((a, b) => a - b);
  const before = far();
  const times: number[] = [];
  let worst = { together: 0, walled: 0 };
  for (let second = 0; second < 40; second++) {
    // As glass that breaks again and again.
    if (second % 6 === 0) scene.crowd.noise('glass', goal, false);
    for (let n = 0; n < 60; n++) {
      const began = performance.now();
      scene.crowd.step(1 / 60, scene.person);
      times.push(performance.now() - began);
    }
    const now = flaws(scene.crowd, scene.insides);
    worst = { together: Math.max(worst.together, now.together), walled: Math.max(worst.walled, now.walled) };
  }
  const after = far();
  times.sort((a, b) => a - b);
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  console.log(`150 to one noise: half within ${(after[75] as number).toFixed(1)} m of it (${(before[75] as number).toFixed(1)} before), ${mean.toFixed(2)} ms a frame, one in a hundred over ${(times[Math.floor(times.length * 0.99)] as number).toFixed(2)}, the worst ${(times.at(-1) as number).toFixed(1)}`);
  expect(worst).toEqual({ together: 0, walled: 0 });
  expect(after[75]).toBeLessThan((before[75] as number) * 0.55);
  expect(mean).toBeLessThan(3);
  expect(times[Math.floor(times.length * 0.95)]).toBeLessThan(6);
}, 60_000);

test('whoever left their street is where they went when the person comes back, and is counted once', () => {
  const scene = yard([], at(0, 20));
  scene.spread.turned[1] = 0;
  const again = yard([strayAt(0, at(5, 20), 1, 0)], at(0, 20));
  again.crowd.noise('door', at(6, 20), false);
  again.play(4);
  const [b] = again.crowd.bodies;
  const there = { ...(b?.at as Spot) };
  again.stand({ x: 0, z: 118, level: 0 });
  expect(again.crowd.kept().length).toBe(1);
  again.person = { ...again.person, at: at(0, 20) };
  again.crowd.settle(again.person);
  expect(again.crowd.bodies.length).toBe(1);
  expect(Math.hypot((again.crowd.bodies[0]?.at.x ?? 0) - there.x, (again.crowd.bodies[0]?.at.z ?? 0) - there.z)).toBeLessThan(0.01);
});

test('a gunshot brings those of streets further off a stretch nearer, and loses none of them', () => {
  const scene = sceneAt('shibuya-crossing', at(-190, 60));
  spreadUntil(scene.spread, scene.spread.began + 72 * 60);
  scene.stand(at(-190, 60));
  scene.crowd.noise('shot', scene.person.at, true);
  const moved = [...scene.crowd.shifts.values()];
  expect(moved.length).toBeGreaterThan(4);
  expect(moved.reduce((a, b) => a + b, 0)).toBe(0);
  // More shots in the same breath bring nobody further than one walks in that time, and later ones do.
  const after = JSON.stringify([...scene.crowd.shifts]);
  for (let n = 0; n < 5; n++) (scene.crowd.noise('shot', scene.person.at, true), scene.play(0.2));
  expect(JSON.stringify([...scene.crowd.shifts])).toBe(after);
  scene.play(41);
  scene.crowd.noise('shot', scene.person.at, true);
  expect(JSON.stringify([...scene.crowd.shifts])).not.toBe(after);
});

test('whoever waits in a mall as it begins sees them come out of other rooms, and never one appear before their eyes', () => {
  const place = placeOf('shibuya-crossing');
  const building = place.buildings.findIndex((b) => b.id === '86786c45-2ddc-42d8-8cec-7fb39b87eecf');
  const scene = sceneAt('shibuya-crossing', { x: 136, z: 108, level: 0, inside: { building, floor: 0, stair: null } });
  scene.play(0.1);
  const count = (): Body[] => scene.crowd.bodies.filter((b) => b.at.inside?.building === building && b.at.inside.floor === 0);
  const before = new Set(count());
  spreadUntil(scene.spread, scene.spread.began + 6 * 60);
  scene.play(3);
  const come = count().filter((b) => !before.has(b));
  expect(come.length).toBeGreaterThan(8);
  const { at: person } = scene.person;
  for (const b of come) expect(Math.hypot(b.was.x - person.x, b.was.z - person.z)).toBeGreaterThan(APPEARS_INSIDE - 3);
});
