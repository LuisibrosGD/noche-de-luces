import * as THREE from 'three';
import type { Audio } from '../engine/audio';
import { LIGHT_COUNT } from '../engine/lights';
import { Mirror } from '../engine/mirror';
import type { Smoke } from '../engine/smoke';
import { WIND } from '../engine/trajectory';
import { setSway } from './kit';
import type { Place } from './place';
import { createPuddles, createSea } from './water';

export const WEATHERS = { despejado: 'Despejado', viento: 'Viento', llovizna: 'Llovizna' } as const;
export type WeatherId = keyof typeof WEATHERS;
const BLOW: Record<WeatherId, [number, number]> = { despejado: [0.7, -0.3], viento: [5.2, -1.6], llovizna: [1.5, 0.5] };
const DROPS = 3600;
const BOX = [26, 13, 26];

/** Viento, llovizna, charcos y mar. */
export class Weather {
  kind: WeatherId = 'despejado';
  readonly group = new THREE.Group();
  private wet = 0;
  private blow: [number, number] = [...BLOW.despejado];
  private place: Place | null = null;
  private mirror = new Mirror();
  private water = { uTime: { value: 0 }, uRain: { value: 0 }, uGlow: { value: new THREE.Color() } };
  private puddles = createPuddles(this.mirror, this.water);
  private sea: THREE.Mesh | null = null;
  private rain: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;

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
    this.group.add(this.rain, this.puddles.mesh);
  }

  /** Qué tan nublado y mojado está, de 0 a 1. */
  get wetness() { return this.wet; }

  enter(place: Place) {
    this.place = place;
    if (place.puddles) this.puddles.cover(place.puddles);
    if (this.sea) this.sea.visible = false;
    if (place.sea !== null) {
      if (!this.sea) this.group.add((this.sea = createSea(this.mirror, this.water, place.sea, -9.4)));
      this.sea.visible = true;
    }
    this.sound();
  }

  set(kind: WeatherId) {
    this.kind = kind;
    this.sound();
  }

  private sound() {
    this.audio.bed('rain', this.kind === 'llovizna' ? 0.16 : 0);
    this.audio.bed('wind', this.kind === 'viento' ? 0.32 : 0);
  }

  resize(w: number, h: number) { this.mirror.resize(w, h); }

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
  }

  /** Dibuja el reflejo si hay agua que lo necesite. */
  reflect(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    const sea = !!this.sea?.visible;
    if (!sea && !this.puddles.mesh.visible) return;
    this.mirror.render(renderer, scene, camera, sea ? this.sea!.position.y : 0, [this.group]);
  }
}
