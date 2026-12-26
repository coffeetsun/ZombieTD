import { at } from '../../src/sim/building/cores.ts';
import { coresOn } from '../../src/sim/building/cut.ts';
import { backOf } from '../../src/content/units.ts';
import { contains } from '../../src/core/poly.ts';
import { homesOf } from '../../src/sim/building/home.ts';
import { floorWalk, reaches } from '../../src/sim/building/floorWalk.ts';
import type { Frame } from '../../src/sim/building/frame.ts';
import type { FloorPlan } from '../../src/sim/building/plan.ts';
import { windowsOf } from '../../src/sim/building/windows.ts';
import { chartOf } from '../../src/sim/city/chart.ts';
import { fill } from '../../src/sim/city/walk.ts';

/** What is wrong with a plan. */
export function planFlaws(plan: FloorPlan, frame: Frame, reach = reaches(plan, frame)): string[] {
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
  const { ok, cutOff } = reach;
  if (!ok) out.push(`cut off: ${cutOff}`);
  return out;
}

/** Parts of rooms of more than so many square metres that nobody can walk to: the other end of a room with a neck. */
export function shutOff(plan: FloorPlan, frame: Frame, over = 6): string[] {
  const map = floorWalk(plan, frame);
  const chart = chartOf(map);
  const parts = plan.rooms.map((r) => {
    const count = new Map<number, number>();
    fill(map, [r.ring, ...r.holes], (i) => {
      const region = chart.regionAt(i, 0);
      if (region >= 0) count.set(region, (count.get(region) ?? 0) + map.cell ** 2);
    });
    return { room: r, count: [...count].sort((a, b) => b[1] - a[1]) };
  });
  // Where somebody comes in: stairs and doors to the street.
  const from = new Set(parts.filter(({ room }) => room.use === 'core' || plan.doors.some((d) => d.outer !== null && d.a === room.id)).flatMap(({ count }) => count.slice(0, 1).map(([region]) => region)));
  // An open stair has no room of its own: one steps off it into whatever is there.
  for (const c of coresOn(frame, plan.floor)) if (c.open) {
    const [x, z] = at(c, -0.7, 0);
    const region = chart.regionAt(Math.floor((z - map.originZ) / map.cell) * map.width + Math.floor((x - map.originX) / map.cell), 0);
    if (region >= 0) from.add(region);
  }
  return parts.flatMap(({ room, count }) => count.flatMap(([region, size]) => (size > over && !from.has(region) ? [`${size.toFixed(0)} of ${room.area.toFixed(0)} m² of ${room.use} ${room.id}`] : [])));
}

/** What came of walking many floors. */
export interface Walked {
  floors: number;
  fell: number;
  wrong: string[];
  /** Milliseconds of planning them, and the longest one. */
  time: number;
  worst: number;
  where: string;
  /** Square metres of each home, and what rooms homes have. */
  sizes: number[];
  kinds: Map<string, number>;
}
export const noFloors = (): Walked => ({ floors: 0, fell: 0, wrong: [], time: 0, worst: 0, where: '', sizes: [], kinds: new Map() });

/** Walks one more floor of building `i`, which took so many milliseconds to plan. Gives back its rooms with an end shut off. */
export function addWalked(out: Walked, plan: FloorPlan, frame: Frame, i: number, took: number): number[] {
  const { floor, area } = frame.storeys.find((s) => s.floor === plan.floor) as Frame['storeys'][number];
  out.floors++;
  out.time += took;
  if (took > out.worst) [out.worst, out.where] = [took, `${frame.kind} ${i}, floor ${floor}, ${Math.round(area)} m²`];
  // A rule of its own that gave way to the first one fell back as well.
  if (plan.fellBack || (frame.rule !== 'bare' && plan.rule === 'bare')) out.fell++;
  if (plan.rule !== 'bare' && floor > 0) for (const home of homesOf(plan, frame)) {
    out.sizes.push(home.rooms.reduce((n, r) => n + (plan.rooms[r]?.area ?? 0), 0));
    const kind = home.rooms.map((r) => plan.rooms[r]?.use ?? '').filter((u) => !['entry', 'closet', 'landing', 'utility'].includes(u)).sort().join('+');
    out.kinds.set(kind, (out.kinds.get(kind) ?? 0) + 1);
  }
  const reach = reaches(plan, frame);
  const off = planFlaws(plan, frame, reach).filter((f) => !/opens nowhere/.test(f) || frame.shut.length === 0);
  if (off.length > 0) out.wrong.push(`${i}/${floor}: ${off.slice(0, 2).join('; ')}`);
  return reach.halves;
}

export function sayWalked(title: string, { floors, fell, time, worst, where, sizes, kinds }: Walked): void {
  console.log(`${title}: ${floors} floors, ${fell} fell back, mean ${(time / Math.max(1, floors)).toFixed(1)} ms, worst ${worst.toFixed(0)} ms (${where})`);
  if (sizes.length === 0) return;
  const sorted = sizes.toSorted((a, b) => a - b);
  const at = (share: number): string => (sorted[Math.floor((sorted.length - 1) * share)] as number).toFixed(0);
  const most = [...kinds].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${n} ${k}`);
  console.log(`${title}: ${sorted.length} homes of ${at(0)} to ${at(1)} m², half under ${at(0.5)}; ${kinds.size} kinds: ${most.join(', ')}`);
}

/** Floors of these are not stored in. Below ground everybody keeps things. */
const NOT_STORED: ReadonlySet<string> = new Set(['clinic', 'offices', 'school', 'hotel', 'mall']);
/** Stores without windows that are too large, and stores behind stores. */
export function storeFlaws(plan: FloorPlan, frame: Frame): string[] {
  if (!NOT_STORED.has(plan.rule) || plan.floor < 0) return [];
  const glass = new Set(windowsOf(frame, plan).map((g) => g.room));
  const isStore = (id: number): boolean => ['stock', 'store'].includes(plan.rooms[id]?.use ?? '');
  const out: string[] = [];
  for (const r of plan.rooms) {
    if (!isStore(r.id)) continue;
    if (r.area > 40 && !glass.has(r.id)) out.push(`store ${r.id} has ${r.area.toFixed(0)} m² and no window`);
    const beside = plan.doors.flatMap((d) => (d.a === r.id ? [d.b] : d.b === r.id ? [d.a] : []));
    if (beside.length > 0 && beside.every(isStore)) out.push(`store ${r.id} lies behind a store`);
  }
  return out;
}
