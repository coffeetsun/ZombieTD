import { KIND_TABLE } from '../../content/kinds.ts';
import { blend, type Colour, colourOf, shade } from '../../core/colour.ts';
import { centroid } from '../../core/poly.ts';
import { hash32 } from '../../core/rng.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import type { Building, PlaceFile } from '../place/shape.ts';
import { fillRings, MeshBuilder, type MeshData, soundRings } from './mesh.ts';

/** Where one building is in its chunk's mesh, and the box around it. */
export interface BuildingRange {
  /** Index into the place's buildings. */
  building: number;
  firstIndex: number;
  indexCount: number;
  minY: number;
  maxY: number;
  box: [minX: number, minZ: number, maxX: number, maxZ: number];
}

export interface Chunk {
  cx: number;
  cz: number;
  mesh: MeshData;
  /**
   * Three numbers for each corner: the height of the ground floor, the height of the floors above it, and how far
   * above the ground the solid begins. The first two are 0 on roofs. Storeys are painted from these.
   */
  facts: Float32Array;
  ranges: BuildingRange[];
}

/** The flat map's colours are loud, to be told apart at a glance. A city of them needs this much grey. */
const GREY: Colour = [150, 146, 138];
const GREYED = 0.4;
const WALL = 0.82;
const ROOF = 1.12;
const UNDERSIDE = 0.55;
/** Neighbours of one kind differ by up to this share, so that they read apart. */
const SPREAD = 0.07;
/** Buildings made between two stops. */
const EACH_STEP = 40;

/** The solids of a building: its parts when it has any, else its outline up to its height. */
export const solidsOf = (b: Building): Building['parts'] => (b.parts.length > 0 ? b.parts : [{ rings: b.rings, base: 0, height: b.height }]);

/** Every building as a true-size solid, in square chunks by where its middle is. */
export function* buildingSteps(place: PlaceFile, chunkSize: number): Steps<{ chunks: Chunk[] }> {
  const open = new Map<string, { cx: number; cz: number; mesh: MeshBuilder; facts: number[]; ranges: BuildingRange[] }>();
  const total = place.buildings.length;
  for (let index = 0; index < total; index++) {
    if (index % EACH_STEP === 0) yield { done: index, total };
    const b = place.buildings[index] as Building;
    const solids = solidsOf(b).flatMap(({ rings, base, height }) => {
      const sound = height > base ? soundRings(rings) : null;
      return sound ? [{ rings: sound, base, height }] : [];
    });
    if (solids.length === 0) continue;

    const middle = centroid(b.rings[0] ?? solids[0]?.rings[0] ?? []);
    const [cx, cz] = [Math.floor(middle.x / chunkSize), Math.floor(middle.z / chunkSize)];
    const chunk = open.get(`${cx},${cz}`) ?? { cx, cz, mesh: new MeshBuilder(), facts: [], ranges: [] };
    open.set(`${cx},${cz}`, chunk);

    const own = shade(blend(colourOf(KIND_TABLE[b.kind].colour), GREY, GREYED), 1 + SPREAD * ((hash32(b.id) / 2 ** 31) - 1));
    const [wall, roof, underside]: Colour[] = [shade(own, WALL), shade(own, ROOF), shade(own, UNDERSIDE)] as const;
    const ground = b.floors[0] ?? b.height;
    const above = b.floors[1] ?? ground;
    const { mesh, facts } = chunk;
    const firstIndex = mesh.indexCount;
    const range: BuildingRange = { building: index, firstIndex, indexCount: 0, minY: Infinity, maxY: 0, box: [Infinity, Infinity, -Infinity, -Infinity] };
    for (const { rings, base, height } of solids) {
      let from = mesh.corners;
      const note = (first: number, second: number): void => {
        for (; from < mesh.corners; from++) facts.push(first, second, base);
      };
      mesh.walls(rings, base, height, wall as Colour);
      note(ground, above);
      const triangles = fillRings(rings);
      if (triangles) {
        mesh.flat(rings, triangles, height, roof as Colour);
        if (base > 0) mesh.flat(rings, triangles, base, underside as Colour, -1);
        note(0, 0);
      }
      range.minY = Math.min(range.minY, base);
      range.maxY = Math.max(range.maxY, height);
      const outer = rings[0] as number[];
      for (let i = 0; i < outer.length; i += 2) {
        const [x, z] = [outer[i] as number, outer[i + 1] as number];
        range.box = [Math.min(range.box[0], x), Math.min(range.box[1], z), Math.max(range.box[2], x), Math.max(range.box[3], z)];
      }
    }
    range.indexCount = mesh.indexCount - firstIndex;
    chunk.ranges.push(range);
  }
  return { chunks: [...open.values()].map(({ cx, cz, mesh, facts, ranges }) => ({ cx, cz, mesh: mesh.done(), facts: Float32Array.from(facts), ranges })) };
}

export const buildBuildings = (place: PlaceFile, chunkSize: number): { chunks: Chunk[] } => runAll(buildingSteps(place, chunkSize));
