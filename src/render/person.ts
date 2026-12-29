import * as THREE from 'three';
import { drawFightSlots, FIGHT, FIGHT_COLUMNS, fightCell, type FightPose, type FightSlotSheet, fightColumn, LEFT, TOP_ } from '../art/person/fight.ts';
import { drawHurts, isCovered, type WoundMark } from '../art/person/hurt.ts';
import { CLIMBS, CROUCHED, OVER, drawClimbingSlots, drawCrouchedSlots, drawRidingSlots, drawSeatedSlots, drawSheetSlots, jointsOf, paletteInks, PERSON_INKS, RIDING, SEATED, type Sheet, type SlotSheet } from '../art/person/sheet.ts';
import { type Joints, personOf } from '../art/person/slots.ts';
import type { Weapon } from '../content/weapons.ts';
import { PLACES } from '../content/wounds.ts';
import type { Colour } from '../core/colour.ts';
import type { Wound } from '../sim/body/wounds.ts';
import type { Look } from '../sim/person/look.ts';
import type { Sky } from '../sim/world/sun.ts';

/** The share of full light that the person always has. */
const DIMMEST = 0.62;

/** Metres. Everything beside them is at the same scale. */
export const TALL = 1.75;
/** Drawings a second when walking, and when running. What is heard of their steps goes by the same. */
const WALK_RATE = 8;
const RUN_RATE = 13;
const CREEP_RATE = 4.5;
/** Metres along a ladder or a rope that one hand goes over the other. */
const HAND_OVER_HAND = 0.3;
export const RUNNING = 2.5;
/** Seconds for one breath in or out. */
const BREATH = 0.9;

type Way = { x: number; z: number };

/** The tangent of an eighth of a quarter turn on: nearer to straight ahead or to the side than this is that, and the rest is half way between them. */
const HALF_WAY = Math.tan(Math.PI / 8);

/** Which row of the sheet shows somebody who faces this way, for a camera at this yaw. There are eight ways, and those to the left are turned over. */
export function rowFor(heading: Way, yaw: number): { row: Sheet['rows'][number]; flip: boolean } {
  const away = -heading.x * Math.sin(yaw) - heading.z * Math.cos(yaw);
  const right = heading.x * Math.cos(yaw) - heading.z * Math.sin(yaw);
  if (Math.abs(right) <= Math.abs(away) * HALF_WAY) return { row: away > 0 ? 'up' : 'down', flip: false };
  if (Math.abs(away) <= Math.abs(right) * HALF_WAY) return { row: 'side', flip: right < 0 };
  return { row: away > 0 ? 'far' : 'near', flip: right < 0 };
}

/** Which column of the sheet to show after this many seconds of walking or standing. */
export function cellFor(seconds: number, speed: number): number {
  if (speed < 0.05) return Math.floor(seconds / BREATH) % 2;
  return speed > RUNNING ? 8 + (Math.floor(seconds * RUN_RATE) % 6) : 2 + (Math.floor(seconds * WALK_RATE) % 6);
}

/** The same for somebody who crouches, on the sheet that has only that. */
export const crouchedCell = (seconds: number, speed: number): number => (speed < 0.05 ? 0 : CROUCHED.still + (Math.floor(seconds * CREEP_RATE) % CROUCHED.walk));

/** Somebody who lies: the middle of them, how high, and the way that their head is. `tucked` shows only what is not under a blanket. */
export interface LiesAt {
  x: number;
  y: number;
  z: number;
  wx: number;
  wz: number;
  tucked: boolean;
}

/** As much of a wound as can be seen. */
export type Shown = Pick<Wound, 'kind' | 'place' | 'sewn'> & { bound: unknown };
/** 0 for one that does not show: a bruise, or a sprain that nothing holds. 1 for blood, 2 for a bandage or a splint. */
const showsAs = ({ kind, bound, sewn }: Shown): 0 | 1 | 2 => {
  const isOpen = kind === 'scratch' || kind === 'cut' || kind === 'deep' || kind === 'bite';
  return bound !== null || (sewn && !isOpen) ? 2 : isOpen ? 1 : 0;
};

export interface PersonView {
  /** Puts them there, `y` metres above the ground. `dt` is in seconds. */
  place(at: Way & { y?: number }, heading: Way, speed: number, dt: number, camera: { yaw: number; pitch: number }, crouched?: boolean, fight?: FightPose | null, /** Metres along a ladder or a rope that they are on. */ climbs?: number | 'over' | null): void;
  /** They sit on two wheels there, `up` metres over the ground with their feet, which go round once in so many metres or stay where they are. `gone` are the metres that they have come. */
  ride(at: Way & { y: number }, heading: Way, on: { up: number; round: number | null; gone: number; moves: boolean }, camera: { yaw: number; pitch: number }): void;
  /** They sit on a chair whose feet are there, with their hands before them. */
  sit(at: Way & { y: number }, heading: Way, camera: { yaw: number; pitch: number }): void;
  /** Them in the seat of a car that looks that way, as a picture for its panes: `SEATED.w` by `SEATED.h` pixels, drawn anew when they turn to the camera or are hurt. It is theirs, and goes with them. */
  seated(heading: Way, camera: { yaw: number }): THREE.Texture;
  /** They lie there until the next `place`. */
  lay(at: LiesAt): void;
  /** Whether they hang their head and drag their feet from now on. */
  setWorn(worn: boolean): void;
  /** Their wounds, as often as one likes: what shows is drawn again only when it changes. */
  setWounds(wounds: readonly Shown[]): void;
  /** The light they stand in, white in full day, and how far it is night, from 0 to 1. */
  setLight(light: Colour, night: number): void;
  setVisible(visible: boolean): void;
  dispose(): void;
}

/** Metres toward the camera at which somebody is drawn who rides. */
const BEFORE = 0.42;
/** And metres before the middle of a chair that somebody is drawn who sits on it. */
const FORWARD = 0.16;
/** A hair in from the edges of a drawing, in pixels: or what is next to it on the sheet would show at its edge. */
const IN = 0.02;
/** Where one drawing is on the sheet, as shares of it. The sheet's first row of pixels is at the bottom of the texture's space. */
export const cellBox = ({ width, height, cell: { w, h } }: { width: number; height: number; cell: { w: number; h: number } }, row: number, col: number): { left: number; right: number; top: number; bottom: number } =>
  ({ left: (col * w + IN) / width, right: ((col + 1) * w - IN) / width, top: (row * h + IN) / height, bottom: ((row + 1) * h - IN) / height });

/** The share of a row of pixels that is left out at the top of a drawing: or what is above it on the sheet would show as a line over their head. The line around high hair may be there, so it is not a whole one. */
const SPARED = 0.5;
/** A drawing of so many rows of pixels that stands on its feet. */
const upright = (wide: number, tall: number, rows: number): THREE.PlaneGeometry => {
  const high = (tall * (rows - SPARED)) / rows;
  return new THREE.PlaneGeometry(wide, high).translate(0, high / 2, 0);
};

type Indexed = SlotSheet | FightSlotSheet;
type SheetBox = { width: number; height: number; cell: { w: number; h: number }; rows: Sheet['rows'] };

function textureOf(pixels: Uint8Array<ArrayBuffer>, width: number, height: number): THREE.DataTexture {
  const texture = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function slotsTextureOf({ slots, width, height }: Indexed): THREE.DataTexture {
  const texture = new THREE.DataTexture(slots, width, height, THREE.RedFormat);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

const paletteTextureOf = (look: Look): THREE.DataTexture => textureOf(paletteInks(look) as Uint8Array<ArrayBuffer>, PERSON_INKS, 1);

/** Somebody with this look, and with this in their hand to fight with. */
export function createPerson(scene: THREE.Scene, look: Look, held: Pick<Weapon, 'shape' | 'both'> | null = null): PersonView {
  const weapon = held?.shape ?? null;
  const palette = paletteTextureOf(look);
  const sheet = drawSheetSlots(look, false, weapon);
  const texture = slotsTextureOf(sheet);
  /** Made when they are worn out for the first time. */
  let tired: { sheet: SlotSheet; texture: THREE.DataTexture } | null = null;
  let worn = false;
  /** Made when they crouch for the first time. */
  let low: { sheet: SlotSheet; texture: THREE.DataTexture } | null = null;
  /** Made when they ride for the first time. */
  let rides: { sheet: SlotSheet; texture: THREE.DataTexture } | null = null;
  /** Made when they climb for the first time. */
  let high: { sheet: SlotSheet; texture: THREE.DataTexture } | null = null;
  /** Made when they fight for the first time. */
  let fights: { sheet: FightSlotSheet; texture: THREE.DataTexture } | null = null;

  const rim = { value: 0 };
  const wide = (TALL * sheet.cell.w) / sheet.cell.h;
  const geometry = upright(wide, TALL, sheet.cell.h);
  const quad = new THREE.Mesh(geometry, personMaterial(texture, rim, palette));
  quad.name = 'person';
  quad.rotation.order = 'YXZ';
  quad.frustumCulled = false;
  // The drawings of a fight are larger, at the same scale and on the same feet.
  const striking = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), quad.material);
  striking.name = 'person fights';
  striking.rotation.order = 'YXZ';
  striking.frustumCulled = false;
  striking.visible = false;

  // Flat on their back, as seen from above.
  const down = new THREE.Mesh(new THREE.PlaneGeometry(wide, TALL), flatIndexedMaterial(texture, palette));
  down.name = 'lying';
  down.visible = false;
  down.frustumCulled = false;
  const layFlat = (tucked: boolean): void => {
    const box = cellBox(sheet, 0, 0);
    // Head, shoulders and arms show over a blanket.
    const share = tucked ? 0.5 : 1;
    const [at, uv] = [down.geometry.getAttribute('position') as THREE.BufferAttribute, down.geometry.getAttribute('uv') as THREE.BufferAttribute];
    const [foot, under] = [TALL * (0.5 - share), box.top + (box.bottom - box.top) * share];
    for (const [i, x, y, u, v] of [[0, -1, TALL / 2, box.left, box.top], [1, 1, TALL / 2, box.right, box.top], [2, -1, foot, box.left, under], [3, 1, foot, box.right, under]] as const) {
      at.setXY(i, (x * wide) / 2, y);
      uv.setXY(i, u, v);
    }
    at.needsUpdate = uv.needsUpdate = true;
  };

  const shadow = softShadow();
  // Wounds and bandages, over whichever drawing is shown: one small picture as large as a drawing of a fight, painted anew when either changes.
  const hurts = textureOf(new Uint8Array(FIGHT.w * FIGHT.h * 4), FIGHT.w, FIGHT.h);
  const reach = (TALL * FIGHT.h) / sheet.cell.h;
  const overlayGeo = upright((reach * FIGHT.w) / FIGHT.h, reach, FIGHT.h);
  const overlayMat = personMaterial(hurts, rim);
  overlayMat.depthWrite = false;
  overlayMat.polygonOffset = true;
  overlayMat.polygonOffsetFactor = -1;
  overlayMat.polygonOffsetUnits = -4;
  const overlay = new THREE.Mesh(overlayGeo, overlayMat);
  overlay.name = 'person wounds';
  overlay.rotation.order = 'YXZ';
  overlay.frustumCulled = false;
  overlay.visible = false;
  overlay.renderOrder = 1;
  let marks: WoundMark[] = [];
  let marked = 0;
  let painted = '';
  /** Where the parts of the body are in each drawing that marks were painted on. */
  const joints = new Map<string, Joints>();
  const paint = (name: string, on: Indexed, row: number, col: number, flip: boolean, of: () => Joints): void => {
    overlay.visible = marks.length > 0;
    if (!overlay.visible) return;
    overlay.rotation.copy(quad.rotation);
    if (painted === name) return;
    painted = name;
    let own = joints.get(name);
    if (!own) joints.set(name, (own = of()));
    drawHurts(hurts.image.data as Uint8Array, marks, own, { slots: on.slots, width: on.width, cell: on.cell, row, col }, flip);
    hurts.needsUpdate = true;
    show({ ...FIGHT, width: FIGHT.w, height: FIGHT.h, cell: FIGHT, rows: sheet.rows }, 0, 0, flip, overlayGeo);
  };

  const group = new THREE.Group();
  group.add(shadow, quad, overlay, striking, down);
  scene.add(group);

  const show = (from: SheetBox, row: number, col: number, flip: boolean, on: THREE.BufferGeometry = geometry): void => {
    const uv = on.getAttribute('uv') as THREE.BufferAttribute;
    const { left, right, top: edge, bottom } = cellBox(from, row, col);
    const top = edge + SPARED / from.height;
    const [a, b] = flip ? [right, left] : [left, right];
    uv.setXY(0, a, top);
    uv.setXY(1, b, top);
    uv.setXY(2, a, bottom);
    uv.setXY(3, b, bottom);
    uv.needsUpdate = true;
  };

  /** Made when they sit in a car for the first time. */
  let card: { texture: THREE.DataTexture; shown: string } | null = null;

  let seconds = 0;
  let struggled = 0;
  let moving = false;
  let shown = '';
  return {
    place({ x, z, y = 0 }, heading, speed, dt, camera, crouched = false, fight = null, climbs = null) {
      const walks = speed >= 0.05;
      seconds = walks === moving ? seconds + dt : 0;
      moving = walks;
      struggled += dt;
      [quad.visible, striking.visible, shadow.visible, down.visible] = [!fight, fight !== null, climbs === null || climbs === 'over', false];
      group.position.set(x, y, z);
      // On a ramp the shade would sink into it.
      shadow.position.set(0, y > 0.02 ? 0.08 : 0.03, 0);
      quad.rotation.set(-camera.pitch, camera.yaw, 0);
      const { row, flip } = rowFor(heading, camera.yaw);
      if (fight) {
        if (!fights) {
          const drawn = drawFightSlots(look, weapon ?? 'none', held?.both);
          fights = { sheet: drawn, texture: slotsTextureOf(drawn) };
          const { w, h } = drawn.cell;
          const tall = (TALL * h) / sheet.cell.h;
          striking.geometry.dispose();
          striking.geometry = upright((tall * w) / h, tall, h);
        }
        striking.rotation.copy(quad.rotation);
        const column = fightColumn(fight, struggled);
        const name = `${row} ${column} ${flip} fights`;
        if (name !== shown) show(fights.sheet, sheet.rows.indexOf(row), FIGHT_COLUMNS.indexOf(column), flip, striking.geometry);
        quad.material.map = fights.texture;
        shown = name;
        paint(name, fights.sheet, sheet.rows.indexOf(row), FIGHT_COLUMNS.indexOf(column), flip, () => {
          const found: Joints = {};
          fightCell(personOf(look), sheet.rows.indexOf(row), column, weapon ?? 'none', held?.both, found);
          return found;
        });
        return;
      }
      if (climbs !== null) {
        if (!high) {
          const drawn = drawClimbingSlots(look);
          high = { sheet: drawn, texture: slotsTextureOf(drawn) };
        }
        const [nth, col] = [sheet.rows.indexOf(row), climbs === 'over' ? OVER : Math.floor(climbs / HAND_OVER_HAND) % CLIMBS];
        const name = `${row} ${col} ${flip} climbs`;
        if (name !== shown) {
          quad.material.map = high.texture;
          show(high.sheet, nth, col, flip);
        }
        shown = name;
        return paint(name, high.sheet, nth, col, flip, () => jointsOf(look, nth, col, 'climbs'));
      }
      const col = crouched ? crouchedCell(seconds, speed) : cellFor(seconds, speed);
      const next = `${row} ${col} ${flip} ${crouched} ${worn}`;
      if (next !== shown) {
        if (crouched && !low) {
          const drawn = drawCrouchedSlots(look, weapon);
          low = { sheet: drawn, texture: slotsTextureOf(drawn) };
        }
        const now = crouched && low ? low : { sheet, texture: worn && tired ? tired.texture : texture };
        quad.material.map = now.texture;
        show(now.sheet, sheet.rows.indexOf(row), col, flip);
      }
      shown = next;
      const nth = sheet.rows.indexOf(row);
      paint(next, crouched && low ? low.sheet : worn && tired ? tired.sheet : sheet, nth, col, flip, () => jointsOf(look, nth, col, crouched ? 'crouches' : worn ? 'worn' : 'stands'));
    },
    ride({ x, z, y }, heading, { up, round, gone, moves }, camera) {
      [quad.visible, striking.visible, shadow.visible, down.visible] = [true, false, true, false];
      // A little toward the camera, along the line of sight: their legs are on both sides of what they ride, and not in it.
      const flat = Math.cos(camera.pitch) * BEFORE;
      group.position.set(x + Math.sin(camera.yaw) * flat, y + up + Math.sin(camera.pitch) * BEFORE, z + Math.cos(camera.yaw) * flat);
      shadow.position.set(-Math.sin(camera.yaw) * flat, 0.03 - up - Math.sin(camera.pitch) * BEFORE, -Math.cos(camera.yaw) * flat);
      quad.rotation.set(-camera.pitch, camera.yaw, 0);
      if (!rides) {
        const drawn = drawRidingSlots(look);
        rides = { sheet: drawn, texture: slotsTextureOf(drawn) };
      }
      const { row, flip } = rowFor(heading, camera.yaw);
      const col = round === null ? RIDING.sits : moves ? RIDING.still + (((Math.floor((gone / round) * RIDING.round) % RIDING.round) + RIDING.round) % RIDING.round) : 0;
      const nth = sheet.rows.indexOf(row);
      const next = `${row} ${col} ${flip} rides`;
      quad.material.map = rides.texture;
      if (next !== shown) show(rides.sheet, nth, col, flip);
      shown = next;
      paint(next, rides.sheet, nth, col, flip, () => jointsOf(look, nth, col, 'rides'));
    },
    sit(at, heading, camera) {
      this.ride(at, heading, { up: 0, round: null, gone: 0, moves: false }, camera);
      // On the front edge of the chair, whose back is behind them from wherever one looks. It has their shade.
      group.position.set(at.x + heading.x * FORWARD, at.y, at.z + heading.z * FORWARD);
      shadow.visible = false;
    },
    seated(heading, camera) {
      card ??= { texture: textureOf(new Uint8Array(SEATED.w * SEATED.h * 4), SEATED.w, SEATED.h), shown: '' };
      const { row, flip } = rowFor(heading, camera.yaw);
      const now = `${row} ${flip} ${marked}`;
      if (card.shown === now) return card.texture;
      card.shown = now;
      paintSeated(card.texture.image.data as Uint8Array, look, sheet.rows.indexOf(row), flip, marks);
      card.texture.needsUpdate = true;
      return card.texture;
    },
    lay({ x, y, z, wx, wz, tucked }) {
      [quad.visible, overlay.visible, striking.visible, shadow.visible, down.visible] = [false, false, false, false, true];
      group.position.set(x, y, z);
      layFlat(tucked);
      down.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-wz, 0, wx), new THREE.Vector3(wx, 0, wz), new THREE.Vector3(0, 1, 0)));
    },
    setWorn(now) {
      if (now && !tired) {
        const drawn = drawSheetSlots(look, true, weapon);
        tired = { sheet: drawn, texture: slotsTextureOf(drawn) };
      }
      worn = now;
    },
    setWounds(wounds) {
      // Asked in every frame, and most often nothing has changed.
      let now = 0;
      for (let i = 0; i < wounds.length; i++) {
        const w = wounds[i] as Shown;
        now = (now * 37 + 1 + PLACES.indexOf(w.place) * 3 + showsAs(w)) % 1e9;
      }
      if (now === marked) return;
      marked = now;
      marks = wounds.filter((w) => showsAs(w) > 0 && !isCovered(look, w.place)).map((w) => ({ place: w.place, bound: showsAs(w) === 2 }));
      painted = '';
    },
    setLight([r, g, b], night) {
      quad.material.color.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
      overlayMat.color.copy(quad.material.color);
      down.material.color.copy(quad.material.color);
      rim.value = night;
    },
    setVisible(visible) {
      group.visible = visible;
    },
    dispose() {
      scene.remove(group);
      striking.geometry.dispose();
      fights?.texture.dispose();
      hurts.dispose();
      for (const mesh of [quad, overlay, shadow, down]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      texture.dispose();
      palette.dispose();
      low?.texture.dispose();
      high?.texture.dispose();
      tired?.texture.dispose();
      rides?.texture.dispose();
      card?.texture.dispose();
    },
  };
}

/** Somebody in the seat of a car in their own colours, with what shows of their wounds, `flip` for one who looks to the left. */
export function paintSeated(into: Uint8Array, look: Look, row: number, flip: boolean, marks: readonly WoundMark[]): void {
  const { slots, joints } = drawSeatedSlots(look, row);
  const inks = paletteInks(look);
  const { w, h } = SEATED;
  const over = new Uint8Array(FIGHT.w * FIGHT.h * 4);
  if (marks.length > 0) {
    // Marks ask for the row, so the drawing stands where it would on a sheet.
    const rows = new Uint8Array(w * h * (row + 1));
    rows.set(slots, w * h * row);
    drawHurts(over, marks, joints, { slots: rows, width: w, cell: SEATED, row, col: 0 }, flip);
  }
  into.fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const slot = slots[y * w + x] as number;
    if (slot === 0) continue;
    const on = ((TOP_ + y) * FIGHT.w + LEFT + x) * 4;
    const [from, at] = over[on + 3] ? [over, on] : [inks, slot * 4];
    into.set(from.subarray(at, at + 4), (y * w + (flip ? w - 1 - x : x)) * 4);
  }
}

/**
 * The drawing leans back to face the camera, or from above it would look squashed. But it must not lean into the wall
 * behind, so what is in front of what is decided as if it stood upright.
 */
function personMaterial(map: THREE.Texture, rim: { value: number }, inks?: THREE.DataTexture): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 });
  material.customProgramCacheKey = () => (inks ? 'person-indexed' : 'person-rgba');
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRim = rim;
    if (inks) shader.uniforms.uInks = { value: inks };
    // At night the line around them catches a little cold light, so that they stand out from dark ground.
    const common = inks ? '#include <common>\nuniform float uRim;\nuniform sampler2D uInks;' : '#include <common>\nuniform float uRim;';
    let fragment = shader.fragmentShader.replace('#include <common>', common);
    if (inks) {
      fragment = fragment.replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          float slot_ = floor(texture2D(map, vMapUv).r * 255.0 + 0.5);
          if (slot_ < 0.5) discard;
          diffuseColor *= texelFetch(uInks, ivec2(int(slot_), 0), 0);
        #endif`,
      );
    }
    const emptyTest = inks
      ? `min(min(texture(map, vMapUv + vec2(step_.x, 0.0)).r, texture(map, vMapUv - vec2(step_.x, 0.0)).r), min(texture(map, vMapUv + vec2(0.0, step_.y)).r, texture(map, vMapUv - vec2(0.0, step_.y)).r)) < 0.002`
      : `min(min(texture(map, vMapUv + vec2(step_.x, 0.0)).a, texture(map, vMapUv - vec2(step_.x, 0.0)).a), min(texture(map, vMapUv + vec2(0.0, step_.y)).a, texture(map, vMapUv - vec2(0.0, step_.y)).a)) < 0.5`;
    shader.fragmentShader = fragment.replace(
      '#include <alphatest_fragment>',
      `#include <alphatest_fragment>
      if (max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) < 0.012) {
        // Only where nothing is beside it: not in the eyes, nor between arm and coat.
        vec2 step_ = 1.0 / vec2(textureSize(map, 0));
        if (${emptyTest}) diffuseColor.rgb += vec3(0.03, 0.05, 0.1) * uRim;
      }`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 standing = modelMatrix * vec4(position.x, 0.0, 0.0, 1.0);
      standing.y += position.y;
      standing = projectionMatrix * viewMatrix * standing;
      gl_Position.z = standing.z / standing.w * gl_Position.w;`,
    );
  };
  return material;
}

/** Palette-indexed flat material for lying on a bed. */
function flatIndexedMaterial(map: THREE.Texture, inks: THREE.DataTexture): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  material.customProgramCacheKey = () => 'person-flat-indexed';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uInks = { value: inks };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uInks;')
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          float slot_ = floor(texture2D(map, vMapUv).r * 255.0 + 0.5);
          if (slot_ < 0.5) discard;
          diffuseColor *= texelFetch(uInks, ivec2(int(slot_), 0), 0);
        #endif`,
      );
  };
  return material;
}

/** A round shade under the feet, darkest in the middle. */
function softShadow(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const geometry = new THREE.CircleGeometry(0.46, 20).rotateX(-Math.PI / 2);
  const corners = geometry.getAttribute('position').count;
  const colours = new Float32Array(corners * 4);
  colours[3] = 0.55;
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 4));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  mesh.position.y = 0.03;
  // Before the person, who stands on it.
  mesh.renderOrder = -1;
  return mesh;
}

/** The person's light under a sky: that of the world, but never so dark that they are lost. */
export function personLight({ sky, sun, ambient, sunStrength }: Pick<Sky, 'sky' | 'sun' | 'ambient' | 'sunStrength'>): Colour {
  const channel = (i: 0 | 1 | 2): number => (sky[i] / 255) * ambient + (sun[i] / 255) * sunStrength * 0.6;
  // As light as on a clear noon is full light.
  const full = 1.08;
  const lit = [channel(0), channel(1), channel(2)].map((v) => Math.min(1, v / full) ** 0.45);
  const most = Math.max(...lit);
  const lift = most < DIMMEST ? DIMMEST / most : 1;
  return lit.map((v) => Math.round(255 * Math.min(1, v * lift))) as [number, number, number];
}

/** What the dark takes of red, green and blue. */
const [BY_TORCH, BY_NOTHING] = [[0.22, 0.26, 0.36], [0.56, 0.52, 0.42]] as const;
/** The same without a lamp, where it is so dark from 0 to 1, and with their own lamp in their hand. */
export const dimmed = (light: Colour, dark: number, torch: boolean): Colour => light.map((v, i) => Math.round(v * (1 - dark * ((torch ? BY_TORCH : BY_NOTHING)[i] as number)))) as [number, number, number];

/** In a room by night they stand in the light of its lamps. `night` is how far it is night. */
export const indoorLight = (outdoors: Colour, night: number): Colour => outdoors.map((v, i) => Math.round(v + ((LAMP[i] as number) - v) * night)) as [number, number, number];
const LAMP = [226, 198, 164];
