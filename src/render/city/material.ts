import * as THREE from 'three';

/** The pale morning sky, and the haze that everything far away fades into. */
export const SKY = 0xbccad3;

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

/** Past the edge of the place the land is gone in this many metres. */
const FADE = 260;

/**
 * Plain vertex colours in sunlight. The haze grows with distance and, wherever the camera is, from the edge of the
 * place outward, so that the land never ends in a line.
 */
export function cityMaterial(radius: number, name = 'ground', change?: (shader: Shader) => void): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uEdge = { value: radius };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vFromMiddle;')
      // The tables hold colours as screens show them. Light is reckoned with in linear ones.
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = pow(vColor.rgb, vec3(2.2));')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvFromMiddle = length((modelMatrix * vec4(transformed, 1.0)).xz);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFromMiddle;\nuniform float uEdge;')
      .replace(
        '#include <fog_fragment>',
        THREE.ShaderChunk.fog_fragment.replace(
          'gl_FragColor.rgb = mix',
          `fogFactor = max(fogFactor, smoothstep(uEdge, uEdge + ${FADE.toFixed(1)}, vFromMiddle));\ngl_FragColor.rgb = mix`,
        ),
      );
    change?.(shader);
  };
  // Without this, materials that differ only in `change` would share one program.
  material.customProgramCacheKey = () => `city ${name}`;
  return material;
}

/**
 * Walls whose storeys can be counted by eye, and buildings that can be cut down.
 *
 * Reads `facts` (the ground floor's height, the others', and how high the solid begins) and `building`, whose place in
 * `levels` says how high it is drawn. Corners above that come down to it, so roofs become the flat top of the cut.
 */
export function buildingMaterial(radius: number, levels: THREE.DataTexture): THREE.MeshLambertMaterial {
  return cityMaterial(radius, 'building', (shader) => {
    shader.uniforms.uLevels = { value: levels };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 facts;
        attribute float building;
        uniform highp sampler2D uLevels;
        varying vec2 vFloors;
        varying float vUp;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        int which = int(building + 0.5);
        int across = textureSize(uLevels, 0).x;
        float level = texelFetch(uLevels, ivec2(which % across, which / across), 0).r;
        if (transformed.y > level) {
          transformed.y = level;
          // The top of a cut is darker than a roof.
          if (normal.y > 0.5) vColor.rgb *= 0.6;
        }
        // A part that begins above the cut is gone: all its corners fall together.
        if (facts.z > 0.0 && facts.z >= level) transformed = vec3(0.0);
        vFloors = facts.xy;
        vUp = transformed.y;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFloors;\nvarying float vUp;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vFloors.x > 0.0) {
          // Counted from the ceiling of the ground floor. Every other storey is a little darker.
          float storey = vUp < vFloors.x ? vUp / vFloors.x - 1.0 : (vUp - vFloors.x) / vFloors.y;
          float wide = max(fwidth(vUp) / min(vFloors.x, vFloors.y), 1e-4);
          float wave = abs(fract(storey * 0.5) - 0.5) * 2.0;
          float dark = clamp((wave - 0.5) / wide + 0.5, 0.0, 1.0);
          // Storeys thinner than a pixel or two would shimmer.
          dark = mix(dark, 0.5, smoothstep(0.25, 0.6, wide));
          diffuseColor.rgb *= 1.0 - 0.2 * dark;
        }`,
      );
  });
}

/** Bridges, with a round opening wherever one lies between the camera and the person at `person`. */
export function bridgeMaterial(radius: number, person: THREE.Vector3): THREE.MeshLambertMaterial {
  return cityMaterial(radius, 'bridge', (shader) => {
    shader.uniforms.uPerson = { value: person };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = transformed;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nuniform vec3 uPerson;')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        vec3 sight = uPerson - cameraPosition;
        float along = dot(vAt - cameraPosition, sight) / dot(sight, sight);
        // A low deck hides no more than feet, and stays whole under them.
        if (vAt.y > 1.2 && along > 0.0 && along < 0.98 && distance(vAt, cameraPosition + sight * along) < 2.2) discard;`,
      );
  });
}
