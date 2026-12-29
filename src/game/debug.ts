import type { Condition } from '../sim/vehicle/found.ts';
import type { NoiseKind } from '../content/zombies.ts';
import type { Orbit } from '../render/orbit.ts';
import type { State } from '../sim/zombie/body.ts';
import type { Spot } from '../sim/city/levels.ts';
import type { Path } from '../sim/city/path.ts';
import type { PlayingSound } from '../render/sound/index.ts';
import type { Stage } from '../render/stage.ts';
import type { Body } from '../sim/body/body.ts';
import type { Look } from '../sim/person/look.ts';
import type { Carry } from '../sim/things/carry.ts';
import type { Pile } from '../sim/things/stuff.ts';
import type { Place, WoundKind } from '../content/wounds.ts';
import type { Wound } from '../sim/body/wounds.ts';
import type { Skills } from '../sim/fight/blow.ts';
import type { Treating } from '../sim/things/treat.ts';

export interface Debug {
  stats(): ReturnType<Stage['stats']>;
  orbit(): Orbit;
  setOrbit(orbit: Orbit): void;
  /** Where the person is. Null outside a game with a place. */
  person(): Spot | null;
  /** Which drawing of the person is on the screen: the way they face as the camera sees it, and whether it is turned over. */
  view(): { row: string; flip: boolean } | null;
  /** Sends the person there, as a tap on the area map does; with 1, onto the deck of a bridge. */
  walkTo(x: number, z: number, level?: 0 | 1, run?: boolean): void;
  /** Puts the person into a building at once: its place in the list, or its id. False when there is no such floor. */
  enter(building: number | string, floor: number, near?: { x: number; z: number }): boolean;
  /** Sends them there by the way they would take: through a door, up the stairs. */
  walkInto(building: number | string, floor: number, x: number, z: number): void;
  /** A tap on the screen: from -1 to 1 across it, and from the bottom up. */
  tap(right: number, up: number, double?: boolean): void;
  /** Where on the screen a spot is, as `tap` takes it. */
  seenAt(x: number, y: number, z: number): [right: number, up: number];
  /** Rides the lift they stand in. Walk into one first. */
  ride(floor: number): void;
  /** The middle of the first lift of the building they are in, or null. */
  liftSpot(): { x: number; z: number } | null;
  /** Which floor is looked at, or null outside. */
  floor(): number | null;
  /** The building they are in, which floors of it are there, and its doors, lifts and rooms: null outside. */
  inside(): { building: number; floors: number[]; drawn: number } | null;
  /** The doors of the floor they are on that can be shut, and how each stands; outside, those of the ground floors that are there. */
  doors(): { name: string; kind: string; x: number; z: number; open: boolean; broken: boolean; lock: string | null; locked: boolean }[];
  /** Shuts or opens the door they stand beside, as its button does. */
  turnDoor(): void;
  /** What is locked before them, with what kind of lock, and what can be done about it; and doing it. */
  lock(): { lock: string | null; offers: { how: string; with: string | null; seconds: number; chance?: number }[] };
  atLock(how: string): void;
  /** What of climbing is near, what the menu is about and offers, what they are on and how high, and what is set. */
  climb(): { near: string | null; before: string | null; offers: { how: string; what?: string; no?: string }[]; on: { kind: string; gone: number } | null; height: number; rigs: { kind: string; foot: readonly number[]; top: readonly number[] }[] } | null;
  /** The button of it, and one line of its menu, until it is done. */
  climbUse(): void;
  climbDoes(how: string, what?: 'ladder' | 'rope'): void;
  /** The panes of the floor they are on, or of the ground floors around, the nearest first; and how one stands from now on. */
  panes(): { name: string; x: number; z: number; sill: number; room: number; opens: boolean; barred: boolean; open: boolean; broken: boolean; locked: boolean }[];
  /** Goes to a pane and opens its menu there, as a tap on it does. False when there is none of that name. */
  goPane(name: string): boolean;
  setPane(name: string, to: 'open' | 'broken' | 'padded' | 'shut' | 'latched'): void;
  /** Locks the door beside them, by its bolt or its key. */
  lockDoor(): void;
  /** Unlocks every door that is there, or with a name only that one: for walking through a place. `locked` locks it instead. */
  unlock(name?: string, locked?: boolean): void;
  /** Beats in the panes of glass among those doors that are so near, in metres. */
  breakPanes(within?: number): void;
  /** The outbreak: the minutes from the first midnight at which it begins and that it is now, how many have turned in the whole place, who of them is near by what they are about, and who is drawn. Null where there is none. */
  outbreak(): { begins: number; now: number; turned: number; near: Partial<Record<State, number>>; reaching: number; /** Metres that the person is heard. */ loud: number; drawn: number; figures: number } | null;
  /** Everybody of the turned who is near: where, on which floor (null outside), and what they are about. */
  bodies(): { x: number; z: number; floor: number | null; building: number | null; state: State }[];
  /** Begins it at another minute, as if it had always been so. */
  beginAt(minute: number): void;
  /** Makes a noise at a spot, as if the person had made it there. */
  noiseAt(kind: NoiseKind, x: number, z: number): void;
  crouch(on: boolean): void;
  /** What is left of their way, or null. */
  path(): Path | null;
  /** What they carry, what stands open before them, and how many piles lie on the floor they are on. Null outside a game with a place. */
  things(): { carry: Carry; look: Look; open: string | null; piles: readonly Pile[]; search: number | null } | null;
  /** Goes to the nearest thing that can be searched, as the key E does. */
  reach(): void;
  /** Puts things down where they stand, out of nowhere: for looking. */
  lay(id: string, n: number, at?: { x: number; z: number }): void;
  /** Gives them something, out of nowhere. */
  give(id: string, n: number): void;
  /** Where the pieces of a kind on the floor they are on stand, and how high they are: for tapping them. */
  pieces(name: string): { x: number; y: number; z: number; room: number }[];
  /** What can be searched on the floor they are on, and where each stands. */
  holders(): { piece: string; x: number; z: number }[];
  /** Goes to the piece that stands there and looks into it. False when nobody can get to it. */
  look(x: number, z: number): boolean;
  /** Takes everything of these kinds out of what stands open, as much as there is room for. How many went, and how many stayed. */
  take(goods: readonly string[]): { taken: number; left: number };
  /** Puts everything they carry down before them, but not what they wear. How many things that is. */
  unload(): number;
  /** The days: the body, the minute from the first midnight, power and taps, and what they are at. Null outside a game with a place. */
  days(): { body: Body; minute: number; power: boolean; tap: string; rate: number; paused: boolean; sleeping: boolean; posture: string | null; using: string | null; doing: string | null; torch: boolean; closed: boolean | null } | null;
  setBody(change: Partial<Body>): void;
  /** Falls asleep where they lie, and hurries time so many times. */
  sleep(nap?: boolean): void;
  hurry(rate: number): void;
  /** Eats or drinks one helping of what they carry, or with nothing named drinks from what they stand at. False when that cannot be. */
  eat(id?: string): boolean;
  /** The fight: whom they fight (how far off, and how much harm that one still takes), what they are doing, how many hold them, how many lie there for good, and what is in their hand. Null outside a game with a place. */
  fight(): { target: { far: number; left: number; act: string | null } | null; doing: string | null; held: number; dead: number; hand: string | null; q: number | null; /** Of the gun in their hand. */ rounds: { in: number; holds: number; more: number } | null; skills: Skills; wounds: readonly Wound[] } | null;
  /** Puts so many of the turned before the person, so many metres off, who have seen them. */
  foes(count: number, far?: number): void;
  /** What they ride, stand before or push, how it is, what can be done, and what stands near. */
  vehicles(): { aboard: string | null; before: string | null; pushes: string | null; runs: boolean; speed: number; high: number; state: Condition | null; offers: string[]; near: { id: string; kind: string; x: number; z: number; turn: number }[]; all: number } | null;
  /** Goes to the nearest vehicle of a kind, or to that of a name. */
  goTo(kind: string): string | null;
  /** Does one of `offers`. */
  atVehicle(key: string): void;
  setVehicle(id: string, change: Partial<Condition>): void;
  /** Puts one where they stand, looking so many radians round, with them in it. */
  boardHere(kind: string, turn?: number, runs?: boolean): string | null;
  /** So many seconds of driving at once: the wheel from -1 to 1, and the pedals. The last of them is drawn, or none, for whoever drives a long way in small pieces. */
  drive(wheel: number, pedal: number, seconds: number, paints?: boolean): void;
  /** The train that goes, and what can be done in the cab they are in. With `true` they are put into the nearest cab and start it. */
  train(starts?: boolean): { moving: { id: string; speed: number; way: number; left: number } | null; lines: string[]; offers: string[]; kept: Record<string, number> } | null;
  /** The same as it is played, a frame after the other: milliseconds of script that they took, the mean, all but one in a hundred, and the worst. */
  driveOn(wheel: number, pedal: number, seconds: number): { mean: number; late: number; worst: number; speed: number };
  /** Goes at the nearest of them, or with `false` lets go of it. */
  attack(on?: boolean): void;
  /** Takes something in their hand to fight with, out of nowhere; without a name puts it away. */
  hold(id?: string): void;
  /** Puts so many rounds into the gun in their hand, out of nowhere; and loads it with those that they carry. */
  rounds(n: number): void;
  load(): void;
  /** Puts these clothes on, out of nowhere. */
  wear(...ids: string[]): void;
  /** Gives them a wound, and treats one with what they have. */
  wound(kind: WoundKind, place: Place, deep?: number): void;
  treat(nth: number, does: Treating): void;
  /** Fights on at once, for so many seconds at most, until nobody is left to fight or somebody is dead. */
  fightOut(seconds: number): void;
  /** So many hours later at once. */
  later(hours: number): void;
  /** Goes to the nearest thing on the floor that can be used that way, and uses it. False when there is none. */
  use(does: 'sleep' | 'sit' | 'water' | 'cook'): boolean;
  /** Plays so many seconds at once with nobody steering, and draws the last of them. */
  play(seconds: number): void;
  /** The same as it is played: insides are made a little in each frame, and whoever waits for them stands. How long the frames took to work out, in milliseconds, with nothing painted, and for how many seconds they stood though they had somewhere to go. */
  walkOn(seconds: number): { mean: number; worst: number; stood: number };
  /** Draws so many frames of play at once. The mean milliseconds of script in one, without the painting. */
  measure(frames: number): number;
  /** Sounds currently playing (voices and active ambient beds). */
  sounds(): PlayingSound[];
  /** Mutes or unmutes the sound engine without changing the save. */
  mute(on: boolean): void;
}

declare global {
  interface Window {
    /** Only there with `?debug=1`, for tests and for looking around by hand. */
    __debug?: Debug;
  }
}

export function installDebug(search: string, debug: Debug): void {
  if (new URLSearchParams(search).get('debug') === '1') window.__debug = debug;
}
