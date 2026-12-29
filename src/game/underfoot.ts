import type { SoundId } from '../content/sounds.ts';
import { UNDERFOOT } from '../content/sounds.ts';
import type { InsideFloor } from '../content/surfaces.ts';
import { type Box, BoxGrid } from '../core/grid.ts';
import { contains, distanceToStretch } from '../core/poly.ts';
import { isEscalator, isStraight } from '../sim/building/cores.ts';
import { looksOf } from '../sim/building/household.ts';
import { roomIn } from '../sim/building/roomLight.ts';
import { isOnPlatform } from '../sim/city/boarding.ts';
import type { Spot } from '../sim/city/levels.ts';
import { indexAt, type WalkMap } from '../sim/city/walk.ts';
import type { PlaceFile } from '../sim/place/shape.ts';
import type { Insides, LiveFloor } from './insides.ts';

/** What the walk map asks for a metre of anything but a road. */
const NO_ROAD = 10;

export interface UnderfootOf {
  place: PlaceFile;
  map: WalkMap;
  insides: Insides;
  seed: number;
  /** Whether broken glass lies there. */
  glass?(at: Spot): boolean;
  /** Whether a spot on the upper level out of doors is in a train. */
  inTrain?(at: { x: number; z: number }): boolean;
}

/** What a step sounds like, by what is drawn under the foot. Asked once a step, not once a frame. */
export function createUnderfoot({ place, map, insides, seed, glass, inTrain }: UnderfootOf): (at: Spot) => SoundId {
  // In the order in which they are painted: a path lies over the lawn, and so do slabs.
  const lawns = place.ground.filter((g) => g.cls === 'green' || g.cls === 'field' || g.cls === 'wood');
  const slabs = place.ground.filter((g) => g.cls === 'paved');
  const paths = place.streets.filter((s) => s.level === 'ground' && (s.cls === 'footpath' || s.cls === 'steps'));
  const boxOf = (pts: readonly number[], more = 0): Box => {
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pts.length; i += 2) [x0, z0, x1, z1] = [Math.min(x0, pts[i] as number), Math.min(z0, pts[i + 1] as number), Math.max(x1, pts[i] as number), Math.max(z1, pts[i + 1] as number)];
    return [x0 - more, z0 - more, x1 + more, z1 + more];
  };
  const [lawnsBy, slabsBy] = [lawns, slabs].map((list) => new BoxGrid(list.map((g) => boxOf(g.rings[0] ?? [])))) as [BoxGrid, BoxGrid];
  const pathsBy = new BoxGrid(paths.map((s) => boxOf(s.pts, s.width / 2)));
  const isOnPath = (n: number, x: number, z: number): boolean => {
    const { pts, width } = paths[n] as (typeof paths)[number];
    for (let i = 0; i + 3 < pts.length; i += 2) if (distanceToStretch(x, z, pts[i] as number, pts[i + 1] as number, pts[i + 2] as number, pts[i + 3] as number) <= width / 2) return true;
    return false;
  };
  /** What the rooms of a floor wear, as the walls and floors that are drawn. */
  const worn = new WeakMap<LiveFloor, readonly InsideFloor[]>();
  const floorsOf = (live: LiveFloor): readonly InsideFloor[] => {
    let known = worn.get(live);
    if (!known) worn.set(live, (known = looksOf(live.mesh.plan, live.frame, seed, live.frame.kind).map((l) => l.floor)));
    return known;
  };

  return (at) => {
    const { x, z, inside } = at;
    if (glass?.(at)) return 'step-glass';
    if (at.air) return 'step-pavement';
    if (inside) {
      const frame = insides.house(inside.building)?.frame;
      if (inside.stair) {
        const core = frame?.cores.find((c) => c.id === inside.stair?.core);
        if (core && (isEscalator(core) || isStraight(core))) return 'step-metal';
        return frame?.kind === 'house' ? 'step-wood' : 'step-pavement';
      }
      const live = insides.floors().find((f) => f.building === inside.building && f.floor === inside.floor);
      const room = live?.rooms ? roomIn(live.rooms, x, z) : null;
      const floor = live && room !== null ? floorsOf(live)[room] : undefined;
      return floor ? UNDERFOOT[floor] : 'step-tile';
    }
    if (at.level === 1) return inTrain?.(at) ? 'step-wood' : isOnPlatform(place, x, z) ? 'step-platform' : 'step-pavement';
    if ((map.cost[indexAt(map, x, z)] ?? NO_ROAD) > NO_ROAD) return 'step-road';
    const here: Box = [x, z, x, z];
    if (pathsBy.within(here).some((n) => isOnPath(n, x, z)) || slabsBy.within(here).some((n) => contains(slabs[n]?.rings ?? [], x, z))) return 'step-pavement';
    return lawnsBy.within(here).some((n) => contains(lawns[n]?.rings ?? [], x, z)) ? 'step-grass' : 'step-pavement';
  };
}
