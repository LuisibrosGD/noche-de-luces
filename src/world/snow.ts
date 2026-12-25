import * as THREE from 'three';
import type { Place } from './place';

/** Cuánta nieve hay en el suelo, de 0 a 1. La comparten todos los materiales. */
export const SNOW = { value: 0 };

const NOISE = /* glsl */ `
float snowHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float snowNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(snowHash(i), snowHash(i + vec2(1, 0)), f.x), mix(snowHash(i + vec2(0, 1)), snowHash(i + vec2(1, 1)), f.x), f.y);
}`;

/** Hace que todo lo que mira hacia arriba se ponga blanco conforme nieva: techos, calles, coches y copas. */
export function snowCover(group: THREE.Object3D) {
  const seen = new Set<THREE.Material>();
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const m of [o.material].flat() as THREE.Material[]) {
      // Lo que ya trae su propio ajuste, como el papel picado, no junta nieve.
      if (seen.has(m) || !(m instanceof THREE.MeshStandardMaterial) || Object.hasOwn(m, 'onBeforeCompile')) continue;
      seen.add(m);
      m.onBeforeCompile = patch;
    }
  });
}

function patch(s: THREE.WebGLProgramParametersWithUniforms) {
  s.uniforms.uSnow = SNOW;
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vSnow;')
    .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 snowAt = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        snowAt = instanceMatrix * snowAt;
      #endif
      vSnow = (modelMatrix * snowAt).xyz;`);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform float uSnow;\nvarying vec3 vSnow;\n${NOISE}`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (uSnow > 0.004) {
        float up = inverseTransformDirection(normal, viewMatrix).y;
        float n = snowNoise(vSnow.xz * 0.9) * 0.6 + snowNoise(vSnow.xz * 4.3 + 7.0) * 0.4;
        // Primero cuaja por manchas y al final cubre parejo.
        float s = smoothstep(0.32, 0.62, up + (n - 0.5) * 0.3) * smoothstep(n * 0.8, n * 0.8 + 0.2, uSnow);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.65, 0.75) * (0.86 + 0.2 * n), s * 0.96);
        roughnessFactor = mix(roughnessFactor, 1.0, s);
        metalnessFactor *= 1.0 - s;
        totalEmissiveRadiance *= 1.0 - s;
      }`);
}

const PRINTS = 900;
/** Segundos que tarda la nevada en borrar una huella. */
const FADE = 140;

export interface Walker { x: number; z: number; /** Tamaño respecto a un adulto. */ size: number }

/** Huellas de quien camina sobre la nieve. Son siempre las mismas: la más vieja se vuelve la más nueva. */
export class Footprints {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private at = new THREE.InstancedBufferAttribute(new Float32Array(PRINTS * 4), 4);
  private more = new THREE.InstancedBufferAttribute(new Float32Array(PRINTS * 3), 3);
  private next = 0;
  private last = new Map<object, { x: number; z: number; side: number }>();

  constructor() {
    const g = new THREE.InstancedBufferGeometry();
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    g.index = flat.index;
    g.setAttribute('position', flat.attributes.position);
    g.setAttribute('aAt', this.at);
    g.setAttribute('aMore', this.more);
    g.instanceCount = PRINTS;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      uniforms: { uSnow: SNOW, uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec4 aAt;
        attribute vec3 aMore;
        uniform float uTime;
        varying vec2 vP;
        varying float vA;
        void main() {
          vP = position.xz * 2.0;
          float age = uTime - aMore.x;
          vA = age < 0.0 || aMore.y == 0.0 ? 0.0 : 1.0 - age / ${FADE.toFixed(1)};
          vec2 p = position.xz * vec2(0.17, 0.36) * aMore.y;
          float c = cos(aAt.w), s = sin(aAt.w);
          gl_Position = projectionMatrix * viewMatrix * vec4(aAt.x + p.x * c + p.y * s, aAt.y + 0.012, aAt.z - p.x * s + p.y * c, 1.0);
        }`,
      // Solo oscurece lo que hay debajo, así se ve igual de bien con cualquier luz.
      fragmentShader: /* glsl */ `
        uniform float uSnow;
        varying vec2 vP;
        varying float vA;
        void main() {
          if (vA <= 0.0) discard;
          float sole = length((vP + vec2(0.0, 0.3)) / vec2(0.8, 0.62)), heel = length((vP - vec2(0.0, 0.66)) / vec2(0.62, 0.3));
          float a = smoothstep(1.0, 0.72, min(sole, heel));
          gl_FragColor = vec4(0.012, 0.016, 0.035, a * 0.5 * min(1.0, vA * 2.0) * smoothstep(0.35, 0.8, uSnow));
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  clear() {
    this.last.clear();
    this.more.array.fill(0);
    this.more.needsUpdate = true;
  }

  update(now: number, place: Place, walkers: Iterable<[object, Walker]>) {
    this.mesh.visible = SNOW.value > 0.3;
    this.mesh.material.uniforms.uTime.value = now;
    if (!this.mesh.visible) return;
    for (const [who, w] of walkers) {
      let l = this.last.get(who);
      if (!l) this.last.set(who, (l = { x: w.x, z: w.z, side: 1 }));
      const dx = w.x - l.x, dz = w.z - l.z, d = Math.hypot(dx, dz);
      if (d < 0.62 * w.size) continue;
      const jump = d > 3;
      Object.assign(l, { x: w.x, z: w.z, side: -l.side });
      if (jump || place.obstacles.water?.(w.x, w.z)) continue;
      const off = 0.095 * w.size * l.side, i = this.next;
      const x = w.x - (dz / d) * off, z = w.z + (dx / d) * off;
      this.at.setXYZW(i, x, place.height(x, z), z, Math.atan2(-dx, -dz));
      this.more.setXYZ(i, now, w.size, 0);
      this.at.addUpdateRange(i * 4, 4);
      this.more.addUpdateRange(i * 3, 3);
      this.at.needsUpdate = this.more.needsUpdate = true;
      this.next = (i + 1) % PRINTS;
    }
  }
}
