import * as THREE from 'three';
import { createRng } from '../core/rng.ts';
import type { Quality } from './quality.ts';
import { type Without, WITHOUT } from './city/material.ts';

/** Drops in the air at each level. At Low rain is only the wet ground and the haze. */
export const DROPS: Record<Quality, number> = { high: 1500, medium: 600, low: 0 };
const SPLASHES: Record<Quality, number> = { high: 420, medium: 160, low: 0 };
/** They fall in a box this wide in front of the camera, in metres: what falls behind it nobody sees. */
const BOX = 28;
/** Splashes are drawn this far around the person. */
const AROUND = 26;

/**
 * Nothing falls where somebody is inside: not within the walls of the building they are in, and not in the air before it
 * either, where it would look as if it rained in the rooms. What falls beyond the windows is seen.
 */
const COVERED = `
  bool within(vec2 p) {
    bool odd = false;
    for (int i = 0, j = uCorners - 1; i < uCorners; j = i++) {
      vec2 a = uWithout[i], b = uWithout[j];
      if ((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) odd = !odd;
    }
    return odd;
  }
  bool covered(vec3 at) {
    if (uCorners == 0) return false;
    if (within(at.xz)) return true;
    float down = uEye.y - at.y;
    if (down < 0.05) return false;
    // Where the sight over it comes down to the floor, and to the tops of the walls.
    float low = uFrom + 0.2;
    vec2 way = (at.xz - uEye.xz) / down;
    return (at.y > low && within(uEye.xz + way * (uEye.y - low))) || (at.y > low + 2.7 && within(uEye.xz + way * (uEye.y - low - 2.7)));
  }`;

/** Rain: streaks that fall around the camera, and where they hit the ground around the person. */
export class Rain {
  readonly group = new THREE.Group();
  private readonly streaks: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly splashes: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly uniforms = { uTime: { value: 0 }, uHard: { value: 0 }, uCamera: { value: new THREE.Vector3() }, uEye: { value: new THREE.Vector3() }, uFocus: { value: new THREE.Vector3() }, uTint: { value: new THREE.Color() } };
  private readonly without: Without;
  private quality: Quality = 'high';

  /** `without` is the outline that no rain falls in: that of the building somebody is in. */
  constructor(without: Without) {
    this.without = without;
    this.streaks = this.many(
      DROPS.high,
      `
      varying float vEnd;
      void main() {
        vec3 fall = vec3(1.4, -15.0, 0.6);
        vec3 from = spot * ${BOX.toFixed(1)} + fall * uTime * (0.85 + spot.x * 0.3);
        vec3 at = uCamera + mod(from - uCamera, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)};
        vec3 way = normalize(fall);
        vec3 side = normalize(cross(way, at - uEye));
        // Asked of the whole drop, or half of it would be sent away and the other half stay.
        bool gone = at.y < 0.3 || spot.z > uHard || distance(at, uEye) < 2.5 || covered(at);
        float far = distance(at, uEye);
        at += way * position.y * 0.55 + side * position.x * (0.008 + far * 0.0009);
        vEnd = position.y + 0.5;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
        if (gone) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
      `
      varying float vEnd;
      void main() { gl_FragColor = vec4(uTint, 0.34 * vEnd + 0.06);
        #include <colorspace_fragment>
      }`,
    );
    this.splashes = this.many(
      SPLASHES.high,
      `
      varying vec2 vAt;
      varying float vAge;
      void main() {
        float beat = uTime * 2.4 + spot.y * 7.0;
        float turn = floor(beat);
        vAge = fract(beat);
        // A new place for each drop.
        vec2 at = fract(spot.xz + vec2(turn * 0.618, turn * 0.414)) * ${(AROUND * 2).toFixed(1)};
        at = uFocus.xz + mod(at - uFocus.xz, ${(AROUND * 2).toFixed(1)}) - ${AROUND.toFixed(1)};
        vAt = position.xy;
        vec3 place = vec3(at.x + position.x * 0.24, 0.17, at.y + position.y * 0.24);
        gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
        if (vAge > 0.5 || spot.x > uHard || covered(place)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
      `
      varying vec2 vAt;
      varying float vAge;
      void main() {
        // A ring in texels that opens.
        vec2 texel = (floor(vAt * 8.0) + 0.5) / 8.0;
        float off = length(texel);
        float ring = 0.06 + vAge * 0.8;
        if (abs(off - ring) > 0.07) discard;
        gl_FragColor = vec4(uTint, 0.5 * (1.0 - vAge * 1.8));
        #include <colorspace_fragment>
      }`,
    );
    this.group.visible = false;
  }

  private many(count: number, vertex: string, fragment: string): THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
    const luck = createRng(77 + count);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute('spot', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 3 }, () => luck.next()), 3));
    geometry.instanceCount = count;
    const uniforms = `uniform float uTime;\nuniform float uHard;\nuniform vec3 uCamera;\nuniform vec3 uEye;\nuniform vec3 uFocus;\nuniform vec3 uTint;\nuniform vec2 uWithout[${WITHOUT}];\nuniform int uCorners;\nuniform float uFrom;\n`;
    const material = new THREE.ShaderMaterial({ uniforms: { ...this.uniforms, uWithout: { value: this.without.corners }, uCorners: this.without.count, uFrom: this.without.from }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec3 spot;\n${uniforms}${COVERED}${vertex}`, fragmentShader: `${uniforms}${fragment}` });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    this.group.add(mesh);
    return mesh;
  }

  setQuality(quality: Quality): void {
    this.quality = quality;
    this.streaks.geometry.instanceCount = DROPS[quality];
    this.splashes.geometry.instanceCount = SPLASHES[quality];
  }

  /** How hard it rains, from 0 to 1, and the colour of the light it falls in. */
  setRain(hard: number, [r, g, b]: readonly [number, number, number]): void {
    this.uniforms.uHard.value = hard;
    this.uniforms.uTint.value.setRGB(Math.min(1, r / 200), Math.min(1, g / 200), Math.min(1, b / 195), THREE.SRGBColorSpace);
    this.group.visible = hard > 0.01 && DROPS[this.quality] > 0;
  }

  update(camera: THREE.Camera, x: number, z: number, dt: number): void {
    // An hour of rain is as good as none: the numbers stay small.
    this.uniforms.uTime.value = (this.uniforms.uTime.value + dt) % 3600;
    this.uniforms.uEye.value.copy(camera.position);
    camera.getWorldDirection(this.uniforms.uCamera.value).multiplyScalar(BOX * 0.45).add(camera.position);
    this.uniforms.uFocus.value.set(x, 0, z);
  }

  dispose(): void {
    for (const mesh of [this.streaks, this.splashes]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
