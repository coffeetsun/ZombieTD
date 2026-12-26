import * as THREE from 'three';

const SKY = 0x8d9196;
const GROUND_SIZE = 200;

/** A flat ground with lines every 1 m and 10 m, drawn in the shader so they stay crisp at any distance. */
function gridGround(): THREE.Mesh {
  const material = new THREE.MeshLambertMaterial({ color: 0x6c7075 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGrid;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrid = position.xy;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vGrid;
        // How much of this pixel a line covers: lines are "wide" metres, every "every" metres.
        float gridLine(float every, float wide) {
          vec2 pixel = max(fwidth(vGrid), vec2(1e-5));
          vec2 drawn = max(vec2(wide), pixel);
          vec2 off = abs(fract(vGrid / every - 0.5) - 0.5) * every;
          vec2 cover = clamp((drawn * 0.5 - off) / pixel + 0.5, 0.0, 1.0) * min(vec2(wide) / pixel, 1.0);
          // Where lines are closer than a few pixels they would shimmer, so they fade out.
          cover *= 1.0 - smoothstep(0.15, 0.4, pixel / every);
          return max(cover.x, cover.y);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32), gridLine(1.0, 0.03) * 0.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42), gridLine(10.0, 0.1));`,
      );
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE), material);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  return ground;
}

function box(width: number, height: number, depth: number, x: number, z: number, color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), new THREE.MeshLambertMaterial({ color }));
  mesh.position.set(x, height / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** A plain scene for judging scale: a marker as tall as a person, and boxes 3, 9 and 30 m tall. It can be hidden. */
export function buildGreyScene(scene: THREE.Scene): { show(on: boolean): void } {
  const group = new THREE.Group();
  scene.background = new THREE.Color(SKY);
  group.add(gridGround());
  group.add(box(0.5, 1.75, 0.3, 0, 0, 0xe6e6e6));
  group.add(box(4, 3, 4, -5, -3, 0x9a9da1));
  group.add(box(8, 9, 8, 7, -10, 0x8c8f94));
  group.add(box(12, 30, 12, -14, -24, 0x7e8287));

  group.add(new THREE.HemisphereLight(0xe8ecf0, 0x5a5c60, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(30, 60, 25);
  sun.target.position.set(-4, 0, -12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -45;
  sun.shadow.camera.right = sun.shadow.camera.top = 45;
  sun.shadow.camera.far = 160;
  sun.shadow.normalBias = 0.05;
  group.add(sun, sun.target);
  scene.add(group);
  return {
    show(on) {
      group.visible = on;
      if (on) return;
      // Its shadows are 33 MB, which a place needs for itself. The renderer makes them again.
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    },
  };
}
