import { CAR_BODIES } from '../src/content/props.ts';
import { chartOf } from '../src/sim/city/chart.ts';
import { isRoad } from '../src/sim/city/junctions.ts';
import { indexAt, isFree, type WalkMap } from '../src/sim/city/walk.ts';
import { cityOf } from '../tests/helpers/city.ts';
import { type Landmark, RECORDED } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';

/**
 * How many vehicles stand in each landmark and where, and how many of its streets can be driven from one end to the other
 * with the cars that stand in them: `node scripts/vehicles.ts [landmarks]`. A street can be driven when a car as wide as
 * the widest gets through all of it, moving to its side by no more than half as far as it goes on.
 */
const names = process.argv[2] ? RECORDED.filter((l) => (process.argv[2] as string).split(',').includes(l)) : RECORDED;
/** Metres: half of the widest car with a hand's width, and how far apart the looks at a street are. */
const [HALF, STEP, ASIDE] = [0.95, 1, 0.5];

/** Whether something so wide gets along a road, and how far it gets from its beginning. */
export function driven(map: WalkMap, pts: readonly number[], width: number): boolean {
  const most = Math.max(0, Math.floor((width / 2 - HALF) / 0.25));
  let open: boolean[] | null = null;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const [ax, az, bx, bz] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]] as [number, number, number, number];
    const long = Math.hypot(bx - ax, bz - az);
    if (long < 1e-6) continue;
    const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
    for (let at = 0; at < long; at += STEP) {
      const before = open as boolean[] | null;
      const now: boolean[] = Array.from({ length: most * 2 + 1 }, (_, k) => {
        const off = (k - most) * 0.25;
        return isFree(map, ax + dx * at - dz * off, az + dz * at + dx * off, HALF);
      });
      const reach = Math.round((ASIDE * STEP) / 0.25);
      open = now.map((free, k) => free && (before === null || before.slice(Math.max(0, k - reach), k + reach + 1).some(Boolean)));
      if (!open.some(Boolean)) return false;
    }
  }
  return true;
}

const cell = (n: number, of: number): string => `${n} (${of === 0 ? 0 : Math.round((100 * n) / of)}%)`;
const rows: string[] = [];
for (const name of names) {
  const place = placeOf(name as Landmark);
  const { props, map, cars } = cityOf(name as Landmark);
  const [parked, bicycles] = [props.filter((p) => p.kind === 'car' || p.kind === 'taxi'), props.filter((p) => p.kind === 'bicycle')];
  const where = (kind: string): number => parked.filter((p) => cars.bays.some((b) => b.kind === kind && Math.hypot(b.x - p.x, b.z - p.z) < 1)).length;
  const vans = parked.filter((p) => p.kind === 'car' && CAR_BODIES[p.variant % CAR_BODIES.length]?.name === 'van').length;
  const roads = place.streets.filter((s) => isRoad(s) && s.pts.length >= 4);
  const free = roads.filter((s) => driven(map, s.pts, s.width));
  const long = (list: typeof roads): number => list.reduce((sum, { pts }) => sum + pts.reduce((a, _, i) => (i >= 2 && i % 2 === 0 ? a + Math.hypot((pts[i] as number) - (pts[i - 2] as number), (pts[i + 1] as number) - (pts[i - 1] as number)) : a), 0), 0);
  // How many of the parked cars have room to get out: free ground for a car right before, behind or beside them.
  const chart = chartOf(map);
  const out = parked.filter((p) => [[4.4, 0], [-4.4, 0], [3, 2.4], [3, -2.4]].some(([u, v]) => {
    const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
    const [x, z] = [p.x + c * (u as number) - s * (v as number), p.z + s * (u as number) + c * (v as number)];
    return isFree(map, x, z, HALF) && chart.regionAt(indexAt(map, x, z), 0) === chart.largest;
  })).length;
  rows.push(`| ${name} | ${parked.length} | ${where('lot')} | ${where('kerb') + where('load')} | ${where('drive')} | ${parked.filter((p) => p.kind === 'taxi').length} | ${vans} | ${bicycles.length} | ${cell(out, parked.length)} | ${roads.length} | ${cell(free.length, roads.length)} | ${cell(Math.round(long(free)), Math.round(long(roads)))} |`);
}
console.log('| Landmark | Cars | in car parks | at kerbs | on drives | taxis | vans | Bicycles | cars with room to leave | Roads | driven end to end | metres of them |');
console.log(`|${'---|'.repeat(12)}`);
console.log(rows.join('\n'));
