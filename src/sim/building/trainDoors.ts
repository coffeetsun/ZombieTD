import type { Story } from '../../content/outbreak.ts';
import { doorsOfTrain, type Train } from '../city/trains.ts';
import type { HungDoor } from './shutting.ts';

/** Where people ran from a station the trains that had come in stood with their doors open, and there they stand. */
const FLED: ReadonlySet<Story> = new Set<Story>(['hurry', 'turned', 'died']);

/** The doors of a train toward its platform, as doors that can be shut: named for good, for the save, and with a place in no plan. */
export const hungOn = (t: Train, story: Story): HungDoor[] =>
  doorsOfTrain(t).map((d, i): HungDoor => ({ name: d.name, door: -1 - i, outer: null, kind: 'carriage', x: d.x, z: d.z, nx: d.nx, nz: d.nz, width: d.width, found: FLED.has(story) }));
