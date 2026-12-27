import type { PropKind } from '../../content/props.ts';
import { holdOf } from '../../content/holds.ts';
import { pieceOf } from '../../content/furniture.ts';
import { CROUCHED, EYES } from '../../content/zombies.ts';
import { floorWalk } from '../building/floorWalk.ts';
import type { Frame } from '../building/frame.ts';
import type { Placed } from '../building/furnish.ts';
import type { FloorPlan } from '../building/plan.ts';
import type { DoorStates, HungDoor } from '../building/shutting.ts';
import type { Prop } from '../city/props.ts';
import { indexAt, type WalkMap } from '../city/walk.ts';
import type { Cover } from './senses.ts';

/** Street things that are lower than somebody who crouches, or too thin to hide anybody. */
const HIDES_NOBODY: ReadonlySet<PropKind> = new Set<PropKind>(['lamp', 'bin', 'bench', 'bicycle', 'hydrant', 'bollard', 'flowers', 'spring', 'seesaw', 'parkLamp', 'bars', 'stepper', 'table', 'net', 'grave', 'goal', 'swing', 'railing']);
/** Squares of the ground with buildings, and with something in the street. */
const [BUILDING, THING] = [1, 5] as const;

/** What stands between two people out of doors: houses hide everybody, and cars, hedges and the like somebody who crouches. */
export function coverOutside(map: WalkMap, props: readonly Prop[]): Cover {
  const low = new Set<number>();
  for (const p of props) {
    if (p.building !== undefined || p.blocks === 0 || !HIDES_NOBODY.has(p.kind)) continue;
    const reach = Math.ceil(1.8 / map.cell);
    const at = indexAt(map, p.x, p.z);
    if (at >= 0) for (let r = -reach; r <= reach; r++) for (let c = -reach; c <= reach; c++) low.add(at + r * map.width + c);
  }
  const { decks } = map;
  return {
    map,
    high: (i) => (map.blocked[i] === BUILDING ? 2 : map.blocked[i] === THING && !low.has(i) ? 1 : 0),
    // Up there one looks over whatever has a deck above it, and a train is glass for the most part. Beside it houses stand in the way.
    ...(decks ? { above: (i: number) => (map.blocked[i] === BUILDING && (decks.high[i] as number) < 0 ? 2 : 0) } : {}),
  };
}

/** Centimetres: a square whose middle is so near to a wall has it in it. Walls are thinner than squares, and their map shows people as slimmer than they are. */
const IN_WALL = 19;

/** The same on a floor: walls, doors that are shut and have no glass, and furniture. Made anew when a door moves or more furniture comes. */
export function coverInside(plan: FloorPlan, frame: Frame, map: WalkMap, things: readonly Placed[], doors: readonly HungDoor[], states: DoorStates): Cover {
  const bare = floorWalk(plan, frame);
  const high = new Uint8Array(map.clear.length);
  for (let i = 0; i < high.length; i++) if ((bare.clear[i] as number) < IN_WALL) high[i] = 2;
  const put = (x: number, z: number, c: number, s: number, hw: number, hd: number, value: 0 | 1 | 2): void => {
    const reach = Math.hypot(hw, hd) + map.cell;
    const [c0, r0] = [Math.max(0, Math.floor((x - reach - map.originX) / map.cell)), Math.max(0, Math.floor((z - reach - map.originZ) / map.cell))];
    for (let row = r0; row <= Math.min(map.height - 1, Math.floor((z + reach - map.originZ) / map.cell)); row++) for (let col = c0; col <= Math.min(map.width - 1, Math.floor((x + reach - map.originX) / map.cell)); col++) {
      const [px, pz] = [map.originX + (col + 0.5) * map.cell - x, map.originZ + (row + 0.5) * map.cell - z];
      if (Math.abs(px * c + pz * s) > hd || Math.abs(pz * c - px * s) > hw) continue;
      const i = row * map.width + col;
      high[i] = value === 0 ? 0 : Math.max(high[i] as number, value);
    }
  };
  for (const p of things) {
    const piece = pieceOf(p.piece);
    const [wide, deep, tall] = piece.size;
    // What hangs over one's head hides nobody.
    if (piece.flat || p.y > 0.8 || p.y + tall < CROUCHED) continue;
    put(p.x, p.z, Math.cos(p.turn), Math.sin(p.turn), wide / 2, deep / 2, p.y + tall >= EYES ? 2 : 1);
  }
  for (const d of doors) {
    const shut = !states.isOpen(d) && holdOf(d.kind).glass !== true;
    if (shut) put(d.x, d.z, d.nx, d.nz, d.width / 2 + 0.1, map.cell * 0.6, 2);
    // Through glass one looks as through an open door.
    else put(d.x, d.z, d.nx, d.nz, d.width / 2 - 0.05, map.cell * 1.2, 0);
  }
  return { map, high: (i) => high[i] as number };
}
