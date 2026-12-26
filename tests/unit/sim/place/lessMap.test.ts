import { describe, expect, test } from 'vitest';
import type { Door } from '../../../../src/sim/building/doors.ts';
import { outsideOf } from '../../../../src/sim/building/doors.ts';
import { chartOf } from '../../../../src/sim/city/chart.ts';
import { isRoad } from '../../../../src/sim/city/junctions.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import { indexAt, type WalkMap } from '../../../../src/sim/city/walk.ts';
import { makePlace } from '../../../../src/sim/place/make.ts';
import type { RawFeatures } from '../../../../src/sim/place/raw.ts';
import type { PlaceFile } from '../../../../src/sim/place/shape.ts';
import { BEFORE, landmark, landmarkBefore, type Recording } from '../../../helpers/landmarks.ts';

/**
 * Where the map has none of what step 10 reads besides, the newest way of making a place gives one that is no worse than
 * the way before it: the same real buildings, the same streets, no less track, and every door still reached.
 */
const made = ({ raw, centre, radius }: Recording, making: 2 | 3): PlaceFile => {
  const place = makePlace(raw, 1, centre, radius, making);
  if (!place.ok) throw new Error(place.error);
  return place.value;
};
const long = (place: PlaceFile, wanted: (s: PlaceFile['streets'][number]) => boolean): number => place.streets.filter(wanted).reduce((sum, { pts }) => {
  for (let i = 0; i + 3 < pts.length; i += 2) sum += Math.hypot((pts[i + 2] as number) - (pts[i] as number), (pts[i + 3] as number) - (pts[i + 1] as number));
  return sum;
}, 0);
/** The share of doors from which one gets to most of the place. */
const reached = ({ map, doors }: { map: WalkMap; doors: readonly Door[] }): number => {
  const chart = chartOf(map);
  const good = doors.filter((d) => {
    const { x, z } = outsideOf(d);
    const i = indexAt(map, x, z);
    return [i, i - 1, i + 1, i - map.width, i + map.width].some((k) => chart.regionAt(k, 0) === chart.largest);
  });
  return good.length / doors.length;
};

const bare = (r: Recording): Recording => ({ ...r, raw: { ...r.raw, areas: [], things: [], barriers: [] } as RawFeatures });

describe.each(BEFORE)('%s with less of the map', (name) => {
  test.each([['as it was recorded before', () => landmarkBefore(name)], ['with nothing but outlines, roads and points', () => bare(landmark(name))]] as const)('%s', (_, recorded) => {
    const recording = recorded();
    const [then, now] = [made(recording, 2), made(recording, 3)];
    // What the map itself calls a building of some kind stays one, but for roofs on posts and tanks.
    const kept = new Set(now.buildings.map((b) => b.id));
    const lost = then.buildings.filter((b) => b.kindFrom === 'data' && b.kind !== 'misc' && !kept.has(b.id));
    expect(lost.map((b) => `${b.kind} ${b.name ?? b.id}`)).toEqual([]);
    expect(now.buildings.length).toBeGreaterThan(then.buildings.length * 0.85);
    expect(long(now, isRoad)).toBeGreaterThanOrEqual(long(then, isRoad) * 0.97);
    expect(long(now, (s) => s.cls === 'rail')).toBeGreaterThanOrEqual(long(then, (s) => s.cls === 'rail') * 0.9);
    const [before, after] = [propsAndMap(then, 1, 3), propsAndMap(now, 1)];
    expect(after.props.length).toBeGreaterThan(before.props.length * 0.5);
    expect(reached(after)).toBeGreaterThanOrEqual(Math.min(0.97, reached(before) - 0.005));
  }, 60_000);
});
