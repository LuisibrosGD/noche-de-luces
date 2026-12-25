import * as THREE from 'three';
import type { Vec } from '../core/ballistics';
import { LIGHT_COUNT } from './lights';
import type { Track } from '../core/tape';
import { ParticleBuffer, type Chunk } from './particleBuffer';
import type { RGB } from './sparks';
import { TRAJECTORY_GLSL, WIND } from './trajectory';

export interface Puff {
  p: Vec;
  v: Vec;
  birth: number;
  life: number;
  size: number;
  /** Metros que crece por segundo. */
  grow: number;
  alpha: number;
  drag?: number;
  /** Positivo cae, negativo sube. */
  gravity?: number;
  /** Gris del humo, de 0 a 1. */
  tint?: number;
  /** Humo pintado: además de la luz que le llega, brilla un poco para que su color se distinga de noche. */
  color?: RGB;
}

const vertex = /* glsl */ `
attribute vec4 a0, a1, a2, a3, a4, a5;
uniform float uTime;
uniform vec3 uAmbient;
uniform vec3 uLightPos[${LIGHT_COUNT}];
uniform vec3 uLightColor[${LIGHT_COUNT}];
uniform vec3 uSkyPos, uSkyColor;
varying vec2 vUv;
varying float vAlpha, vY;
varying vec3 vColor;
${TRAJECTORY_GLSL}
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  float age = uTime - a0.w;
  if (age < 0.0 || age > a1.w) return;
  float t = age / a1.w;
  vec3 c = trajectory(a0.xyz, a1.xyz, age, a3.w, a4.x, a4.yz);
  float size = a2.w + a5.w * age;
  float ang = a5.x + a5.y * age;
  vec2 q = mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * position.xy * size;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 w = c + right * q.x + up * q.y;
  vec4 mv = viewMatrix * vec4(w, 1.0);
  vec3 light = uAmbient;
  for (int i = 0; i < ${LIGHT_COUNT}; i++) {
    vec3 d = uLightPos[i] - w;
    light += uLightColor[i] / (3.0 + dot(d, d)) * 0.09;
  }
  vec3 ds = uSkyPos - w;
  light += uSkyColor * (0.05 + 90.0 / (400.0 + dot(ds, ds)));
  vColor = a2.rgb * light / (1.0 + max(max(light.r, light.g), light.b) * 0.7) + a3.rgb * (1.0 + uAmbient * 4.0);
  vUv = position.xy;
  vY = w.y;
  vAlpha = a5.z * smoothstep(0.0, 0.08, t) * pow(1.0 - t, 1.4) * smoothstep(0.25, 1.6, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;

const fragment = /* glsl */ `
uniform sampler2D uMap;
varying vec2 vUv;
varying float vAlpha, vY;
varying vec3 vColor;
void main() {
  float n = texture2D(uMap, vUv * 0.5 + 0.5).r;
  float a = vAlpha * n * smoothstep(0.0, 0.35, vY);
  if (a < 0.003) discard;
  gl_FragColor = vec4(vColor, a);
}`;

/** Bocanada dibujada por código: manchas suaves que se desvanecen hacia el borde. */
function puffTexture(): THREE.CanvasTexture {
  const n = 256;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, n, n);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = Math.sqrt(Math.random()) * n * 0.3;
    const r = n * (0.05 + Math.random() * 0.13);
    const x = n / 2 + Math.cos(a) * d;
    const y = n / 2 + Math.sin(a) * d;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(255,255,255,${0.1 + Math.random() * 0.14})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, n, n);
  }
  g.globalCompositeOperation = 'multiply';
  const edge = g.createRadialGradient(n / 2, n / 2, n * 0.12, n / 2, n / 2, n * 0.5);
  edge.addColorStop(0, '#fff');
  edge.addColorStop(1, '#000');
  g.fillStyle = edge;
  g.fillRect(0, 0, n, n);
  return new THREE.CanvasTexture(c);
}

export class Smoke {
  readonly mesh: THREE.Mesh;
  private buf: ParticleBuffer;
  readonly uniforms = {
    uTime: { value: 0 },
    uAmbient: { value: new THREE.Color(0.05, 0.05, 0.065) },
    uMap: { value: puffTexture() },
    uLightPos: { value: Array.from({ length: LIGHT_COUNT }, () => new THREE.Vector3()) },
    uLightColor: { value: Array.from({ length: LIGHT_COUNT }, () => new THREE.Color(0, 0, 0)) },
    uSkyPos: { value: new THREE.Vector3(0, 80, 0) },
    uSkyColor: { value: new THREE.Color(0, 0, 0) },
  };

  constructor(capacity = 4200) {
    this.buf = new ParticleBuffer(capacity);
    this.mesh = new THREE.Mesh(
      this.buf.geometry,
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: this.uniforms,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
  }

  emit(s: Puff) {
    const [d, o] = this.buf.next();
    const [r, g, b] = s.color ?? Array<number>(3).fill(s.tint ?? 0.8);
    // Cada bocanada con su propio brillo: si fueran idénticas, la columna se vería plana.
    const own = s.color ? 0.02 + Math.random() ** 2 * 0.2 : 0;
    d.set([s.p.x, s.p.y, s.p.z, s.birth, s.v.x, s.v.y, s.v.z, s.life, r, g, b, s.size, r * own, g * own, b * own,
      Math.max(s.drag ?? 1.2, 0.01), s.gravity ?? -0.3, WIND.x, WIND.z, 0,
      Math.random() * 6.28, (Math.random() - 0.5) * 0.5, s.alpha, s.grow], o);
  }

  /** Para la repetición: anotar lo que se emite, vaciar el anillo y volver a escribir lo anotado. */
  tape(to: Track<Chunk> | null) { this.buf.tape = to; }
  stash() { return this.buf.stash(); }
  load(c: Chunk) { this.buf.load(c); }

  update(time: number) {
    this.uniforms.uTime.value = time;
    this.buf.flush(time);
  }
}
