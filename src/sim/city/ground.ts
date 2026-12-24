import { type Colour, colourOf } from '../../core/colour.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import type { Ground, PlaceFile, Street } from '../place/shape.ts';
import { deckLines, type DeckLine } from './bridges.ts';
import { fillArea, MeshBuilder, type MeshData, soundRings } from './mesh.ts';

/**
 * Everything flat. The layers lie a few centimetres apart and cross each other at every junction, so they are meant
 * to be painted in order, later triangles over earlier ones, and not sorted by depth.
 */
export interface GroundMeshes {
  /** The land, with green on it. */
  ground: MeshData;
  /** Paved squares, then pavements, then roads. */
  streets: MeshData;
  /** The water's surface and its banks. It lies below the land. */
  water: MeshData;
  /** The outline of the water at ground level: where the land is left open. */
  waterMask: MeshData;
  bridges: MeshData;
}

/** How far the ground goes on past the place. */
export const SKIRT = 300;
const LOW = -0.3;
const GREEN = 0.02;
const ROAD = 0.04;
const PAVEMENT = 0.15;
const PAVEMENT_WIDTH = 2;
const DECK_THICK = 0.6;
const PIER_EVERY = 20;
/** A deck lower than this needs no piers. */
const PIER_FROM = 2;
const SIDES = 96;

const COLOURS = {
  land: colourOf('#6f7268'),
  green: colourOf('#5c7a45'),
  paved: colourOf('#8d8a82'),
  railway: colourOf('#6a6058'),
  pavement: colourOf('#97958f'),
  footpath: colourOf('#a39d8d'),
  steps: colourOf('#b0a48e'),
  rail: colourOf('#584d45'),
  lane: colourOf('#5a5c61'),
  street: colourOf('#505257'),
  main: colourOf('#484a50'),
  water: colourOf('#3d6f8c'),
  bank: colourOf('#5d574c'),
  deck: colourOf('#7a7c80'),
} satisfies Record<string, Colour>;

/** Lower ones are painted first. */
const ORDER: readonly Street['cls'][] = ['footpath', 'steps', 'rail', 'lane', 'street', 'main'];

export function* groundSteps(place: PlaceFile): Steps<GroundMeshes> {
  const meshes = { ground: new MeshBuilder(), streets: new MeshBuilder(), water: new MeshBuilder(), waterMask: new MeshBuilder(), bridges: new MeshBuilder() };
  const total = place.ground.length + place.streets.length;
  let done = 0;
  const { radius } = place;
  land(meshes.ground, radius + SKIRT);
  for (const area of place.ground) {
    if (done++ % 20 === 0) yield { done, total };
    layArea(meshes, area, radius);
  }
  const level = ORDER.flatMap((cls) => place.streets.filter((s) => s.cls === cls && s.level === 'ground'));
  for (const s of level) {
    if (s.cls === 'main' || s.cls === 'street') ribbon(meshes.streets, line(s, PAVEMENT), s.width + PAVEMENT_WIDTH * 2, COLOURS.pavement);
  }
  for (const s of level) {
    if (done++ % 50 === 0) yield { done, total };
    ribbon(meshes.streets, line(s, ROAD), s.width, COLOURS[s.cls]);
  }
  yield { done, total };
  for (const bridge of deckLines(place)) deck(meshes.bridges, bridge.line, bridge.street);
  const { ground, streets, water, waterMask, bridges } = meshes;
  return { ground: ground.done(), streets: streets.done(), water: water.done(), waterMask: waterMask.done(), bridges: bridges.done() };
}

export const buildGround = (place: PlaceFile): GroundMeshes => runAll(groundSteps(place));

function land(mesh: MeshBuilder, r: number): void {
  const middle = mesh.corner(0, 0, 0, 0, 1, 0, COLOURS.land);
  for (let i = 0; i <= SIDES; i++) {
    const a = (i * 2 * Math.PI) / SIDES;
    const at = mesh.corner(r * Math.cos(a), 0, r * Math.sin(a), 0, 1, 0, COLOURS.land);
    if (i > 0) mesh.level(middle, at - 1, at);
  }
}

function layArea(to: Record<'ground' | 'streets' | 'water' | 'waterMask', MeshBuilder>, { rings, cls }: Ground, radius: number): void {
  const sound = soundRings(rings);
  const filled = sound && fillArea(sound, radius);
  if (!sound || !filled) return;
  // Shapes were cut in a circle around the place. From that cut, water and green go on, out into the haze.
  const onRim = (ax: number, az: number, bx: number, bz: number): boolean => Math.min(Math.hypot(ax, az), Math.hypot(bx, bz)) > radius * 0.999;
  const lay = (mesh: MeshBuilder, y: number, colour: Colour, goesOn = true): void => {
    mesh.flat(filled.rings, filled.triangles, y, colour);
    if (!goesOn) return;
    const out = (radius + SKIRT) / radius;
    const outer = filled.rings[0] as number[];
    for (let i = 0; i < outer.length; i += 2) {
      const k = (i + 2) % outer.length;
      const [ax, az, bx, bz] = [outer[i] as number, outer[i + 1] as number, outer[k] as number, outer[k + 1] as number];
      if (!onRim(ax, az, bx, bz)) continue;
      const [a, b, c, d] = [[ax, az], [bx, bz], [bx * out, bz * out], [ax * out, az * out]].map(([x, z]) => mesh.corner(x as number, y, z as number, 0, 1, 0, colour)) as [number, number, number, number];
      mesh.level(a, b, c);
      mesh.level(a, c, d);
    }
  };
  if (cls === 'water') {
    lay(to.water, LOW, COLOURS.water);
    to.water.walls(sound, LOW, 0, COLOURS.bank, true, onRim);
    lay(to.waterMask, 0, COLOURS.water);
  } else if (cls === 'green') lay(to.ground, GREEN, COLOURS.green);
  // Railway land is as bare as a paved square.
  else lay(to.streets, GREEN, cls === 'rail' ? COLOURS.railway : COLOURS.paved, false);
}

/** A street's own line at one height, without repeated points. */
function line({ pts }: Street, y: number): DeckLine {
  const out: DeckLine = [];
  for (let i = 0; i + 1 < pts.length; i += 2) {
    const [x, z] = [pts[i] as number, pts[i + 1] as number];
    const last = out.at(-1);
    if (!last || Math.hypot(last[0] - x, last[2] - z) > 1e-3) out.push([x, y, z]);
  }
  return out;
}

/** A strip along a line, round at the bends and, unless `open`, at the ends. */
function ribbon(mesh: MeshBuilder, pts: DeckLine, width: number, colour: Colour, open = false): void {
  if (pts.length < 2) return;
  const half = width / 2;
  const angles: number[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay, az] = pts[i] as DeckLine[number];
    const [bx, by, bz] = pts[i + 1] as DeckLine[number];
    const long = Math.hypot(bx - ax, bz - az);
    const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
    angles.push(Math.atan2(dz, dx));
    const slope = (by - ay) / long;
    const up = 1 / Math.hypot(1, slope);
    const side = (x: number, y: number, z: number, way: number): number =>
      mesh.corner(x - dz * half * way, y, z + dx * half * way, -slope * dx * up, up, -slope * dz * up, colour);
    const [a, b, c, d] = [side(ax, ay, az, 1), side(bx, by, bz, 1), side(bx, by, bz, -1), side(ax, ay, az, -1)];
    mesh.level(a, b, c);
    mesh.level(a, c, d);
  }
  const last = pts.length - 1;
  for (let i = 1; i < last; i++) {
    const turn = wrap((angles[i] as number) - (angles[i - 1] as number));
    // The gap is on the outside of the bend, a quarter turn from the way in.
    if (Math.abs(turn) * half > 0.02) fan(mesh, pts[i] as DeckLine[number], (angles[i - 1] as number) - Math.sign(turn) * (Math.PI / 2), turn, half, colour, true);
  }
  if (open) return;
  fan(mesh, pts[0] as DeckLine[number], (angles[0] as number) + Math.PI / 2, Math.PI, half, colour);
  fan(mesh, pts[last] as DeckLine[number], (angles[last - 1] as number) - Math.PI / 2, Math.PI, half, colour);
}

const wrap = (angle: number): number => {
  const a = angle % (2 * Math.PI);
  return a > Math.PI ? a - 2 * Math.PI : a <= -Math.PI ? a + 2 * Math.PI : a;
};

/**
 * A piece of a disc around a point, from one angle on by `turn`. Its corners are all on the rim. With `through` it
 * starts from the far side of the disc, so that it reaches over the middle however small the turn is.
 */
function fan(mesh: MeshBuilder, [x, y, z]: DeckLine[number], from: number, turn: number, r: number, colour: Colour, through = false): void {
  const steps = Math.max(1, Math.ceil((Math.abs(turn) / Math.PI) * (r > 1.5 ? 8 : 4)));
  const rim = (angle: number): number => mesh.corner(x + r * Math.cos(angle), y, z + r * Math.sin(angle), 0, 1, 0, colour);
  const first = through ? rim(from + Math.PI) : rim(from);
  let before = through ? rim(from) : -1;
  for (let i = 1; i <= steps; i++) {
    const next = rim(from + (turn * i) / steps);
    if (before >= 0) mesh.level(first, before, next);
    before = next;
  }
}

/** A raised deck with its sides, underside and piers. */
function deck(mesh: MeshBuilder, pts: DeckLine, { cls, width }: Street): void {
  const colour = cls === 'rail' ? COLOURS.rail : COLOURS[cls];
  const half = width / 2;
  const under = (y: number): number => Math.max(0, y - DECK_THICK);
  ribbon(mesh, pts, width, colour, true);
  let walked = PIER_EVERY / 2;
  pts.slice(1).forEach((b, i) => {
    const a = pts[i] as DeckLine[number];
    const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const [dx, dz] = [(b[0] - a[0]) / long, (b[2] - a[2]) / long];
    const edge = ([x, , z]: DeckLine[number], way: number): [number, number] => [x - dz * half * way, z + dx * half * way];
    const [la, lb, ra, rb] = [edge(a, -1), edge(b, -1), edge(a, 1), edge(b, 1)];
    mesh.wall(...la, ...lb, [under(a[1]), under(b[1])], [a[1], b[1]], COLOURS.deck);
    mesh.wall(...rb, ...ra, [under(b[1]), under(a[1])], [b[1], a[1]], COLOURS.deck);
    if (i === 0 && a[1] > 0) mesh.wall(...ra, ...la, under(a[1]), a[1], COLOURS.deck);
    if (i === pts.length - 2 && b[1] > 0) mesh.wall(...lb, ...rb, under(b[1]), b[1], COLOURS.deck);
    if (under(a[1]) > 0 || under(b[1]) > 0) {
      const slope = (under(b[1]) - under(a[1])) / long;
      const down = 1 / Math.hypot(1, slope);
      const low = ([x, z]: [number, number], y: number): number => mesh.corner(x, under(y), z, slope * dx * down, -down, slope * dz * down, COLOURS.deck);
      const [p, q, r, s] = [low(la, a[1]), low(lb, b[1]), low(rb, b[1]), low(ra, a[1])];
      mesh.level(p, q, r, -1);
      mesh.level(p, r, s, -1);
    }
    for (; walked < long; walked += PIER_EVERY) {
      const y = a[1] + ((b[1] - a[1]) * walked) / long;
      if (y > PIER_FROM) pier(mesh, a[0] + dx * walked, a[2] + dz * walked, dx, dz, Math.max(0.5, width / 4), under(y));
    }
    walked -= long;
  });
}

function pier(mesh: MeshBuilder, x: number, z: number, dx: number, dz: number, across: number, top: number): void {
  const along = 0.5;
  const corner = (u: number, v: number): [number, number] => [x + dx * along * u - dz * across * v, z + dz * along * u + dx * across * v];
  const ring = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  ring.forEach((a, i) => mesh.wall(...a, ...(ring[(i + 1) % 4] as [number, number]), 0, top, COLOURS.deck));
}
