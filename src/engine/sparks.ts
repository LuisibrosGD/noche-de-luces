import * as THREE from 'three';
import { reflect, velocityAt, type Vec } from '../core/ballistics';
import type { Obstacles } from '../core/obstacles';
import type { Track } from '../core/tape';
import { ParticleBuffer, type Chunk } from './particleBuffer';
import { TRAJECTORY_GLSL, WIND } from './trajectory';

export type RGB = readonly [number, number, number];
export const enum Flicker { None, Twinkle, Strobe }

export interface Spark {
  p: Vec;
  v: Vec;
  birth: number;
  life: number;
  color: RGB;
  /** Color final; por defecto, el mismo. */
  color2?: RGB;
  /** Radio del brillo en metros. */
  size: number;
  drag?: number;
  gravity?: number;
  /** Segundos de estela y en cuántos tramos se dibuja. */
  trail?: number;
  segments?: number;
  flicker?: Flicker;
  /** Fracción de la vida en la que cambia de color. */
  turn?: number;
  /** Metros que se adelanta en profundidad, para que el suelo no corte los destellos grandes. */
  pull?: number;
  /** Edad a la que desaparece de golpe, aunque le quede vida. */
  cut?: number;
  /** Edad que ya traía al nacer: la usa la chispa que sigue tras un rebote. */
  aged?: number;
  /** false para lo que no debe rebotar. */
  solid?: boolean;
}

const vertex = /* glsl */ `
attribute vec4 a0, a1, a2, a3, a4, a5, a6;
uniform float uTime, uScale, uMinRadius, uFloor, uFog;
uniform vec2 uHalf;
varying vec2 vP, vA, vB;
varying float vR, vHead, vTail;
varying vec3 vColor;
${TRAJECTORY_GLSL}
float hash(float n) { return fract(sin(n) * 43758.5453); }

void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  float age = uTime - a0.w;
  float headAge = age - a4.y;
  float life = a1.w;
  if (headAge < 0.0 || headAge > min(life - a6.y, a6.x)) return;
  float tailAge = max(age - a4.z, 0.0);

  vec3 head = trajectory(a0.xyz, a1.xyz, headAge, a3.w, a4.x, a6.zw);
  vec3 tail = trajectory(a0.xyz, a1.xyz, tailAge, a3.w, a4.x, a6.zw);
  head.y = max(head.y, uFloor);
  tail.y = max(tail.y, uFloor);
  vec4 ch = projectionMatrix * viewMatrix * vec4(head, 1.0);
  vec4 ct = projectionMatrix * viewMatrix * vec4(tail, 1.0);
  if (ch.w < 0.06) return;
  if (ct.w < 0.06) ct = ch;

  float t = (headAge + a6.y) / life;
  float bright = 1.0 - smoothstep(0.55, 1.0, t);
  if (a5.y > 1.5) {
    bright *= t > 0.35 ? step(0.72, hash(floor(uTime * 18.0) * 1.7 + a5.x)) * 2.6 : 1.0;
  } else if (a5.y > 0.5) {
    bright *= mix(1.0, 0.25 + 1.5 * hash(floor(uTime * 30.0) * 0.37 + a5.x), smoothstep(0.2, 0.6, t));
  }
  float total = max(a4.w, 1e-4);
  vHead = bright * pow(max(1.0 - a4.y / total, 0.0), 1.6);
  vTail = bright * pow(max(1.0 - a4.z / total, 0.0), 1.6);
  if (a4.w <= 0.0) { vHead = bright; vTail = bright; }
  vColor = mix(a2.rgb, a3.rgb, smoothstep(a5.z - 0.12, a5.z + 0.12, t));

  vColor *= exp(-uFog * uFog * ch.w * ch.w);

  float r = a2.w * uScale / ch.w;
  if (r < uMinRadius) {
    vColor *= max(r / uMinRadius, 0.35);
    r = uMinRadius;
  }
  vec2 sh = ch.xy / ch.w * uHalf;
  vec2 st = ct.xy / ct.w * uHalf;
  vec2 dir = sh - st;
  float len = length(dir);
  dir = len > 0.01 ? dir / len : vec2(1.0, 0.0);
  vec2 p = (position.x > 0.0 ? sh + dir * r : st - dir * r) + vec2(-dir.y, dir.x) * r * position.y;
  vP = p; vA = st; vB = sh; vR = r;
  float vz = min(a5.w - ch.w, -0.05);
  gl_Position = vec4(p / uHalf, (projectionMatrix[2][2] * vz + projectionMatrix[3][2]) / -vz, 1.0);
}`;

const fragment = /* glsl */ `
varying vec2 vP, vA, vB;
varying float vR, vHead, vTail;
varying vec3 vColor;
void main() {
  vec2 ab = vB - vA;
  float h = clamp(dot(vP - vA, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
  float d = length(vP - vA - ab * h) / vR;
  float a = max(1.0 - d, 0.0);
  float core = a * a * a;
  float b = mix(vTail, vHead, h);
  gl_FragColor = vec4(vColor * b * (a * a * 0.45 + core * 1.8) + vec3(core * core * b * 0.22), 1.0);
}`;

/** Todo lo que brilla: chispas, estrellas, estelas y destellos. */
export class Sparks {
  readonly mesh: THREE.Mesh;
  private buf: ParticleBuffer;
  readonly uniforms = {
    uTime: { value: 0 },
    uFloor: { value: 0.03 },
    uFog: { value: 0 },
    uScale: { value: 500 },
    uMinRadius: { value: 1.6 },
    uHalf: { value: new THREE.Vector2(500, 500) },
  };

  constructor(capacity = 48000) {
    this.buf = new ParticleBuffer(capacity);
    const material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.mesh = new THREE.Mesh(this.buf.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
  }

  /** Con qué chocan las chispas; sin esto lo atraviesan todo. */
  world: Obstacles | null = null;

  emit(s: Spark) {
    let part = s;
    // Como la trayectoria se conoce entera al nacer, el choque se resuelve ya:
    // la chispa se corta en el golpe y otra sigue desde ahí con el rebote.
    for (let bounces = 0; bounces < 3 && this.world && s.solid !== false && !s.pull; bounces++) {
      const left = part.life - (part.aged ?? 0);
      if (left < 0.06) break;
      const air = { drag: part.drag ?? 1, gravity: part.gravity ?? 9.8, wind: WIND };
      if (part.p.y + Math.min(0, part.v.y) * left - air.gravity * left * left > this.world.top) break;
      const hit = this.world.path(part.p, part.v, left, air);
      if (!hit) break;
      this.write({ ...part, cut: hit.t });
      if (bounces === 2 || (hit.p.y < this.world.waterline + 0.05 && this.world.water?.(hit.p.x, hit.p.z))) return;
      const n = hit.n;
      part = {
        ...part,
        p: { x: hit.p.x + n.x * 0.015, y: hit.p.y + n.y * 0.015, z: hit.p.z + n.z * 0.015 },
        v: reflect(velocityAt(part.v, hit.t, air), n, 0.38 * (0.6 + Math.random() * 0.8), 0.6),
        birth: part.birth + hit.t,
        aged: (part.aged ?? 0) + hit.t,
      };
    }
    this.write(part);
  }

  private write(s: Spark) {
    const c2 = s.color2 ?? s.color;
    const trail = s.trail ?? 0;
    const segments = trail > 0 ? (s.segments ?? 1) : 1;
    const seed = Math.random() * 97;
    for (let i = 0; i < segments; i++) {
      const [d, o] = this.buf.next();
      d[o] = s.p.x; d[o + 1] = s.p.y; d[o + 2] = s.p.z; d[o + 3] = s.birth;
      d[o + 4] = s.v.x; d[o + 5] = s.v.y; d[o + 6] = s.v.z; d[o + 7] = s.life;
      d[o + 8] = s.color[0]; d[o + 9] = s.color[1]; d[o + 10] = s.color[2];
      d[o + 11] = s.size * (1 - (0.55 * i) / segments);
      d[o + 12] = c2[0]; d[o + 13] = c2[1]; d[o + 14] = c2[2];
      d[o + 15] = Math.max(s.drag ?? 1, 0.01);
      d[o + 16] = s.gravity ?? 9.8;
      d[o + 17] = (trail * i) / segments;
      d[o + 18] = (trail * (i + 1)) / segments;
      d[o + 19] = trail;
      d[o + 20] = seed; d[o + 21] = s.flicker ?? Flicker.None; d[o + 22] = s.turn ?? 0.5; d[o + 23] = s.pull ?? 0;
      d[o + 24] = s.cut ?? 1e6; d[o + 25] = s.aged ?? 0; d[o + 26] = WIND.x; d[o + 27] = WIND.z;
    }
  }

  /** Para la repetición: anotar lo que se emite, vaciar el anillo y volver a escribir lo anotado. */
  tape(to: Track<Chunk> | null) { this.buf.tape = to; }
  stash() { return this.buf.stash(); }
  load(c: Chunk) { this.buf.load(c); }

  update(time: number, camera: THREE.PerspectiveCamera, width: number, height: number) {
    this.uniforms.uTime.value = time;
    this.uniforms.uHalf.value.set(width / 2, height / 2);
    this.uniforms.uScale.value = (camera.projectionMatrix.elements[5] * height) / 2;
    this.uniforms.uMinRadius.value = Math.max(1.3, height / 520);
    this.buf.flush(time);
  }
}
