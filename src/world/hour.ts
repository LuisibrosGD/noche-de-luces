import * as THREE from 'three';
import type { Smoke } from '../engine/smoke';
import type { Sparks } from '../engine/sparks';
import type { Place } from './place';
import type { createSky } from './sky';

export const HOURS = { atardecer: 'Atardecer', noche: 'Noche', madrugada: 'Madrugada' } as const;
export type HourId = keyof typeof HOURS;

interface Tone {
  /** Luz pareja: color de arriba, de abajo y fuerza. */
  above: number; below: number; fill: number;
  /** Luna o sol que se acaba de meter: color, fuerza y de dónde llega. */
  sun: number; power: number; from: [number, number, number];
  /** Color de la bruma y qué tan cerrada está. */
  haze: [number, number, number]; density: number;
  /** Cuánto se ve el humo sin nada que lo alumbre. */
  smoke: [number, number, number];
  dusk: number; mist: number;
}

const TONES: Record<HourId, Tone> = {
  atardecer: { above: 0xc79aa8, below: 0x6a4a3c, fill: 2.1, sun: 0xff9050, power: 1.7, from: [-55, 22, -80], haze: [0.2, 0.1, 0.085], density: 0.0022, smoke: [0.27, 0.18, 0.17], dusk: 1, mist: 0 },
  noche: { above: 0x7485c0, below: 0x4a3a34, fill: 0.95, sun: 0x9db2ea, power: 0.75, from: [55, 62, 42], haze: [0.02, 0.022, 0.034], density: 0, smoke: [0.05, 0.05, 0.065], dusk: 0, mist: 0 },
  madrugada: { above: 0x8fa4c4, below: 0x4c5058, fill: 1.25, sun: 0xa8bce0, power: 0.4, from: [55, 62, 42], haze: [0.07, 0.084, 0.11], density: 0.021, smoke: [0.1, 0.112, 0.135], dusk: 0, mist: 1 },
};
/** Bruma que trae la nevada, cuando la hora no pone más. */
const SNOWFALL = 0.007;

/** Pinta cielo, luces y bruma según la hora. Nunca agrega ni quita luces: solo les cambia el color. */
export class Daylight {
  kind: HourId = 'noche';
  /** Siempre presente, aunque sea con densidad cero: ponerla y quitarla recompilaría los materiales. */
  readonly fog = new THREE.FogExp2(0x000000, 0);

  constructor(private sky: ReturnType<typeof createSky>['uniforms'], private smoke: Smoke, private sparks: Sparks) {}

  get misty() { return TONES[this.kind].mist > 0; }

  set(kind: HourId, place: Place) {
    this.kind = kind;
    const t = TONES[kind];
    const { fill, sun } = place.daylight;
    fill.color.set(t.above);
    fill.groundColor.set(t.below);
    fill.intensity = t.fill;
    sun.color.set(t.sun);
    sun.intensity = t.power;
    sun.position.set(...t.from);
    this.smoke.uniforms.uAmbient.value.setRGB(...t.smoke);
    this.sky.uDusk.value = t.dusk;
    this.sky.uMist.value = t.mist;
    this.update(this.snow, this.sky.uGlow.value);
  }

  private snow = 0;
  /** La bruma toma el color de lo que estalla y se cierra con la nevada. */
  update(snow: number, glow: THREE.Color) {
    this.snow = snow;
    const t = TONES[this.kind];
    this.fog.density = Math.max(t.density, snow * SNOWFALL);
    this.fog.color.setRGB(...t.haze).add(glow.clone().multiplyScalar(0.55));
    this.sky.uHaze.value.copy(this.fog.color);
    this.sky.uSnow.value = snow;
    // Lo que brilla atraviesa la bruma mejor que las casas.
    this.sparks.uniforms.uFog.value = this.fog.density * 0.42;
  }
}
