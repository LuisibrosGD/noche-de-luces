import type * as THREE from 'three';
import type { Vec } from '../core/ballistics';
import type { Obstacles } from '../core/obstacles';
import type { SoundName } from '../engine/audio';
import type { Show } from '../items/show';
import type { Town } from './town';

export interface Box { x0: number; x1: number; z0: number; z1: number }
export type PlaceId = 'calle' | 'plaza' | 'playa' | 'azotea';
/** Luces fijas que tiene cada lugar. Si cambiara el número, Three.js recompilaría todos los materiales. */
export const PLACE_LIGHTS = 5;

/** Un escenario completo: lo que se ve, contra qué se choca y dónde vive su gente. */
export interface Place {
  id: PlaceId;
  group: THREE.Group;
  /** El pueblo de alrededor, que solo se enciende al volar el dron. */
  town?: Town;
  /** Por dónde no pasan las personas. */
  solids: Box[];
  /** Contra qué chocan chispas, cohetes y objetos aventados. */
  obstacles: Obstacles;
  cars: { x: number; z: number }[];
  /** Altura del suelo que se pisa. */
  height(x: number, z: number): number;
  spawn: { x: number; z: number; yaw: number };
  /** Cámara de la portada. */
  cover: { x: number; y: number; z: number; yaw: number; pitch: number };
  /** Vecinos: x, z y si es niño. */
  homes: [number, number, boolean][];
  dogs: [number, number][];
  /** Lugares despejados donde los vecinos ponen su pirotecnia. */
  spots: [number, number][];
  /** Altura mínima a la que se dibujan las chispas. */
  floor: number;
  /** Zona donde se forman charcos, a ras de y = 0. */
  puddles: Box | null;
  /** Altura del mar; null si no hay. */
  sea: number | null;
  /** Sonido de fondo y su volumen. */
  beds: [SoundName, number][];
  /** Cuánto rebota el sonido: 1 es una calle entre casas. */
  echo: number;
  /** De dónde llegan las campanadas de Año Nuevo. */
  bell: Vec;
  update(time: number, scale: number): void;
  /** Lo que arde o se mueve por su cuenta. */
  tick?(show: Show, dt: number): void;
}
