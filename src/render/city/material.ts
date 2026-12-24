import * as THREE from 'three';
import { FRONTS, tileIndex } from '../../content/surfaces.ts';
import { CUT, FLOOR, SURFACE } from '../../sim/city/mesh.ts';
import { tileStack } from './tiles.ts';

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

/** Past the edge of the place the land is gone in this many metres. */
const FADE = 260;

/** What every surface of the city is told each frame. All materials share these objects. */
export interface Light {
  /** The share of windows with a light behind them. */
  uLit: { value: number };
  /** From 0 to 1: how far lamps, signs and windows stand out from the daylight. */
  uNight: { value: number };
  uWet: { value: number };
  /** Seconds, for water. */
  uTime: { value: number };
}

export const createLight = (): Light => ({ uLit: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 } });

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

/**
 * Surfaces from the stack of tiles, in the light of the hour. The haze grows with distance and, wherever the camera
 * is, from the edge of the place outward, so that the land never ends in a line.
 *
 * `pick` is GLSL that sets `vec4 surface` (colour in linear light, and in alpha how much it shines) and may add to
 * `vec3 shine`. It finds the varyings written below.
 */
export function cityMaterial(radius: number, light: Light, name: string, pick: string, change?: (shader: Shader) => void): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, light, { uEdge: { value: radius }, uTiles: { value: tileStack() } });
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
        vAt = transformed;`,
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
        uniform float uNight;
        uniform float uWet;
        uniform float uTime;
        ${TEXEL}
        //more`,
      )
      .replace(
        '#include <color_fragment>',
        `vec4 surface = vec4(1.0);
        vec3 shine = vec3(0.0);
        ${pick}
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
    shine += surface.rgb * max(surface.a * 2.0 - 1.0, 0.0) * uNight * 1.6;
  }`;

const FIRST_FRONT = tileIndex(`${FRONTS[0]}-open`);
const LAST_FRONT = FIRST_FRONT + FRONTS.length * 2 - 1;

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
    bool blank = bay < 0 || bay >= bays || storey >= count || foot + tall * 0.5 < vWalls.z;
    int layer = vTiles.y;
    if (blank) layer = vTiles.w;
    else if (storey == count - 1 && row < 8.0) layer = vTiles.z;
    else if (storey == 0 && above == 1 && vTiles.x != vTiles.y) {
      layer = vTiles.x;
      if (vDoor != 255 && bay >= vDoor && (bay - vDoor) % 8 == 0) layer = vMore.x;
    } else if (luck(ivec3(own, bay, storey)) < (vMore.y == vTiles.w ? 0.5 : 0.03 + 0.12 * luck(ivec3(own, 0, 99)))) layer = vMore.y;
    vec2 smoothly = vec2(vUvs.x, -vAt.y) * 32.0;
    surface = texelOf(vec2(vUvs.x * 32.0, row), dFdx(smoothly), dFdy(smoothly), float(layer));
    bool shop = layer >= ${FIRST_FRONT} && layer <= ${LAST_FRONT};
    float share = shop ? min(1.0, uLit * 1.7) : uLit;
    float draw = luck(ivec3(own + 7, bay, storey));
    if (draw < share) {
      float kind = luck(ivec3(own + 13, bay, storey));
      vec3 lamp = shop ? vec3(1.0, 0.8, 0.52) : kind < 0.55 ? vec3(1.0, 0.62, 0.28) : kind < 0.85 ? vec3(1.0, 0.82, 0.5) : vec3(0.62, 0.78, 1.0);
      float bright = dot(surface.rgb, vec3(0.3, 0.59, 0.11));
      float open = min(surface.a * 2.0, 1.0) * step(surface.a, 0.6);
      shine += lamp * (surface.rgb * 1.3 + bright * 0.9 + 0.2) * open * mix(0.12, 0.95, uNight);
    }
    shine += surface.rgb * max(surface.a * 2.0 - 1.0, 0.0) * uNight * 1.6;
    // Dirt from the street, and the shade where a wall meets the ground.
    surface.rgb *= mix(0.72, 1.0, smoothstep(0.0, 0.9, floor(vAt.y * 16.0) / 16.0));
    if (vAt.y > vLevel - 0.09) surface.rgb = vec3(0.012, 0.01, 0.014);
  } else ${PLAIN}
  if (vInside > 0.5) { surface = vec4(0.02, 0.018, 0.024, 0.0); shine = vec3(0.0); }`;

/**
 * Walls, roofs and trims, which can be cut down. \`building\` has a place in \`levels\` that says how high the building
 * is drawn, and \`more.w\` says what a cut does to each corner.
 */
export function buildingMaterial(radius: number, light: Light, levels: THREE.DataTexture): THREE.MeshLambertMaterial {
  const material = cityMaterial(radius, light, 'building', WALL, (shader) => {
    shader.uniforms.uLevels = { value: levels };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 walls;
        attribute float building;
        uniform highp sampler2D uLevels;
        flat varying vec4 vWalls;
        flat varying float vLevel;
        flat varying float vInside;`,
      )
      .replace(
        '//cut',
        `vWalls = walls;
        vInside = 0.0;
        int which = int(building + 0.5);
        int across = textureSize(uLevels, 0).x;
        float level = texelFetch(uLevels, ivec2(which % across, which / across), 0).r;
        vLevel = level;
        if (level < 1e4) {
          int how = int(more.w + 0.5);
          if (how == ${CUT.gone}) transformed = vec3(0.0, -50.0, 0.0);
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
    shader.fragmentShader = shader.fragmentShader.replace('//more', 'flat varying vec4 vWalls;\nflat varying float vLevel;\nflat varying float vInside;');
  });
  material.side = THREE.DoubleSide;
  return material;
}

export const groundMaterial = (radius: number, light: Light): THREE.MeshLambertMaterial => cityMaterial(radius, light, 'ground', PLAIN);

/** Bridges, with a round opening wherever one lies between the camera and the person at `person`. */
export function bridgeMaterial(radius: number, light: Light, person: THREE.Vector3): THREE.MeshLambertMaterial {
  return cityMaterial(radius, light, 'bridge', PLAIN, (shader) => {
    shader.uniforms.uPerson = { value: person };
    shader.fragmentShader = shader.fragmentShader.replace('//more', 'uniform vec3 uPerson;').replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
        vec3 sight = uPerson - cameraPosition;
        float along = dot(vAt - cameraPosition, sight) / dot(sight, sight);
        // A low deck hides no more than feet, and stays whole under them.
        if (vAt.y > 1.2 && along > 0.0 && along < 0.98 && distance(vAt, cameraPosition + sight * along) < 2.2) discard;`,
    );
  });
}
