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

/** Walls whose storeys can be counted by eye. Reads `facts`: the ground floor's height, the others', and the base. */
export function buildingMaterial(radius: number): THREE.MeshLambertMaterial {
  return cityMaterial(radius, 'building', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 facts;\nvarying vec2 vFloors;\nvarying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloors = facts.xy;\nvUp = transformed.y;');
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
