import type { Story } from '../../content/outbreak.ts';
import { createRng } from '../../core/rng.ts';
import type { Frame } from '../building/frame.ts';
import type { FloorPlan } from '../building/plan.ts';
import type { Stories } from '../building/shutting.ts';
import { floorNameOf, floorsOf } from './gather.ts';
import type { KnownHomes } from './homes.ts';
import { personsOn } from './persons.ts';
import type { Spread } from './spread.ts';

/** From these shares of its people on a building is a place where many died, or one that they ran from; and how few people make no story. */
const [MANY, RAN, FEW] = [0.24, 0.35, 6];

/**
 * What it did to a building, worked out from what became of its people. Doors that stand open and what lies about
 * follow from it. A building where people live has a story for each home (`homeStory`).
 */
export function storyOf(spread: Spread, building: number): Story {
  const lot = spread.census.lots[building];
  if (!lot || spread.minute <= spread.began) return 'none';
  const people = lot.grown + lot.children;
  const [turned, bitten, died, left] = [spread.turned, spread.bitten, spread.died, spread.left].map((list) => list[building] as number) as [number, number, number, number];
  if (people < FEW) return turned > 0 ? 'turned' : left + died > 0 ? 'hurry' : 'none';
  if ((turned + bitten + died) / people >= MANY) return 'died';
  if (turned > 0) return 'turned';
  return left / people >= RAN ? (died + bitten > 0 ? 'hurry' : 'early') : 'none';
}

/** What happened in one home. `turned` says whether somebody who turned is in it: that is the crowd's to know (`personsOn`). */
export function homeStory(spread: Spread, building: number, floor: number, home: number, turned: boolean): Story {
  if (turned) return 'turned';
  const lot = spread.census.lots[building];
  if (!lot || spread.minute <= spread.began) return 'none';
  const live = Math.max(1, lot.live.grown);
  const luck = createRng(spread.seed).fork('home story', spread.place.buildings[building]?.id ?? '', floor, home).next();
  // Those that left since, some of them with the kettle on; those still behind their door; and whoever was out and never came home.
  const [hurry, shut] = [Math.min(0.4, ((spread.left[building] as number) / live) * 0.34), ((spread.living[building] as number) / live) * 0.9];
  return luck < hurry ? 'hurry' : luck > 1 - shut ? 'shut' : 'early';
}

/**
 * What happened to a building and in each home of one of its floors, as things stand now: a home that was asked for
 * once keeps its answer. Those of `homes` are as they were when the person came into them.
 */
export function storiesOf(spread: Spread, plan: FloorPlan, frame: Frame, homes?: KnownHomes): Stories {
  const { building, floor } = plan;
  const count = floorsOf(spread, building, spread.turned[building] as number).get(floor) ?? 0;
  const turned = new Set(count === 0 ? [] : personsOn(plan, frame, spread.seed, count).map((p) => p.home));
  const told = new Map<number, Story>();
  const home = (id: number): Story => {
    const story = told.get(id) ?? homeStory(spread, building, floor, id, turned.has(id));
    told.set(id, story);
    return story;
  };
  const stories: Stories = { building: storyOf(spread, building), home };
  return homes?.tell(floorNameOf(frame.id, floor), stories) ?? stories;
}
