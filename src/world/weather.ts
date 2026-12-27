import * as THREE from 'three';
import type { Audio } from '../engine/audio';
import { LIGHT_COUNT } from '../engine/lights';
import { Mirror } from '../engine/mirror';
import type { Smoke } from '../engine/smoke';
import { WIND } from '../engine/trajectory';
import { setSway } from './kit';
import type { Place } from './place';
import { Footprints, SNOW, type Walker } from './snow';
import { createPuddles, createSea } from './water';

export const WEATHERS = { despejado: 'Despejado', viento: 'Viento', llovizna: 'Llovizna', nieve: 'Nieve' } as const;
export type WeatherId = keyof typeof WEATHERS;
const BLOW: Record<WeatherId, [number, number]> = { despejado: [0.7, -0.3], viento: [5.2, -1.6], llovizna: [1.5, 0.5], nieve: [0.9, -0.5] };
const DROPS = 3600;
const BOX = [26, 13, 26];
const FLAKES = 5200;
const DRIFT = [30, 17, 30];

/** Viento, llovizna, nieve, charcos y mar. */
export class Weather {
  kind: WeatherId = 'despejado';
  readonly group = new THREE.Group();
  private wet = 0;
  private blow: [number, number] = [...BLOW.despejado];
  private place: Place | null = null;
  private mirror = new Mirror();
  private water = { uTime: { value: 0 }, uRain: { value: 0 }, uGlow: { value: new THREE.Color() } };
  private puddles = createPuddles(this.mirror, this.water);
  private sea: ReturnType<typeof createSea> | null = null;
  private rain: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private flakes: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private prints = new Footprints();
  /** Qué tanto está nevando ahora; la que ya cuajó va en SNOW. */
  private falling = 0;
  /** Quiénes caminan, para que dejen huellas. */
  walkers: () => Iterable<[object, Walker]> = () => [];

  constructor(private audio: Audio, smoke: Smoke) {
    const seed = new Float32Array(DROPS * 6), end = new Float32Array(DROPS * 2);
    for (let i = 0; i < DROPS; i++) {
      const s = [Math.random(), Math.random(), Math.random()];
      seed.set(s, i * 6);
      seed.set(s, i * 6 + 3);
      end[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
    g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        ...this.water, uEye: { value: new THREE.Vector3() }, uFall: { value: new THREE.Vector3(0, -8, 0) }, uFloor: { value: 0 },
        uLightPos: smoke.uniforms.uLightPos, uLightColor: smoke.uniforms.uLightColor,
      },
      vertexShader: /* glsl */ `
        attribute float aEnd;
        uniform float uTime, uRain, uFloor;
        uniform vec3 uEye, uFall, uGlow;
        uniform vec3 uLightPos[${LIGHT_COUNT}];
        uniform vec3 uLightColor[${LIGHT_COUNT}];
        varying vec4 vColor;
        void main() {
          vec3 box = vec3(${BOX.map((v) => v.toFixed(1)).join(', ')});
          vec3 v = uFall * (0.85 + 0.3 * fract(position.x * 91.7));
          vec3 p = mod(position * box + v * uTime - uEye + box * 0.5, box) - box * 0.5 + uEye;
          float edge = length((p - uEye).xz) / (box.x * 0.5);
          p -= v * 0.045 * aEnd;
          vec3 light = vec3(0.05, 0.055, 0.07) + uGlow * 1.6;
          for (int i = 0; i < ${LIGHT_COUNT}; i++) { vec3 d = uLightPos[i] - p; light += uLightColor[i] / (3.0 + dot(d, d)) * 0.05; }
          vColor = vec4(min(light, vec3(1.2)), uRain * (1.0 - aEnd * 0.85) * smoothstep(1.0, 0.6, edge) * step(uFloor, p.y));
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: 'varying vec4 vColor; void main() { gl_FragColor = vec4(vColor.rgb * vColor.a, 1.0); }',
    }));
    this.rain.frustumCulled = false;
    this.rain.renderOrder = 15;
    this.flakes = this.snowfall(smoke);
    this.group.add(this.rain, this.flakes, this.puddles.mesh, this.prints.mesh);
  }

  /** Copos que acompañan a la cámara, igual que las gotas, pero lentos y meciéndose. */
  private snowfall(smoke: Smoke) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: FLAKES * 3 }, Math.random), 3));
    const points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: {
        uTime: this.water.uTime, uGlow: this.water.uGlow, uFall: { value: 0 }, uScale: { value: 500 }, uEye: { value: new THREE.Vector3() }, uFloor: { value: 0 },
        uAmbient: smoke.uniforms.uAmbient, uLightPos: smoke.uniforms.uLightPos, uLightColor: smoke.uniforms.uLightColor,
      },
      vertexShader: /* glsl */ `
        uniform float uTime, uFall, uScale, uFloor;
        uniform vec3 uEye, uGlow, uAmbient;
        uniform vec3 uLightPos[${LIGHT_COUNT}];
        uniform vec3 uLightColor[${LIGHT_COUNT}];
        varying vec4 vColor;
        void main() {
          vec3 box = vec3(${DRIFT.map((v) => v.toFixed(1)).join(', ')});
          float k = fract(position.x * 91.7), a = k * 40.0;
          vec3 v = vec3(${BLOW.nieve[0].toFixed(2)}, -1.0 - 0.6 * k, ${BLOW.nieve[1].toFixed(2)});
          vec3 p = mod(position * box + v * uTime + 0.35 * vec3(sin(uTime * 0.9 + a), 0.0, cos(uTime * 0.7 + a)) - uEye + box * 0.5, box) - box * 0.5 + uEye;
          float edge = length((p - uEye).xz) / (box.x * 0.5);
          vec3 light = 0.16 + uAmbient * 1.8 + uGlow * 2.2;
          for (int i = 0; i < ${LIGHT_COUNT}; i++) { vec3 d = uLightPos[i] - p; light += uLightColor[i] / (3.0 + dot(d, d)) * 0.07; }
          vec4 mv = viewMatrix * vec4(p, 1.0);
          float size = (0.012 + 0.014 * fract(k * 7.3)) * uScale / -mv.z;
          // Los que quedarían de menos de un punto se desvanecen en vez de parpadear.
          vColor = vec4(min(light, vec3(0.95)), uFall * smoothstep(1.0, 0.65, edge) * step(uFloor, p.y) * min(1.0, size / 1.6) * smoothstep(0.15, 0.7, -mv.z) * 0.9);
          gl_PointSize = clamp(size, 1.6, 14.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: 'varying vec4 vColor; void main() { float a = smoothstep(0.5, 0.2, length(gl_PointCoord - 0.5)); gl_FragColor = vec4(vColor.rgb, vColor.a * a); }',
    }));
    points.frustumCulled = false;
    points.renderOrder = 15;
    return points;
  }

  /** Qué tan nublado está, de 0 a 1. */
  get overcast() { return Math.max(this.wet, this.falling * 0.92); }
  /** Cuánta nieve cubre el suelo. */
  get snow() { return SNOW.value; }

  enter(place: Place) {
    this.place = place;
    this.prints.clear();
    if (place.puddles) this.puddles.cover(place.puddles);
    if (this.sea) this.sea.mesh.visible = false;
    if (place.sea !== null) {
      if (!this.sea) this.group.add((this.sea = createSea(this.mirror, this.water)).mesh);
      this.sea.fill(place.sea);
      this.sea.mesh.visible = true;
    }
    this.sound();
  }

  /** Con `already` la nieve aparece ya cuajada, como si llevara horas cayendo. */
  set(kind: WeatherId, already = false) {
    this.kind = kind;
    if (already) SNOW.value = this.falling = kind === 'nieve' ? 1 : 0;
    this.sound();
  }

  private sound() {
    this.audio.bed('rain', this.kind === 'llovizna' ? 0.16 : 0);
    this.audio.bed('wind', this.kind === 'viento' ? 0.32 : this.kind === 'nieve' ? 0.05 : 0);
  }

  resize(w: number, h: number) {
    this.mirror.resize(w, h);
  }

  /** Cuántos puntos mide un metro visto a un metro: depende de la lente con que se dibuja. */
  focus(scale: number) { this.flakes.material.uniforms.uScale.value = scale; }

  /** Hay agua a la vista que refleja. */
  get reflecting() { return !!this.sea?.mesh.visible || this.puddles.mesh.visible; }

  update(dt: number, now: number, eye: THREE.Vector3, glow: THREE.Color) {
    const k = 1 - Math.exp(-dt * 0.7);
    const target = BLOW[this.kind];
    this.blow[0] += (target[0] - this.blow[0]) * k;
    this.blow[1] += (target[1] - this.blow[1]) * k;
    // Ráfagas: nunca llegan parejas.
    const gust = 1 + 0.32 * Math.sin(now * 0.46) + 0.2 * Math.sin(now * 1.27 + 1) + 0.1 * Math.sin(now * 3.1);
    WIND.x = this.blow[0] * gust;
    WIND.z = this.blow[1] * gust;
    setSway(now, Math.hypot(WIND.x, WIND.z));
    this.wet += ((this.kind === 'llovizna' ? 1 : 0) - this.wet) * (1 - Math.exp(-dt * (this.kind === 'llovizna' ? 0.45 : 0.16)));
    const w = this.wet < 0.01 ? 0 : this.wet;
    this.water.uTime.value = now;
    this.water.uRain.value = w;
    this.water.uGlow.value.copy(glow);
    const u = this.rain.material.uniforms;
    u.uEye.value.copy(eye);
    // Con la velocidad fija las gotas no saltan de lugar cuando cambia la ráfaga.
    u.uFall.value.set(BLOW.llovizna[0], -8, BLOW.llovizna[1]);
    u.uFloor.value = this.place && this.place.floor > -5 ? 0 : -20;
    this.rain.visible = w > 0.02;
    this.puddles.mesh.visible = !!this.place?.puddles && w > 0.02;

    const snowing = this.kind === 'nieve' ? 1 : 0;
    this.falling += (snowing - this.falling) * (1 - Math.exp(-dt * 0.5));
    // Tarda unos veinte segundos en cuajar y otro tanto en derretirse.
    SNOW.value = Math.min(1, Math.max(0, SNOW.value + (snowing ? dt / 20 : -dt / 16)));
    const f = this.flakes.material.uniforms;
    f.uFall.value = this.falling;
    f.uEye.value.copy(eye);
    f.uFloor.value = u.uFloor.value;
    this.flakes.visible = this.falling > 0.02;
    if (this.place) this.prints.update(now, this.place, this.walkers());
  }

  /** Dibuja el reflejo si hay agua que lo necesite. */
  reflect(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    if (!this.reflecting) return;
    const sea = !!this.sea?.mesh.visible;
    this.mirror.render(renderer, scene, camera, sea ? this.sea!.mesh.position.y : 0, [this.group]);
  }
}
