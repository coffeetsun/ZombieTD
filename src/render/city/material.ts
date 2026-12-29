import { POOL_CELL } from '../../sim/building/pools.ts';
import * as THREE from 'three';
import { SEATED } from '../../art/person/sheet.ts';
import { CABIN } from '../../art/props/cabin.ts';
import { CAR_AT } from '../../art/props/pictures.ts';
import { FACE, PAINTED, PART, READ, SLIDES } from '../../art/trains/car.ts';
import { DOOR_BOX, type DoorId, FRONTS, HALL_GLASS, hasWideDoor, insideIndex, STYLES, tileIndex } from '../../content/surfaces.ts';
import { CUT, FLOOR, MOVES, SURFACE, TINTED } from '../../sim/city/mesh.ts';
import { CARRIES } from '../../content/escalators.ts';
import type { LandUse } from '../../sim/city/landUse.ts';
import { type Stack, tileStack } from './tiles.ts';

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

/** Past the edge of the place the land is gone in this many metres. */
const FADE = 260;

/** What every surface of the city is told each frame. All materials share these objects. */
export interface Light {
  /** The share of windows with a light behind them. */
  uLit: { value: number };
  /** The share of shopfronts with their shutter down. */
  uShut: { value: number };
  /** From 0 to 1: how far lamps, signs and windows stand out from the daylight. */
  uNight: { value: number };
  uWet: { value: number };
  /** Seconds, for water. */
  uTime: { value: number };
  /** The light in rooms: daylight that comes in, and lamps by night. */
  uIndoor: { value: THREE.Color };
  /** The way to the sun, and how strongly it shines through windows onto floors: nothing at night and under cloud. */
  uToSun: { value: THREE.Vector3 };
  uBeam: { value: THREE.Color };
  /** From 0 to 1: how much of what runs on the mains shines. */
  uPower: { value: number };
  /** The three lights that a room is mixed from: by day, by its lamps at night, and by night without any. */
  uDay: { value: THREE.Color };
  uLamps: { value: THREE.Color };
  uDark: { value: THREE.Color };
  /** The lamp that the person carries: where it is, and how bright, 0 for none. Then which way it shines, how far, and whether it shines ahead (1) or all around (0). */
  uTorch: { value: THREE.Vector4 };
  uTorchTo: { value: THREE.Vector4 };
}

export const createLight = (): Light => ({ uLit: { value: 0 }, uShut: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 }, uIndoor: { value: new THREE.Color(1, 1, 1) }, uToSun: { value: new THREE.Vector3(0, 1, 0) }, uBeam: { value: new THREE.Color(0, 0, 0) }, uPower: { value: 1 }, uDay: { value: new THREE.Color(1, 1, 1) }, uLamps: { value: new THREE.Color(0.5, 0.42, 0.33) }, uDark: { value: new THREE.Color(0.2, 0.2, 0.25) }, uTorch: { value: new THREE.Vector4() }, uTorchTo: { value: new THREE.Vector4(0, 1, 10, 1) } });

/** The doors of so many buildings at once can open. Their leaves are drawn apart then. */
export const OPEN = 8;

const glsl = (v: number): string => (Number.isInteger(v) ? `${v}.0` : `${v}`);

/** Texels with hard edges, one drawn pixel wide, that turn smooth where they are too small to see. */
export const TEXEL = `
  uniform mediump sampler2DArray uTiles;
  vec4 texelOf(vec2 at, vec2 dx, vec2 dy, float layer) {
    vec2 wide = clamp(abs(dx) + abs(dy), 1e-4, 1.0);
    vec2 edge = floor(at + 0.5);
    vec2 sharp = edge + clamp((at - edge) / wide, -0.5, 0.5);
    return textureGrad(uTiles, vec3(sharp / 96.0, layer), dx / 96.0, dy / 96.0);
  }
  float luck(ivec3 at) {
    uint h = uint(at.x) * 374761393u + uint(at.y + 911) * 668265263u + uint(at.z + 577) * 2246822519u;
    h = (h ^ (h >> 13)) * 1274126177u;
    h ^= h >> 16;
    return float(h & 0xffffu) / 65536.0;
  }`;

/** The light of the lamp that somebody carries, in steps and whole texels: a cone ahead with a little around their feet, or a ring. */
const TORCH = `
  uniform vec4 uTorch;
  uniform vec4 uTorchTo;
  vec3 torchAt(vec3 at) {
    vec3 to = floor(at * 16.0 + 0.5) / 16.0 - uTorch.xyz;
    float far = length(to);
    float around = max(0.0, 1.0 - far / 3.2) * 0.55;
    float reach = max(0.0, 1.0 - far / uTorchTo.z);
    float way = far < 0.01 ? 0.0 : dot(to.xz, uTorchTo.xy) / max(0.01, length(to.xz));
    float ahead = uTorchTo.w > 0.5 ? smoothstep(0.72, 0.95, way) * (0.35 + 0.65 * reach) * step(0.001, reach) : reach;
    float level = floor(max(around, ahead * sqrt(reach)) * 9.0 + 0.5) / 9.0;
    return vec3(1.0, 0.95, 0.82) * level * uTorch.w;
  }`;

/**
 * Surfaces from the stack of tiles, in the light of the hour. The haze grows with distance and, wherever the camera
 * is, from the edge of the place outward, so that the land never ends in a line.
 *
 * `pick` is GLSL that sets `vec4 surface` (colour in linear light, and in alpha how much it shines) and may add to
 * `vec3 shine`. It finds the varyings written below.
 */
export function cityMaterial(radius: number, light: Light, name: string, pick: string, change?: (shader: Shader) => void, stack: Stack = 'city'): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, light, { uEdge: { value: radius }, uTiles: { value: tileStack(stack) } });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 tiles;
        attribute vec4 more;
        attribute vec4 tints;
        attribute vec4 facts;
        attribute vec2 uvs;
        flat varying ivec4 vTiles;
        flat varying ivec4 vMore;
        flat varying vec4 vFacts;
        flat varying int vDoor;
        varying vec3 vTint;
        varying vec2 vUvs;
        varying vec3 vAt;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vTiles = ivec4(tiles + 0.5);
        vMore = ivec4(more + 0.5);
        vFacts = facts;
        vDoor = int(tints.a + 0.5);
        vTint = pow(tints.rgb / 255.0, vec3(2.2));
        vUvs = uvs;
        //cut
        vAt = transformed;
        //at`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        flat varying ivec4 vTiles;
        flat varying ivec4 vMore;
        flat varying vec4 vFacts;
        flat varying int vDoor;
        varying vec3 vTint;
        varying vec2 vUvs;
        varying vec3 vAt;
        uniform float uEdge;
        uniform float uLit;
        uniform float uShut;
        uniform float uNight;
        uniform float uWet;
        uniform float uTime;
        uniform float uPower;
        ${TEXEL}
        ${TORCH}
        //more`,
      )
      .replace(
        '#include <color_fragment>',
        `vec4 surface = vec4(1.0);
        vec3 shine = vec3(0.0);
        ${pick}
        if (uTorch.w > 0.0) shine += surface.rgb * vTint * torchAt(vAt);
        diffuseColor.rgb = surface.rgb * vTint;`,
      )
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += shine;')
      .replace(
        '#include <fog_fragment>',
        THREE.ShaderChunk.fog_fragment.replace(
          'gl_FragColor.rgb = mix',
          `fogFactor = max(fogFactor, smoothstep(uEdge, uEdge + ${FADE.toFixed(1)}, length(vAt.xz)));\ngl_FragColor.rgb = mix`,
        ),
      );
    change?.(shader);
  };
  // Without this, materials that differ only in `pick` and `change` would share one program.
  material.customProgramCacheKey = () => `city ${name}`;
  return material;
}

/** A tile as it is, repeated. Its lamps shine at night. */
export const PLAIN = `
  {
    vec2 at = vUvs * 96.0;
    surface = texelOf(at, dFdx(at), dFdy(at), float(vTiles.x));
    shine += surface.rgb * max(surface.a * 2.0 - 1.0, 0.0) * uNight * uPower * 1.6;
  }`;

const FIRST_FRONT = tileIndex(`${FRONTS[0]}-open`);
// The single glass door comes right after the fronts, and is lit like them.
const LAST_FRONT = tileIndex('front-glass-single');

/** The same as `doorRow`: a door cut out of its own tile, with the wall of its building around it. */
const CUT_OUT = (Object.entries(DOOR_BOX) as [DoorId, { from: number; to: number; top: number }][])
  .map(([id, { from, to, top }]) => `if (layer == ${tileIndex(id)}) { if (x >= ${glsl(from)} && x < ${glsl(to)} && 96.0 - f * 32.0 >= ${glsl(top)}) row = clamp(96.0 - f * 32.0, 0.5, 95.5); else layer = vTiles.w; }`)
  .join('\n      else ');

/** Styles whose own door has two leaves. */
const WIDE_DOORS = STYLES.filter(hasWideDoor).map((style) => `layer == ${tileIndex(`${style}-door`)}`).join(' || ');

/**
 * Holes where the leaves of a door are drawn apart. A shader that leaves spots out is slower on every wall it draws, so
 * only blocks with such a building have it.
 */
const HOLES = `if (vOpen > 0.5) {
    float up = 96.0 - f * 32.0;
    bool wide = layer == ${tileIndex('front-glass-shut')} || layer == ${tileIndex('door-double')} || (${WIDE_DOORS});
    // The gate of a ramp has no leaf: its picture is the way down.
    if (layer == ${tileIndex('ramp-gate')}) {}
    else if (layer == ${tileIndex('door-bay')}) { if (x >= 5.0 && x < 91.0 && up >= 7.0) discard; }
    else if (up >= 29.0 && x >= (wide ? 19.0 : 34.0) && x < (wide ? 77.0 : 63.0)) discard;
  }`;

/** Whether a window has a light behind it, and what it looks like then. It asks for `layer`, `own`, `bay` and `storey`. */
const LAMP_BEHIND = `bool shop = layer >= ${FIRST_FRONT} && layer <= ${LAST_FRONT};
  float share = shop ? min(1.0, uLit * 1.7) : uLit;
  float draw = luck(ivec3(own + 7, bay, storey));
  if (draw < share) {
    float kind = luck(ivec3(own + 13, bay, storey));
    vec3 lamp = shop ? vec3(1.0, 0.8, 0.52) : kind < 0.55 ? vec3(1.0, 0.62, 0.28) : kind < 0.85 ? vec3(1.0, 0.82, 0.5) : vec3(0.62, 0.78, 1.0);
    float bright = dot(surface.rgb, vec3(0.3, 0.59, 0.11));
    float open = min(surface.a * 2.0, 1.0) * step(surface.a, 0.6) * uPower;
    shine += lamp * (surface.rgb * 1.3 + bright * 0.9 + 0.2) * open * mix(0.12, 0.95, uNight);
  }`;

/**
 * The same rule as \`spotOn\` in `src/sim/city/facades.ts`, then which window has a light behind it. Toward yards and
 * gaps every other bay is plain wall.
 */
const WALL = `
  if (vMore.z == ${SURFACE.wall}) {
    float low = vFacts.x;
    float first = vFacts.y;
    float each = vFacts.z;
    int count = int(vFacts.w + 0.5);
    float h = max(vAt.y - low, 0.0);
    int above = first > 0.0 ? 1 : 0;
    bool onGround = h < first;
    int storey = onGround ? 0 : int(floor((h - first) / each)) + above;
    float tall = onGround ? first : each;
    float f = onGround ? h : mod(h - first, each);
    float row = 96.0 - f * 32.0;
    if (row < 24.0) {
      float down = (tall - f) * 32.0;
      if (tall * 32.0 < 80.0) row = max(row, 0.5);
      else if (down < 8.0) row = clamp(down, 0.5, 7.5);
      else row = clamp(8.0 + mod(row - 8.0, 16.0), 8.5, 23.5);
    } else row = clamp(row, 24.5, 95.5);
    int bay = int(floor(vUvs.x / 3.0));
    int bays = int(vWalls.x + 0.5);
    int own = int(vWalls.y + 0.5);
    float foot = low + (onGround ? 0.0 : first + float(storey - above) * each);
    bool shut = foot + tall * 0.5 < vWalls.z;
    int layer = vTiles.y;
    if (storey == 0 && above == 1 && vDoor != 255 && bay == vDoor) {
      layer = vMore.x;
      float x = vUvs.x * 32.0 - float(bay) * 96.0;
      //open
      ${CUT_OUT}
    } else if (storey == count - 1 && row < 8.0 && !shut) layer = vTiles.z;
    else if (shut || bay < 0 || bay >= bays || storey >= count) layer = vTiles.w;
    else if (storey == 0 && above == 1 && vTiles.x != vTiles.y) layer = vTiles.x;
    else if (luck(ivec3(own, bay, storey)) < (vMore.y == vTiles.w ? 0.5 : 0.03 + 0.12 * luck(ivec3(own, 0, 99)))) layer = vMore.y;
    if (layer == ${tileIndex(HALL_GLASS.id)}) {
      // One strip of glass for all of the hall, with one light behind it.
      float x = vUvs.x * 32.0 - float(bay) * 96.0;
      if (x < ${glsl(HALL_GLASS.from)} || x >= ${glsl(HALL_GLASS.to)}) layer = vTiles.w;
      storey = 1;
    }
    vec2 smoothly = vec2(vUvs.x, -vAt.y) * 32.0;
    surface = texelOf(vec2(vUvs.x * 32.0, row), dFdx(smoothly), dFdy(smoothly), float(layer));
    ${LAMP_BEHIND}
    if (storey == 0 && layer >= ${FIRST_FRONT} && layer <= ${LAST_FRONT} && bay != vDoor && luck(ivec3(own, 5, 77)) < uShut) {
      // After hours a shutter is down before the glass, or half down: there is light under it. The door is left as it is.
      float to = luck(ivec3(own, 6, 77)) < 0.5 ? 92.0 : 61.0;
      float x = vUvs.x * 32.0 - float(bay) * 96.0;
      if (row >= 25.0 && row < to && x >= 3.0 && x < 93.0) {
        float rib = mod(floor(row), 4.0);
        float near = 1.0 - smoothstep(0.3, 1.0, abs(dFdy(smoothly.y)) + abs(dFdx(smoothly.y)));
        vec3 metal = luck(ivec3(own, 7, 77)) < 0.5 ? vec3(0.21, 0.246, 0.279) : luck(ivec3(own, 8, 77)) < 0.5 ? vec3(0.23, 0.31, 0.29) : vec3(0.4, 0.355, 0.265);
        surface = vec4(metal * mix(0.86, rib < 1.0 ? 1.18 : rib > 2.5 ? 0.55 : 0.92, near) * (row > to - 3.0 ? 0.5 : 1.0), 0.0);
        shine = vec3(0.0);
      }
    }
    shine += surface.rgb * max(surface.a * 2.0 - 1.0, 0.0) * uNight * uPower * 1.6;
    // Dirt from the street, and the shade where a wall meets the ground.
    surface.rgb *= mix(0.72, 1.0, smoothstep(0.0, 0.9, floor(vAt.y * 16.0) / 16.0));
    if (vAt.y > vLevel - 0.09) surface.rgb = vec3(0.012, 0.01, 0.014);
  } else ${PLAIN}
  if (vInside > 0.5) { surface = vec4(0.02, 0.018, 0.024, 0.0); shine = vec3(0.0); }`;

/**
 * Walls, roofs and trims, which can be cut down. \`building\` has a place in \`levels\` that says how high the building
 * is drawn, and \`more.w\` says what a cut does to each corner.
 */
export function buildingMaterial(radius: number, light: Light, levels: THREE.DataTexture, person: THREE.Vector3 = new THREE.Vector3(), open: { value: Int32Array } | null = null): THREE.MeshLambertMaterial {
  const material = cityMaterial(radius, light, open ? 'building, open' : 'building', open ? WALL.replace('//open', HOLES) : WALL, (shader) => {
    shader.uniforms.uLevels = { value: levels };
    shader.uniforms.uPerson = { value: person };
    if (open) shader.uniforms.uOpen = open;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 walls;
        attribute float building;
        uniform highp sampler2D uLevels;
        ${open ? `uniform int uOpen[${OPEN}];` : ''}
        flat varying vec4 vWalls;
        flat varying float vLevel;
        flat varying float vInside;
        flat varying float vOver;
        flat varying float vOpen;`,
      )
      .replace(
        '//cut',
        `vWalls = walls;
        vInside = 0.0;
        vOver = int(more.w + 0.5) == ${CUT.over} ? 1.0 : 0.0;
        int which = int(building + 0.5);
        int across = textureSize(uLevels, 0).x;
        float level = texelFetch(uLevels, ivec2(which % across, which / across), 0).r;
        vLevel = level;
        vOpen = 0.0;
        ${open ? `for (int i = 0; i < ${OPEN}; i++) if (uOpen[i] == which) vOpen = 1.0;` : ''}
        if (level < -0.5) {
          // Somebody is inside: everything from this height up is gone, and what is lower stands as it is.
          float up = -level - 1.0;
          vLevel = 1e5;
          int how = int(more.w + 0.5);
          if (how == ${CUT.floor} || how == ${CUT.gone} || how == ${CUT.over} || how == ${CUT.cap}) {
            if (transformed.y > up + 0.7 || (up < 0.5)) transformed = vec3(0.0, -50.0, 0.0);
          } else transformed.y = min(transformed.y, up);
          if (up < 0.5 || (walls.w > 0.0 && walls.w >= up - 0.01)) transformed = vec3(0.0, -50.0, 0.0);
        } else if (level < 1e4) {
          int how = int(more.w + 0.5);
          if (how == ${CUT.gone} || how == ${CUT.over}) transformed = vec3(0.0, -50.0, 0.0);
          else if (how == ${CUT.floor}) {
            transformed.y = ${glsl(FLOOR)};
            vTiles.x = ${tileIndex('floor')};
          } else if (how == ${CUT.sink}) transformed.y = 0.0;
          else transformed.y = min(transformed.y, level);
          if (how == ${CUT.cap}) vInside = 1.0;
          // A part that begins above the cut is gone: all its corners fall together.
          if (walls.w > 0.0 && walls.w >= level) transformed = vec3(0.0, -50.0, 0.0);
        }`,
      );
    shader.fragmentShader = shader.fragmentShader.replace('//more', 'flat varying vec4 vWalls;\nflat varying float vLevel;\nflat varying float vInside;\nflat varying float vOver;\nuniform vec3 uPerson;\nflat varying float vOpen;').replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
        // Whoever stands under the roof over a door is seen through it.
        if (vOver > 0.5) {
          vec3 sight = uPerson - cameraPosition;
          float along = dot(vAt - cameraPosition, sight) / dot(sight, sight);
          if (vAt.y > uPerson.y + 0.6 && along > 0.0 && along < 0.98 && distance(vAt, cameraPosition + sight * along) < 1.7) discard;
        }`,
    );
  });
  material.side = THREE.DoubleSide;
  return material;
}

/**
 * Everything flat. Roads carry their own pattern along them and choose lines and odd tiles by where on the road a spot
 * is; fields take turns between tiles so that no picture is seen twice in a row; land asks whether it is lawn or yard.
 */
const FLAT = `
  if (vMore.z == ${SURFACE.road}) {
    float wide = vFacts.x;
    int marks = int(vFacts.y + 0.5);
    float across = vUvs.x * 3.0;
    float middle = across - wide * 0.5;
    ivec2 cell = ivec2(floor(vUvs));
    float chance = luck(ivec3(cell, vTiles.x));
    float layer = float(chance < 0.05 ? vTiles.z : chance < 0.2 ? vTiles.y : vTiles.x);
    vec2 at = vec2(vUvs.x * 96.0, -vUvs.y * 96.0);
    vec2 dx = dFdx(at);
    vec2 dy = dFdy(at);
    if (vTiles.x == ${tileIndex('rail')}) at.x = (middle + 1.5) * 32.0;
    if (marks >= 16) {
      // Lanes: how many, in both ways or one, with lines at the edges or none.
      int lanes = marks & 15;
      float each = wide / float(lanes);
      float line = floor(across / each + 0.5);
      float off = across - line * each;
      bool inner = line > 0.5 && line < float(lanes) - 0.5;
      bool between = (marks & 32) != 0 && abs(line * 2.0 - float(lanes)) < 0.5;
      float side = min(across, wide - across);
      if ((marks & 64) != 0 && side < 0.6) {
        layer = float(vMore.x);
        at.x = side * 32.0;
      } else if (inner && abs(off) < 0.3 && ((cell.y & 3) < 2 || (between && (marks & 64) != 0))) {
        layer = float(vTiles.w);
        at.x = (off + 1.5) * 32.0;
      }
    } else if (marks > 0) {
      bool dash = (cell.y & 3) < 2;
      if (abs(middle) < 0.3 && (marks == 2 || dash)) {
        layer = float(vTiles.w);
        at.x = (middle + 1.5) * 32.0;
      } else if (marks == 2) {
        float side = min(across, wide - across);
        // Between two lanes that go the same way.
        float lanes = abs(abs(middle) - wide * 0.25);
        if (side < 0.6) {
          layer = float(vMore.x);
          at.x = side * 32.0;
        } else if (lanes < 0.3 && dash) {
          layer = float(vTiles.w);
          at.x = (abs(middle) - wide * 0.25 + 1.5) * 32.0;
        }
      }
    }
    surface = texelOf(at, dx, dy, layer);
  } else if (vMore.z == ${SURFACE.field} || vMore.z == ${SURFACE.land}) {
    vec2 at = vAt.xz * 32.0;
    ivec2 cell = ivec2(floor(vAt.xz / 3.0));
    float chance = luck(ivec3(cell, vTiles.x));
    float layer = float(chance < 0.12 ? vTiles.z : chance < 0.4 ? vTiles.y : vTiles.x);
    if (vMore.z == ${SURFACE.land}) {
      // The line between lawn and yard wanders, a clump at a time.
      vec2 clump = floor(at / 4.0) / 8.0;
      float green = texture(uLand, (clump - uLandAt.x) / uLandAt.y).r + (blur(clump * 0.7) - 0.5) * 0.24 + (luck(ivec3(ivec2(clump * 8.0), 5)) - 0.5) * 0.05;
      layer = green < 0.46 ? float(chance < 0.16 ? vTiles.w : vTiles.z) : green < 0.5 ? float(vMore.y) : float(chance < 0.12 ? vMore.x : chance < 0.4 ? vTiles.y : vTiles.x);
    }
    surface = texelOf(at, dFdx(at), dFdy(at), layer);
  } else if (vMore.z == ${SURFACE.water}) {
    float frame = floor(uTime / 0.8);
    vec2 at = vAt.xz * 32.0;
    vec2 cell = floor(vAt.xz / 3.0);
    // Neighbouring tiles change at different moments.
    bool second = mod(frame + cell.x + cell.y, 2.0) > 0.5;
    surface = texelOf(at, dFdx(at), dFdy(at), float(second ? vTiles.y : vTiles.x));
  } else ${PLAIN}
  if (vMore.z != ${SURFACE.water}) {
    // Large soft patches in steps, so that wide ground is not one flat colour.
    float patch_ = blur(floor(vAt.xz * 2.0) / 2.0 * 0.11) * 0.65 + blur(floor(vAt.xz * 4.0) / 4.0 * 0.37) * 0.35;
    surface.rgb *= 0.9 + floor(patch_ * 5.0) / 5.0 * 0.22;
    surface.rgb *= mix(vec3(1.0), vec3(0.68, 0.71, 0.78), uWet);
  }`;

const BLUR = `
  uniform sampler2D uLand;
  uniform vec2 uLandAt;
  // Soft noise from 0 to 1.
  float blur(vec2 at) {
    ivec2 i = ivec2(floor(at));
    vec2 f = fract(at);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(luck(ivec3(i, 3)), luck(ivec3(i + ivec2(1, 0), 3)), f.x), mix(luck(ivec3(i + ivec2(0, 1), 3)), luck(ivec3(i + ivec2(1, 1), 3)), f.x), f.y);
  }`;

/** The map of land use, for the shader. */
export function landTexture({ size, green }: LandUse): THREE.DataTexture {
  const texture = new THREE.DataTexture(green, size, size, THREE.RedFormat);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export const groundMaterial = (radius: number, light: Light, land: LandUse, landMap: THREE.DataTexture): THREE.MeshLambertMaterial =>
  cityMaterial(radius, light, 'ground', FLAT, (shader) => {
    shader.uniforms.uLand = { value: landMap };
    shader.uniforms.uLandAt = { value: new THREE.Vector2(land.origin, land.cell * land.size) };
    shader.fragmentShader = shader.fragmentShader.replace('//more', BLUR);
  });

/** The outline that no bridge is drawn in, with how many of its corners count and from which height up: that of the building one is in. */
export interface Without {
  corners: THREE.Vector2[];
  count: { value: number };
  from: { value: number };
}
/** Corners of that outline at most. */
export const WITHOUT = 48;
/** Whether a spot lies in it. */
const IS_WITHOUT = `uniform vec2 uWithout[${WITHOUT}];
uniform int uCorners;
uniform float uFrom;
bool isWithout(vec2 at) {
  bool within = false;
  for (int i = 0, j = uCorners - 1; i < uCorners; j = i++) {
    vec2 a = uWithout[i], b = uWithout[j];
    if ((a.y > at.y) != (b.y > at.y) && at.x < (b.x - a.x) * (at.y - a.y) / (b.y - a.y) + a.x) within = !within;
  }
  return within;
}
`;
const withoutIn = (w: Without): Record<string, THREE.IUniform> => ({ uWithout: { value: w.corners }, uCorners: w.count, uFrom: w.from });

/** Bridges, with a round opening wherever one lies between the camera and the person at `person`. */
export function bridgeMaterial(radius: number, light: Light, person: THREE.Vector3, landMap: THREE.DataTexture, without: Without, roofless: { value: number } = { value: 0 }): THREE.MeshLambertMaterial {
  return cityMaterial(radius, light, 'bridge', FLAT, (shader) => {
    // Decks never ask about land, but the shader has the question in it.
    Object.assign(shader.uniforms, { uPerson: { value: person }, uRoofless: roofless, ...withoutIn(without), uLand: { value: landMap }, uLandAt: { value: new THREE.Vector2(0, 1) } });
    shader.fragmentShader = shader.fragmentShader.replace('//more', `uniform vec3 uPerson;\nuniform float uRoofless;\n${IS_WITHOUT}${BLUR}`).replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
        // Trains and footbridges of the map go right through some halls. Whoever is in one sees the hall.
        if (uCorners > 0 && vAt.y > uFrom && isWithout(vAt.xz)) discard;
        // Whoever is on a platform does not look at its roof from above.
        if (uRoofless > 0.0 && vAt.y > uPerson.y + 2.05 && distance(vAt.xz, uPerson.xz) < uRoofless) discard;
        vec3 sight = uPerson - cameraPosition;
        float along = dot(vAt - cameraPosition, sight) / dot(sight, sight);
        // A deck lower than their chest hides no more than feet, and the one they stand on stays whole under them.
        if (vAt.y > uPerson.y + 0.2 && along > 0.0 && along < 0.98 && distance(vAt, cameraPosition + sight * along) < 2.2) discard;`,
    );
  });
}

/** The shade along the foot of walls, in four steps of whole texels. */
export function footMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      attribute float dark;
      varying float vDark;
      varying float vAway;
      void main() {
        vDark = dark;
        vec4 at = modelViewMatrix * vec4(position, 1.0);
        vAway = -at.z;
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      varying float vDark;
      varying float vAway;
      void main() {
        float step_ = floor(vDark * 4.0) / 4.0;
        gl_FragColor = vec4(0.03, 0.03, 0.06, step_ * 0.5 * (1.0 - smoothstep(100.0, 260.0, vAway)));
      }`,
  });
}

/** Things in the streets, many at once. Paint takes the thing's own colour; glass, lamps and tyres keep theirs. */
const THING = `
  {
    vec2 at = vUvs * 96.0;
    surface = texelOf(at, dFdx(at), dFdy(at), float(vTiles.x));
    if (vMore.z == ${SURFACE.cutout}) {
      // Far away a leaf is smaller than a pixel, and a card of them is half there.
      if (surface.a < 0.42) discard;
    } else {
      float own = smoothstep(0.02, 0.2, surface.a);
      vPaintNow = mix(vPaintNow, vec3(1.0), own);
      shine += surface.rgb * max(surface.a * 2.0 - 1.0, 0.0) * uNight * uPower * 1.5;
      // The lamps of a car that somebody left on.
      shine += surface.rgb * vLamps * smoothstep(0.27, 0.32, surface.a) * uNight * uPower * 2.2;
    }
    if (vMore.x == 1) surface.rgb *= vPaintNow;
  }`;

export function propMaterial(radius: number, light: Light, levels: THREE.DataTexture): THREE.MeshLambertMaterial {
  const material = cityMaterial(radius, light, 'props', `vec3 vPaintNow = vPaint;\n${THING}`, (shader) => {
    shader.uniforms.uLevels = { value: levels };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 paint;\nattribute float standsOn;\nuniform highp sampler2D uLevels;\nflat varying vec3 vPaint;\nflat varying float vLamps;')
      .replace(
        '//cut',
        `vPaint = pow(paint.rgb / 255.0, vec3(2.2));
        vLamps = paint.a / 255.0;
        // What stands on the roof of a building that is cut down is gone with it.
        if (standsOn > -0.5) {
          int which = int(standsOn + 0.5);
          int across = textureSize(uLevels, 0).x;
          if (texelFetch(uLevels, ivec2(which % across, which / across), 0).r < 1e4) transformed = vec3(0.0, -500.0, 0.0);
        }
        // And what stands on a platform is not seen by whoever is in the hall under it. The level there is less than 0.
        if (standsOn < -1.5) {
          int which = int(-standsOn - 1.5);
          int across = textureSize(uLevels, 0).x;
          float level = texelFetch(uLevels, ivec2(which % across, which / across), 0).r;
          if (level < -0.5 && instanceMatrix[3].y > -level - 1.0) transformed = vec3(0.0, -500.0, 0.0);
        }`,
      )
      .replace('//at', 'vAt = (instanceMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('//more', 'flat varying vec3 vPaint;\nflat varying float vLamps;')
      // Leaves are lit by which way the crown faces, from both of their sides.
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', `float faceDirection = gl_FrontFacing || vMore.z == ${SURFACE.cutout} ? 1.0 : - 1.0;`));
  });
  material.side = THREE.DoubleSide;
  material.userData.tiles = tileStack();
  return material;
}

/** What the panes of a car show of its inside, for the one that somebody sits in and for those whose glass is gone. */
export interface Seat {
  /** Whoever sits there, as they are seen from the camera: `SEATED.w` by `SEATED.h` pixels, their head at the top. */
  card: { value: THREE.Texture };
  /** The light on them. */
  light: { value: THREE.Color };
  /** 1 where the wheel is on the right of a car, -1 on the left. */
  hand: { value: number };
}
/** In `cab` of an instance: the windscreen is gone, the window beside the driver is, somebody sits in it, and the model is turned over from left to right. */
export const CAB = { screen: 1, window: 2, aboard: 4, over: 8 } as const;

/** How wide and high the drawing of whoever sits there is, in metres: a little smaller than in the street, because the heads of drawn people are large and would fill a window. */
const [CARD_WIDE, CARD_HIGH] = [1.52 * (SEATED.w / 72), 1.52 * (SEATED.h / 72)];
/**
 * How much of its way down a line of sight keeps inside a car. The camera looks at the street from above, and by all of it
 * one would see laps and seats, and never a face: people are drawn upright and turned to the camera everywhere else as well.
 */
const LEVELS_OUT = 0.16;
/** What is behind the glass: the nearest of whoever sits there, the seats and the wheel, along the line of sight. The panes are where they are, so nothing shows beside them or through the roof. */
const BEHIND_GLASS = `
  if (vCab > 0.5 && vTiles.x == ${tileIndex('car')} && surface.a > 0.15) {
    vec2 px = vUvs * 96.0;
    bool aside = px.y > ${glsl(CAR_AT.windows[1])};
    bool end = !aside && px.x > ${glsl(CAR_AT.pane[0])} && px.y > ${glsl(CAR_AT.pane[1])} && px.y < ${glsl(CAR_AT.pane[1] + CAR_AT.pane[3])};
    int has = int(vCab + 0.5);
    if (aside || end) {
      float high = floor(vFacts.w / 1000.0) / 100.0;
      float waist = mod(vFacts.w, 1000.0) / 100.0;
      vec3 seat = vec3(vFacts.x - ${glsl(CABIN.behind)}, min(high - ${glsl(CABIN.under)}, waist + ${glsl(CABIN.overSill)}), uHand * vFacts.z * ${glsl(CABIN.aside)});
      bool aboard = (has & ${CAB.aboard}) != 0;
      // The windscreen, or the window at the wheel, between the post before it and the one behind.
      bool gone = end ? (has & ${CAB.screen}) != 0 && vLocal.x > 0.0 : (has & ${CAB.window}) != 0 && vLocal.z * uHand > 0.0 && px.x > 48.0 && px.x < 92.0;
      // Splinters stand in the frame.
      if (gone) {
        vec2 grid = floor(px);
        float up = end ? (${glsl(CAR_AT.pane[1] + CAR_AT.pane[3])} - grid.y) : (92.0 - grid.y);
        float from = end ? min(grid.x - ${glsl(CAR_AT.pane[0])}, ${glsl(CAR_AT.pane[0] + CAR_AT.pane[2] - 1)} - grid.x) : min(grid.x - 48.0, 91.0 - grid.x);
        float tooth = luck(ivec3(int(grid.x * 0.5), end ? 3 : 5, 1)) * 5.0;
        gone = up > tooth && from > luck(ivec3(int(grid.y * 0.5), end ? 7 : 9, 2)) * 3.0;
      }
      if (aboard || gone) {
        vec3 sight = vLocal - vEye;
        float flatly = max(length(sight.xz), 1e-3);
        vec2 way = sight.xz / flatly;
        float drop = clamp(sight.y / flatly, -2.0, 2.0) * ${glsl(LEVELS_OUT)};
        vec3 ray = vec3(way.x, drop, way.y);
        ray += vec3(lessThan(abs(ray), vec3(1e-4))) * 1e-4;
        float most = 99.0;
        vec3 ink = vec3(0.012, 0.013, 0.018);
        float own = 0.0;
        // Backs of seats with their head rests, two and two, and the wheel.
        for (int k = 0; k < 8; k++) {
          bool rest = (k & 1) != 0;
          float z = (k & 2) != 0 ? seat.z : -seat.z;
          float x = seat.x - 0.3 - ((k & 4) != 0 ? 0.95 : 0.0);
          if (x - 0.1 < vFacts.y) continue;
          vec3 low = vec3(x - (rest ? 0.02 : 0.05), rest ? waist + 0.08 : 0.3, z - (rest ? 0.11 : 0.23));
          vec3 top = vec3(x + (rest ? 0.05 : 0.07), rest ? waist + 0.27 : waist + 0.06, z + (rest ? 0.11 : 0.23));
          vec3 a = (low - vLocal) / ray;
          vec3 b = (top - vLocal) / ray;
          vec3 near = min(a, b);
          vec3 far = max(a, b);
          float t = max(max(near.x, near.y), near.z);
          if (t < 0.0 || t > min(min(far.x, far.y), far.z) || t >= most) continue;
          most = t;
          ink = (t == near.x ? vec3(0.05, 0.052, 0.062) : vec3(0.032, 0.033, 0.042)) * (rest ? 1.2 : 1.0);
        }
        float at = (seat.x + 0.44 - vLocal.x) / ray.x;
        if (at > 0.0 && at < most) {
          vec3 rim = vLocal + ray * at - vec3(0.0, waist - 0.15, seat.z);
          float off = length(vec2(rim.y, rim.z));
          if (off > 0.155 && off < 0.195) { most = at; ink = vec3(0.01, 0.01, 0.012); }
        }
        if (aboard) {
          // Upright on their seat, turned to the camera.
          vec2 facing = normalize(vEye.xz - seat.xz + vec2(1e-4, 0.0));
          float to = dot(seat.xz - vLocal.xz, facing) / min(dot(way, facing), -1e-3);
          vec3 there = vLocal + ray * to;
          vec2 spot = vec2(dot(there.xz - seat.xz, vec2(facing.y, -facing.x)) / ${glsl(CARD_WIDE)} + 0.5, (seat.y - there.y) / ${glsl(CARD_HIGH)} + ${glsl(SEATED.head / SEATED.h)});
          if (to > 0.0 && to < most && spot.x > 0.0 && spot.x < 1.0 && spot.y > 0.0 && spot.y < 1.0) {
            vec4 card = texelFetch(uCard, ivec2(spot * vec2(${glsl(SEATED.w)}, ${glsl(SEATED.h)})), 0);
            if (card.a > 0.5) { most = to; ink = card.rgb; own = 1.0; }
          }
        }
        if (most > 98.0) {
          // Nothing in the way: out at the other side, or what is dark under the sills.
          float reach = min((sign(way.x) > 0.0 ? vFacts.x - vLocal.x : vFacts.y - vLocal.x) / ray.x, (sign(way.y) * vFacts.z - vLocal.z) / ray.z);
          own = vLocal.y + drop * max(reach, 0.0) > waist ? -1.0 : 0.0;
        }
        // What glances off the glass lies over it all.
        float glance = gone ? 0.0 : own < -0.5 ? 1.0 : smoothstep(0.06, 0.2, dot(surface.rgb, vec3(0.3, 0.59, 0.11))) * 0.32 + 0.2;
        if (own < -0.5 && gone) { ink = surface.rgb * 0.5; own = 0.0; }
        if (own > 0.5) {
          // A face is told from what glances off the glass before it.
          glance *= 0.7;
          shine += ink * uSeatLight * (1.0 - glance) * 0.95;
          surface.rgb *= glance;
        } else if (own > -0.5) surface.rgb = mix(ink, surface.rgb, glance);
      }
    }
  }`;

/**
 * What is ridden and driven: as the things of the street, but its lamps have a battery of their own, and on a floor below
 * ground (`standsOn` of -1.3) it has the light of that floor in place of the sky's. The panes of one that somebody sits in
 * can be looked through.
 */
export function vehicleMaterial(radius: number, light: Light, levels: THREE.DataTexture, below: { value: THREE.Color }, seat: Seat): THREE.MeshLambertMaterial {
  const material = propMaterial(radius, light, levels);
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    Object.assign(shader.uniforms, { uBelow: below, uCard: seat.card, uSeatLight: seat.light, uHand: seat.hand });
    const varying = 'flat varying float vLamps;\nflat varying float vBelow;\nflat varying float vCab;\nflat varying vec3 vEye;\nvarying vec3 vLocal;';
    shader.vertexShader = shader.vertexShader.replace('flat varying float vLamps;', `attribute float cab;\n${varying}`).replace(
      'vLamps = paint.a / 255.0;',
      `vLamps = paint.a / 255.0;
        vBelow = standsOn < -1.2 && standsOn > -1.5 ? 1.0 : 0.0;
        vCab = cab;
        // One that is turned over has its left and right as they are in the street.
        float over = cab > ${glsl(CAB.over - 0.5)} ? -1.0 : 1.0;
        vLocal = vec3(transformed.xy, transformed.z * over);
        vec3 eye = cameraPosition - instanceMatrix[3].xyz;
        vEye = vec3(dot(eye, instanceMatrix[0].xyz), dot(eye, instanceMatrix[1].xyz), dot(eye, instanceMatrix[2].xyz) * over);`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace('flat varying float vLamps;', `${varying}\nuniform vec3 uBelow;\nuniform sampler2D uCard;\nuniform vec3 uSeatLight;\nuniform float uHand;`)
      .replace('surface.a) * uNight * uPower * 2.2;', 'surface.a) * max(uNight, vBelow) * 2.2;')
      .replace('float faceDirection = gl_FrontFacing', `float faceDirection = gl_FrontFacing != (vCab > ${glsl(CAB.over - 0.5)})`)
      .replace(
        'if (uTorch.w > 0.0) shine',
        `${BEHIND_GLASS}
        if (vBelow > 0.5) {
          vec3 way = abs(normalize(cross(dFdx(vAt), dFdy(vAt))));
          shine += surface.rgb * vTint * uBelow * (way.y > 0.6 ? 1.0 : mix(0.72, 0.86, way.x * way.x));
        }
        if (uTorch.w > 0.0) shine`,
      )
      .replace('diffuseColor.rgb = surface.rgb * vTint;', 'diffuseColor.rgb = surface.rgb * vTint * (1.0 - vBelow);');
  };
  material.customProgramCacheKey = () => 'city vehicles';
  return material;
}

/** Metres over its floor at which the train is cut that somebody is in. */
const TRAIN_CUT = 1.02;
/**
 * The cars of trains, many at once, in the colours of their livery. Of the train that the person is in the roof is gone
 * and the side toward the camera is cut at their hips; every other opens around the line of sight, as bridges do.
 */
const CARRIAGE = `
  {
    // From the hall under them nobody sees the trains.
    if (vUnder < 0.5 && uCorners > 0 && vAt.y > uFrom && isWithout(vAt.xz)) discard;
    if (vTrain > -0.5 && abs(vTrain - uAboard) < 0.5) {
      if (vLocal.y > ${glsl(TRAIN_CUT)} && (vLocal.z * vToward > -1.3 || vLocal.y > 2.16)) discard;
    } else {
      vec3 sight = uPerson - cameraPosition;
      float along = dot(vAt - cameraPosition, sight) / dot(sight, sight);
      if (vAt.y > uPerson.y + 0.2 && along > 0.0 && along < 0.98 && distance(vAt, cameraPosition + sight * along) < 2.0) discard;
    }
    vec2 at = vUvs * 96.0;
    surface = texelOf(at, dFdx(at), dFdy(at), float(vTiles.x));
    vec3 paint = vMore.x == ${PAINTED.body} && vMore.z == ${FACE.inside} ? vec3(0.74) : vMore.x == ${PAINTED.body} ? (vLocal.y > 0.4 && vLocal.y < 0.78 ? vLiveryB : vLiveryA) : vMore.x == ${PAINTED.doors} ? vLiveryC : vLiveryD;
    float glows = 0.0;
    if (vMore.y != ${READ.plain}) {
      if (surface.a < 0.16) discard;
      surface.rgb *= mix(paint * 1.35, vec3(1.0), smoothstep(0.42, 0.56, surface.a));
      glows = smoothstep(0.72, 0.9, surface.a) * uPower;
    }
    // Its lamps burn as long as the wire over it has power.
    float lamps = uPower * max(uNight, vUnder);
    vec3 way = abs(normalize(cross(dFdx(vAt), dFdy(vAt))));
    float turned = way.y > 0.6 ? 1.0 : mix(0.8, 0.9, way.x * way.x);
    shine += surface.rgb * vTint * glows * (0.5 + 0.7 * max(uNight, vUnder));
    if (vUnder > 0.5) {
      vec3 light = mix(uDark, uLamps, uPower) * turned * (vMore.z == ${FACE.inside} ? 1.15 : 0.9);
      shine += surface.rgb * vTint * light;
      if (uTorch.w > 0.0) shine += surface.rgb * vTint * torchAt(vAt);
      surface = vec4(0.0);
    } else if (vMore.z == ${FACE.inside}) {
      shine += surface.rgb * vTint * vec3(1.0, 0.88, 0.68) * lamps * 0.62 * turned;
      // Under a roof there is less of the sky.
      surface.rgb *= 0.82;
    }
    surface.a = 0.0;
  }`;
export function trainMaterial(radius: number, light: Light, person: THREE.Vector3, aboard: { value: number }, without: Without): THREE.MeshLambertMaterial {
  const varying = 'varying vec3 vLocal;\nflat varying float vToward;\nflat varying float vTrain;\nflat varying float vUnder;\nflat varying vec3 vLiveryA;\nflat varying vec3 vLiveryB;\nflat varying vec3 vLiveryC;\nflat varying vec3 vLiveryD;';
  const material = cityMaterial(radius, light, 'trains', CARRIAGE, (shader) => {
    Object.assign(shader.uniforms, { uPerson: { value: person }, uAboard: aboard, ...withoutIn(without) });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 livery;\nattribute vec4 car;\n${varying}\nvec3 unpacked(float c) { return pow(vec3(floor(c / 65536.0), mod(floor(c / 256.0), 256.0), mod(c, 256.0)) / 255.0, vec3(2.2)); }`)
      .replace(
        '//cut',
        `vLiveryA = unpacked(livery.x);
        vLiveryB = unpacked(livery.y);
        vLiveryC = unpacked(livery.z);
        vLiveryD = unpacked(livery.w);
        int what = int(more.w + 0.5);
        int has = int(car.x + 0.5);
        bool front = (has & 1) != 0;
        bool rear = (has & 2) != 0;
        bool gone = (what == ${PART.frontCab} && !front) || (what == ${PART.frontWay} && front) || (what == ${PART.rearCab} && !rear) || (what == ${PART.rearWay} && rear) || (what == ${PART.wheels} && (has & 4) == 0) || (what == ${PART.frontChair} && (has & 16) == 0) || (what == ${PART.rearChair} && (has & 32) == 0);
        if (what == ${PART.leafLeft}) transformed.x -= car.z * ${glsl(SLIDES)};
        if (what == ${PART.leafRight}) transformed.x += car.z * ${glsl(SLIDES)};
        vLocal = transformed;
        vTrain = car.y;
        vUnder = (has & 8) != 0 ? 1.0 : 0.0;
        // Which of its sides the camera is on.
        vToward = sign(dot(cameraPosition - instanceMatrix[3].xyz, instanceMatrix[2].xyz));
        if (gone) transformed = vec3(0.0, -500.0, 0.0);`,
      )
      .replace('//at', 'vAt = (instanceMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('//more', `uniform vec3 uPerson;\nuniform float uAboard;\nuniform vec3 uLamps;\nuniform vec3 uDark;\n${IS_WITHOUT}${varying}`);
  }, 'inside');
  material.side = THREE.DoubleSide;
  return material;
}

/** The light of a street lamp on the ground: rings of warm light, seen only at night. */
export function poolMaterial(light: Light): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uNight: light.uNight, uPower: light.uPower },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vOff;
      varying float vAway;
      void main() {
        vOff = position.xz / 6.5;
        vec4 at = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vAway = -at.z;
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      uniform float uNight;
      uniform float uPower;
      varying vec2 vOff;
      varying float vAway;
      void main() {
        vec2 texel = floor(vOff * 104.0) / 104.0;
        float off = length(texel);
        // Steps, with a checked edge between one and the next.
        float checked = mod(floor(vOff.x * 104.0) + floor(vOff.y * 104.0), 2.0) * 0.5;
        float level = max(0.0, floor((1.0 - off) * 7.0 + checked) / 7.0);
        gl_FragColor = vec4(vec3(1.0, 0.66, 0.34) * level * level * 0.42 * uNight * uPower * (1.0 - smoothstep(140.0, 420.0, vAway)), 1.0);
      }`,
  });
}

/** The boards with names. They shine a little at night, and go with their building when it is cut down. */
export function signMaterial(radius: number, light: Light, levels: THREE.DataTexture, names: THREE.Texture): THREE.MeshLambertMaterial {
  const pick = `
  surface = vec4(texture(uNames, vUvs).rgb, 0.0);
  shine += surface.rgb * uNight * uPower * 0.85;`;
  const material = cityMaterial(radius, light, 'signs', pick, (shader) => {
    Object.assign(shader.uniforms, { uLevels: { value: levels }, uNames: { value: names } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float building;\nuniform highp sampler2D uLevels;').replace(
      '//cut',
      `int which = int(building + 0.5);
        int across = textureSize(uLevels, 0).x;
        if (texelFetch(uLevels, ivec2(which % across, which / across), 0).r < 1e4) transformed = vec3(0.0, -50.0, 0.0);`,
    );
    shader.fragmentShader = shader.fragmentShader.replace('//more', 'uniform sampler2D uNames;');
  });
  material.side = THREE.DoubleSide;
  return material;
}

/** Light that falls out of the fronts of shops onto the ground, by night. */
export function spillMaterial(light: Light): THREE.ShaderMaterial {
  const material = footMaterial();
  material.uniforms = { uNight: light.uNight, uLit: light.uLit, uPower: light.uPower };
  material.blending = THREE.AdditiveBlending;
  material.fragmentShader = `
    uniform float uNight;
    uniform float uLit;
    uniform float uPower;
    varying float vDark;
    varying float vAway;
    void main() {
      float level = floor(vDark * 7.0 + 0.5) / 7.0;
      gl_FragColor = vec4(vec3(1.0, 0.7, 0.4) * level * level * 0.2 * uNight * uPower * min(1.0, uLit * 1.8) * (1.0 - smoothstep(100.0, 260.0, vAway)), 1.0);
    }`;
  return material;
}

/** What a floor tells its materials: how high its walls are drawn, and where the lamps of its halls shine. */
export interface Inner {
  levels: THREE.DataTexture;
  pools: THREE.DataTexture;
  /** The corner of `pools` in metres, and how many squares it has. */
  box: THREE.Vector4;
  /** Which room each square is of, its corner in metres and the side of a square: 0 where nobody knows. */
  map: THREE.DataTexture;
  mapBox: THREE.Vector4;
  /** For each room whether its lamps burn, and how much of the day comes in. */
  lights: THREE.DataTexture;
  /** The room that the person stands in with their own lamp, or -2 for none on this floor. */
  torchRoom: { value: number };
}

/**
 * Large halls are lit in pools, as `poolAt` in `src/sim/building/pools.ts` says: a dim room with rings of light, by day
 * too, because no window is near. Everywhere else it is 1.
 */
const POOLS = `
  uniform mediump sampler2D uPools;
  uniform vec4 uPoolBox;
  uniform vec3 uIndoor;
  uniform sampler2D uRoomMap;
  uniform vec4 uMapBox;
  uniform sampler2D uRoomLights;
  uniform vec3 uDay;
  uniform vec3 uLamps;
  uniform vec3 uDark;
  uniform int uTorchRoom;
  int roomIn(vec2 at) {
    ivec2 to = ivec2(floor((at - uMapBox.xy) / uMapBox.z));
    ivec2 size = textureSize(uRoomMap, 0);
    if (to.x < 0 || to.y < 0 || to.x >= size.x || to.y >= size.y) return -1;
    vec2 two = texelFetch(uRoomMap, to, 0).rg * 255.0;
    return int(two.x + two.y * 256.0 + 0.5) - 1;
  }
  int roomOf(vec3 at) {
    if (uMapBox.z <= 0.0) return -1;
    // A wall belongs to the room that one sees it from, and at the edge of the floor to the one behind it.
    vec3 way = normalize(cross(dFdx(at), dFdy(at)));
    if (dot(way, cameraPosition - at) < 0.0) way = -way;
    vec2 off = length(way.xz) > 0.3 ? way.xz * uMapBox.z * 0.85 : vec2(0.0);
    int room = roomIn(at.xz + off);
    if (room < 0) room = roomIn(at.xz - off * 1.4);
    for (int i = 0; i < 4 && room < 0; i++) room = roomIn(at.xz + vec2(float(i & 1) * 2.0 - 1.0, float(i >> 1) * 2.0 - 1.0) * uMapBox.z);
    return room;
  }
  // The light in a room, and whether its lamps burn.
  vec3 roomLight(int room, out float on) {
    on = 1.0;
    if (room < 0) return uIndoor;
    vec2 own = texelFetch(uRoomLights, ivec2(room % 128, room / 128), 0).rg;
    on = step(0.5, own.r);
    return mix(uDay * max(on, mix(0.16, 1.0, own.g)), mix(uDark, uLamps, on), max(uNight, (1.0 - own.g) * (1.0 - on) * 0.4));
  }
  vec3 torchIn(int room, vec3 at) {
    return uTorch.w <= 0.0 ? vec3(0.0) : torchAt(at) * (room == uTorchRoom || room < 0 ? 1.0 : 0.3);
  }
  // Walls of a room beside a hall touch its squares: they are lit by their own room when its lamps are off.
  float poolAt(vec2 at, int room, float on) {
    vec2 to = (at - uPoolBox.xy) / ${POOL_CELL.toFixed(2)};
    if (to.x < 0.0 || to.y < 0.0 || to.x >= uPoolBox.z || to.y >= uPoolBox.w) return 1.0;
    float lamp = texelFetch(uPools, ivec2(to), 0).g * 255.0;
    if (lamp < 0.5) return 1.0;
    if (room >= 0 && on < 0.5 && texelFetch(uRoomLights, ivec2(room % 128, room / 128), 0).r > 0.1) return 1.0;
    float near = floor(texture(uPools, (floor(at * 16.0) / 16.0 - uPoolBox.xy) / ${POOL_CELL.toFixed(2)} / uPoolBox.zw).r * 6.0 + 0.5) / 6.0;
    return mix(0.64, mix(0.74, 1.14, near), on) + near * on * uNight * 0.45;
  }`;
const poolUniforms = ({ pools, box, map, mapBox, lights, torchRoom }: Inner): Record<string, { value: unknown }> => ({ uPools: { value: pools }, uPoolBox: { value: box }, uRoomMap: { value: map }, uMapBox: { value: mapBox }, uRoomLights: { value: lights }, uTorchRoom: torchRoom });

/**
 * Rooms, stairs and doors inside. Walls are measured from the foot of their storey, like those outside, and are cut one
 * by one: `building` is the number of the wall. No sun comes in: rooms have a light of their own, a little different on
 * each side so that corners show.
 */
const ROOM = `
  {
    vec2 at = vUvs * 96.0;
    vec2 dx = dFdx(at);
    vec2 dy = dFdy(at);
    if (vMore.z == ${SURFACE.wall} || vMore.z == ${SURFACE.cutout}) {
      float f = vAt.y - vFacts.x;
      float row = 96.0 - f * 32.0;
      if (row < 24.0) {
        float down = (vFacts.y - f) * 32.0;
        if (vFacts.y * 32.0 >= 80.0) row = down < 8.0 ? clamp(down, 0.5, 7.5) : clamp(8.0 + mod(row - 8.0, 16.0), 8.5, 23.5);
      }
      vec2 smoothly = vec2(vUvs.x, -vAt.y) * 32.0;
      dx = dFdx(smoothly);
      dy = dFdy(smoothly);
      at = vec2(vUvs.x * 32.0, clamp(row, 0.5, 95.5));
    }
    surface = texelOf(at, dx, dy, float(vTiles.x));
    if (vMore.z == ${SURFACE.cutout} && surface.a < 0.25) discard;
    if (vMore.x > 0) {
      // The marks of its years, one of two tiles for each three metres, and now and then the other way round. The more there are of them the older it is.
      bool upright = vMore.z == ${SURFACE.wall};
      float which = luck(upright ? ivec3(int(floor(vUvs.x / 3.0)), int(vFacts.z + 0.5), 71) : ivec3(ivec2(floor(vUvs)), 72));
      if (fract(which * 7.0) < 0.5) at.x = -at.x;
      vec4 mark = texelOf(at, dx, dy, float(upright ? (which < 0.5 ? ${insideIndex('wear-wall-a')} : ${insideIndex('wear-wall-b')}) : (which < 0.5 ? ${insideIndex('wear-floor-a')} : ${insideIndex('wear-floor-b')})));
      float years = 1.0 - float(vMore.x) / 255.0;
      surface.rgb = mix(surface.rgb, mark.rgb, 0.5 * smoothstep(years - 0.05, years + 0.05, mark.a) * step(0.01, mark.a));
    }
    if (vInside > 0.5) surface = vec4(0.02, 0.018, 0.024, 0.0);
    //stairs
    vec3 way = abs(normalize(cross(dFdx(vAt), dFdy(vAt))));
    float side = way.y > 0.6 ? 1.0 : mix(0.8, 0.9, way.x * way.x);
    int room = roomOf(vAt);
    float on;
    vec3 light = roomLight(room, on);
    if (vMore.y == ${TINTED} || vMore.y == ${MOVES}) surface.rgb *= vTint;
    shine += surface.rgb * (light * side * poolAt(vAt.xz, room, on) + torchIn(room, vAt)) + surface.rgb * max(surface.a * 2.0 - 1.0, 0.0) * 0.6 * uPower;
    if (vMore.z == ${SURFACE.wall} && vAt.y > vLevel - 0.09) shine = vec3(0.012, 0.01, 0.014);
    surface = vec4(0.0);
  }`;

/**
 * `leaves` are those of doors to the street, which wear the city's tiles and stand in its light. `stairs` are not
 * pressed down to where they are cut, as walls are: what is above is left out.
 */
export function roomMaterial(radius: number, light: Light, inner: Inner, what: 'rooms' | 'stairs' | 'leaves' = 'rooms'): THREE.MeshLambertMaterial {
  const outside = what === 'leaves';
  const lit = `int layer = vTiles.x;
    int own = int(vFacts.z + 0.5);
    int bay = int(vFacts.w + 0.5);
    int storey = 0;
    ${LAMP_BEHIND}
    shine += surface.rgb * max(surface.a * 2.0 - 1.0, 0.0) * uNight * uPower * 1.6;
    surface.rgb *= mix(0.72, 1.0, smoothstep(0.0, 0.9, floor(vAt.y * 16.0) / 16.0));`;
  const pick = what === 'stairs' ? ROOM.replace('//stairs', 'if (vAt.y > vLevel) discard;') : outside ? ROOM.replace(/int room = roomOf[\s\S]*?0\.6 \* uPower;/, lit).replace('surface = vec4(0.0);', '') : ROOM;
  const material = cityMaterial(radius, light, what, pick, (shader) => {
    Object.assign(shader.uniforms, poolUniforms(inner), { uLevels: { value: inner.levels } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float building;\nuniform highp sampler2D uLevels;\nflat varying float vLevel;\nflat varying float vInside;${what === 'stairs' ? '\nuniform float uTime;\nuniform float uPower;' : ''}`)
      .replace(
        '//cut',
        `int which = int(building + 0.5);
        int across = textureSize(uLevels, 0).x;
        float level = texelFetch(uLevels, ivec2(which % across, which / across), 0).r;
        vLevel = level;
        int how = int(more.w + 0.5);
        ${what === 'stairs' ? `if (int(more.y + 0.5) == ${MOVES} && uPower > 0.5) {
          transformed += facts.xyz * fract(uTime * ${glsl(CARRIES)} / length(facts.xyz));
          transformed.y = min(transformed.y, facts.w);
        }` : ''}
        vInside = how == ${CUT.cap} || how == ${CUT.gone} ? ${outside ? '0.0' : `(tiles.x == ${glsl(insideIndex('stair-side'))} ? 1.0 : 0.0)`} : 0.0;
        if (level < 1e4) {
          if (how == ${CUT.gone}) transformed = vec3(0.0, -50.0, 0.0);
          ${what === 'stairs' ? '' : 'else transformed.y = min(transformed.y, level);'}
        }`,
      );
    shader.fragmentShader = shader.fragmentShader.replace('//more', 'flat varying float vLevel;\nflat varying float vInside;' + POOLS);
  }, outside ? 'city' : 'inside');
  // Where a floor or a wall inside ends on the line of the outside, the outside is what one sees.
  material.polygonOffset = !outside;
  material.polygonOffsetFactor = material.polygonOffsetUnits = 1;
  material.side = THREE.DoubleSide;
  return material;
}

/**
 * Furniture: small pictures side by side on a tile, in texels. Light grey takes the colour of the piece; what shines by a
 * little keeps its own, and what shines a lot is lit once `more.y` says that there is a light in its room.
 */
const FURNITURE = `
  {
    vec2 at = vUvs;
    surface = texelOf(at, dFdx(at), dFdy(at), float(vTiles.x));
    float own;
    float lit = 0.0;
    if (vMore.x == 1) {
      if (surface.a < 0.3) discard;
      own = step(0.66, surface.a);
    } else {
      own = smoothstep(0.02, 0.2, surface.a);
    }
    int room = roomOf(vAt);
    float on;
    vec3 light = roomLight(room, on);
    // What somebody left on shines without the lamps of its room.
    if (vMore.x != 1) lit = max(surface.a * 2.0 - 1.0, 0.0) * (vMore.y == 0 ? 1.0 : room < 0 ? step(float(vMore.y) / 255.0, uLit) : on) * uNight * uPower;
    surface.rgb *= mix(vTint * 1.35, vec3(1.0), own);
    if (vMore.z > 0) {
      // Faded, and chipped where one is near enough to see it.
      float worn = float(vMore.z) / 255.0;
      vec2 wide = abs(dFdx(at)) + abs(dFdy(at));
      surface.rgb *= mix(vec3(1.0), vec3(0.93, 0.89, 0.82), worn);
      surface.rgb *= 1.0 - step(luck(ivec3(ivec2(floor(at)), vTiles.x)), worn * 0.13) * (1.0 - smoothstep(0.6, 1.6, max(wide.x, wide.y))) * 0.3;
    }
    vec3 way = abs(normalize(cross(dFdx(vAt), dFdy(vAt))));
    float side = way.y > 0.6 ? 1.06 : mix(0.74, 0.88, way.x * way.x);
    shine += surface.rgb * (light * side * poolAt(vAt.xz, room, on) * (1.0 - lit) + torchIn(room, vAt)) + surface.rgb * vec3(1.0, 0.84, 0.6) * lit * 1.5;
    surface = vec4(0.0);
  }`;

export function furnitureMaterial(radius: number, light: Light, inner: Inner): THREE.MeshLambertMaterial {
  const material = cityMaterial(radius, light, 'furniture', FURNITURE, (shader) => {
    Object.assign(shader.uniforms, poolUniforms(inner), { uLevels: { value: inner.levels } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float building;\nuniform highp sampler2D uLevels;').replace(
      '//cut',
      `int which = int(building + 0.5);
        int across = textureSize(uLevels, 0).x;
        float level = texelFetch(uLevels, ivec2(which % across, which / across), 0).r;
        if (level < 1e4) {
          if (int(more.w + 0.5) == ${CUT.gone}) transformed = vec3(0.0, -50.0, 0.0);
          // What stood over something else still lies over it, by a hair.
          else transformed.y = min(transformed.y, level + max(0.0, transformed.y - level) * 0.006);
        }`,
    );
    shader.fragmentShader = shader.fragmentShader.replace('//more', POOLS);
  }, 'inside');
  material.side = THREE.DoubleSide;
  return material;
}

/** The light of a lamp on the floor of its room: rings of warm light, by night, where somebody has it on. */
export function lampMaterial(light: Light, { lights }: Pick<Inner, 'lights'>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uNight: light.uNight, uRoomLights: { value: lights } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec2 off;
      attribute float room;
      uniform sampler2D uRoomLights;
      varying vec2 vOff;
      varying float vLamp;
      void main() {
        vOff = off;
        int own = int(room + 0.5);
        vLamp = texelFetch(uRoomLights, ivec2(own % 128, own / 128), 0).r;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uNight;
      varying vec2 vOff;
      varying float vLamp;
      void main() {
        // Whole texels, in six steps.
        float far = length((floor(vOff * 16.0) + 0.5) / 16.0) / 2.6;
        if (far > 1.0 || vLamp < 0.5) discard;
        float level = floor((1.0 - far) * 6.0 + 0.5) / 6.0;
        gl_FragColor = vec4(vec3(1.0, 0.62, 0.3) * level * level * 0.34 * uNight, 1.0);
      }`,
  });
}

/** The sun on a floor, through the window that a corner names, by the same rule as `sunOn` in `src/sim/building/sunspots.ts`. The floor under it grows lighter. */
export function beamMaterial(light: Light): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uToSun: light.uToSun, uBeam: light.uBeam },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.OneFactor,
    vertexShader: `
      attribute vec4 ends;
      attribute vec3 edges;
      flat varying vec4 vEnds;
      flat varying vec3 vEdges;
      varying vec2 vSpot;
      void main() {
        vEnds = ends;
        vEdges = edges;
        vSpot = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uToSun;
      uniform vec3 uBeam;
      flat varying vec4 vEnds;
      flat varying vec3 vEdges;
      varying vec2 vSpot;
      void main() {
        float level = length(uToSun.xz);
        float rise = uToSun.y / level;
        if (rise <= max(0.0, vEdges.z)) discard;
        vec2 way = uToSun.xz / level;
        // Whole texels.
        vec2 at = (floor(vSpot * 32.0) + 0.5) / 32.0;
        vec2 wall = vEnds.zw - vEnds.xy;
        float across = way.x * wall.y - way.y * wall.x;
        if (abs(across) < 1e-4) discard;
        vec2 to = vEnds.xy - at;
        float far = (to.x * wall.y - to.y * wall.x) / across;
        float along = (to.x * way.y - to.y * way.x) / across;
        float up = far * rise;
        if (far <= 0.0 || along < 0.0 || along > 1.0 || up < vEdges.x || up > vEdges.y) discard;
        // The frame around the glass, and one bar for so many metres of it.
        float wide = length(wall);
        float panes = max(1.0, floor(wide / 1.3 + 0.5));
        float bar = abs(fract(along * panes + 0.5) - 0.5) * wide / panes;
        if (bar < 0.04 || up < vEdges.x + 0.05 || up > vEdges.y - 0.05) discard;
        gl_FragColor = vec4(uBeam * (1.0 - smoothstep(2.5, 5.2, abs(dot(at - vEnds.xy, vec2(-wall.y, wall.x)) / wide))), 1.0);
      }`,
  });
}
