import { expect, test } from 'vitest';
import { createLocksmith, type Locksmith, type Tried } from '../../../src/game/locksmith.ts';
import type { Living } from '../../../src/game/living.ts';
import type { Found } from '../../../src/game/things.ts';
import { DoorStates, type HungDoor } from '../../../src/sim/building/shutting.ts';
import type { GivenWound } from '../../../src/sim/body/wounds.ts';
import type { Spot } from '../../../src/sim/city/levels.ts';
import { freshSkills, type Skills } from '../../../src/sim/fight/blow.ts';
import { defaultLook } from '../../../src/sim/person/look.ts';
import { startingCarry } from '../../../src/sim/things/carry.ts';
import { homeKey } from '../../../src/sim/things/keys.ts';
import { createMoves, type Moves } from '../../../src/sim/things/moves.ts';
import type { Stack } from '../../../src/sim/things/stack.ts';
import { createStuff } from '../../../src/sim/things/stuff.ts';

const HOME = homeKey('b', 1, 2);
const front = (more: Partial<HungDoor> = {}): HungDoor => ({ name: 'b:1:4', door: 4, outer: null, kind: 'front', x: 0, z: 0, nx: 0, nz: 1, width: 0.9, found: false, lock: 'home', locked: true, inside: 1, owner: HOME, ...more });
const OUT: Spot = { x: 0, z: -0.8, level: 0, inside: { building: 0, floor: 1, stair: null } };

interface Rig {
  smith: Locksmith;
  states: DoorStates;
  moves: Moves;
  told: Tried['say'][];
  sounds: string[];
  heard: string[];
  wounds: GivenWound[];
  opened: Found[];
  through: string[];
  skills: () => Skills;
  at: Spot;
  breath: number;
  /** Does so many goes of whatever hands are at. How many there were. */
  go(most?: number): number;
}
/** Somebody at a lock whose hands are quick: what takes seconds is done when the test says so. */
let seed = 3;
function rig(...has: Stack[]): Rig {
  const look = defaultLook();
  const moves = createMoves(createStuff(1), { carry: { ...startingCarry(look), pockets: has }, look }, () => ({ place: 'x', x: 0, z: 0 }));
  const states = new DoorStates();
  let skills = freshSkills();
  let next: (() => void) | null = null;
  const out: Rig = {
    states, moves, told: [], sounds: [], heard: [], wounds: [], opened: [], through: [], skills: () => skills, at: OUT, breath: 1, smith: null as never,
    go(most = 1) {
      let n = 0;
      while (n < most && next) {
        const act = next;
        next = null;
        act();
        n++;
      }
      return n;
    },
  };
  const living = {
    minute: () => 600, effect: () => ({ blows: 1, breath: 1 }), hindered: () => 1, power: () => true,
    get body() {
      return { stamina: out.breath, winded: out.breath <= 0 };
    },
    get skills() {
      return skills;
    },
    spends: (by: number) => void (out.breath = Math.max(0, out.breath - by)),
    practises: (skill: 'pick', now: number) => void (skills = { ...skills, [skill]: now }),
    work: (_: string, __: number, done: () => void) => void (next = done),
  } as unknown as Living;
  out.smith = createLocksmith({
    seed, doors: () => states, at: () => out.at, moves: () => moves, living: () => living, hasLocks: () => true, isOpened: () => false,
    noise: (kind) => void out.heard.push(kind), guard: () => 0, isFree: () => true,
    on: { sounds: (id) => void out.sounds.push(id), tell: (o) => void out.told.push(o.say), hurt: (w) => void out.wounds.push(w), opened: (b) => void out.opened.push(b), through: (d) => void out.through.push(d.name) },
  });
  return out;
}

test('with its key a door opens at once and quietly', () => {
  const r = rig({ id: 'house-key', n: 1, k: HOME });
  const d = front();
  r.smith.face({ door: d });
  expect(r.smith.offers()[0]).toMatchObject({ how: 'key', with: 'house-key' });
  r.smith.does('key');
  r.go();
  expect([r.states.isOpen(d), r.states.isLocked(d)]).toEqual([true, false]);
  expect(r.told).toEqual(['locked', 'unlocked']);
  expect(r.heard).toEqual(['door']);
  expect(r.smith.before()).toBeNull();
});

test('a key of another home is not offered', () => {
  const r = rig({ id: 'house-key', n: 1, k: homeKey('b', 1, 3) });
  r.smith.face({ door: front() });
  expect(r.smith.offers().map((o) => o.how)).toEqual(['body', 'knock']);
});

test('a lock is picked in some tries, with hardly a sound, and it is learned by that', () => {
  const r = rig({ id: 'lock-picks', n: 2 });
  const d = front();
  r.smith.face({ door: d });
  r.smith.does('pick');
  const tries = r.go(200);
  expect(tries).toBeGreaterThan(0);
  expect(tries).toBeLessThan(60);
  expect(r.states.isOpen(d)).toBe(true);
  expect(r.states.isBroken(d)).toBe(false);
  expect(new Set(r.heard)).toEqual(new Set(['creep', 'door']));
  expect(r.skills().pick).toBeGreaterThan(0.03);
});

test('a wire breaks now and then, and then there is nothing left to go on with', () => {
  const ends = Array.from({ length: 20 }, (_, n) => {
    seed = n;
    const r = rig({ id: 'wire-coil', n: 1 });
    r.smith.face({ door: front({ lock: 'cell', kind: 'bars' }) });
    r.smith.does('pick');
    r.go(300);
    if (r.told.includes('pick-broke')) expect([r.told.at(-1), r.moves.carry.pockets]).toEqual(['no-pick', []]);
    else expect(r.told.at(-1)).toBe('unlocked');
    return r.told.at(-1);
  });
  seed = 3;
  expect(ends.filter((e) => e === 'no-pick').length).toBeGreaterThan(5);
});

test('a shoulder is loud, costs breath and bruises, and stops for want of breath; what was done is not lost', () => {
  const r = rig();
  const d = front();
  r.smith.face({ door: d });
  r.smith.does('body');
  const first = r.go(100);
  expect(r.told.at(-1)).toBe('breathless');
  expect(r.states.isLocked(d)).toBe(true);
  expect(r.states.wear(d)).toBeGreaterThan(0.4);
  expect(new Set(r.heard)).toEqual(new Set(['force']));
  r.breath = 1;
  r.smith.does('body');
  const second = r.go(100);
  expect(second).toBeLessThan(first);
  expect(r.states.isOpen(d)).toBe(true);
  expect(r.wounds.every((w) => w.kind === 'bruise')).toBe(true);
});

test('glass gives to a bare hand, which it may cut, and lies there: the door is broken for good', () => {
  const cuts = Array.from({ length: 12 }, () => {
    const r = rig();
    const d = front({ kind: 'shop', lock: 'shop' });
    r.smith.face({ door: d });
    expect(r.smith.offers().find((o) => o.how === 'body')).toMatchObject({ glass: true });
    r.smith.does('body');
    r.go(20);
    expect(r.states.isBroken(d)).toBe(true);
    expect(r.heard.at(-2)).toBe('glass');
    expect(r.told.at(-1)).toBe('shattered');
    return r.wounds;
  });
  expect(cuts.flat().every((w) => w.kind === 'cut')).toBe(true);
  expect(cuts.flat().length).toBeGreaterThan(0);
});

test('whoever walks away from it has let go of it', () => {
  const r = rig();
  r.smith.face({ door: front() });
  r.at = { ...OUT, z: -4 };
  r.smith.step();
  expect(r.smith.before()).toBeNull();
});

test('one locks behind oneself by the bolt from inside, by the key from outside, and not without either', () => {
  const r = rig();
  const d = front({ locked: false });
  expect(r.smith.locks(d)).toBeNull();
  r.at = { ...OUT, z: 0.8 };
  expect(r.smith.locks(d)).toBe('bolt');
  expect(r.smith.lock(d)).toBe(true);
  expect(r.states.isLocked(d)).toBe(true);
  expect(r.smith.locks(d)).toBeNull();
  const own = rig({ id: 'house-key', n: 1, k: HOME });
  expect(own.smith.locks(front({ locked: false }))).toBe('key');
  // Not one whose lock was ruined.
  own.states.force(d, false);
  own.states.set(d, false);
  expect(own.smith.locks(d)).toBeNull();
});

const cupboard = (piece: string, keys = ''): Found => ({ piece, containers: [{ place: 'b:1', key: `${piece}@1,1`, piece, goods: 'money', litres: 30, fill: null, whose: null, region: 'europe', keys }], use: null, stand: OUT, face: { x: 0, z: 1 }, top: { x: 0, y: 1, z: 0 } });
test('a safe is locked, has its key in the home it stands in, and takes a crowbar a long time', () => {
  const r = rig({ id: 'crowbar', n: 1 });
  const safe = cupboard('safe', HOME);
  expect(r.smith.lockOn(safe)).toBe('safe');
  expect(r.smith.lockOn(cupboard('fridge'))).toBeNull();
  r.smith.face({ box: safe });
  expect(r.smith.offers().map((o) => o.how)).toEqual(['pry']);
  let goes = 0;
  for (let n = 0; n < 5 && r.opened.length === 0; n++) {
    r.breath = 1;
    r.smith.does('pry');
    goes += r.go(100);
  }
  expect(r.opened).toEqual([safe]);
  expect(goes).toBeGreaterThan(35);
  const own = rig({ id: 'key-ring', n: 1, k: HOME });
  own.smith.face({ box: safe });
  own.smith.does('key');
  own.go();
  expect(own.opened).toEqual([safe]);
});

test('what breaks in a lock is what was in it, wherever it lies by then, and nothing else', () => {
  let broke = 0;
  for (let n = 0; n < 24; n++) {
    seed = 100 + n;
    const r = rig({ id: 'wire-coil', n: 1 }, { id: 'antibiotics', n: 1 });
    r.smith.face({ door: front() });
    r.smith.does('pick');
    // They look into the bag meanwhile and sort it.
    r.moves.shift('pockets', 0, 1, 'hands');
    r.go();
    const has = [...r.moves.carry.pockets, ...r.moves.carry.hands].map((s) => s.id);
    expect(has).toContain('antibiotics');
    if (r.told.includes('pick-broke')) broke++;
    expect(has.includes('wire-coil')).toBe(!r.told.includes('pick-broke'));
  }
  seed = 3;
  expect(broke).toBeGreaterThan(0);
});

test('whoever puts the pick down while they work has nothing to work with', () => {
  const r = rig({ id: 'wire-coil', n: 1 });
  r.smith.face({ door: front() });
  r.smith.does('pick');
  r.moves.give('pockets', 0, 1, 0);
  r.go(5);
  expect(r.told).toEqual(['locked']);
  expect(r.skills().pick).toBe(0);
});

test('a door that others broke while somebody was forcing it stays broken', () => {
  const r = rig({ id: 'crowbar', n: 1 });
  const d = front();
  r.smith.face({ door: d });
  r.smith.does('pry');
  r.states.force(d, true);
  r.go(20);
  expect(r.states.isBroken(d)).toBe(true);
  expect(r.told).not.toContain('forced');
  expect(r.smith.before()).toBeNull();
  r.states.force(d, false);
  expect(r.states.isBroken(d)).toBe(true);
});

test('each thing that is done at a lock sounds like itself', () => {
  const r = rig({ id: 'crowbar', n: 1 });
  r.smith.face({ door: front() });
  r.smith.does('knock');
  r.smith.does('pry');
  r.go(30);
  expect(r.sounds.slice(0, 3)).toEqual(['lock-rattle', 'lock-knock', 'lock-pry']);
  expect(r.sounds.at(-1)).toBe('door-crash');
  const k = rig({ id: 'house-key', n: 1, k: HOME });
  k.smith.face({ door: front() });
  k.smith.does('key');
  k.go();
  expect(k.sounds).toEqual(['lock-rattle', 'lock-turn']);
});
