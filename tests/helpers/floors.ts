import { backOf } from '../../src/content/units.ts';
import { contains } from '../../src/core/poly.ts';
import { homesOf } from '../../src/sim/building/home.ts';
import { reaches } from '../../src/sim/building/floorWalk.ts';
import { type Frame, frameOf } from '../../src/sim/building/frame.ts';
import type { FloorPlan } from '../../src/sim/building/plan.ts';
import { planFloor } from '../../src/sim/building/rules/index.ts';
import { propsAndMap } from '../../src/sim/city/props.ts';
import type { Landmark } from './landmarks.ts';
import { placeOf } from './places.ts';

/** What is wrong with a plan. */
export function planFlaws(plan: FloorPlan, frame: Frame): string[] {
  const out: string[] = [];
  const storey = frame.storeys.find((s) => s.floor === plan.floor);
  if (!storey) return ['no storey'];
  const sum = plan.rooms.reduce((n, r) => n + r.area, 0);
  if (Math.abs(sum - storey.area) > storey.area * 0.005) out.push(`rooms fill ${sum} of ${storey.area}`);
  for (const r of plan.rooms) if (r.area < (plan.rule === 'bare' && !backOf(r.use) ? 4 : 1.3) && storey.area >= 4 && r.core === null) out.push(`room ${r.id} is ${r.area}`);
  for (const d of plan.doors) {
    const wall = plan.walls.find((w) => {
      const long = Math.hypot(w.bx - w.ax, w.bz - w.az);
      const along = ((d.x - w.ax) * (w.bx - w.ax) + (d.z - w.az) * (w.bz - w.az)) / long;
      const off = Math.abs((d.x - w.ax) * (w.bz - w.az) - (d.z - w.az) * (w.bx - w.ax)) / long;
      if (off > 0.05 || (d.outer !== null) !== w.outer) return false;
      return d.outer !== null ? along >= 0 && along <= long : along - d.width / 2 >= 0.29 && along + d.width / 2 <= long - 0.29 && w.rooms.includes(d.a) && w.rooms.includes(d.b);
    });
    if (!wall) out.push(`a door at ${d.x}, ${d.z} is in no wall between its rooms`);
    const [a, b] = [[d.x - d.nx * 0.4, d.z - d.nz * 0.4], [d.x + d.nx * 0.4, d.z + d.nz * 0.4]] as [[number, number], [number, number]];
    const holds = (id: number, p: [number, number]): boolean => plan.rooms[id] !== undefined && contains([plan.rooms[id].ring, ...plan.rooms[id].holes], ...p);
    if (!holds(d.a, a) || (d.b >= 0 && !holds(d.b, b))) out.push(`a door at ${d.x}, ${d.z} does not lead from its first room to its second`);
  }
  if (plan.floor === 0) frame.doors.forEach((_, i) => plan.doors.some((d) => d.outer === i) || out.push(`door ${i} opens nowhere`));
  const { ok, cutOff } = reaches(plan, frame);
  if (!ok) out.push(`cut off: ${cutOff}`);
  return out;
}

/** Every floor of some of a landmark's buildings: one share of three, so that no test runs for long. */
export function walkEveryFloor(name: Landmark, share: number): { floors: number; fell: number; wrong: string[] } {
  const place = placeOf(name);
  const { doors } = propsAndMap(place, 1);
  let [floors, fell, worst, time, where] = [0, 0, 0, 0, ''];
  const wrong: string[] = [];
  const sizes: number[] = [];
  const kinds = new Map<string, number>();
  place.buildings.forEach((b, i) => {
    if (i % 3 !== share) return;
    const frame = frameOf(place, i, 1, doors);
    if (!frame) return;
    for (const s of frame.storeys) {
      // Floors that are alike differ only by luck: a tower's every third will do.
      if (s.floor > 3 && s.floor % 3 !== 0 && s !== frame.storeys.at(-1)) continue;
      const began = performance.now();
      const plan = planFloor(frame, s.floor, 1) as FloorPlan;
      const took = performance.now() - began;
      floors++;
      time += took;
      if (took > worst) [worst, where] = [took, `${b.kind} ${i}, floor ${s.floor}, ${Math.round(s.area)} m²`];
      // A rule of its own that gave way to the first one fell back as well.
      if (plan.fellBack || (frame.rule !== 'bare' && plan.rule === 'bare' && s.floor >= 0)) fell++;
      if (plan.rule !== 'bare' && s.floor > 0) for (const home of homesOf(plan, frame)) {
        sizes.push(home.rooms.reduce((n, r) => n + (plan.rooms[r]?.area ?? 0), 0));
        const kind = home.rooms.map((r) => plan.rooms[r]?.use ?? '').filter((u) => !['entry', 'closet', 'landing', 'utility'].includes(u)).sort().join('+');
        kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
      }
      const off = planFlaws(plan, frame).filter((f) => !/opens nowhere/.test(f) || frame.shut.length === 0);
      if (off.length > 0) wrong.push(`${i}/${s.floor}: ${off.slice(0, 2).join('; ')}`);
    }
  });
  console.log(`${name} ${share}: ${floors} floors, ${fell} fell back, mean ${(time / floors).toFixed(1)} ms, worst ${worst.toFixed(0)} ms (${where})`);
  if (sizes.length > 0) {
    sizes.sort((a, b) => a - b);
    const at = (share: number): string => (sizes[Math.floor((sizes.length - 1) * share)] as number).toFixed(0);
    const most = [...kinds].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${n} ${k}`);
    console.log(`${name} ${share}: ${sizes.length} homes of ${at(0)} to ${at(1)} m², half under ${at(0.5)}; ${kinds.size} kinds: ${most.join(', ')}`);
  }
  return { floors, fell, wrong };
}
