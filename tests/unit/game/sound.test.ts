import { expect, test } from 'vitest';
import { SOUNDS, type SoundId } from '../../../src/content/sounds.ts';
import { contains } from '../../../src/core/poly.ts';
import { createInsides } from '../../../src/game/insides.ts';
import { createWorldSound, type WorldSoundOf, type WorldSoundState } from '../../../src/game/sound.ts';
import { createUnderfoot } from '../../../src/game/underfoot.ts';
import { cellFor } from '../../../src/render/person.ts';
import { createSoundEngine, type SoundRequest } from '../../../src/render/sound/index.ts';
import { looksOf } from '../../../src/sim/building/household.ts';
import type { Spot } from '../../../src/sim/city/levels.ts';
import { defaultLook } from '../../../src/sim/person/look.ts';
import type { Body } from '../../../src/sim/zombie/body.ts';
import type { Happening } from '../../../src/sim/zombie/crowd.ts';
import { cityOf } from '../../helpers/city.ts';
import { placeOf } from '../../helpers/places.ts';

const place = placeOf('harvard-yard');
const city = cityOf('harvard-yard');
const insides = createInsides(place, city.map, city.doors, 1);
const AT: Spot = { x: 0, z: 0, level: 0 };

/** The sounds of a place, and what was asked of them. */
function listen(more: Partial<WorldSoundOf> = {}) {
  const asked: SoundRequest[] = [];
  const beds = new Map<string, number>();
  const audio = { ...createSoundEngine(), queue: (r: SoundRequest) => void asked.push(r), setBed: (id: string, gain: number) => void beds.set(id, gain), silenceBeds: () => beds.clear() };
  const sound = createWorldSound({ audio, place, map: city.map, insides, seed: 1, ...more });
  const state: WorldSoundState = { spot: AT, speed: 0, crouched: false, yaw: 0, still: false, seated: false, riding: false };
  return { asked, beds, sound, state, ids: () => asked.map((r) => r.id) };
}
const body = (n: number, x: number, more: Partial<Body> = {}): Body =>
  ({ who: { id: `somebody ${n}`, look: defaultLook }, at: { x, z: 0, level: 0 }, speed: 0.6, state: 'wandering', act: null, ...more }) as unknown as Body;

test('a step is heard on the drawing in which the foot comes down', () => {
  const { sound, state, asked } = listen();
  let shown = 0;
  let seconds = 0;
  for (let k = 0; k < 240; k++) {
    // As the picture counts: from nothing when they set out.
    seconds = k === 0 ? 0 : seconds + 1 / 60;
    const before = asked.length;
    sound.step(1 / 60, { ...state, speed: 1.4 });
    if (asked.length === before) continue;
    expect([1, 4]).toContain(cellFor(seconds, 1.4) - 2);
    shown++;
  }
  // 8 drawings a second, and two steps in every six of them.
  expect(shown).toBeGreaterThanOrEqual(10);
  expect(shown).toBeLessThanOrEqual(11);
});

test('nothing is heard of one who stands, and a pause quiets what hums', () => {
  const { sound, state, asked, beds } = listen();
  sound.step(1 / 60, { ...state, rain: 1 });
  expect(beds.get('rain')).toBeGreaterThan(0);
  for (let k = 0; k < 100; k++) sound.step(0, { ...state, rain: 1, still: true, health: 0 });
  expect(beds.size).toBe(0);
  expect(asked).toEqual([]);
});

test('what is under a foot out of doors: road, path, lawn', () => {
  const underfoot = createUnderfoot({ place, map: city.map, insides, seed: 1 });
  const heard = new Map<SoundId, number>();
  for (let x = -300; x <= 300; x += 7) for (let z = -300; z <= 300; z += 7) {
    const id = underfoot({ x, z, level: 0 });
    heard.set(id, (heard.get(id) ?? 0) + 1);
    if (id === 'step-grass') expect(place.ground.some((g) => ['green', 'field', 'wood'].includes(g.cls) && contains(g.rings, x, z))).toBe(true);
  }
  expect([...heard.keys()].sort()).toEqual(['step-grass', 'step-pavement', 'step-road']);
  // A path over a lawn is no lawn.
  const lawns = place.ground.filter((g) => g.cls === 'green');
  const over = place.streets.filter((s) => s.cls === 'footpath' && s.level === 'ground').map((s) => ({ x: ((s.pts[0] as number) + (s.pts[2] as number)) / 2, z: ((s.pts[1] as number) + (s.pts[3] as number)) / 2 })).filter((p) => lawns.some((g) => contains(g.rings, p.x, p.z)));
  expect(over.length).toBeGreaterThan(5);
  expect(over.filter((p) => underfoot({ ...p, level: 0 }) === 'step-grass')).toEqual([]);
  expect(createUnderfoot({ place, map: city.map, insides, seed: 1, glass: () => true })(AT)).toBe('step-glass');
});

test('indoors a step sounds like the floor that is drawn', () => {
  const underfoot = createUnderfoot({ place, map: city.map, insides, seed: 1 });
  const heard = new Set<string>();
  for (let building = 0; building < 40; building++) {
    const b = place.buildings[building];
    if (!b) continue;
    insides.settle({ x: b.rings[0]?.[0] ?? 0, z: b.rings[0]?.[1] ?? 0, level: 0, inside: { building, floor: 0, stair: null } });
    const live = insides.floors().find((f) => f.building === building && f.floor === 0);
    if (!live) continue;
    const looks = looksOf(live.mesh.plan, live.frame, 1, live.frame.kind);
    for (const r of live.mesh.plan.rooms) {
      const [x, z] = [r.ring.filter((_, i) => i % 2 === 0), r.ring.filter((_, i) => i % 2 === 1)].map((l) => l.reduce((a, v) => a + v, 0) / l.length) as [number, number];
      if (!contains([r.ring, ...r.holes], x, z) || r.area < 4) continue;
      const id = underfoot({ x, z, level: 0, inside: { building, floor: 0, stair: null } });
      const floor = looks[r.id]?.floor ?? '';
      if (/carpet/.test(floor)) expect(id).toBe('step-carpet');
      if (/boards|parquet/.test(floor)) expect(id).toBe('step-wood');
      if (/tile/.test(floor)) expect(id).toBe('step-tile');
      heard.add(id);
    }
  }
  expect(heard.size).toBeGreaterThan(2);
});

test('a crowd is no march: they set out together and do not step together', () => {
  const { sound, state, asked } = listen();
  const bodies = Array.from({ length: 30 }, (_, n) => body(n, 3 + n / 4, { speed: 0 }));
  for (let k = 0; k < 600; k++) sound.step(1 / 60, { ...state, bodies });
  for (const b of bodies) b.speed = 0.6;
  let most = 0;
  let all = 0;
  for (let k = 0; k < 600; k++) {
    asked.length = 0;
    sound.step(1 / 60, { ...state, bodies });
    const steps = asked.filter((r) => r.id === 'turned-step').length;
    most = Math.max(most, steps);
    all += steps;
  }
  expect(all).toBeGreaterThan(200);
  expect(most).toBeLessThan(8);
});

test('doors of glass and of wood are beaten and give each in their own way, those of trains too', () => {
  const { sound, ids } = listen();
  const one = body(1, 4);
  const at = (what: Happening['what'], holds?: Happening['holds']): Happening => ({ what, at: one.at, body: one, ...(holds ? { door: 'a door', holds } : {}) });
  sound.onHappened([at('beat', 'carriage'), at('gave', 'carriage'), at('beat', 'house'), at('gave', 'inner'), at('beat', 'bars'), at('beat')], AT);
  expect(ids()).toEqual(['door-beat-glass', 'glass-break', 'door-beat', 'door-crash', 'door-beat', 'door-beat']);
});

test('the side of a train is a wall between whoever is in it and whoever is not', () => {
  const { sound, asked } = listen({ inTrain: ({ x }) => x > 10 });
  const [inIt, beside] = [body(1, 12), body(2, 8)].map((b) => ({ ...b, at: { ...b.at, level: 1 as const } }) as Body) as [Body, Body];
  const said = (b: Body): Happening => ({ what: 'groan', at: b.at, body: b });
  sound.onHappened([said(inIt), said(beside)], { x: 5, z: 0, level: 1 });
  sound.onHappened([said(inIt), said(beside)], { x: 14, z: 0, level: 1 });
  expect(asked.map((r) => r.walled)).toEqual([true, false, false, true]);
});

test('every sound lasts as long as it is counted, and carries no further than one can be heard', () => {
  for (const s of Object.values(SOUNDS)) expect([s.gain > 0 && s.gain <= 1, s.duration > 0, s.far <= 40]).toEqual([true, true, true]);
});

test('a gun is heard as it goes off, each by its own sound, and not as it is raised or as it hits', () => {
  const { sound, ids } = listen();
  const shot = { how: 'shoot' as const };
  sound.onFight({ what: 'swings', ...shot, takes: 1, blow: {} } as unknown as Parameters<typeof sound.onFight>[0], 'blunt', 'blow');
  sound.onFight({ what: 'lands', ...shot, hit: {}, body: {} } as unknown as Parameters<typeof sound.onFight>[0], 'blunt', 'blow');
  expect(ids()).toEqual([]);
  for (const id of ['pistol', 'revolver', 'shotgun', 'hunting-rifle'] as const) sound.onFight({ what: 'fires', held: { id, n: 1, q: 0 } }, 'blunt', 'blow');
  sound.onFight({ what: 'empty' }, 'blunt', 'blow');
  expect(ids()).toEqual(['shot-pistol', 'shot-pistol', 'shot-shotgun', 'shot-rifle', 'gun-empty']);
});
