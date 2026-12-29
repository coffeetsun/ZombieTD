import { expect, test } from 'vitest';
import { cabinOf, packedCabin } from '../../../../src/art/props/cabin.ts';
import { dentedAt, dentedModel } from '../../../../src/art/props/dents.ts';
import { modelsOf } from '../../../../src/art/props/models.ts';
import { CAR_AT, CAR_LAMPS_AT, type Region } from '../../../../src/art/props/pictures.ts';
import { CAR_BODIES } from '../../../../src/content/props.ts';
import { tileIndex } from '../../../../src/content/surfaces.ts';
import type { MeshData } from '../../../../src/sim/city/mesh.ts';
import { flaws, type Point, vertices } from '../../../helpers/mesh.ts';

const BODIES = CAR_BODIES.map((body, i) => ({ body, model: modelsOf('car')[i] as MeshData, name: body.name }));
const ALL = [1, 2, 3] as const;

/** How much of a piece of the picture a model shows, in pixels, on triangles that are chosen by a corner. */
function shown(mesh: MeshData, [x, y, w, h]: Region, on: (at: Point) => boolean = () => true): number {
  const all = vertices(mesh);
  let sum = 0;
  for (let i = 0; i < mesh.indexes.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => mesh.indexes[i + k] as number) as [number, number, number];
    if (mesh.tiles[a * 4] !== tileIndex('car') || ![a, b, c].every((k) => on(all[k] as Point))) continue;
    const [p, q, r] = [a, b, c].map((k) => [(mesh.uvs[k * 2] as number) * 96, (mesh.uvs[k * 2 + 1] as number) * 96]) as [number[], number[], number[]];
    const [u, v] = [0, 1].map((k) => ((p[k] as number) + (q[k] as number) + (r[k] as number)) / 3) as [number, number];
    if (u < x || u > x + w || v < y || v > y + h) continue;
    sum += Math.abs(((q[0] as number) - (p[0] as number)) * ((r[1] as number) - (p[1] as number)) - ((r[0] as number) - (p[0] as number)) * ((q[1] as number) - (p[1] as number))) / 2;
  }
  return sum;
}

test('a car that nothing happened to is the very same model', () => {
  for (const { body, model } of BODIES) {
    expect(dentedModel(model, body, 0)).toBe(model);
    for (const p of vertices(model)) expect(dentedAt(body, 0, p)).toBe(p);
  }
});

test.each(BODIES)('a $name has the same dents from the same blow, more of them from a worse one, and is still sound', ({ body, model }) => {
  let before = 0;
  for (const dents of ALL) {
    const once = dentedModel(model, body, dents);
    expect(dentedModel(model, body, dents)).toEqual(once);
    expect(flaws(once)).toEqual([]);
    for (const v of once.uvs) expect(v >= -0.001 && v <= 1.001).toBe(true);
    // A handful of them stand in a street at most.
    expect(once.indexes.length / 3).toBeLessThan(750);
    const most = Math.max(...vertices(model).map((p) => Math.hypot(...(dentedAt(body, dents, p).map((v, k) => v - (p[k] as number)) as Point))));
    expect(most).toBeGreaterThan(before);
    before = most;
  }
});

test.each(BODIES)('what is behind the bonnet of a $name stays whole, with whoever sits there, and nothing grows out of its box', ({ body, model }) => {
  const { front, waist } = cabinOf(body);
  const box = (mesh: MeshData, k: 0 | 1 | 2): number => Math.max(...vertices(mesh).map((p) => Math.abs(p[k])));
  for (const dents of ALL) {
    for (const y of [waist, waist + 0.2, body.high]) for (const x of [front, 0, -body.long / 2]) for (const z of [-0.6, 0, body.wide / 2]) expect(dentedAt(body, dents, [x, y, z])).toEqual([x, y, z]);
    const hurt = dentedModel(model, body, dents);
    for (const k of [0, 1, 2] as const) expect(box(hurt, k)).toBeLessThanOrEqual(box(model, k) + 0.08);
    // The panes are where they were, to the last pixel.
    for (const pane of [CAR_AT.pane, CAR_AT.windows]) expect(shown(hurt, pane)).toBeCloseTo(shown(model, pane), 1);
  }
});

test.each(BODIES)('no panel of a $name is lost, and only lamps are out', ({ body, model }) => {
  const nose = (mesh: MeshData): number => shown(mesh, CAR_AT.nose);
  const isRight = (p: Point): boolean => p[2] > 0;
  for (const dents of ALL) {
    const hurt = dentedModel(model, body, dents);
    const lamp = CAR_LAMPS_AT.right[2] * CAR_LAMPS_AT.right[3];
    expect(nose(model) - nose(hurt)).toBeCloseTo(lamp * (dents === 3 ? 2 : 1), 0);
    for (const at of [CAR_AT.rear, CAR_AT.tail, CAR_AT.wheel]) expect(shown(hurt, at)).toBeCloseTo(shown(model, at), 0);
    expect(shown(hurt, CAR_LAMPS_AT.right)).toBeCloseTo(0, 1);
    expect(shown(hurt, CAR_LAMPS_AT.side, isRight)).toBeCloseTo(0, 1);
    if (dents < 3) expect(shown(hurt, CAR_LAMPS_AT.left)).toBeGreaterThan(5);
    else expect(shown(hurt, CAR_LAMPS_AT.left)).toBeCloseTo(0, 1);
  }
});

test('whoever drives sits behind the windscreen and under the roof, and a corner has room for all of it', () => {
  for (const { body } of BODIES) {
    const cabin = cabinOf(body);
    const { seat, front, back, high, waist, half } = cabin;
    expect(seat.top).toBeLessThan(high);
    // Their eyes are above the sill.
    expect(seat.top - 0.25).toBeGreaterThan(waist);
    expect(seat.x).toBeLessThan(front - 0.6);
    expect(seat.x).toBeGreaterThan(back + 0.9);
    expect(seat.aside).toBeLessThan(half - 0.3);
    const [, , , both] = Float32Array.from(packedCabin(cabin));
    expect(Math.floor((both as number) / 1000) / 100).toBeCloseTo(high, 6);
    expect(((both as number) % 1000) / 100).toBeCloseTo(waist, 6);
  }
});
