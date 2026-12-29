import { type HoldKind, holdOf } from '../content/holds.ts';
import { HEAR_FAR, type SoundId, SOUNDS } from '../content/sounds.ts';
import type { ThingId } from '../content/things.ts';
import type { WeaponSkill } from '../content/weapons.ts';
import type { NoiseKind } from '../content/zombies.ts';
import { cellFor, crouchedCell, RUNNING } from '../render/person.ts';
import type { Listener, SoundEngine } from '../render/sound/index.ts';
import { isEscalator, serves } from '../sim/building/cores.ts';
import { roomIn } from '../sim/building/roomLight.ts';
import type { HungDoor } from '../sim/building/shutting.ts';
import type { Spot } from '../sim/city/levels.ts';
import type { Told } from '../sim/fight/fight.ts';
import type { Body } from '../sim/zombie/body.ts';
import type { Happening } from '../sim/zombie/crowd.ts';
import { createUnderfoot, type UnderfootOf } from './underfoot.ts';

/**
 * Game-layer sound driver: turns player movement, doors, lifts, crowd, fights, hands, body,
 * and world state into queued requests and bed levels for `SoundEngine`.
 * Zero per-frame allocations at rest.
 */

/** Seconds between two looks at what hums on the floor. */
const LOOKS_EVERY = 0.45;
const HAND_REPEAT = 0.85;
/** Metres from which dragging feet are heard. */
const DRAGS = SOUNDS['turned-step'].far;
/** The drawings on which a foot comes down, of six in a stride and of four when they crouch. */
const FALLS = [1, 4] as const;
const CREPT = [2, 4] as const;

/** Deterministic small hash for a body id string. */
function bodyHash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic pitch multiplier per body id so turned voices vary naturally. */
function bodyPitch(id: string): number {
  return 0.84 + ((bodyHash(id) % 1000) / 1000) * 0.32;
}

/** Whether the door that was struck has a pane. Bars are seen through too, but ring like a door. */
const glazed = ({ holds }: Happening): boolean => holds !== undefined && holds !== 'bars' && holdOf(holds).glass === true;

/** Maps a door's kind and direction (open/shut) to a synthesized door sound. */
export function doorSound(kind: HoldKind, open: boolean): SoundId {
  if (kind === 'slide') return 'door-slide';
  if (kind === 'carriage') return 'door-carriage';
  if (kind === 'shutter') return 'door-shutter';
  if (kind === 'steel' || kind === 'bars') return open ? 'door-metal-open' : 'door-metal-shut';
  if (kind === 'inner-glass' || kind === 'shop') return open ? 'door-glass-open' : 'door-glass-shut';
  return open ? 'door-wood-open' : 'door-wood-shut';
}

/** What a gun sounds like: a revolver as a pistol. */
export const shotSound = (id: ThingId): SoundId => (id === 'shotgun' ? 'shot-shotgun' : id === 'hunting-rifle' ? 'shot-rifle' : 'shot-pistol');

/** Maps a `Living.doing().what` action to its quiet close hand sound. */
export function doingSound(what: string): SoundId | null {
  if (what === 'eat' || what === 'pill') return 'hand-eat';
  if (what === 'drink') return 'hand-drink';
  if (what === 'fill' || what === 'pour' || what === 'siphon') return 'hand-pour';
  if (what === 'wire') return 'switch-click';
  if (what === 'pump') return 'hand-stove';
  if (what === 'battery') return 'hand-rummage';
  if (what === 'cook' || what === 'boil') return 'hand-stove';
  if (what === 'clean' || what === 'bind' || what === 'sew' || what === 'splint') return 'hand-bandage';
  if (what === 'pick') return 'lock-pick';
  return null;
}

export interface WorldSoundState {
  spot: Spot;
  speed: number;
  crouched: boolean;
  yaw: number;
  /** Time stands still: a pause, or they are dead. Nothing hums then. */
  still: boolean;
  seated: boolean;
  riding: boolean;
  bodies?: readonly Body[] | undefined;
  doing?: string | null | undefined;
  stamina?: number | undefined;
  winded?: boolean | undefined;
  health?: number | undefined;
  held?: boolean | undefined;
  asleep?: boolean | undefined;
  rain?: number | undefined;
  indoors?: boolean | undefined;
  power?: boolean | undefined;
  glow?: number | undefined;
  tapRunning?: boolean | undefined;
  /** The engine of what they ride, from 0 for one that stands still with it on to 1 at full pace, and how deep it sounds; and its wheels. Left out while nothing goes. */
  motor?: { pace: number; hz: number; gain: number } | null | undefined;
  wheels?: { gain: number; hz: number } | null | undefined;
}

export interface WorldSound {
  /** Updates listener, footsteps, nearby turned cadence, hands, body and world beds, and flushes queued sounds. */
  step(dt: number, state: WorldSoundState): void;
  /** Called when a door is opened or pushed shut. */
  onDoor(door: HungDoor, open: boolean, at: Spot): void;
  /** Called when a lift ride starts or arrives. */
  onLift(what: 'start' | 'arrive', at: Spot): void;
  /** Called with `outbreak.happened()` after each normal-speed step. */
  onHappened(list: readonly Happening[], playerSpot: Spot): void;
  /** Called with each `Fight` `Told` event. */
  onFight(one: Told, weaponSkill: WeaponSkill, weaponLoud: NoiseKind): void;
  /** Something of their own, close by: rummaging, a switch, a fall. */
  onHand(id: SoundId, pitch?: number, gain?: number): void;
}

/** Of one of the turned: when they are heard next, and their voice. */
interface Voice {
  groan: number;
  step: number;
  pitch: number;
}

export interface WorldSoundOf extends UnderfootOf {
  audio: SoundEngine | undefined;
}

export function createWorldSound({ audio, ...ground }: WorldSoundOf): WorldSound {
  const { insides, inTrain } = ground;
  const underfoot = createUnderfoot(ground);
  /** Seconds since they set out, as the drawing counts them, so that a step is heard when the foot comes down. */
  let walked = 0;
  let crowdClock = 0;
  let nextEnvScan = 0;
  let cachedFridge = 0;
  let cachedEscalator = 0;
  let lastCell = -1;
  let stepToggle = false;
  let lastDoing: string | null = null;
  let handTimer = 0;
  const timers = new WeakMap<Body, Voice>();

  /** Reusable listener object to avoid per-frame allocations. */
  const listener: Listener = { x: 0, z: 0, floor: null, building: null, yaw: 0 };

  const roomOf = ({ x, z, inside }: Spot): number | null => {
    if (!inside || inside.stair) return null;
    const rooms = insides.floors().find((f) => f.building === inside.building && f.floor === inside.floor)?.rooms;
    return rooms ? roomIn(rooms, x, z) : null;
  };

  /** Whether a wall is between two spots: that of a room on one floor, or the side of a train. Those between buildings are `separation`'s. */
  const isWalled = (a: Spot, b: Spot): boolean => {
    if (a.inside && b.inside) {
      if (a.inside.building !== b.inside.building || a.inside.floor !== b.inside.floor) return false;
      const [mine, theirs] = [roomOf(a), roomOf(b)];
      return mine !== null && theirs !== null && mine !== theirs;
    }
    if (a.inside || b.inside || !inTrain || (a.level !== 1 && b.level !== 1)) return false;
    return (a.level === 1 && inTrain(a)) !== (b.level === 1 && inTrain(b));
  };

  const queueAt = (id: SoundId, at: Spot, playerSpot: Spot, pitch = 1, gain = 1): void => {
    if (!audio) return;
    audio.queue({
      id,
      x: at.x,
      z: at.z,
      floor: at.inside ? at.inside.floor : null,
      building: at.inside ? at.inside.building : null,
      walled: isWalled(playerSpot, at),
      pitch,
      gain,
    });
  };

  /** Scans nearby fridges and escalators on the current floor (at most every 0.45 s). */
  const scanEnv = (spot: Spot): void => {
    cachedFridge = 0;
    cachedEscalator = 0;
    if (!spot.inside) return;
    const house = insides.house(spot.inside.building);
    if (house) {
      const floor = spot.inside.floor;
      const onCore = spot.inside.stair?.core ?? null;
      for (let i = 0; i < house.frame.cores.length; i++) {
        const c = house.frame.cores[i]!;
        if (!isEscalator(c)) continue;
        if (onCore === c.id) {
          cachedEscalator = 0.16;
          break;
        }
        if (!serves(c, floor)) continue;
        const d = Math.hypot(c.x - spot.x, c.z - spot.z);
        if (d < 14) {
          const t = 1 - d / 14;
          cachedEscalator = Math.max(cachedEscalator, t * t * 0.14);
        }
      }
    }
    const live = insides.floors().find((f) => f.building === spot.inside?.building && f.floor === spot.inside?.floor);
    if (live) {
      for (let i = 0; i < live.things.length; i++) {
        const p = live.things[i]!;
        if (!p.piece.includes('fridge') && !p.piece.includes('freezer') && !p.piece.includes('cooler')) continue;
        const d = Math.hypot(p.x - spot.x, p.z - spot.z);
        if (d < 7) {
          const t = 1 - d / 7;
          cachedFridge = Math.max(cachedFridge, t * 0.055);
        }
      }
    }
  };

  /** One of the turned, each frame: each has their own pace and their own moments, so that a crowd is no march and no choir. */
  const hear = (b: Body, spot: Spot): void => {
    const dx = b.at.x - spot.x;
    const dz = b.at.z - spot.z;
    const far = dx * dx + dz * dz;
    if (far > HEAR_FAR * HEAR_FAR) return;
    let t = timers.get(b);
    if (!t) {
      const luck = (bodyHash(b.who.id) % 1000) / 1000;
      timers.set(b, (t = { groan: crowdClock + 1.5 + luck * 6, step: crowdClock + ((luck * 7) % 1), pitch: bodyPitch(b.who.id) }));
    }
    if (b.act) return;
    const hunting = b.state === 'hunting';
    if (b.speed <= 0.12) {
      // Whoever sets out again does not do so in step with all others.
      if (crowdClock >= t.step) t.step = crowdClock + (t.pitch - 0.84);
    } else if (crowdClock >= t.step) {
      t.step = crowdClock + (hunting ? 0.72 : 1.05) * (2 - t.pitch);
      if (far <= DRAGS * DRAGS) queueAt('turned-step', b.at, spot, t.pitch, hunting ? 1 : 0.7);
    }
    if ((hunting || b.state === 'wandering' || b.state === 'drawn') && crowdClock >= t.groan) {
      const jitter = ((bodyHash(b.who.id) + Math.floor(crowdClock * 10)) % 100) / 100;
      t.groan = crowdClock + (hunting ? 2.8 + jitter * 2.6 : 5.5 + jitter * 6.5);
      queueAt(hunting ? 'turned-hunt' : 'turned-groan', b.at, spot, t.pitch);
    }
  };

  return {
    step(dt, { spot, speed, crouched, yaw, still, seated, riding, bodies, doing = null, stamina = 1, winded = false, health = 1, held = false, asleep = false, rain = 0, indoors = false, power = true, glow = 1, motor = null, wheels = null, tapRunning = false }) {
      if (!audio) return;
      listener.x = spot.x;
      listener.z = spot.z;
      listener.floor = spot.inside ? spot.inside.floor : null;
      listener.building = spot.inside ? spot.inside.building : null;
      listener.yaw = yaw;

      // Quiet close hand sounds while eating, drinking, pouring, cooking, bandaging.
      if (doing !== lastDoing) {
        lastDoing = doing;
        handTimer = 0;
      }
      if (dt > 0 && doing) {
        handTimer -= dt;
        if (handTimer <= 0) {
          const sid = doingSound(doing);
          if (sid) audio.queue({ id: sid });
          handTimer = HAND_REPEAT;
        }
      }

      if (still) {
        audio.silenceBeds();
        return audio.flush(listener);
      }

      // Body beds: out of breath after running; heartbeat when held or badly hurt.
      const breathGain = asleep ? 0 : winded ? 0.22 : stamina < 0.35 ? ((0.35 - stamina) / 0.35) * 0.18 : 0;
      const heartGain = held ? 0.30 : !asleep && health < 0.45 ? ((0.45 - health) / 0.45) * 0.24 : 0;
      audio.setBed('breath', breathGain);
      audio.setBed('heartbeat', heartGain);

      // World ambient beds: rain, wind, power hum & fridges, escalators, running tap.
      if (dt > 0) {
        crowdClock += dt;
        if (crowdClock >= nextEnvScan) {
          nextEnvScan = crowdClock + LOOKS_EVERY;
          scanEnv(spot);
        }
      }
      const rainGain = rain > 0.01 ? rain * (indoors ? 0.07 : 0.16) : 0;
      const rainHz = indoors ? 620 + rain * 220 : 1550 + rain * 900;
      audio.setBed('rain', rainGain, rainHz);

      const windGain = indoors ? (rain > 0.4 ? 0.016 : 0) : 0.042 + rain * 0.055;
      audio.setBed('wind', windGain, 300 + rain * 150);

      const humGain = power && indoors ? (0.032 + cachedFridge) * Math.max(0.15, glow) : 0;
      audio.setBed('hum', humGain);

      const escGain = power && spot.inside ? cachedEscalator * Math.max(0.2, glow) : 0;
      audio.setBed('escalator', escGain);

      audio.setBed('tap', tapRunning ? 0.16 : 0);
      audio.setBed('motor', motor?.gain ?? 0, motor ? motor.hz * (1 + motor.pace * 1.9) : undefined);
      audio.setBed('wheels', wheels?.gain ?? 0, wheels?.hz);

      if (dt > 0 && speed >= 0.05 && !seated && !riding) {
        walked = lastCell < 0 ? 0 : walked + dt;
        const cell = crouched ? crouchedCell(walked, speed) : cellFor(walked, speed);
        if (cell !== lastCell) {
          const nth = crouched ? cell : (cell - 2) % 6;
          const [one, other] = crouched ? CREPT : FALLS;
          lastCell = cell;
          if (nth === one || nth === other) {
            stepToggle = !stepToggle;
            audio.queue({ id: underfoot(spot), gain: crouched ? 0.22 : speed > RUNNING ? 1.2 : 0.85, pitch: stepToggle ? 0.96 : 1.04 });
          }
        }
      } else if (dt > 0) lastCell = -1;

      if (dt > 0 && bodies) for (let i = 0; i < bodies.length; i++) hear(bodies[i] as Body, spot);

      audio.flush(listener);
    },
    onDoor(door, open, at) {
      if (!audio) return;
      audio.queue({
        id: doorSound(door.kind, open),
        x: door.x,
        z: door.z,
        floor: at.inside ? at.inside.floor : null,
        building: at.inside ? at.inside.building : null,
      });
    },
    onLift(what, at) {
      if (!audio) return;
      const floor = at.inside ? at.inside.floor : null;
      const building = at.inside ? at.inside.building : null;
      if (what === 'start') {
        audio.queue({ id: 'lift-door', x: at.x, z: at.z, floor, building });
      } else {
        audio.queue({ id: 'lift-chime', x: at.x, z: at.z, floor, building });
        audio.queue({ id: 'lift-door', x: at.x, z: at.z, floor, building });
      }
    },
    onHappened(list, playerSpot) {
      if (!audio || list.length === 0) return;
      for (let i = 0; i < list.length; i++) {
        const h = list[i]!;
        const pitch = bodyPitch(h.body.who.id);
        if (h.what === 'beat') queueAt(glazed(h) ? 'door-beat-glass' : 'door-beat', h.at, playerSpot, 0.9 + (pitch - 0.84) * 0.5);
        else if (h.what === 'gave') queueAt(glazed(h) ? 'glass-break' : 'door-crash', h.at, playerSpot, 0.95);
        else if (h.what === 'noticed') queueAt('turned-hunt', h.at, playerSpot, pitch);
        else if (h.what === 'groan' || h.what === 'woken' || h.what === 'reach') queueAt('turned-groan', h.at, playerSpot, pitch);
        else if (h.what === 'lurch' || h.what === 'grabbed') queueAt('turned-lurch', h.at, playerSpot, pitch);
        else if (h.what === 'fell' || h.what === 'died') queueAt('body-fall', h.at, playerSpot, 0.9 + (pitch - 0.84) * 0.4);
      }
    },
    onFight(one, weaponSkill, weaponLoud) {
      if (!audio) return;
      // A gun is heard as it goes off, and not as it is raised or as it hits.
      if (one.what === 'fires') return audio.queue({ id: shotSound(one.held.id), pitch: one.held.id === 'revolver' ? 0.86 : 1 });
      if (one.what === 'empty') return audio.queue({ id: 'gun-empty' });
      if ((one.what === 'swings' || one.what === 'lands') && one.how === 'shoot') return;
      if (one.what === 'swings') {
        const id: SoundId = one.how === 'shove' ? 'shove' : one.how === 'kick' ? 'kick' : one.blow.weapon.both || one.takes >= 1.35 ? 'swing-heavy' : 'swing-light';
        audio.queue({ id });
      } else if (one.what === 'lands') {
        const id: SoundId = one.how === 'shove' ? 'hit-shove' : one.how === 'kick' ? 'hit-kick' : weaponLoud === 'clang' ? 'hit-clang' : weaponSkill === 'blade' ? 'hit-blade' : 'hit-blunt';
        audio.queue({ id });
      } else if (one.what === 'held') {
        audio.queue({ id: 'held-grab' });
      } else if (one.what === 'freed') {
        audio.queue({ id: 'held-free' });
      } else if (one.what === 'noise' && one.kind === 'struggle') {
        audio.queue({ id: 'struggle' });
      } else if (one.what === 'wound') {
        audio.queue({ id: one.wound.kind === 'bite' ? 'wound-bite' : 'wound-hit' });
      }
    },
    onHand(id, pitch = 1, gain = 1) {
      audio?.queue({ id, pitch, gain });
    },
  };
}

