import type { HoldKind } from '../content/holds.ts';
import { HEAR_FAR, type SoundId } from '../content/sounds.ts';
import type { WeaponSkill } from '../content/weapons.ts';
import type { NoiseKind } from '../content/zombies.ts';
import { contains } from '../core/poly.ts';
import { type Listener, type SoundEngine } from '../render/sound/index.ts';
import { isEscalator, isStraight, serves } from '../sim/building/cores.ts';
import type { HungDoor } from '../sim/building/shutting.ts';
import { isOnPlatform } from '../sim/city/boarding.ts';
import type { Spot } from '../sim/city/levels.ts';
import { indexAt, type WalkMap } from '../sim/city/walk.ts';
import type { Told } from '../sim/fight/fight.ts';
import type { PlaceFile } from '../sim/place/shape.ts';
import type { Body } from '../sim/zombie/body.ts';
import type { Happening } from '../sim/zombie/crowd.ts';
import type { Insides } from './insides.ts';

/**
 * Game-layer sound driver: turns player movement, doors, lifts, crowd, fights, hands, body,
 * and world state into queued requests and bed levels for `SoundEngine`.
 * Zero per-frame allocations at rest.
 */

const WALK_RATE = 8;
const RUN_RATE = 13;
const CREEP_RATE = 4.5;
const RUNNING = 2.5;
const CREEP_CELLS = 4;
const CROWD_SCAN_EVERY = 0.45;
const HAND_REPEAT = 0.85;

const CARPET_USES = new Set(['bedroom', 'office', 'hotel-room', 'suite', 'library', 'theatre', 'mosque', 'meeting', 'lounge', 'living']);
const TILE_USES = new Set(['bathroom', 'kitchen', 'toilet', 'lobby', 'corridor', 'hall', 'ward', 'shop', 'market', 'balcony', 'void', 'pool', 'station', 'mall']);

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

/** Maps a door's kind and direction (open/shut) to a synthesized door sound. */
export function doorSound(kind: HoldKind, open: boolean): SoundId {
  if (kind === 'slide') return 'door-slide';
  if (kind === 'carriage') return 'door-carriage';
  if (kind === 'shutter') return 'door-shutter';
  if (kind === 'steel' || kind === 'bars') return open ? 'door-metal-open' : 'door-metal-shut';
  if (kind === 'inner-glass' || kind === 'shop') return open ? 'door-glass-open' : 'door-glass-shut';
  return open ? 'door-wood-open' : 'door-wood-shut';
}

/** Maps a `Living.doing().what` action to its quiet close hand sound. */
export function doingSound(what: string): SoundId | null {
  if (what === 'eat' || what === 'pill') return 'hand-eat';
  if (what === 'drink') return 'hand-drink';
  if (what === 'fill') return 'hand-pour';
  if (what === 'cook' || what === 'boil') return 'hand-stove';
  if (what === 'clean' || what === 'bind' || what === 'sew' || what === 'splint') return 'hand-bandage';
  return null;
}

/** Determines the footstep sound id for what is underfoot at `spot`. */
export function surfaceSound(spot: Spot, place: PlaceFile, map: WalkMap, insides: Insides): SoundId {
  if (spot.inside) {
    const house = insides.house(spot.inside.building);
    if (spot.inside.stair) {
      const core = house?.frame.cores.find((c) => c.id === spot.inside?.stair?.core);
      if (core && (isEscalator(core) || isStraight(core))) return 'step-metal';
      const kind = house?.frame.kind;
      if (kind === 'industrial' || kind === 'parking' || kind === 'station') return 'step-metal';
      return kind === 'house' ? 'step-wood' : 'step-tile';
    }
    const live = insides.floors().find((f) => f.building === spot.inside?.building && f.floor === spot.inside?.floor);
    const room = live?.mesh.plan.rooms.find((r) => contains([r.ring, ...r.holes], spot.x, spot.z));
    if (room?.use === 'lift') return 'step-metal';
    if (room && CARPET_USES.has(room.use)) return 'step-carpet';
    if (room && TILE_USES.has(room.use)) return 'step-tile';
    const kind = house?.frame.kind;
    if (kind === 'hotel' || kind === 'office') return 'step-carpet';
    if (kind === 'house' || kind === 'flats' || kind === 'school' || kind === 'public') return 'step-wood';
    if (kind === 'industrial' || kind === 'parking') return 'step-metal';
    return 'step-tile';
  }
  if (spot.level === 1) return isOnPlatform(place, spot.x, spot.z) ? 'step-platform' : 'step-pavement';
  const idx = indexAt(map, spot.x, spot.z);
  if (idx >= 0 && (map.cost[idx] ?? 10) > 10) return 'step-road';
  for (let i = 0; i < place.ground.length; i++) {
    const g = place.ground[i]!;
    if (g.cls !== 'green' && g.cls !== 'field' && g.cls !== 'wood') continue;
    if (g.rings.length > 0 && contains(g.rings, spot.x, spot.z)) return 'step-grass';
  }
  return 'step-pavement';
}

export interface WorldSoundState {
  spot: Spot;
  speed: number;
  crouched: boolean;
  yaw: number;
  seated: boolean;
  riding: boolean;
  bodies?: readonly Body[] | undefined;
  doing?: string | null | undefined;
  lampOn?: boolean | undefined;
  torchOn?: boolean | undefined;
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
  /** Called for quiet close hand sounds like rummaging. */
  onHand(id: SoundId): void;
}

export function createWorldSound(audio: SoundEngine | undefined, place: PlaceFile, map: WalkMap, insides: Insides): WorldSound {
  let walkClock = 0;
  let crowdClock = 0;
  let nextScan = 0;
  let nextEnvScan = 0;
  let cachedFridge = 0;
  let cachedEscalator = 0;
  let lastCell = -1;
  let stepToggle = false;
  let lastDoing: string | null = null;
  let handTimer = 0;
  let prevLamp: boolean | null = null;
  let prevTorch: boolean | null = null;
  const timers = new WeakMap<Body, { groan: number; step: number }>();

  /** Reusable listener object to avoid per-frame allocations. */
  const listener: Listener = { x: 0, z: 0, floor: null, building: null, yaw: 0 };

  const roomOf = (spot: Spot): number | null => {
    if (!spot.inside || spot.inside.stair) return null;
    const live = insides.floors().find((f) => f.building === spot.inside?.building && f.floor === spot.inside?.floor);
    if (!live) return null;
    for (let i = 0; i < live.mesh.plan.rooms.length; i++) {
      const r = live.mesh.plan.rooms[i]!;
      if (contains([r.ring, ...r.holes], spot.x, spot.z)) return r.id;
    }
    return null;
  };

  /** True when two spots on the same building floor lie in different rooms (a wall between them). */
  const isWalled = (a: Spot, b: Spot, roomA: number | null): boolean => {
    if (!a.inside || !b.inside) return false;
    if (a.inside.building !== b.inside.building || a.inside.floor !== b.inside.floor) return false;
    if (roomA === null) return false;
    const roomB = roomOf(b);
    return roomB !== null && roomB !== roomA;
  };

  const queueAt = (id: SoundId, at: Spot, playerSpot: Spot, playerRoom: number | null, pitch = 1, gain = 1): void => {
    if (!audio) return;
    audio.queue({
      id,
      x: at.x,
      z: at.z,
      floor: at.inside ? at.inside.floor : null,
      building: at.inside ? at.inside.building : null,
      walled: isWalled(playerSpot, at, playerRoom),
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

  return {
    step(dt, { spot, speed, crouched, yaw, seated, riding, bodies, doing = null, lampOn, torchOn, stamina = 1, winded = false, health = 1, held = false, asleep = false, rain = 0, indoors = false, power = true, glow = 1, tapRunning = false }) {
      if (!audio) return;
      listener.x = spot.x;
      listener.z = spot.z;
      listener.floor = spot.inside ? spot.inside.floor : null;
      listener.building = spot.inside ? spot.inside.building : null;
      listener.yaw = yaw;

      // Lamp and torch switch clicks.
      if (lampOn !== undefined) {
        if (prevLamp !== null && prevLamp !== lampOn && spot.inside) audio.queue({ id: 'switch-click', pitch: lampOn ? 1.06 : 0.92 });
        prevLamp = lampOn;
      }
      if (torchOn !== undefined) {
        if (prevTorch !== null && prevTorch !== torchOn) audio.queue({ id: 'switch-click', pitch: torchOn ? 1.12 : 0.95 });
        prevTorch = torchOn;
      }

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

      // Body beds: out of breath after running; heartbeat when held or badly hurt.
      const breathGain = asleep ? 0 : winded ? 0.22 : stamina < 0.35 ? ((0.35 - stamina) / 0.35) * 0.18 : 0;
      const heartGain = held ? 0.30 : !asleep && health < 0.45 ? ((0.45 - health) / 0.45) * 0.24 : 0;
      audio.setBed('breath', breathGain);
      audio.setBed('heartbeat', heartGain);

      // World ambient beds: rain, wind, power hum & fridges, escalators, running tap.
      if (dt > 0) {
        crowdClock += dt;
        if (crowdClock >= nextEnvScan) {
          nextEnvScan = crowdClock + CROWD_SCAN_EVERY;
          scanEnv(spot);
        }
      }
      const rainGain = rain > 0.01 ? rain * (indoors ? 0.10 : 0.26) : 0;
      const rainHz = indoors ? 620 + rain * 220 : 1550 + rain * 900;
      audio.setBed('rain', rainGain, rainHz);

      const windGain = indoors ? (rain > 0.4 ? 0.016 : 0) : 0.042 + rain * 0.055;
      audio.setBed('wind', windGain, 300 + rain * 150);

      const humGain = power && indoors ? (0.032 + cachedFridge) * Math.max(0.15, glow) : 0;
      audio.setBed('hum', humGain);

      const escGain = power && spot.inside ? cachedEscalator * Math.max(0.2, glow) : 0;
      audio.setBed('escalator', escGain);

      const tapGain = tapRunning ? (doing === 'fill' || doing === 'drink' || doing === 'clean' ? 0.16 : 0.055) : 0;
      audio.setBed('tap', tapGain);

      if (dt > 0 && speed >= 0.05 && !seated && !riding) {
        walkClock += dt;
        const cell = crouched
          ? Math.floor(walkClock * CREEP_RATE) % CREEP_CELLS
          : Math.floor(walkClock * (speed > RUNNING ? RUN_RATE : WALK_RATE)) % 6;
        const hit = crouched ? cell === 1 || cell === 3 : cell === 1 || cell === 4;
        if (cell !== lastCell) {
          lastCell = cell;
          if (hit) {
            stepToggle = !stepToggle;
            const id = surfaceSound(spot, place, map, insides);
            const gain = crouched ? 0.22 : speed > RUNNING ? 1.2 : 0.85;
            const pitch = stepToggle ? 0.96 : 1.04;
            audio.queue({ id, gain, pitch });
          }
        }
      } else {
        lastCell = -1;
      }

      if (dt > 0 && bodies && bodies.length > 0) {
        if (crowdClock >= nextScan) {
          nextScan = crowdClock + CROWD_SCAN_EVERY;
          let playerRoom: number | null | undefined = undefined;
          const getPlayerRoom = (): number | null => (playerRoom === undefined ? (playerRoom = roomOf(spot)) : playerRoom);

          for (let i = 0; i < bodies.length; i++) {
            const b = bodies[i]!;
            const dx = b.at.x - spot.x;
            const dz = b.at.z - spot.z;
            if (dx * dx + dz * dz > HEAR_FAR * HEAR_FAR) continue;

            let t = timers.get(b);
            if (!t) {
              const seed = bodyHash(b.who.id) % 1000;
              t = {
                groan: crowdClock + 1.5 + (seed / 1000) * 6,
                step: crowdClock + 0.2 + ((seed * 7) % 1000) / 1000,
              };
              timers.set(b, t);
            }

            if (b.speed > 0.12 && !b.act && dx * dx + dz * dz <= 26 * 26 && crowdClock >= t.step) {
              const hunting = b.state === 'hunting';
              t.step = crowdClock + (hunting ? 0.72 : 1.05);
              queueAt('turned-step', b.at, spot, getPlayerRoom(), bodyPitch(b.who.id), hunting ? 1.0 : 0.7);
            }

            if ((b.state === 'hunting' || b.state === 'wandering' || b.state === 'drawn') && !b.act && crowdClock >= t.groan) {
              const hunting = b.state === 'hunting';
              const jitter = ((bodyHash(b.who.id) + Math.floor(crowdClock * 10)) % 100) / 100;
              t.groan = crowdClock + (hunting ? 2.8 + jitter * 2.6 : 5.5 + jitter * 6.5);
              queueAt(hunting ? 'turned-hunt' : 'turned-groan', b.at, spot, getPlayerRoom(), bodyPitch(b.who.id));
            }
          }
        }
      }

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
      const playerRoom = roomOf(playerSpot);
      for (let i = 0; i < list.length; i++) {
        const h = list[i]!;
        const pitch = bodyPitch(h.body.who.id);
        if (h.what === 'beat') queueAt('door-beat', h.at, playerSpot, playerRoom, 0.9 + (pitch - 0.84) * 0.5);
        else if (h.what === 'gave') queueAt('door-crash', h.at, playerSpot, playerRoom, 0.95);
        else if (h.what === 'noticed') queueAt('turned-hunt', h.at, playerSpot, playerRoom, pitch);
        else if (h.what === 'groan' || h.what === 'woken' || h.what === 'reach') queueAt('turned-groan', h.at, playerSpot, playerRoom, pitch);
        else if (h.what === 'lurch' || h.what === 'grabbed') queueAt('turned-lurch', h.at, playerSpot, playerRoom, pitch);
        else if (h.what === 'fell' || h.what === 'died') queueAt('body-fall', h.at, playerSpot, playerRoom, 0.9 + (pitch - 0.84) * 0.4);
      }
    },
    onFight(one, weaponSkill, weaponLoud) {
      if (!audio) return;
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
    onHand(id) {
      if (!audio) return;
      audio.queue({ id });
    },
  };
}

