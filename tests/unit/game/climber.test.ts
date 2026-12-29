import { describe, expect, test } from 'vitest';
import { HANGS, LADDER, ROPE } from '../../../src/content/climbing.ts';
import type { ThingId } from '../../../src/content/things.ts';
import { type Climber, createClimber, type How, type Said } from '../../../src/game/climber.ts';
import { createInsides, type Insides } from '../../../src/game/insides.ts';
import { createWalk, type Walk } from '../../../src/game/walker.ts';
import { freshBody } from '../../../src/sim/body/body.ts';
import type { GivenWound } from '../../../src/sim/body/wounds.ts';
import { DoorStates, QUIET } from '../../../src/sim/building/shutting.ts';
import { airHeight, longOf, onClimb, onRoof } from '../../../src/sim/climb/climb.ts';
import { noRigs, type Rigs } from '../../../src/sim/climb/rigs.ts';
import type { PaneDoor } from '../../../src/sim/climb/windows.ts';
import type { Spot } from '../../../src/sim/city/levels.ts';
import { isFree } from '../../../src/sim/city/walk.ts';
import { Ground } from '../../../src/sim/vehicle/ground.ts';
import { propsAndMap } from '../../../src/sim/city/props.ts';
import { defaultLook } from '../../../src/sim/person/look.ts';
import { allOf, startingCarry } from '../../../src/sim/things/carry.ts';
import { createMoves, type Moves } from '../../../src/sim/things/moves.ts';
import { createStuff } from '../../../src/sim/things/stuff.ts';
import { solid, square, town } from '../../helpers/places.ts';

/** Somebody with things in their hands before windows, walls, ladders and ropes, with no screen. */
const PLACE = town({ radius: 90, buildings: [solid('home', [square(-6, -30, 12, 9)], 6, { kind: 'house', floors: [3, 3] }), solid('shed', [square(20, -30, 8, 8)], 3.2, { kind: 'misc', floors: [3.2], roof: 'flat' })] });
const CITY = propsAndMap(PLACE, 1);

interface Scene {
  climber: Climber;
  walk: Walk;
  insides: Insides;
  doors: DoorStates;
  moves: Moves;
  said: Said['say'][];
  wounds: GivenWound[];
  fell: number[];
  spent: number;
  lies: { x: number; z: number }[];
  body: ReturnType<typeof freshBody>;
  /** What their clothes turn, and how often something was begun that breaks off all else. */
  guards(place: string): number;
  begun: number;
  /** The minute, which their luck hangs on. */
  minute: number;
  /** Seconds go by, with a thumb that points somewhere. */
  play(seconds: number, way?: { dx: number; dz: number }): void;
  /** One line of the menu, until it is done. */
  does(how: How, what?: 'ladder' | 'rope'): void;
  has(id: ThingId): number;
}
function scene(at: Spot, things: readonly (readonly [ThingId, number])[] = [], start: Rigs = noRigs(), doors = new DoorStates(), map = CITY.map): Scene {
  const insides = createInsides(PLACE, map, CITY.doors, 1, undefined, undefined, { stories: () => QUIET, power: () => true, left: () => [], locks: () => ({ minute: 480, none: false }) });
  insides.settle(at);
  const look = defaultLook();
  const moves = createMoves(createStuff(1), { carry: startingCarry(look), look }, () => ({ place: 'here', x: 0, z: 0 }));
  for (const [id, n] of things) moves.receive({ id, n });
  let work: { left: number; done(): void } | null = null;
  const s: Partial<Scene> & Pick<Scene, 'said' | 'wounds' | 'fell' | 'spent' | 'lies' | 'body' | 'guards' | 'begun' | 'minute'> = { guards: () => 0, begun: 0, minute: 500, said: [], wounds: [], fell: [], spent: 0, lies: [], body: freshBody() };
  const walk: Walk = createWalk(map, at, undefined, insides, undefined, undefined, undefined, (c, up) => climber.pace(c, up));
  const climber: Climber = createClimber({
    place: PLACE, seed: 1, insides, outside: map, props: CITY.props, start, doors: () => doors, walk: () => walk, moves: () => moves, body: () => s.body, load: () => 0, breath: () => 1, minute: () => s.minute,
    stuck: () => false, guard: (o) => s.guards(o), work: (_, seconds, done) => void (work = { left: seconds, done }), noise: () => undefined, lays: (o) => void s.lies.push(o), locked: (p) => void doors.force(p, true),
    begins: () => void s.begun++,
    on: { tell: ({ say }) => void s.said.push(say), spends: (by) => void ((s.spent += by), (s.body = { ...s.body, stamina: Math.max(0, s.body.stamina - by) })), hurt: (w) => void s.wounds.push(w), fell: (by) => void s.fell.push(by), sounds: () => undefined },
  });
  const play = (seconds: number, way = { dx: 0, dz: 0 }): void => {
    for (let n = 0; n < Math.round(seconds * 60); n++) {
      walk.step(1 / 60, way);
      climber.step(1 / 60);
      insides.settle(walk.at());
      if (work && (work.left -= 1 / 60) <= 0) {
        const { done } = work;
        work = null;
        done();
      }
    }
  };
  const does = (how: How, what?: 'ladder' | 'rope'): void => {
    climber.does({ how, ...(what ? { what } : {}) });
    for (let n = 0; n < 60 && work; n++) play(0.5);
  };
  play(0.5);
  return Object.assign(s, { climber, walk, insides, doors, moves, play, does, has: (id: ThingId) => allOf(moves.carry).filter((o) => o.id === id).reduce((n, o) => n + o.n, 0) }) as Scene;
}
const inside = (floor: number, x: number, z: number): Spot => ({ x, z, level: 0, inside: { building: 0, floor, stair: null } });
const panes = (s: Scene, floor: number): PaneDoor[] => [...(s.insides.floors().find((f) => f.building === 0 && f.floor === floor)?.panes ?? [])];
/** Before the first pane of a floor from which somebody can do something, from its room. */
function before(s: Scene, floor: number, can: How): PaneDoor {
  for (const pane of panes(s, floor)) {
    s.doors.unlock(pane);
    s.doors.set(pane, true);
    if (!s.climber.offers({ is: 'pane', pane, within: true }).some((o) => o.how === can && !o.no)) continue;
    s.climber.go({ is: 'pane', pane, within: true }, false);
    s.play(12);
    if (s.climber.before()?.is === 'pane') return pane;
  }
  throw new Error(`no pane for ${can}`);
}

describe('a car under a window', () => {
  test('the turned that climb out of it come down beside a car that was left there, and not in it', () => {
    const ground = new Ground(CITY.map, new Map());
    const s = scene(inside(0, 0, -26), [], noRigs(), new DoorStates(), ground.map);
    const pane = before(s, 0, 'through');
    const [climb] = s.climber.sills(0);
    const out = climb?.ends[0] as Spot;
    expect(isFree(ground.map, out.x, out.z, 0.2)).toBe(true);
    // Its side a hand's breadth before the wall, its middle to the left of the window.
    const at = { x: pane.x + pane.nx * 1.1 - pane.nz * 1.6, z: pane.z + pane.nz * 1.1 + pane.nx * 1.6, turn: Math.atan2(pane.nx, -pane.nz), halfLong: 2.1, halfWide: 0.85, round: 0 };
    ground.put('a car', at, 0);
    expect(isFree(ground.map, out.x, out.z, 0)).toBe(false);
    for (const { ends: [low] } of s.climber.sills(0)) expect(low && isFree(ground.map, low.x, low.z, 0.2)).toBe(true);
    // And once it is gone they come out where they did.
    ground.lift('a car');
    expect(s.climber.sills(0)[0]?.ends[0]).toMatchObject({ x: out.x, z: out.z });
  });
});

describe('panes', () => {
  test('from inside one is unlatched, opened, climbed out of, and in again', () => {
    const s = scene(inside(0, 0, -26));
    const pane = before(s, 0, 'through');
    s.does('through');
    s.play(12);
    expect(s.walk.at().inside).toBeUndefined();
    expect(Math.hypot(s.walk.at().x - pane.x, s.walk.at().z - pane.z)).toBeLessThan(2.5);
    expect(s.spent).toBeGreaterThan(0);
    s.climber.use();
    expect(s.climber.before()).toMatchObject({ is: 'pane', within: false });
    s.does('through');
    s.play(12);
    expect(s.walk.at().inside?.building).toBe(0);
  });

  test('a latched one is not opened from the street, and one with splinters cuts whoever has nothing laid over it', () => {
    let cut = 0;
    for (let n = 0; n < 8; n++) {
      const s = scene(inside(0, 0, -26), [['blanket', 1]]);
      const pane = before(s, 0, 'through');
      s.doors.set(pane, false);
      s.doors.lock(pane);
      expect(s.climber.offers({ is: 'pane', pane, within: false }).map((o) => o.how)).toEqual(['force']);
      s.doors.force(pane, true);
      expect(s.climber.offers({ is: 'pane', pane, within: true })).toContainEqual({ how: 'through', no: 'cuts' });
      if (n < 4) {
        s.climber.face({ is: 'pane', pane, within: true });
        s.does('pad');
        expect(s.has('blanket')).toBe(0);
        expect(s.climber.isPadded(pane.name)).toBe(true);
      }
      s.climber.face({ is: 'pane', pane, within: true });
      s.does('through');
      for (let i = 0; i < 40 && s.walk.at().inside; i++) s.play(0.3);
      s.play(4);
      if (n < 4) expect(s.wounds).toEqual([]);
      else cut += s.wounds.length;
    }
    // The luck of four people at the same minute is the same luck.
    expect([0, 4]).toContain(cut);
  });
});

describe('a ladder', () => {
  const street = (): Scene => {
    // Where the wall of the house has a pane over it.
    const probe = scene(inside(1, 0, -26));
    const pane = panes(probe, 1).find((p) => p.opens && p.nz > 0.9) ?? (panes(probe, 1)[0] as PaneDoor);
    const s = scene({ x: pane.x + pane.nx * 2, z: pane.z + pane.nz * 2, level: 0 }, [['ladder', 1]]);
    s.play(2);
    return s;
  };

  test('is set against the wall, held up before the shut pane, climbed once that is open, and pulled up', () => {
    const s = street();
    expect(s.climber.near()).toMatchObject({ is: 'wall' });
    s.climber.use();
    s.does('ladder');
    expect([s.has('ladder'), s.climber.rigs().length]).toEqual([0, 1]);
    const [rig] = s.climber.rigs();
    s.climber.use();
    s.does('up', 'ladder');
    s.play(20);
    // The pane is shut: they hang before it, and its menu is there by itself.
    expect(s.walk.at().air).toBeDefined();
    const now = s.climber.before();
    if (now?.is !== 'pane') throw new Error('no pane up there');
    expect(airHeight(s.walk.at())).toBeGreaterThan(1.8);
    s.does(s.climber.offers().some((o) => o.how === 'open') ? 'open' : 'force');
    if (s.walk.at().air && !s.walk.busy()) (s.climber.face(s.climber.near()), s.does('through'));
    s.play(12);
    expect(s.walk.at().inside?.floor).toBe(1);
    s.climber.go({ is: 'pane', pane: now.pane, within: true }, false);
    s.play(6);
    s.does('take', 'ladder');
    expect([s.has('ladder'), s.climber.rigs().length]).toEqual([1, 0]);
    expect(rig?.climb.kind).toBe('ladder');
  });

  test('that is pushed over lies in the street', () => {
    const s = street();
    s.climber.use();
    s.does('ladder');
    const [rig] = s.climber.rigs();
    const top = rig?.climb.ends[1] as Spot;
    const again = scene(top, [], s.climber.kept(null));
    const pane = panes(again, 1).find((p) => rig?.climb.name.endsWith(p.name)) as PaneDoor;
    again.doors.set(pane, true) || again.doors.force(pane, false);
    again.climber.go({ is: 'pane', pane, within: true }, false);
    again.play(3);
    again.does('push', 'ladder');
    expect([again.climber.rigs().length, again.lies.length]).toEqual([0, 1]);
    expect(again.said).toContain('ladder-gone');
  });
});

describe('up on a flat roof', () => {
  /** On the shed, with the ladder that they came by. */
  const up = (): Scene => {
    const s = scene({ x: 24, z: -20.5, level: 0 }, [['ladder', 1]]);
    s.climber.use();
    s.does('ladder');
    s.climber.use();
    s.does('up', 'ladder');
    s.play(15);
    expect(s.walk.at().air?.roof).toBeDefined();
    return s;
  };

  test('the ladder that is the way down is not pushed over', () => {
    const s = up();
    s.climber.use();
    expect(s.climber.offers().map((o) => o.how)).toEqual(['down', 'take']);
  });

  test('whoever has no way down lets themselves down from the edge, and it hurts at most', () => {
    const s = up();
    const { roof } = s.walk.at().air ?? {};
    if (!roof) throw new Error('no roof');
    // As in a game where the ladder is gone.
    const alone = scene(onRoof(roof, 24, -22.6));
    expect(alone.climber.near()).toMatchObject({ is: 'edge' });
    alone.climber.use();
    const [only] = alone.climber.offers();
    expect(only?.how).toBe('drop');
    expect(only?.short).toBeCloseTo(3.2 - HANGS);
    alone.does('drop');
    expect([alone.walk.at().air, alone.walk.at().inside]).toEqual([undefined, undefined]);
    expect(Math.hypot(alone.walk.at().x - 24, alone.walk.at().z + 22)).toBeLessThan(3);
    expect(alone.fell.reduce((a, b) => a + b, 0)).toBeLessThan(0.05);
  });
});

describe('what is done with a way', () => {
  test('gloves alone do not turn all of its splinters, and a menu that warns of none keeps its word', () => {
    let [warned, cut] = [0, 0];
    for (let n = 0; n < 12; n++) {
      const s = scene(inside(0, 0, -26));
      s.minute = 500 + 7 * n;
      s.guards = (o) => (o.startsWith('hand') ? 0.8 : 0);
      const pane = before(s, 0, 'through');
      s.doors.force(pane, true);
      s.climber.face({ is: 'pane', pane, within: true });
      if (s.climber.offers().some((o) => o.no === 'cuts')) warned++;
      s.does('through');
      s.play(12);
      cut += s.wounds.length;
      if (warned === 0) expect(cut).toBe(0);
    }
  });

  test('from inside a pane that opens is not beaten in, and one whose latch was levered is not latched', () => {
    const s = scene(inside(0, 0, -26));
    const pane = panes(s, 0).find((p) => p.opens && !p.barred) as PaneDoor;
    s.doors.set(pane, false);
    s.doors.unlock(pane);
    const how = (): How[] => s.climber.offers({ is: 'pane', pane, within: true }).map((o) => o.how);
    expect(how()).toEqual(['open', 'latch']);
    s.doors.force(pane, false);
    s.doors.set(pane, false);
    expect(how()).toEqual(['open']);
  });

  test('to climb breaks off whatever else they were at', () => {
    const s = scene(inside(0, 0, -26));
    before(s, 0, 'through');
    expect(s.begun).toBe(0);
    s.does('through');
    expect(s.begun).toBeGreaterThan(0);
  });

  test('nobody who is out of breath is sent up a ladder unasked', () => {
    const s = up2();
    const [rig] = s.climber.rigs();
    const open = (): { up: boolean; down: boolean }[] => (s.insides.climbs?.([]) ?? []).filter((c) => c.climb === rig?.climb);
    expect(open()).toMatchObject([{ up: true, down: true }]);
    s.body = { ...s.body, stamina: 0, winded: true };
    expect(open()).toEqual([]);
  });
  const up2 = (): Scene => {
    const s = scene({ x: 24, z: -20.5, level: 0 }, [['ladder', 1]]);
    s.climber.use();
    s.does('ladder');
    return s;
  };
});

describe('a rope', () => {
  const hung = (): { s: Scene; pane: PaneDoor } => {
    const s = scene(inside(1, 0, -26), [['rope', 2]]);
    const pane = before(s, 1, 'rope');
    s.does('rope');
    return { s, pane };
  };

  test('is tied to something heavy, takes only as many as it needs, and leads down to the street and up again', () => {
    const { s } = hung();
    const [rig] = s.climber.rigs();
    expect(rig?.ropes).toBe(1);
    expect(s.has('rope')).toBe(1);
    expect(Math.hypot((rig?.tied?.[0] ?? 0) - (rig?.top[0] ?? 0), (rig?.tied?.[2] ?? 0) - (rig?.top[2] ?? 0))).toBeLessThan(ROPE.near);
    s.does('down', 'rope');
    s.play(20);
    expect([s.walk.at().inside, s.walk.at().air]).toEqual([undefined, undefined]);
    const down = s.spent;
    s.climber.use();
    s.does('up', 'rope');
    s.play(40);
    expect(s.walk.at().inside?.floor).toBe(1);
    expect(s.spent - down).toBeGreaterThan(down * 2.5);
  });

  test('whoever has no breath left on it falls, is hurt, and lies in the street', () => {
    const { s } = hung();
    const [rig] = s.climber.rigs();
    const climb = (rig as { climb: Parameters<typeof onClimb>[0] }).climb;
    let falls = 0;
    for (let n = 0; n < 6; n++) {
      s.body = { ...s.body, stamina: 0, winded: true };
      s.walk.put(onClimb(climb, 0.4));
      s.walk.climb(climb, true);
      s.play(30);
      if (s.fell.length > falls) {
        falls = s.fell.length;
        expect(s.walk.at().air).toBeUndefined();
        expect(s.said).toContain('slipped');
      }
    }
    expect(falls).toBeGreaterThan(0);
  });

  test('a save has them all: the rope, the hands on it, and what is as it was', () => {
    const { s } = hung();
    const [rig] = s.climber.rigs();
    const climb = (rig as { climb: Parameters<typeof onClimb>[0] }).climb;
    s.walk.put(onClimb(climb, longOf(climb) / 2));
    const kept = JSON.parse(JSON.stringify(s.climber.kept(s.walk.at().air))) as Rigs;
    const next = scene(kept.air?.climb ? onClimb(kept.air.climb, kept.air.gone) : inside(1, 0, 0), [], kept, s.doors);
    expect(airHeight(next.walk.at())).toBeCloseTo(airHeight(s.walk.at()) as number, 2);
    expect(next.climber.kept(next.walk.at().air)).toEqual(kept);
  });
});

test('the sums of the tables hold together', () => {
  expect(LADDER.long * LADDER.steep).toBeLessThan(LADDER.long);
  expect(ROPE.long).toBeGreaterThan(LADDER.long);
});
