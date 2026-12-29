import * as THREE from 'three';
import { expect, test } from 'vitest';
import { drawFightSlots, FIGHT, FIGHT_COLUMNS, fightCell, type FightPose } from '../../../src/art/person/fight.ts';
import { type CellIn, drawHurts, type WoundMark } from '../../../src/art/person/hurt.ts';
import { drawCrouchedSlots, drawSheetSlots, jointsOf, SEATED } from '../../../src/art/person/sheet.ts';
import { type Joints, personOf } from '../../../src/art/person/slots.ts';
import { type Weather, WEATHERS } from '../../../src/content/sky.ts';
import { PLACES } from '../../../src/content/wounds.ts';
import { skyAt } from '../../../src/sim/world/sun.ts';
import { cellBox, cellFor, personLight, createPerson, paintSeated, rowFor } from '../../../src/render/person.ts';
import { defaultLook } from '../../../src/sim/person/look.ts';

const NORTH = { x: 0, z: -1 };
const EAST = { x: 1, z: 0 };

test('the drawing turns with the walk and with the camera', () => {
  // The camera at yaw 0 stands to the south and looks north.
  expect(rowFor(NORTH, 0)).toEqual({ row: 'up', flip: false });
  expect(rowFor({ x: 0, z: 1 }, 0)).toEqual({ row: 'down', flip: false });
  expect(rowFor(EAST, 0)).toEqual({ row: 'side', flip: false });
  expect(rowFor({ x: -1, z: 0 }, 0)).toEqual({ row: 'side', flip: true });
  // From the east, looking west, north is to the right.
  expect(rowFor(NORTH, Math.PI / 2)).toEqual({ row: 'side', flip: false });
  expect(rowFor(EAST, Math.PI / 2)).toEqual({ row: 'down', flip: false });
});

test('between two sides there is the way in between, and it does not flicker when somebody goes along the line', () => {
  const at = (degrees: number) => ({ x: Math.sin((degrees * Math.PI) / 180), z: -Math.cos((degrees * Math.PI) / 180) });
  // Degrees from away from the camera, turning to the right.
  expect([0, 45, 90, 135, 180, 225, 270, 315].map((d) => rowFor(at(d), 0))).toEqual([
    { row: 'up', flip: false }, { row: 'far', flip: false }, { row: 'side', flip: false }, { row: 'near', flip: false },
    { row: 'down', flip: false }, { row: 'near', flip: true }, { row: 'side', flip: true }, { row: 'far', flip: true },
  ]);
  expect([15, 30, 60, 75].map((d) => rowFor(at(d), 0).row)).toEqual(['up', 'far', 'far', 'side']);
  // Two keys held: exactly half way, whichever way the camera looks.
  for (let yaw = 0; yaw < 6.2; yaw += 0.7) {
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    const [ahead, right] = [{ x: -s, z: -c }, { x: c, z: -s }];
    expect(rowFor({ x: ahead.x + right.x, z: ahead.z + right.z }, yaw)).toEqual({ row: 'far', flip: false });
    expect(rowFor({ x: -ahead.x - right.x, z: -ahead.z - right.z }, yaw)).toEqual({ row: 'near', flip: true });
  }
});

test('walking goes through six drawings, eight a second, running through six others, and standing breathes', () => {
  expect(new Set(Array.from({ length: 60 }, (_, i) => cellFor(i / 40, 3.6)))).toEqual(new Set([8, 9, 10, 11, 12, 13]));
  const walked = Array.from({ length: 8 }, (_, i) => cellFor((i + 0.5) / 8, 1.4));
  expect(walked).toEqual([2, 3, 4, 5, 6, 7, 2, 3]);
  expect(new Set(Array.from({ length: 40 }, (_, i) => cellFor(i / 8, 0)))).toEqual(new Set([0, 1]));
});

test('they stand where they are put, 1.75 m tall, with their feet on the ground', () => {
  const scene = new THREE.Scene();
  const person = createPerson(scene, defaultLook());
  person.place({ x: 12, z: -7 }, NORTH, 0, 0.1, { yaw: 0.3, pitch: 0 });
  scene.updateMatrixWorld(true);
  let quad: THREE.Mesh | null = null;
  scene.traverse((o) => o instanceof THREE.Mesh && o.name === 'person' && (quad = o));
  if (!quad) throw new Error('nobody there');
  const box = new THREE.Box3().setFromObject(quad);
  expect(box.min.y).toBeCloseTo(0, 5);
  // Without half of the uppermost of 72 rows of pixels.
  expect(box.max.y).toBeCloseTo((1.75 * 71.5) / 72, 5);
  expect((box.min.x + box.max.x) / 2).toBeCloseTo(12, 5);
  expect((box.min.z + box.max.z) / 2).toBeCloseTo(-7, 5);
  person.dispose();
  expect(scene.children).toHaveLength(0);
});

test('the person is as light as the world by day, and never darker than 55% at night', () => {
  const at = (hour: number, weather: Weather) => Math.max(...personLight(skyAt(hour * 60, weather))) / 255;
  expect(at(12, 'clear')).toBeGreaterThan(0.95);
  for (const weather of WEATHERS) for (let hour = 0; hour < 24; hour++) expect(at(hour, weather)).toBeGreaterThanOrEqual(0.55);
  expect(at(0, 'clear')).toBeLessThan(at(12, 'clear') - 0.2);
});

test('a drawing never shows a line of the one beside it on the sheet, even as a small float', () => {
  const sheet = { width: 14 * 48, height: 5 * 72, cell: { w: 48, h: 72 } } as const;
  for (let row = 0; row < 5; row++) for (let col = 0; col < 14; col++) {
    const { left, right, top, bottom } = cellBox(sheet, row, col);
    const pixel = (share: number, of: number): number => Math.floor(Math.fround(share) * of);
    expect([pixel(left, sheet.width), pixel(right, sheet.width), pixel(top, sheet.height), pixel(bottom, sheet.height)]).toEqual([col * 48, col * 48 + 47, row * 72, row * 72 + 71]);
  }
});

test('a wound goes with the arm or leg that it is on, and never lies beside the body', () => {
  const [look, stands, low, fights] = [defaultLook(), drawSheetSlots(defaultLook()), drawCrouchedSlots(defaultLook()), drawFightSlots(defaultLook(), 'club', true)];
  const into = new Uint8Array(FIGHT.w * FIGHT.h * 4);
  const spots = (on: Omit<CellIn, 'row' | 'col'>, row: number, col: number, joints: Joints, mark: WoundMark, turned = false): number[] => {
    drawHurts(into, [mark], joints, { ...on, row, col }, turned);
    const [left, top] = on.cell.w === FIGHT.w ? [0, 0] : [(FIGHT.w - 48) / 2, FIGHT.h - 72];
    const found: number[] = [];
    for (let i = 0; i < into.length / 4; i++) if (into[i * 4 + 3]) {
      const [x, y] = [(i % FIGHT.w) - left, Math.floor(i / FIGHT.w) - top];
      expect(on.slots[(row * on.cell.h + y) * on.width + col * on.cell.w + x]).toBeGreaterThan(1);
      found.push(i);
    }
    return found;
  };
  for (let row = 0; row < 5; row++) {
    for (const place of PLACES) for (const bound of [false, true]) {
      for (let col = 0; col < 14; col++) spots(stands, row, col, jointsOf(look, row, col, 'stands'), { place, bound });
      for (let col = 0; col < 5; col++) spots(low, row, col, jointsOf(look, row, col, 'crouches'), { place, bound });
      for (const [col, name] of FIGHT_COLUMNS.entries()) {
        const joints: Joints = {};
        fightCell(personOf(look), row, name, 'club', true, joints);
        spots(fights, row, col, joints, { place, bound });
      }
    }
  }
  // Every place shows on somebody who stands, from in front.
  for (const place of PLACES) for (const bound of [false, true]) expect(spots(stands, 0, 0, jointsOf(look, 0, 0, 'stands'), { place, bound }).length).toBeGreaterThan(2);
  // A foot that is lifted takes its bandage along.
  const foot = { place: 'foot-right', bound: true } as const;
  expect(spots(stands, 2, 9, jointsOf(look, 2, 9, 'stands'), foot)).not.toEqual(spots(stands, 2, 0, jointsOf(look, 2, 0, 'stands'), foot));
  // From the side one sees the nearer arm, which is the left one when they go the other way.
  const side = jointsOf(look, 2, 0, 'stands');
  expect([false, true].map((turned) => (['arm-left', 'arm-right'] as const).map((place) => spots(stands, 2, 0, side, { place, bound: true }, turned).length > 0))).toEqual([[false, true], [true, false]]);
});

test('blood and bandages show, a bruise does not, and what is healed is gone', () => {
  const scene = new THREE.Scene();
  const person = createPerson(scene, defaultLook());
  const over = scene.getObjectByName('person wounds') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  const shown = (wounds: Parameters<typeof person.setWounds>[0], fight: FightPose | null = null): number => {
    person.setWounds(wounds);
    person.place({ x: 0, z: 0 }, { x: 0, z: 1 }, 0, 0.1, { yaw: 0, pitch: 0.5 }, false, fight);
    return over.visible ? ((over.material.map as THREE.DataTexture).image.data as Uint8Array).filter((v, i) => i % 4 === 3 && v > 0).length : 0;
  };
  const one = { kind: 'cut', place: 'arm-left', bound: null, sewn: false } as const;
  expect(shown([])).toBe(0);
  const blood = shown([one]);
  expect(blood).toBeGreaterThan(2);
  expect(shown([{ ...one, bound: { with: 'rag' } }])).toBeGreaterThan(blood);
  expect(shown([{ ...one, bound: { with: 'rag' } }], { is: 'ready', share: 0 })).toBeGreaterThan(blood);
  expect(shown([{ ...one, kind: 'bruise' }])).toBe(0);
  expect(shown([{ ...one, kind: 'break', sewn: true }])).toBeGreaterThan(0);
  expect(shown([])).toBe(0);
  person.dispose();
});

test('whoever sits in a car is a small picture of their own, turned to the camera, drawn again only when it changes', () => {
  const look = defaultLook();
  const blank = (): Uint8Array => new Uint8Array(SEATED.w * SEATED.h * 4);
  const [right, left, hurt] = [blank(), blank(), blank()];
  paintSeated(right, look, 2, false, []);
  paintSeated(left, look, 2, true, []);
  paintSeated(hurt, look, 2, false, [{ place: 'arm-right', bound: false }]);
  const at = (p: Uint8Array, x: number, y: number): number[] => [...p.subarray((y * SEATED.w + x) * 4, (y * SEATED.w + x) * 4 + 4)];
  let [drawn, other] = [0, 0];
  for (let y = 0; y < SEATED.h; y++) for (let x = 0; x < SEATED.w; x++) {
    expect(at(left, SEATED.w - 1 - x, y)).toEqual(at(right, x, y));
    if (at(right, x, y)[3] === 255) drawn++;
    if (`${at(hurt, x, y)}` !== `${at(right, x, y)}`) other++;
    // A wound lies on them and nowhere else.
    expect(at(hurt, x, y)[3]).toBe(at(right, x, y)[3]);
  }
  expect(drawn).toBeGreaterThan(500);
  expect(other).toBeGreaterThan(2);
  expect(other).toBeLessThan(12);

  const person = createPerson(new THREE.Scene(), look);
  const card = person.seated(EAST, { yaw: 0 });
  const version = card.version;
  expect(person.seated(EAST, { yaw: 0.1 })).toBe(card);
  expect(card.version).toBe(version);
  person.seated(EAST, { yaw: 1.5 });
  expect(card.version).toBe(version + 1);
  person.setWounds([{ kind: 'cut', place: 'arm-right', sewn: false, bound: null }]);
  person.seated(EAST, { yaw: 1.5 });
  expect(card.version).toBe(version + 2);
  person.dispose();
});
