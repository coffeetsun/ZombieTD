import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { warmUp } from '../../../../src/render/city/build.ts';
import { Furniture, layOut, nothingLaid } from '../../../../src/render/inside/furniture.ts';
import { furnish } from '../../../../src/sim/building/furnish.ts';
import { House } from '../../../../src/sim/building/house.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { frameIn } from '../../../helpers/city.ts';

const frame = frameIn('marina-bay-sands', '77a197a7-becc-48db-bd3b-2553ac7ec927') as NonNullable<ReturnType<typeof frameIn>>;
const plan = new House(frame, 1).floor(1) as FloorPlan;
const placed = runAll(furnish(plan, frame, 1));
const materials = { things: new THREE.MeshBasicMaterial({ name: 'things' }), shade: new THREE.MeshBasicMaterial({ name: 'shade' }), glow: new THREE.MeshBasicMaterial({ name: 'glow' }) };
const deck = (): Furniture => {
  const laid = nothingLaid({ plan, lamps: [], wear: [], base: 0, top: 3, walls: [] }, 4096);
  const out = new Furniture(laid.things, materials);
  out.add(layOut(laid, placed));
  return out;
};
const shown = (f: Furniture, wears: THREE.Material): THREE.Mesh[] => (f.group.children as THREE.Mesh[]).filter((m) => m.visible && m.material === wears);
const at = { x: placed[0]?.x ?? 0, z: placed[0]?.z ?? 0 };

describe('the furniture of a floor', () => {
  test('is one call for each patch in reach, and one for the shade under all of them', () => {
    const f = deck();
    f.update(at, 60, 'high', 0, true);
    expect(shown(f, materials.things).length).toBeGreaterThan(8);
    expect(shown(f, materials.shade)).toHaveLength(1);
    f.dispose();
  });

  test('the shade goes with the patches as somebody walks on', () => {
    const f = deck();
    const middles = (): number[] => {
      const list = shown(f, materials.shade)[0]?.geometry.getAttribute('position').array as Float32Array;
      let [x0, x1] = [Infinity, -Infinity];
      for (let i = 0; i < list.length; i += 3) [x0, x1] = [Math.min(x0, list[i] as number), Math.max(x1, list[i] as number)];
      return [x0, x1];
    };
    f.update(at, 14, 'low', 0, true);
    const [first] = [middles()];
    const [far] = placed.toSorted((a, b) => Math.abs(b.x - at.x) - Math.abs(a.x - at.x)) as [(typeof placed)[number]];
    f.update(far, 14, 'low', 0, true);
    expect(shown(f, materials.shade)).toHaveLength(1);
    expect(middles()).not.toEqual(first);
    expect(Math.min(...middles().map((x) => Math.abs(x - far.x)))).toBeLessThan(30);
    f.dispose();
  });
});

test('what only has its shader made is drawn once and never again', () => {
  const mesh = warmUp(materials.things);
  expect(mesh.visible).toBe(true);
  mesh.onAfterRender(null as never, null as never, null as never, null as never, null as never, null as never);
  expect(mesh.visible).toBe(false);
});
