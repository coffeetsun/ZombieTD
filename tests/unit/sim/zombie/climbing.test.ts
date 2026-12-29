import { describe, expect, test } from 'vitest';
import { TURNED_CLIMB } from '../../../../src/content/climbing.ts';
import { type Climb, onClimb, onRoof } from '../../../../src/sim/climb/climb.ts';
import { gapOf, setLadder, sillClimb } from '../../../../src/sim/climb/ways.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import type { House } from '../../../../src/sim/building/house.ts';
import type { PaneDoor } from '../../../../src/sim/climb/windows.ts';
import { type Scene, sceneIn, strayAt } from '../../../helpers/crowd.ts';
import { solid, square, town } from '../../../helpers/places.ts';

/** What the turned do about somebody who climbs: they stand below and beat, and come in by a pane that gave, slowly. */
const PLACE = town({ radius: 120, buildings: [solid('home', [square(-6, -30, 12, 9)], 6, { kind: 'house', floors: [3, 3] })] });
const CITY = propsAndMap(PLACE, 1);
const inside = (x: number, z: number, floor = 0): Spot => ({ x, z, level: 0, inside: { building: 0, floor, stair: null } });

interface Way { climb: Climb; pane: PaneDoor }
function within(): { scene: Scene; ways: Way[] } {
  const scene = sceneIn(PLACE, inside(0, -26), { empty: true }, CITY);
  const live = scene.insides.floors().find((f) => f.floor === 0);
  const ways = (live?.panes ?? []).flatMap((pane): Way[] => {
    const climb = sillClimb(gapOf(pane), scene.insides.house(0) as House, CITY.map);
    return climb ? [{ climb, pane }] : [];
  });
  return { scene, ways };
}
/** One of them in the street before a pane, who knows of somebody in the house. */
function coming(isOpen: boolean): Scene & { way: Way } {
  const { scene, ways } = within();
  const [way] = ways as [Way];
  const foot = way.climb.ends[0] as Spot;
  // They stand right behind it, and all doors are shut.
  for (const f of scene.insides.floors()) for (const d of f.doors) if (d.outer !== null) (scene.states.set(d, false), scene.states.lock({ ...d, lock: 'home' }));
  const at = way.climb.ends[1] as Spot;
  const own = sceneIn(PLACE, at, { empty: true, states: scene.states, strays: [{ ...strayAt(0, { x: foot.x + way.pane.nx * 2, z: foot.z + way.pane.nz * 2, level: 0 }, -way.pane.nx, -way.pane.nz), state: 'drawn', after: at, knew: 0 }] }, CITY);
  own.world.sills = () => (isOpen ? [way.climb] : []);
  return Object.assign(own, { way });
}

describe('a pane at street level', () => {
  test('that is open lets them in, slowly, one after the other', () => {
    const own = coming(true);
    const [b] = own.crowd.bodies;
    let [began, ended] = [Infinity, Infinity];
    own.play(60, () => {
      if (b?.climb?.sill && began === Infinity) began = own.crowd.time;
      if (b?.at.inside && !b.climb && ended === Infinity) ended = own.crowd.time;
    });
    expect(began).toBeLessThan(20);
    expect(ended - began).toBeGreaterThan(TURNED_CLIMB * 0.75);
    expect(ended - began).toBeLessThan(TURNED_CLIMB * 1.6);
  });

  test('that is shut does not', () => {
    const own = coming(false);
    const [b] = own.crowd.bodies;
    let climbed = false;
    own.play(20, () => void (climbed ||= b?.climb != null));
    expect(climbed).toBe(false);
    // The step before a door belongs to the floor behind it: they may stand there and beat, and not in a room.
    expect(b && b.at.x > -5.8 && b.at.x < 5.8 && b.at.z > -29.8 && b.at.z < -21.2).toBe(false);
  });

  test('one that is struck in it goes back the way it came', () => {
    const own = coming(true);
    const [b] = own.crowd.bodies;
    if (!b) throw new Error('nobody');
    for (let n = 0; n < 30 && !b.climb?.sill; n++) own.play(1);
    own.play(2);
    expect(own.crowd.isAtHand(b, 3)).toBe(true);
    const gone = b.climb?.gone ?? 0;
    own.crowd.strike(b, { harm: 0.1, does: 'staggers' }, own.person.at, true);
    expect(b.climb?.gone ?? 0).toBeLessThan(gone);
  });
});

describe('one in a pane', () => {
  test('is at hand from the room and from the street before it, and not from the floor over it or through a wall', () => {
    const own = coming(true);
    const [b] = own.crowd.bodies;
    if (!b) throw new Error('nobody');
    for (let n = 0; n < 30 && !b.climb?.sill; n++) own.play(1);
    const [out, within] = own.way.climb.ends as [Spot, Spot];
    const at = (spot: Spot): boolean => {
      own.stand(spot);
      own.play(1 / 60);
      return own.crowd.isAtHand(b, 40);
    };
    expect(at(within)).toBe(true);
    expect(at(out)).toBe(true);
    expect(at({ ...within, inside: { building: 0, floor: 1, stair: null } })).toBe(false);
    // Behind the house.
    expect(at({ x: 0, z: 2 * -25.5 - out.z + 1, level: 0 })).toBe(false);
  });

  test('those in the street turn away once it is shut', () => {
    const own = coming(true);
    const [b] = own.crowd.bodies;
    if (!b) throw new Error('nobody');
    own.stand(own.way.climb.ends[1] as Spot);
    own.play(1);
    own.world.sills = () => [];
    own.play(8);
    expect(b.climb).toBeNull();
    const { x, z } = own.way.climb.ends[0] as Spot;
    expect(Math.hypot(b.at.x - x, b.at.z - z)).toBeGreaterThan(1.5);
  });
});

describe('somebody over their heads', () => {
  const ladder = (): Climb => {
    const { scene } = within();
    const house = scene.insides.house(0) as House;
    house.floor(1);
    const live = scene.insides.floors().find((f) => f.floor === 1);
    for (const pane of live?.panes ?? []) {
      const rig = setLadder({ gap: gapOf(pane), house }, CITY.map);
      if (typeof rig !== 'string') return rig.climb;
    }
    throw new Error('no ladder');
  };

  test('is not reached, and they stand below and beat', () => {
    const climb = ladder();
    const up = onClimb(climb, 2.8);
    const foot = climb.ends[0] as Spot;
    const own = sceneIn(PLACE, up, { empty: true, strays: [0, 1].map((n) => strayAt(n, { x: foot.x + climb.nx * 5 + n, z: foot.z + climb.nz * 5, level: 0 }, -climb.nx, -climb.nz)) }, CITY);
    let beats = 0;
    own.play(40, () => void (beats += own.crowd.happened.filter((h) => h.what === 'beat').length));
    expect(beats).toBeGreaterThan(5);
    expect(own.crowd.holding).toEqual([]);
    for (const b of own.crowd.bodies) expect(Math.hypot(b.at.x - up.x, b.at.z - up.z)).toBeLessThan(3);
    expect(own.crowd.slows(1, 0)).toBe(1);
    // At the foot of it they are in reach again.
    own.stand(foot);
    own.play(15);
    expect(own.crowd.holding.length).toBeGreaterThan(0);
  });

  test('on a roof is not reached either', () => {
    const own = sceneIn(PLACE, onRoof({ building: 0, solid: 0, y: 6 }, 0, -22), { empty: true, strays: [strayAt(0, { x: 0, z: -19, level: 0 }, 0, -1)] }, CITY);
    own.play(20);
    expect(own.crowd.holding).toEqual([]);
  });
});
