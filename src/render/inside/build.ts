import * as THREE from 'three';
import type { Shown } from '../../sim/things/point.ts';
import { type Core, longOf, offBox, stairBox } from '../../sim/building/cores.ts';
import { FOOT, type InsideMesh, type Part } from '../../sim/building/insideMesh.ts';
import type { LeafLine } from '../../sim/building/pickInside.ts';
import { contains } from '../../core/poly.ts';
import { type City, geometryOf, warmUp } from '../city/build.ts';
import type { Placed } from '../../sim/building/furnish.ts';
import { isHall, type Pools } from '../../sim/building/pools.ts';
import type { Room } from '../../sim/building/plan.ts';
import { type Burning, lightOf, roomIn, type RoomMap } from '../../sim/building/roomLight.ts';
import { windowsOf } from '../../sim/building/windows.ts';
import type { Frame } from '../../sim/building/frame.ts';
import { PANE_SIZE, type Sunspots } from '../../sim/building/sunspots.ts';
import { beamMaterial, buildingMaterial, footMaterial, furnitureMaterial, type Inner, lampMaterial, roomMaterial } from '../city/material.ts';
import type { Quality } from '../quality.ts';
import { Furniture, type Laid, layOut, LIES, lyingGeometry, nothingLaid } from './furniture.ts';
import type { Standing } from '../../sim/building/insideMesh.ts';
import { hangingToCut, wallsToCut, WallLevels, WHOLE } from './cut.ts';
import { DoorLeaves, InnerLeaves, NOBODY_ASKS, type Stand } from './doors.ts';
import { type CarNow, LiftSigns } from './lifts.ts';

/** A floor as `game` hands it over. */
export interface FloorToDraw {
  building: number;
  floor: number;
  base: number;
  top: number;
  mesh: InsideMesh;
  stairs: Part | null;
  cores: readonly Core[];
  things: readonly Placed[];
  /** What lies about on it since the outbreak. */
  left?: readonly Placed[];
  /** For each room the share of lit windows in the city from which on its lamps are lit. */
  lamps: readonly number[];
  /** Where the lamps of its large halls shine. */
  pools: Pools | null;
  /** The floor behind its windows, for the sun. */
  sunspots: Sunspots | null;
  /** Which room each spot of it is in, for its light. */
  rooms: RoomMap | null;
  frame: Frame;
}
/** Everything runs, and nobody has touched a switch. */
const PLAIN_LIGHT: Burning = { power: true, lit: 0, night: 0 };

/** Where the person is, and which floor of which building is looked at. Null outside. */
export interface Looking {
  x: number;
  y: number;
  z: number;
  inside: { building: number; floor: number } | null;
}

/** Where the cars of all lifts are, and the core of the one that somebody rides in just now. */
export interface Lifts {
  car(building: number, core: number): CarNow;
  riding: number | null;
}
const STILL: Lifts = { car: () => ({ at: 0, way: 0 }), riding: null };

const ACROSS = 128;

const partGeometry = ({ mesh, wallOf }: Part): THREE.BufferGeometry => {
  const geometry = geometryOf(mesh, true);
  geometry.setAttribute('building', new THREE.BufferAttribute(wallOf, 1));
  return geometry;
};

/** The light of halls as a picture that shaders read. Of a floor without one it is a single square. */
function poolTexture(pools: Pools | null): Pick<Inner, 'pools' | 'box'> {
  const { x0, z0, wide, high, data } = pools ?? { x0: 0, z0: 0, wide: 0, high: 0, data: null };
  const texture = new THREE.DataTexture(data ?? new Uint8Array(2), wide || 1, high || 1, THREE.RGFormat, THREE.UnsignedByteType);
  [texture.magFilter, texture.minFilter, texture.unpackAlignment, texture.needsUpdate] = [THREE.LinearFilter, THREE.LinearFilter, 1, true];
  return { pools: texture, box: new THREE.Vector4(x0, z0, wide, high) };
}

/** Which room each square is of, and what light each room has: of a floor without a map it is what the city says. */
function roomTextures(rooms: RoomMap | null, count: number): Pick<Inner, 'map' | 'mapBox' | 'lights' | 'torchRoom'> {
  const { x0, z0, cell, wide, high, data } = rooms ?? { x0: 0, z0: 0, cell: 0, wide: 1, high: 1, data: new Uint8Array(2) };
  const map = new THREE.DataTexture(data, wide, high, THREE.RGFormat, THREE.UnsignedByteType);
  const rows = Math.ceil(Math.max(1, count) / ACROSS);
  const lights = new THREE.DataTexture(new Uint8Array(ACROSS * rows * 2).fill(255), ACROSS, rows, THREE.RGFormat, THREE.UnsignedByteType);
  for (const t of [map, lights]) [t.unpackAlignment, t.needsUpdate] = [1, true];
  return { map, mapBox: new THREE.Vector4(x0, z0, cell, 0), lights, torchRoom: { value: -2 } };
}

/** The floor behind the windows, a hair over it. */
function beamGeometry({ at, pane, panes, indexes }: Sunspots, y: number): THREE.BufferGeometry {
  const corners = at.length / 2;
  const [positions, ends, edges] = [new Float32Array(corners * 3), new Float32Array(corners * 4), new Float32Array(corners * 3)];
  for (let i = 0; i < corners; i++) {
    positions.set([at[i * 2] as number, y, at[i * 2 + 1] as number], i * 3);
    const first = (pane[i] as number) * PANE_SIZE;
    ends.set(panes.subarray(first, first + 4), i * 4);
    edges.set(panes.subarray(first + 4, first + PANE_SIZE), i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('ends', new THREE.BufferAttribute(ends, 4));
  geometry.setAttribute('edges', new THREE.BufferAttribute(edges, 3));
  geometry.setIndex(indexes);
  return geometry;
}

/** One floor of one building on the screen. */
class FloorView {
  readonly group = new THREE.Group();
  private readonly rooms: THREE.Mesh;
  private readonly shell: THREE.Mesh | null;
  private readonly stairs: THREE.Mesh | null;
  private readonly street: DoorLeaves | null;
  private readonly lifts: DoorLeaves | null;
  private readonly signs: LiftSigns | null;
  private readonly inner: InnerLeaves | null;
  private readonly beams: THREE.Mesh | null;
  private readonly light: City['light'];
  private readonly told: Inner;
  private readonly levels: WallLevels;
  private readonly texture: THREE.DataTexture;
  private readonly materials: THREE.Material[];
  readonly data: FloorToDraw;
  private readonly furniture: Furniture;
  private readonly left: THREE.Mesh | null;
  /** What stands higher than a cut wall or hangs, and which wall each of it has behind it. */
  private readonly laid: Laid;
  /** Walls, and after them what is high. */
  private readonly standing: Standing[];
  /** How many of the floor's things are laid out. */
  private shown = 0;

  /** How high each stair is drawn, by one more than its core's id. */
  private readonly stairLevels = new Float32Array(ACROSS).fill(WHOLE);
  private readonly stairTexture = new THREE.DataTexture(this.stairLevels, ACROSS, 1, THREE.RedFormat, THREE.FloatType);

  constructor(data: FloorToDraw, city: Pick<City, 'light' | 'radius'>) {
    this.data = data;
    const { mesh } = data;
    // With room for all the high things that may still come: there is hardly one to a square metre.
    const area = mesh.plan.rooms.reduce((s, r) => s + r.area, 0);
    const rows = Math.ceil((mesh.walls.length + data.things.length + area * 0.7 + 60) / ACROSS);
    this.laid = nothingLaid({ plan: mesh.plan, lamps: data.lamps, wear: mesh.wear, base: data.base, top: data.top, walls: mesh.walls }, ACROSS * rows);
    this.standing = [...mesh.walls];
    this.levels = new WallLevels(this.standing, ACROSS * rows);
    this.texture = new THREE.DataTexture(this.levels.levels, ACROSS, rows, THREE.RedFormat, THREE.FloatType);
    this.texture.needsUpdate = true;
    const { light, radius } = city;
    this.stairTexture.needsUpdate = true;
    this.told = { levels: this.texture, ...poolTexture(data.pools), ...roomTextures(data.rooms, mesh.plan.rooms.length) };
    const plain = roomMaterial(radius, light, this.told);
    const steps = roomMaterial(radius, light, { ...this.told, levels: this.stairTexture }, 'stairs');
    const outer = roomMaterial(radius, light, this.told, 'leaves');
    const facade = buildingMaterial(radius, light, this.texture);
    this.materials = [plain, steps, outer, facade];
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh => {
      const made = new THREE.Mesh(geometry, material);
      made.matrixAutoUpdate = false;
      this.group.add(made);
      return made;
    };
    this.rooms = add(partGeometry(mesh.rooms), plain);
    this.rooms.name = 'rooms';
    this.shell = mesh.shell.mesh.indexes.length > 0 ? add(partGeometry(mesh.shell), facade) : null;
    this.stairs = data.stairs ? add(partGeometry(data.stairs), steps) : null;
    // Those of lifts and flats wear tiles of the inside, those to the street the city's.
    const leaves = (within: boolean, material: THREE.Material): DoorLeaves | null => {
      const list = mesh.leaves.filter((l) => (l.tile === null || l.own === true) === within);
      if (list.length === 0) return null;
      const made = new DoorLeaves(list, material);
      this.group.add(made.mesh);
      return made;
    };
    this.street = leaves(false, outer);
    this.lifts = leaves(true, plain);
    const things = furnitureMaterial(radius, light, this.told);
    this.materials.push(things);
    const cars = mesh.leaves.filter((l) => l.core !== undefined);
    this.signs = cars.length > 0 ? new LiftSigns(cars, data.cores, mesh.walls, data.top - data.base, things) : null;
    if (this.signs) this.group.add(this.signs.mesh);
    this.inner = mesh.inner.length > 0 ? new InnerLeaves(mesh.inner, things) : null;
    if (this.inner) this.group.add(this.inner.mesh);
    const materials = { things, shade: footMaterial(), glow: lampMaterial(light, this.told) };
    Object.assign(materials.shade, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
    this.materials.push(materials.shade, materials.glow);
    this.light = light;
    this.beams = data.sunspots && data.sunspots.indexes.length > 0 ? add(beamGeometry(data.sunspots, data.base + LIES + 0.004), beamMaterial(light)) : null;
    if (this.beams) {
      this.beams.renderOrder = 1;
      this.materials.push(this.beams.material as THREE.Material);
    }
    this.furniture = new Furniture(this.laid.things, materials);
    this.group.add(this.furniture.group);
    this.left = data.left && data.left.length > 0 ? add(lyingGeometry(data.left, this.laid.things), things) : null;
    this.takeIn();
  }

  /** What was last written of the light of its rooms. */
  private burnt = '';
  /** Writes the light of the rooms when anything about it is another than before. */
  private burn(burning: Burning, at: Looking): void {
    const { plan } = this.data.mesh;
    const seen = at.inside?.building === this.data.building && at.inside.floor === this.data.floor;
    this.told.torchRoom.value = seen && this.data.rooms ? (roomIn(this.data.rooms, at.x, at.z) ?? -2) : -2;
    const name = `${burning.power} ${burning.lit.toFixed(2)} ${burning.night < 0.5} ${burning.switched ? JSON.stringify(burning.switched) : ''}`;
    if (name === this.burnt) return;
    this.burnt = name;
    const data = this.told.lights.image.data as Uint8Array;
    lightOf(plan, this.data.lamps, windowsOf(this.data.frame, plan), burning).forEach(({ on, day }, i) => {
      // Between the two: off, and no hall.
      data[i * 2] = on ? 255 : isHall(plan.rooms[i] as Room) ? 0 : 60;
      data[i * 2 + 1] = Math.round(day * 255);
    });
    this.told.lights.needsUpdate = true;
  }

  /** Lays out what came to the floor since the last frame. */
  private takeIn(): void {
    const { things } = this.data;
    if (things.length === this.shown) return;
    const before = this.laid.high.length;
    this.furniture.add(layOut(this.laid, things.slice(this.shown)));
    this.standing.push(...this.laid.high.slice(before));
    this.shown = things.length;
  }

  /** Where the leaves stand that somebody in the building can point at: not those of doors to the street, which lead out. */
  leaves(stand: Stand): LeafLine[] {
    const levelOf = (wall: number): number => this.levels.levels[wall] as number;
    return [...(this.inner?.lines(stand, levelOf) ?? []), ...(this.lifts?.lines(stand, levelOf) ?? [])];
  }

  /** How high its things, walls and stairs are drawn just now, for whoever points at them. */
  heights(): Shown {
    const { levels } = this.levels;
    const { cutBy } = this.furniture;
    return {
      thing(at) {
        const by = cutBy[at];
        // What has come to the floor since the last frame is not drawn yet.
        if (!by) return null;
        const level = by.number === 0 ? Infinity : (levels[by.number] as number);
        return by.goes && level < WHOLE ? null : level;
      },
      wall: (at) => levels[at + 1] as number,
      stair: (core) => this.stairLevels[core + 1] as number,
    };
  }

  /** Which room of it a spot is in. */
  private roomAt(x: number, z: number): number | null {
    return this.data.mesh.plan.rooms.find((r) => contains([r.ring, ...r.holes], x, z))?.id ?? null;
  }

  update(camera: THREE.Vector3, at: Looking, cityTop: number, dt: number, lifts: Lifts, quality: Quality, night: number, stand: Stand, burning: Burning): void {
    const { building, floor } = this.data;
    const here = at.inside?.building === building;
    const seen = here && at.inside?.floor === floor;
    const below = here && at.inside?.floor === floor + 1;
    this.takeIn();
    // What is below the street is seen by nobody who is not in the building.
    this.group.visible = seen || below || (!here && floor >= 0);
    if (!this.group.visible) return;
    this.burn(burning, at);
    if (this.shell) this.shell.visible = seen;
    if (this.stairs) this.stairs.visible = seen || below;
    const changed = seen ? this.levels.update(this.toCut(camera, at), dt) : this.levels.flatten(here ? WHOLE : cityTop);
    if (changed) this.texture.needsUpdate = true;
    if (this.stairs?.visible) this.cutStairs(camera, at);
    this.street?.update(at, dt, undefined, stand);
    this.lifts?.update(at, dt, (core) => lifts.riding === null && lifts.car(building, core).at === floor, stand);
    if (this.signs) {
      this.signs.mesh.visible = seen;
      if (seen) this.signs.update((core) => lifts.car(building, core), lifts.riding);
    }
    if (this.inner) {
      this.inner.mesh.visible = !below;
      this.inner.update(at, dt, stand);
    }
    this.furniture.group.visible = !below;
    if (this.left) this.left.visible = !below;
    if (this.beams) this.beams.visible = !below && quality !== 'low' && this.light.uBeam.value.r > 0.01;
    if (!below) this.furniture.update(at, camera.distanceTo(new THREE.Vector3(at.x, at.y, at.z)), quality, night, dt === Infinity);
  }

  /** The walls that come down, and high things with the wall behind them or when they stand in the way themselves. */
  private toCut(camera: THREE.Vector3, at: Looking): number[] {
    const { walls } = this.data.mesh;
    const cut = wallsToCut(walls, camera, at, this.roomAt(at.x, at.z));
    const down = new Set(cut);
    const { high, behind, hanging } = this.laid;
    const own = new Set(wallsToCut(high, camera, at, null));
    // What hangs is over their head: only what is right in the way goes, and what lies behind them stays.
    for (const { at: i } of hanging) own.delete(i);
    for (const i of hangingToCut(hanging.map((o) => o.box), camera, at)) own.add((hanging[i] as Laid['hanging'][number]).at);
    behind.forEach((wall, i) => {
      if (down.has(wall) || own.has(i)) cut.push(walls.length + i);
    });
    return cut;
  }

  /** A stair between the camera and the person is cut above their waist, like walls. */
  private cutStairs(camera: THREE.Vector3, at: Looking): void {
    const [dx, dz] = [camera.x - at.x, camera.z - at.z];
    const far = Math.hypot(dx, dz) || 1;
    // Beyond this the line of sight passes over any stair.
    const reach = Math.min(1, (this.data.top - this.data.base + 1) / Math.max(0.5, camera.y - at.y));
    for (const c of this.data.cores) {
      let between = false;
      for (let t = 0; t <= reach && !between; t += 0.3 / far) between = offBox(c, [0, -c.lane, longOf(c), c.lane], at.x + dx * t, at.z + dz * t) < 0.35;
      const level = between && offBox(c, stairBox(c), at.x, at.z) < 6 ? at.y + FOOT + 0.02 : WHOLE;
      if (this.stairLevels[c.id + 1] === level) continue;
      this.stairLevels[c.id + 1] = level;
      this.stairTexture.needsUpdate = true;
    }
  }

  dispose(): void {
    this.stairTexture.dispose();
    for (const m of [this.rooms, this.shell, this.stairs, this.beams, this.left]) m?.geometry.dispose();
    this.street?.dispose();
    this.lifts?.dispose();
    this.signs?.dispose();
    this.inner?.dispose();
    this.furniture.dispose();
    for (const m of this.materials) m.dispose();
    this.texture.dispose();
    for (const t of [this.told.pools, this.told.map, this.told.lights]) t.dispose();
  }
}

/** The insides that are on the screen: the floor the person is on, what is under it, and what is seen through doors. */
export class InsideView {
  private readonly group = new THREE.Group();
  private readonly views = new Map<FloorToDraw, FloorView>();
  private readonly scene: THREE.Scene;
  private readonly city: City;
  private readonly kept: { dispose(): void }[];
  private entered = '';
  private open = '';

  constructor(scene: THREE.Scene, city: City) {
    this.scene = scene;
    this.city = city;
    scene.add(this.group);
    // These stay for as long as the city does, or each shader would go with the last floor that wore it.
    const none = new THREE.DataTexture(new Float32Array(ACROSS).fill(WHOLE), ACROSS, 1, THREE.RedFormat, THREE.FloatType);
    none.needsUpdate = true;
    const told: Inner = { levels: none, ...poolTexture(null), ...roomTextures(null, 1) };
    this.kept = [none, told.pools, told.map, told.lights];
    for (const what of ['rooms', 'stairs', 'leaves'] as const) {
      const mesh = warmUp(roomMaterial(city.radius, city.light, told, what));
      mesh.receiveShadow = false;
      this.kept.push(mesh.geometry, mesh.material as THREE.Material);
      this.group.add(mesh);
    }
    for (const material of [furnitureMaterial(city.radius, city.light, told), lampMaterial(city.light, told)]) {
      const mesh = warmUp(material);
      mesh.receiveShadow = false;
      this.kept.push(mesh.geometry, material);
      this.group.add(mesh);
    }
  }

  /** One frame: `floors` are all that there are, `standOf` says how the doors of one stand, and `burningOf` what its lamps burn by. */
  update<F extends FloorToDraw>(floors: readonly F[], camera: THREE.Vector3, at: Looking, dt: number, lifts: Lifts = STILL, standOf: (floor: F) => Stand = () => NOBODY_ASKS, burningOf: (floor: F) => Burning = () => PLAIN_LIGHT): void {
    const there = new Set<FloorToDraw>(floors);
    for (const [data, view] of this.views) {
      if (there.has(data)) continue;
      this.group.remove(view.group);
      view.dispose();
      this.views.delete(data);
    }
    for (const data of floors) {
      if (this.views.has(data)) continue;
      const view = new FloorView(data, this.city);
      this.views.set(data, view);
      this.group.add(view.group);
    }
    this.enter(floors, at);
    for (const data of floors) this.views.get(data)?.update(camera, at, this.city.topOf(data.building), dt, lifts, this.city.level(), this.city.night(), standOf(data), burningOf(data));
  }

  /** Tells the city what it need not draw, only when that changed. */
  private enter(floors: readonly FloorToDraw[], { inside }: Looking): void {
    const here = inside && floors.find((f) => f.building === inside.building && f.floor === inside.floor);
    // Until the floor is there the building stays as it was.
    if (!inside || here) {
      const name = here ? `${here.building} ${here.base}` : '';
      if (name !== this.entered) {
        this.city.enter(here ? { building: here.building, from: Math.max(0, here.base) } : null);
        this.city.setBuried(here ? here.floor < 0 : false);
        this.entered = name;
      }
    }
    const open = floors.filter((f) => f.floor === 0).map((f) => f.building);
    if (open.join() !== this.open) this.city.setOpen(open);
    this.open = open.join();
  }

  /** Where the leaves of a floor stand just now, for whoever points at them. */
  leavesOn(floor: FloorToDraw, stand: Stand): LeafLine[] {
    return this.views.get(floor)?.leaves(stand) ?? [];
  }

  /** How high things and walls of a floor are drawn, or null for a floor that is not. */
  shownOn(building: number, floor: number): Shown | null {
    for (const view of this.views.values()) if (view.data.building === building && view.data.floor === floor) return view.heights();
    return null;
  }

  stats(): { floors: number } {
    return { floors: this.views.size };
  }

  dispose(): void {
    this.scene.remove(this.group);
    for (const view of this.views.values()) view.dispose();
    this.views.clear();
    for (const k of this.kept) k.dispose();
  }
}
