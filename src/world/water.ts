import * as THREE from 'three';
import type { Mirror } from '../engine/mirror';
import type { Box, Place } from './place';

const NOISE = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// Aros que abren las gotas al caer: x y z son la pendiente del agua.
vec2 drops(vec2 p, float t) {
  vec2 sum = vec2(0.0);
  for (int k = 0; k < 2; k++) {
    vec2 q = p * 2.6 + float(k) * 7.3;
    vec2 id = floor(q);
    float when = t * 0.9 + hash(id + float(k)) * 9.0;
    float n = floor(when), age = fract(when);
    vec2 c = vec2(hash(id + n * 1.7), hash(id + n * 2.9 + 4.0)) * 0.6 + 0.2;
    vec2 d = fract(q) - c;
    float r = length(d);
    float ring = sin((r - age * 0.42) * 60.0) * smoothstep(0.07, 0.0, abs(r - age * 0.42)) * (1.0 - age);
    sum += d / max(r, 0.01) * ring;
  }
  return sum;
}`;
const VERTEX = /* glsl */ `
uniform mat4 uMirror;
varying vec3 vW;
varying vec4 vM;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vM = uMirror * w;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export interface WaterUniforms { uTime: { value: number }; uRain: { value: number }; uGlow: { value: THREE.Color } }

/** Charcos y piso mojado: `wet` va de 0 (seco) a 1. */
export function createPuddles(mirror: Mirror, shared: WaterUniforms) {
  const uniforms = { ...shared, uMap: { value: mirror.target.texture }, uMirror: { value: mirror.matrix } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime, uRain;
      varying vec3 vW;
      varying vec4 vM;
      ${NOISE}
      void main() {
        vec2 p = vW.xz;
        float n = noise(p * 0.42) * 0.62 + noise(p * 1.15 + 9.0) * 0.28 + noise(p * 4.1) * 0.1;
        float level = 0.8 - 0.26 * uRain;
        float pool = smoothstep(level, level + 0.055, n);
        vec2 slope = drops(p, uTime) * uRain * 0.05 + (vec2(noise(p * 22.0), noise(p * 22.0 + 31.0)) - 0.5) * mix(0.1, 0.004, pool);
        vec3 eye = normalize(cameraPosition - vW);
        float f = 0.05 + 0.95 * pow(1.0 - max(eye.y, 0.0), 4.0);
        vec2 uv = vM.xy / vM.w;
        // El piso solo mojado refleja borroso y alargado.
        vec3 c = vec3(0.0);
        for (int i = 0; i < 5; i++) c += texture2D(uMap, uv + slope + vec2(0.0, float(i - 2) * mix(0.022, 0.0, pool))).rgb;
        c *= 0.2;
        float a = mix(uRain * 0.3 * f, 0.3 + 0.62 * f, pool);
        gl_FragColor = vec4(c * mix(0.8, 1.0, pool), a);
      }`,
  }));
  mesh.renderOrder = 1;
  mesh.visible = false;
  return {
    mesh,
    cover(b: Box) {
      mesh.scale.set(b.x1 - b.x0, 1, b.z1 - b.z0);
      mesh.position.set((b.x0 + b.x1) / 2, 0.006, (b.z0 + b.z1) / 2);
    },
  };
}

/** El mar: olas pequeñas, espuma en la orilla y el cielo reflejado. */
export function createSea(mirror: Mirror, shared: WaterUniforms) {
  const uniforms = { ...shared, uMap: { value: mirror.target.texture }, uMirror: { value: mirror.matrix }, uShore: { value: 0 }, uCalm: { value: 0 } };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(700, 340).rotateX(-Math.PI / 2).translate(0, 0, 3 - 170),
    new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime, uRain, uShore, uCalm;
        uniform vec3 uGlow;
        varying vec3 vW;
        varying vec4 vM;
        ${NOISE}
        float height(vec2 p) {
          return noise(p * 0.55 + vec2(uTime * 0.22, uTime * 0.5)) * 0.6 + noise(p * vec2(1.3, 2.1) + vec2(-uTime * 0.5, uTime * 0.7)) * 0.28
            + noise(p * 5.0 + uTime * 1.1) * 0.08;
        }
        void main() {
          vec2 p = vW.xz;
          vec3 to = cameraPosition - vW;
          float far = length(to);
          vec3 eye = to / far;
          float e = 0.06;
          float h = height(p);
          vec2 slope = vec2(height(p + vec2(e, 0.0)) - h, height(p + vec2(0.0, e)) - h) / e;
          float calm = 1.0 / (1.0 + far * 0.045);
          // En una bahía el agua apenas se riza y el reflejo se lee entero.
          slope = slope * calm * (1.0 - 0.6 * uCalm) + drops(p, uTime) * uRain * 0.35 * smoothstep(14.0, 4.0, far);
          float f = 0.03 + 0.97 * pow(1.0 - max(eye.y, 0.0), 4.0);
          vec2 uv = vM.xy / vM.w + slope * vec2(0.035, 0.075);
          vec3 c = vec3(0.0);
          for (int i = 0; i < 4; i++) c += texture2D(uMap, clamp(uv + vec2(0.0, (float(i) - 1.5) * 0.03 * (1.0 - calm)), 0.002, 0.998)).rgb;
          c = c * 0.25 * (0.42 + 0.58 * f) + vec3(0.004, 0.012, 0.018) + uGlow * 0.03;

          // La ola sube y baja por la arena; al retirarse deja espuma.
          float swell = sin(uTime * 0.62 + noise(vec2(p.x * 0.12, 1.0)) * 5.0);
          float edge = uShore + 0.55 + swell * 0.75 + (noise(vec2(p.x * 0.8, uTime * 0.15)) - 0.5) * 0.7;
          float in_ = edge - p.y;
          if (in_ < 0.0) discard;
          float lace = noise(p * 6.0 + vec2(0.0, uTime * 0.4)) * 0.6 + noise(p * 15.0) * 0.4;
          float foam = smoothstep(0.5, 0.0, in_) * smoothstep(0.25, 0.6, lace + 0.3 * smoothstep(0.12, 0.0, in_));
          float wave = fract(in_ / 5.5 + uTime * 0.07);
          foam += smoothstep(0.9, 1.0, wave) * smoothstep(9.0, 1.0, in_) * smoothstep(0.42, 0.72, lace) * 0.8;
          c = mix(c, vec3(0.16, 0.17, 0.2) + uGlow * 2.2, clamp(foam, 0.0, 1.0) * 0.75);
          gl_FragColor = vec4(c, mix(0.55, 1.0, smoothstep(0.0, 2.4, in_)));
        }`,
    }),
  );
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  return {
    mesh,
    /** Lo lleva a la orilla de un lugar. */
    fill({ y, shore, calm }: NonNullable<Place['sea']>) {
      mesh.position.set(0, y, shore);
      uniforms.uShore.value = shore;
      uniforms.uCalm.value = calm;
    },
  };
}
