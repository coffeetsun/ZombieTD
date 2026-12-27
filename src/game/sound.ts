import type { HoldKind } from '../content/holds.ts';
import type { SoundId } from '../content/sounds.ts';
import { contains } from '../core/poly.ts';
import { type Listener, type SoundEngine } from '../render/sound/index.ts';
import { isEscalator, isStraight } from '../sim/building/cores.ts';
import type { HungDoor } from '../sim/building/shutting.ts';
import { isOnPlatform } from '../sim/city/boarding.ts';
import type { Spot } from '../sim/city/levels.ts';
import { indexAt, type WalkMap } from '../sim/city/walk.ts';
import type { PlaceFile } from '../sim/place/shape.ts';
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

const CARPET_USES = new Set(['bedroom', 'office', 'hotel-room', 'suite', 'library', 'theatre', 'mosque', 'meeting', 'lounge', 'living']);
const TILE_USES = new Set(['bathroom', 'kitchen', 'toilet', 'lobby', 'corridor', 'hall', 'ward', 'shop', 'market', 'balcony', 'void', 'pool', 'station', 'mall']);

/** Maps a door's kind and direction (open/shut) to a synthesized door sound. */
export function doorSound(kind: HoldKind, open: boolean): SoundId {
  if (kind === 'slide') return 'door-slide';
  if (kind === 'carriage') return 'door-carriage';
  if (kind === 'shutter') return 'door-shutter';
  if (kind === 'steel' || kind === 'bars') return open ? 'door-metal-open' : 'door-metal-shut';
  if (kind === 'inner-glass' || kind === 'shop') return open ? 'door-glass-open' : 'door-glass-shut';
  return open ? 'door-wood-open' : 'door-wood-shut';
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

export interface WorldSound {
  /** Updates listener, footsteps, and flushes queued sounds for one frame. */
  step(dt: number, state: { spot: Spot; speed: number; crouched: boolean; yaw: number; seated: boolean; riding: boolean }): void;
  /** Called when a door is opened or pushed shut. */
  onDoor(door: HungDoor, open: boolean, at: Spot): void;
  /** Called when a lift ride starts or arrives. */
  onLift(what: 'start' | 'arrive', at: Spot): void;
}

export function createWorldSound(audio: SoundEngine | undefined, place: PlaceFile, map: WalkMap, insides: Insides): WorldSound {
  let walkClock = 0;
  let lastCell = -1;
  let stepToggle = false;

  /** Reusable listener object to avoid per-frame allocations. */
  const listener: Listener = { x: 0, z: 0, floor: null, building: null, yaw: 0 };

  return {
    step(dt, { spot, speed, crouched, yaw, seated, riding }) {
      if (!audio) return;
      listener.x = spot.x;
      listener.z = spot.z;
      listener.floor = spot.inside ? spot.inside.floor : null;
      listener.building = spot.inside ? spot.inside.building : null;
      listener.yaw = yaw;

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
  };
}
