import { describe, expect, test } from 'vitest';
import { REST } from '../../../src/content/body.ts';
import { useOf } from '../../../src/content/uses.ts';
import { createInsides } from '../../../src/game/insides.ts';
import { createLiving, type Living, type News, switchIn } from '../../../src/game/living.ts';
import type { Found, Things } from '../../../src/game/things.ts';
import type { Walk } from '../../../src/game/walker.ts';
import { DoorStates } from '../../../src/sim/building/shutting.ts';
import { floorName } from '../../../src/sim/building/stored.ts';
import type { Spot } from '../../../src/sim/city/levels.ts';
import { defaultLook } from '../../../src/sim/person/look.ts';
import { freshLiving, type Living as Kept } from '../../../src/sim/save/living.ts';
import { allOf, startingCarry } from '../../../src/sim/things/carry.ts';
import { spotOf } from '../../../src/sim/things/contents.ts';
import { createMoves, type Moves } from '../../../src/sim/things/moves.ts';
import type { Stack } from '../../../src/sim/things/stack.ts';
import { createStuff } from '../../../src/sim/things/stuff.ts';
import { advance, type Clock } from '../../../src/sim/world/clock.ts';
import { utilitiesOf } from '../../../src/sim/world/utilities.ts';
import { cityOf } from '../../helpers/city.ts';
import { placeOf } from '../../helpers/places.ts';

const place = placeOf('levittown');
const HOUSE = place.buildings.findIndex((b) => b.id === '13c3ebfc-9deb-4399-9195-47b38b7fa1ad');
const insides = createInsides(place, cityOf('levittown').map, cityOf('levittown').doors, 1);
insides.settle({ x: 97, z: -160, level: 0, inside: { building: HOUSE, floor: 1, stair: null } });

interface Rig {
  living: Living;
  moves: Moves;
  states: DoorStates;
  news: News[];
  safe: number;
  died: string | null;
  clock: Clock;
  hunted: boolean;
  held: number;
  /** So many seconds of play, hurried as it is, with nobody walking. */
  play(seconds: number): void;
  give(...things: Stack[]): void;
}
const isFor = (piece: string, kind: string): boolean => {
  const use = useOf(piece);
  return use?.does === kind && !(use.does === 'water' && use.dirty);
};
/** Somebody who stands before a piece of the house. */
function rig(kind: 'sleep' | 'sit' | 'water' | 'cook', { day = 1, minute = 480, start = {} }: { day?: number; minute?: number; start?: Partial<Kept> } = {}): Rig & { found: Found } {
  const live = insides.floors().find((f) => f.building === HOUSE && f.things.some((p) => isFor(p.piece, kind))) as ReturnType<typeof insides.floors>[number];
  const placed = live.things.find((p) => isFor(p.piece, kind)) as (typeof live.things)[number];
  const at: Spot = { x: placed.x, z: placed.z, level: 0, inside: { building: HOUSE, floor: live.floor, stair: null } };
  const states = new DoorStates();
  const out = { clock: { day, minute }, hunted: false, held: 0, news: [] as News[], safe: 0, died: null as string | null };
  const look = defaultLook();
  const walk = { at: () => at, speed: () => 0, busy: () => false, put: () => undefined } as unknown as Walk;
  const moves: Moves = createMoves(createStuff(1), { carry: startingCarry(look), look }, () => ({ place: 'x', x: 0, z: 0 }), () => living.ages());
  const living: Living = createLiving({
    seed: 1, start: { ...freshLiving(), ...start }, clock: () => out.clock, walk: () => walk, things: () => ({ moves }) as Things, insides, floorOf: () => live.floor,
    night: () => (out.clock.minute < 360 || out.clock.minute > 1140 ? 1 : 0), lit: () => 0.3, isHunted: () => out.hunted, wakes: () => out.hunted, isOpen: (d) => states.isOpen(d), isLocked: (d) => states.isLocked(d), heldBy: () => out.held, fights: () => out.held > 0,
    on: { news: (n) => void out.news.push(n), safe: () => void out.safe++, died: (of) => void (out.died = of) },
  });
  const found: Found = { piece: placed.piece, containers: [], stand: at, face: { x: 0, z: 1 }, top: { x: 0, y: 0, z: 0 }, use: { use: useOf(placed.piece) as NonNullable<ReturnType<typeof useOf>>, placed, place: floorName(live.frame.id, live.floor), key: `${placed.piece}@${spotOf(placed)}`, base: live.base } };
  return Object.assign(out, {
    living, moves, states, found,
    give: (...things: Stack[]) => things.forEach((s) => moves.receive(s)),
    play(seconds: number) {
      for (let i = 0; i < seconds * 10; i++) {
        living.step(0.1, false);
        const speed = living.speed();
        for (let left = 0.1 * speed; left > 1e-9 && living.speed() > 0; left -= 0.1) {
          out.clock = advance(out.clock, Math.min(0.1, left));
          living.pass(Math.min(0.1, left));
        }
      }
    },
  });
}
const has = (r: Rig, id: string): Stack | undefined => allOf(r.moves.carry).find((s) => s.id === id);

describe('a night in a bed', () => {
  test('a pane that stands open on the ground floor of the house leaves it open, and one upstairs does not', () => {
    const r = rig('sleep');
    r.living.use(r.found);
    const panes = (floor: number) => insides.floors().find((f) => f.building === HOUSE && f.floor === floor)?.panes.filter((p) => p.opens && !p.barred) ?? [];
    expect(r.living.closed()).toBe(true);
    for (const [floor, closed] of [[1, true], [0, false]] as const) {
      const [pane] = panes(floor);
      if (!pane) throw new Error(`no pane on ${floor}`);
      r.states.unlock(pane);
      r.states.set(pane, true);
      expect(r.living.closed()).toBe(closed);
    }
  });

  test('behind shut doors they sleep until morning, the day is kept, and nothing is lost', () => {
    const r = rig('sleep', { minute: 22 * 60, start: { body: { ...freshLiving().body, rest: 1 } } });
    r.living.use(r.found);
    expect(r.living.posture()?.how).toBe('lie');
    expect(r.living.closed()).toBe(true);
    r.living.sleep(false);
    r.play(14);
    expect(r.living.sleeping()).toBeNull();
    expect(r.clock.day).toBe(2);
    expect(r.clock.minute).toBeGreaterThanOrEqual(360);
    expect(r.living.body.rest).toBeGreaterThan(REST.most - 1.5);
    expect(r.safe).toBe(1);
    expect(r.news.at(-1)).toMatchObject({ say: 'woke', why: 'rested', safe: true });
  });

  test('with the door to the street open they sleep worse, and it does not count', () => {
    const r = rig('sleep', { minute: 22 * 60, start: { body: { ...freshLiving().body, rest: 1 } } });
    const out = insides.floors().find((f) => f.building === HOUSE && f.floor === 0)?.doors.find((d) => d.outer !== null);
    if (!out) throw new Error('no door');
    r.states.set(out, true);
    r.living.use(r.found);
    expect(r.living.closed()).toBe(false);
    r.living.sleep(true);
    r.play(5);
    expect(r.living.sleeping()).toBeNull();
    expect(r.safe).toBe(0);
  });

  test('behind doors that are locked they are locked in, and sleep better for it', () => {
    const night = (locked: boolean): { shut: string | null; soft: number } => {
      const r = rig('sleep', { minute: 22 * 60, start: { body: { ...freshLiving().body, rest: 1 } } });
      const street = insides.floors().flatMap((f) => (f.building === HOUSE && f.floor === 0 ? f.doors : [])).filter((d) => d.outer !== null);
      if (locked) for (const d of street) r.states.lock({ ...d, lock: 'home' });
      r.living.use(r.found);
      r.living.sleep(false);
      return { shut: r.living.shutIn(), soft: r.living.sleeping()?.soft ?? 0 };
    };
    const [plain, safe] = [night(false), night(true)];
    expect([plain.shut, safe.shut]).toEqual(['closed', 'locked']);
    expect(safe.soft).toBeGreaterThan(plain.soft);
  });

  test('something that comes wakes them, and nobody lies down with it there', () => {
    const r = rig('sleep', { minute: 22 * 60, start: { body: { ...freshLiving().body, rest: 1 } } });
    r.living.use(r.found);
    r.living.sleep(false);
    r.play(2);
    r.hunted = true;
    r.play(0.2);
    expect(r.news.at(-1)).toMatchObject({ say: 'woke', why: 'noise', safe: false });
    r.living.sleep(false);
    expect(r.living.sleeping()).toBeNull();
    expect(r.news.at(-1)).toEqual({ say: 'hunted' });
  });

  test('whoever is not tired only takes a nap, and whoever never sleeps falls down', () => {
    const r = rig('sleep');
    r.living.use(r.found);
    r.living.sleep(false);
    expect(r.news).toEqual([{ say: 'not-tired' }]);
    r.living.sleep(true);
    r.play(4);
    expect(r.clock.minute).toBeCloseTo(540, -1);
    expect(r.safe).toBe(1);
    const tired = rig('sit', { start: { body: { ...freshLiving().body, rest: REST.least + 0.001 } } });
    tired.play(1);
    expect(tired.living.sleeping()).not.toBeNull();
    expect(tired.news[0]).toEqual({ say: 'fell' });
  });
});

describe('time that is hurried', () => {
  test('sixty times as fast an hour goes by as at one, and stops when something has noticed them', () => {
    const [slow, fast] = [rig('sit'), rig('sit')];
    for (const r of [slow, fast]) r.living.use(r.found);
    fast.living.hurry(60);
    slow.play(120);
    fast.play(2);
    expect(fast.clock.minute).toBeCloseTo(slow.clock.minute, 3);
    expect(fast.living.body.food).toBeCloseTo(slow.living.body.food, 3);
    expect(fast.living.body.rest).toBeCloseTo(slow.living.body.rest, 6);
    fast.hunted = true;
    fast.play(0.2);
    expect(fast.living.rate()).toBe(1);
    expect(fast.news.at(-1)).toEqual({ say: 'hunted' });
    fast.living.hurry(20);
    expect(fast.living.rate()).toBe(1);
  });

  test('while it stands still nothing goes on', () => {
    const r = rig('sit');
    r.living.pause(true);
    r.play(5);
    expect([r.clock.minute, r.living.body.food]).toEqual([480, freshLiving().body.food]);
  });
});

describe('at a tap and a stove', () => {
  test('water is drunk and bottles are filled, and once the mains are dry there is none', () => {
    const r = rig('water', { start: { body: { ...freshLiving().body, water: 200 } } });
    r.give({ id: 'water-bottle-large', n: 1, q: 0 }, { id: 'bucket', n: 1 });
    r.living.use(r.found);
    expect(r.living.using()).toMatchObject({ kind: 'water', source: { is: 'clean' } });
    r.living.drinkHere();
    r.play(3);
    expect(r.living.body.water).toBeGreaterThan(2000);
    r.living.fillHere();
    r.play(6);
    expect(has(r, 'water-bottle-large')).toEqual({ id: 'water-bottle-large', n: 1 });
    expect(has(r, 'bucket')).toEqual({ id: 'bucket', n: 1, q: 1000 });
    const dry = rig('water', { day: 15 });
    dry.living.use(dry.found);
    dry.living.drinkHere();
    expect(dry.news).toContainEqual({ say: 'refused', why: 'dry' });
  });

  test('meat is cooked and bad water boiled while there is power', () => {
    const r = rig('cook');
    r.give({ id: 'raw-meat-pack', n: 1 }, { id: 'water-bottle-small', n: 1, q: 1000, w: 1 }, { id: 'rice-bag', n: 1 });
    r.living.use(r.found);
    const [meat] = r.living.cookable();
    r.living.cook((meat as NonNullable<typeof meat>).ref, 1);
    r.play(9);
    expect(has(r, 'raw-meat-pack')?.c).toBe(1);
    r.living.boil();
    r.play(8);
    expect(has(r, 'water-bottle-small')).toEqual({ id: 'water-bottle-small', n: 1 });
    const rice = r.living.cookable().find((c) => c.stack.id === 'rice-bag');
    r.living.cook((rice as NonNullable<typeof rice>).ref, 1);
    r.play(9);
    expect(has(r, 'cooked-rice-box')?.n).toBe(2);
  });
});

test('a meal out of the hands takes a moment, feeds, and is called off by nothing but walking', () => {
  const r = rig('sit', { start: { body: { ...freshLiving().body, food: 100 } } });
  r.give({ id: 'biscuits', n: 2 });
  const hold = (['back', 'pockets', 'hands'] as const).find((h) => (h === 'back' ? r.moves.carry.back?.in : r.moves.carry[h])?.some((s) => s.id === 'biscuits')) as 'hands';
  r.living.consume({ from: hold, at: 0 }, 1);
  expect(r.living.doing()?.what).toBe('eat');
  expect(r.living.body.food).toBeLessThanOrEqual(100);
  r.play(6);
  expect(r.living.doing()).toBeNull();
  expect(r.living.body.food).toBeGreaterThan(900);
  expect(allOf(r.moves.carry).filter((s) => s.id === 'biscuits').map((s) => s.q)).toEqual([undefined, 379]);
});

test('a torch shines for its hours, takes new batteries by itself, and goes out', () => {
  const r = rig('sit', { minute: 21 * 60 });
  r.give({ id: 'torch', n: 1, q: 40 }, { id: 'batteries-small', n: 1 });
  r.living.turnTorch();
  expect(r.living.torch()).toMatchObject({ id: 'torch', on: true });
  r.living.hurry(60);
  r.play(4);
  expect(r.news).toContainEqual({ say: 'batteries' });
  expect(has(r, 'batteries-small')).toBeUndefined();
  r.living.hurry(60);
  r.play(50);
  expect(r.news).toContainEqual({ say: 'torch-out' });
  expect(r.living.torch()).toMatchObject({ on: false, hours: 0 });
});

test('a lamp is switched beside its door while there is power, and that is kept', () => {
  const r = rig('sleep', { minute: 21 * 60 });
  const was = r.living.here().lamp;
  r.living.turnLamp();
  expect(r.living.here().lamp).toBe(!was);
  expect(Object.values(r.living.kept().switched)).toHaveLength(1);
  const gone = rig('sleep', { day: 12, minute: 21 * 60, start: r.living.kept() });
  expect(gone.living.power()).toBe(false);
  expect(gone.living.here()).toEqual({ lamp: false, dark: 1 });
  gone.living.turnLamp();
  expect(gone.news.at(-1)).toEqual({ say: 'refused', why: 'no-power' });
  for (const f of insides.floors()) for (const room of f.mesh.plan.rooms) expect(switchIn(f.mesh.plan, room.id), `${room.use}`).not.toBeNull();
});

test('they are told once when the power begins to fail, goes for good, and when the water does', () => {
  const { power, water } = utilitiesOf(1);
  const r = rig('sit', { day: 1 + Math.floor((power.warns - 5) / 1440), minute: (power.warns - 5) % 1440 });
  const until = (minute: number): void => {
    while (r.living.minute() < minute) {
      r.living.setBody(freshLiving().body);
      r.clock = advance(r.clock, 50);
      r.living.pass(50);
    }
  };
  until(water.fails + 60);
  const said = r.news.map((n) => n.say);
  expect(said.filter((s) => s === 'power-warns')).toHaveLength(1);
  expect(said.filter((s) => s === 'power-off')).toHaveLength(1);
  expect(said.filter((s) => s === 'water-brown')).toHaveLength(1);
  expect(said.filter((s) => s === 'water-off')).toHaveLength(1);
  expect(said.indexOf('power-off')).toBeLessThan(said.indexOf('water-brown'));
});

test('thirst ends it, once', () => {
  const r = rig('sit', { start: { body: { ...freshLiving().body, water: -5000, health: 0.001 } } });
  r.play(6);
  expect(r.died).toBe('thirst');
  expect(r.living.speed()).toBe(0);
});

describe('what a review found', () => {
  const tired = { body: { ...freshLiving().body, rest: 1 } };
  test('whoever is woken by the button wakes, and an hour of it counts', () => {
    const r = rig('sleep', { minute: 22 * 60, start: tired });
    r.living.use(r.found);
    r.living.sleep(false);
    r.play(2);
    r.living.stop();
    expect(r.living.sleeping()).toBeNull();
    expect(r.news.at(-1)).toMatchObject({ say: 'woke', why: 'nap', safe: true });
    // A key for the speed does nothing meanwhile.
    r.living.use(r.found);
    r.living.sleep(false);
    r.living.hurry(60);
    r.living.stop();
    expect(r.living.rate()).toBe(1);
  });

  test('whoever falls down for want of sleep lies there, however hard they steer', () => {
    const r = rig('sit', { start: { body: { ...freshLiving().body, rest: REST.least + 0.001 } } });
    r.play(0.3);
    expect(r.living.sleeping()?.fell).toBe(true);
    for (let i = 0; i < 20; i++) {
      r.living.step(0.02, true);
      r.living.stop();
    }
    expect(r.living.sleeping()).not.toBeNull();
    r.play(8);
    expect(r.living.sleeping()).toBeNull();
    expect(r.news.filter((n) => n.say === 'fell')).toHaveLength(1);
    expect(r.news.at(-1)).toMatchObject({ say: 'woke', why: 'fell' });
    expect(r.living.body.rest).toBeGreaterThan(REST.least + 2);
  });

  test('a moment close to death does not take the place of the last good morning', () => {
    const r = rig('sleep', { start: { body: { ...freshLiving().body, water: -2500, health: 0.5 } } });
    r.living.use(r.found);
    r.living.sleep(true);
    r.play(4);
    expect(r.living.sleeping()).toBeNull();
    expect(r.safe).toBe(0);
    expect(r.news.at(-1)).toMatchObject({ say: 'woke', safe: false, weak: true });
  });

  const lit = (r: Rig): void => {
    r.living.turnTorch();
    expect(r.living.torch()?.on).toBe(true);
  };
  test('a torch that burns in the same bag moves nothing: a meal is eaten, and what was behind it stays behind it', () => {
    const r = rig('sit', { minute: 22 * 60, start: { body: { ...freshLiving().body, food: 100 } } });
    r.give({ id: 'rucksack', n: 1 }, { id: 'torch', n: 1, q: 900 }, { id: 'bread-loaf', n: 1 }, { id: 'book', n: 1 });
    lit(r);
    const at = r.moves.carry.back?.in?.findIndex((s) => s.id === 'bread-loaf') ?? -1;
    r.play(9.5);
    r.living.consume({ from: 'back', at }, 1);
    r.play(6);
    expect(r.living.body.food).toBeGreaterThan(700);
    expect(r.moves.carry.back?.in?.map((s) => s.id)).toEqual(['torch', 'bread-loaf', 'book']);
    expect(r.moves.carry.back?.in?.[0]?.q).toBeLessThan(900);
  });

  test('on the small stove what is raw is cooked, never what is cooked already, and nothing comes out of nowhere', () => {
    const r = rig('sit');
    r.give({ id: 'rucksack', n: 1 }, { id: 'cooking-pot', n: 1 }, { id: 'gas-canister', n: 1 }, { id: 'raw-chicken', n: 1, c: 1 }, { id: 'raw-chicken', n: 2 });
    for (let i = 0; i < 2; i++) {
      r.living.camp();
      const raw = r.living.cookable().find((c) => c.stack.id === 'raw-chicken') as { ref: Parameters<Living['cook']>[0] };
      r.living.cook(raw.ref, 1);
      r.play(15);
    }
    const birds = allOf(r.moves.carry).filter((s) => s.id === 'raw-chicken');
    expect(birds.reduce((n, s) => n + s.n, 0)).toBe(3);
    expect(birds.every((s) => s.c === 1)).toBe(true);
    expect(has(r, 'gas-canister')?.q).toBe(820);
  });

  test('what is missing for a meal is said before anything is spent', () => {
    const r = rig('sit');
    r.give({ id: 'camping-stove', n: 1 }, { id: 'gas-canister', n: 1 }, { id: 'cooking-pot', n: 1 }, { id: 'rice-bag', n: 1 });
    r.living.camp();
    const [rice] = r.living.cookable();
    r.living.cook((rice as NonNullable<typeof rice>).ref, 1);
    // There may be a tap in the room of a house: then it has water.
    if (r.living.doing() === null) expect(r.news.at(-1)).toEqual({ say: 'refused', why: 'no-water' });
    expect(has(r, 'gas-canister')).toEqual({ id: 'gas-canister', n: 1 });
  });
});

describe('a wound', () => {
  const bite = { kind: 'bite', place: 'arm-left', deep: 0.6, luck: [0.999, 0.999] } as const;
  const deep = { kind: 'deep', place: 'leg-left', deep: 0.7, luck: [0.999, 0.999] } as const;

  test('is cleaned and bound with the best of what is at hand, each in its time, and of that a part is used up', () => {
    const r = rig('water');
    r.give({ id: 'disinfectant', n: 1 }, { id: 'towel', n: 1 }, { id: 'bandage-roll', n: 1 });
    r.living.wound(bite);
    expect(r.living.remedies(0)).toEqual([{ does: 'clean', with: 'disinfectant' }, { does: 'bind', with: 'bandage-roll' }]);
    r.living.treat(0, 'clean');
    expect(r.living.doing()?.what).toBe('clean');
    r.play(1);
    expect(r.living.body.wounds[0]?.clean).toBeNull();
    r.play(9);
    expect(r.living.body.wounds[0]?.clean).not.toBeNull();
    expect(has(r, 'disinfectant')?.q).toBe(900);
    r.living.treat(0, 'bind');
    r.play(10);
    expect(r.living.body.wounds[0]?.bound?.with).toBe('bandage');
    expect(has(r, 'bandage-roll')?.q).toBe(667);
    expect(r.living.remedies(0)).toEqual([]);
    expect(r.living.skills.treat).toBeGreaterThan(0);
  });

  test('water does when there is nothing better, a rag when there is no bandage, and nothing says so', () => {
    const r = rig('sleep');
    r.living.wound(deep);
    expect(r.living.remedies(0)).toEqual([{ does: 'clean', with: null }, { does: 'sew', with: null }, { does: 'bind', with: null }]);
    r.living.treat(0, 'bind');
    expect(r.news.at(-1)).toEqual({ say: 'refused', why: 'no-remedy' });
    r.give({ id: 'water-bottle-small', n: 1 }, { id: 'socks', n: 1 });
    r.living.treat(0, 'clean');
    r.play(9);
    expect(has(r, 'water-bottle-small')?.q).toBe(500);
    r.living.treat(0, 'bind');
    r.play(10);
    expect([r.living.body.wounds[0]?.bound?.with, has(r, 'socks')]).toEqual(['rag', undefined]);
    // A real bandage would still be better, and another rag would not.
    expect(r.living.remedies(0).some((o) => o.does === 'bind')).toBe(true);
    r.give({ id: 'towel', n: 1 });
    expect(r.living.remedies(0).some((o) => o.does === 'bind')).toBe(false);
  });

  test('sewing goes wrong for some who never did it, and says so', () => {
    const all = Array.from({ length: 24 }, (_, i) => {
      const r = rig('sleep', { minute: 480 + i });
      r.give({ id: 'sewing-kit', n: 1 });
      r.living.wound(deep);
      r.living.treat(0, 'sew');
      r.play(30);
      const sewn = r.living.body.wounds[0]?.sewn ?? false;
      expect(r.news.some((n) => n.say === 'sewn-badly')).toBe(!sewn);
      return sewn;
    });
    expect(all.filter(Boolean).length).toBeGreaterThan(3);
    expect(all.filter(Boolean).length).toBeLessThan(20);
  });

  test('pills are taken for hours against pain, and medicine once a bite may have infected', () => {
    const r = rig('sleep');
    r.give({ id: 'painkillers', n: 1 }, { id: 'antibiotics', n: 1 });
    r.living.wound(deep);
    const before = r.living.effect().pace;
    const where = (id: string) => ({ from: 'shoulder' as const, at: r.moves.carry.shoulder?.in?.findIndex((s) => s.id === id) ?? -1 });
    const refOf = (id: string) => (['back', 'shoulder', 'pockets', 'hands'] as const).flatMap((from) => {
      const list = from === 'pockets' || from === 'hands' ? r.moves.carry[from] : (r.moves.carry[from]?.in ?? []);
      return list.flatMap((s, at) => (s.id === id ? [{ from, at }] : []));
    })[0] ?? where(id);
    r.living.takePill(refOf('painkillers'));
    r.play(4);
    expect(r.living.effect().pace).toBeGreaterThan(before);
    expect(has(r, 'painkillers')?.q).toBe(875);
    r.living.takePill(refOf('antibiotics'));
    r.play(4);
    expect(r.living.body.pills.medicine).not.toBeNull();
  });

  test('that bleeds stops hurried time once and wakes a sleeper', () => {
    const r = rig('sleep', { minute: 22 * 60, start: { body: { ...freshLiving().body, rest: 1 } } });
    r.living.use(r.found);
    r.living.hurry(20);
    r.living.wound(deep);
    r.play(0.5);
    expect([r.living.rate(), r.news.at(-1)]).toEqual([1, { say: 'bleeds' }]);
    r.living.hurry(20);
    r.play(0.5);
    expect(r.living.rate()).toBe(20);
    r.living.sleep(false);
    r.play(3);
    expect(r.news.find((n) => n.say === 'woke')).toMatchObject({ why: 'bleeding' });
  });

  test('ends what they were at when somebody lays hands on them, and too many of them end it all', () => {
    const r = rig('sleep', { minute: 22 * 60, start: { body: { ...freshLiving().body, rest: 1 } } });
    r.living.use(r.found);
    r.living.sleep(false);
    r.play(0.2);
    r.living.startled();
    expect([r.living.sleeping(), r.living.posture(), r.news.at(-1)?.say]).toEqual([null, null, 'woke']);
    r.held = 3;
    for (let i = 0; i < 40 && r.died === null; i++) r.living.wound({ ...bite, deep: 1 });
    expect(r.died).toBe('mauled');
    expect(r.living.speed()).toBe(0);
  });

  test('two bites of one moment on one place are treated each for itself', () => {
    const r = rig('water');
    r.give({ id: 'disinfectant', n: 1 }, { id: 'bandage-roll', n: 1 });
    r.living.wound(bite);
    r.living.wound({ ...bite, luck: [0.998, 0.998] });
    for (const nth of [0, 1]) for (const does of ['clean', 'bind'] as const) {
      r.living.treat(nth, does);
      r.play(10);
    }
    expect(r.living.body.wounds.map((w) => [w.clean !== null, w.bound?.with])).toEqual([[true, 'bandage'], [true, 'bandage']]);
    expect([has(r, 'disinfectant')?.q, has(r, 'bandage-roll')?.q]).toEqual([800, 334]);
  });

  test('whoever cannot stay awake any more is not woken again and again by blood', () => {
    const r = rig('sleep', { start: { body: { ...freshLiving().body, rest: REST.least } } });
    r.living.wound(bite);
    r.play(2);
    expect(r.living.sleeping()?.fell).toBe(true);
    expect(r.news.filter((n) => n.say === 'fell' || n.say === 'woke').length).toBe(1);
  });

  test('in somebody’s hands nobody binds, eats, sits down or falls asleep', () => {
    const r = rig('sit');
    r.give({ id: 'bandage-roll', n: 1 }, { id: 'painkillers', n: 1 });
    r.living.wound(bite);
    r.held = 1;
    r.living.treat(0, 'bind');
    expect(r.living.doing()).toBeNull();
    r.living.use(r.found);
    expect([r.living.posture(), r.living.using()]).toEqual([null, null]);
    r.held = 0;
    r.living.treat(0, 'bind');
    expect(r.living.doing()?.what).toBe('bind');
  });

  test('a wound is washed with the clean water and not with the bad', () => {
    const r = rig('sleep');
    r.living.wound(bite);
    r.give({ id: 'water-bottle-small', n: 1, w: 1 }, { id: 'water-bottle-large', n: 1 });
    r.living.treat(0, 'clean');
    r.play(9);
    expect(r.living.body.wounds[0]?.clean).not.toBeNull();
    expect(has(r, 'water-bottle-small')?.q ?? 1000).toBe(1000);
    expect(has(r, 'water-bottle-large')?.q).toBeLessThan(1000);
  });

  test('what is learned and what is hurt is kept', () => {
    const r = rig('sleep');
    r.living.wound(bite);
    r.living.learn('blunt', true);
    const { body, skills } = r.living.kept();
    expect(body.wounds.length).toBe(1);
    expect(skills.blunt).toBeGreaterThan(0);
  });
});
