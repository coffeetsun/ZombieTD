import * as THREE from 'three';
import type { Sky } from '../sim/world/sun.ts';

/** Inside what the camera can see, and outside everything else. */
const RADIUS = 2400;

/** The sky over the city: a dome in steps of colour, with a sun, a moon, stars and clouds in square dots. */
export class Dome {
  readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;

  constructor() {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color() },
        uEdge: { value: new THREE.Color() },
        uSun: { value: new THREE.Vector3(0, 1, 0) },
        uGlow: { value: new THREE.Color() },
        uNight: { value: 0 },
        uCloud: { value: 0 },
        uTime: { value: 0 },
      },
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWay;
        void main() {
          vWay = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uEdge;
        uniform vec3 uSun;
        uniform vec3 uGlow;
        uniform float uNight;
        uniform float uCloud;
        uniform float uTime;
        varying vec3 vWay;
        float luck(vec2 at) {
          uvec2 q = uvec2(ivec2(at) + 4096);
          uint h = q.x * 374761393u + q.y * 668265263u;
          h = (h ^ (h >> 13)) * 1274126177u;
          return float((h ^ (h >> 16)) & 0xffffu) / 65536.0;
        }
        float blur(vec2 at) {
          vec2 i = floor(at);
          vec2 f = fract(at);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(luck(i), luck(i + vec2(1, 0)), f.x), mix(luck(i + vec2(0, 1)), luck(i + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          vec3 way = normalize(vWay);
          // The sky in square dots, a fifth of a degree across.
          vec2 dot_ = floor(vec2(degrees(atan(way.x, way.z)), degrees(asin(way.y))) * 5.0);
          float high = dot_.y / 5.0;
          float checked = mod(dot_.x + dot_.y, 2.0) * 0.5;
          float share = clamp((floor(smoothstep(0.0, 34.0, high) * 14.0 + checked)) / 14.0, 0.0, 1.0);
          vec3 colour = mix(uEdge, uTop, share);
          float stars = step(0.9965, luck(dot_ + 7.0)) * uNight * (1.0 - uCloud) * smoothstep(2.0, 7.0, high);
          colour += stars * vec3(0.5, 0.55, 0.65) * (0.4 + luck(dot_));
          float turn = radians(dot_.x / 5.0);
          float up = radians(high);
          vec3 spot = vec3(sin(turn) * cos(up), sin(up), cos(turn) * cos(up));
          float away = degrees(acos(clamp(dot(spot, uSun), -1.0, 1.0)));
          colour += uGlow * exp(-away * 0.12) * 0.35 * (1.0 - uCloud);
          if (away < 1.5) colour = mix(colour, uGlow * 1.3 + 0.12, 1.0 - uCloud);
          vec2 drift = vec2(dot_.x + floor(uTime * 1.5), dot_.y * 3.2);
          float cloud = blur(drift * 0.022) * 0.6 + blur(drift * 0.06) * 0.28 + blur(drift * 0.17) * 0.12;
          float cover = step(0.72 - uCloud * 0.34, cloud + checked * 0.03) * smoothstep(0.5, 4.0, high);
          colour = mix(colour, mix(uEdge, vec3(dot(uEdge, vec3(0.333))) * 1.25, 0.6) * (0.86 + 0.2 * step(0.62, cloud)), cover * mix(0.35, 0.6, uCloud));
          gl_FragColor = vec4(colour, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 32, 16), material);
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;
  }

  setSky(sky: Sky, toLight: THREE.Vector3, night: number): void {
    const u = this.mesh.material.uniforms as Record<string, { value: unknown }>;
    const colour = (key: string, [r, g, b]: Sky['sun']): void => void (u[key]?.value as THREE.Color).setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
    colour('uTop', sky.zenith);
    colour('uEdge', sky.fog);
    colour('uGlow', sky.sun);
    (u.uSun?.value as THREE.Vector3).copy(toLight);
    (u.uNight as { value: number }).value = night;
    (u.uCloud as { value: number }).value = sky.cloud;
  }

  update(camera: THREE.Camera, dt: number): void {
    this.mesh.position.copy(camera.position);
    (this.mesh.material.uniforms.uTime as { value: number }).value += dt;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
