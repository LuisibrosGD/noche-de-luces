import type * as THREE from 'three';
import type { Vec } from '../core/ballistics';
import type { ItemType } from '../core/catalog';
import type { Obstacles } from '../core/obstacles';
import type { SoundName } from '../engine/audio';
import type { Show } from '../items/show';
import type { AnimalKind } from './animals';
import type { Town } from './town';

export interface Box { x0: number; x1: number; z0: number; z1: number }
export type PlaceId = 'calle' | 'plaza' | 'playa' | 'azotea' | 'rancho' | 'estadio' | 'pueblo' | 'bahia' | 'ciudad';
/** Luces fijas que tiene cada lugar. Si cambiara el número, Three.js recompilaría todos los materiales. */
export const PLACE_LIGHTS = 5;

/** Un escenario completo: lo que se ve, contra qué se choca y dónde vive su gente. */
export interface Place {
  id: PlaceId;
  group: THREE.Group;
  /** Luz general, que cambia de color con la hora del día. */
  daylight: { fill: THREE.HemisphereLight; sun: THREE.DirectionalLight };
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
  /** Valores propios que la repetición debe anotar, como los ánimos de la tribuna. */
  moods?: { value: number }[];
  /** Animales sueltos: cuál, dónde empieza y el corral del que no sale. */
  herd?: { kind: AnimalKind; x: number; z: number; pen: Box }[];
  /** Lugares despejados donde los vecinos ponen su pirotecnia. */
  spots: [number, number][];
  /** Artículos que ya están armados al llegar, para quien los quiera encender. */
  standing?: { type: ItemType; x: number; z: number; yaw: number }[];
  /** Altura mínima a la que se dibujan las chispas. */
  floor: number;
  /** Zona donde se forman charcos, a ras de y = 0. */
  puddles: Box | null;
  /** El mar, si hay: su altura, hasta qué z llega (de ahí se aleja hacia -z) y qué tan quieto está, de 0 a 1. */
  sea: { y: number; shore: number; calm: number } | null;
  /** Trae sus propios cerros con luces, así que el cielo no pinta las suyas. */
  hills?: true;
  /** Sonido de fondo y su volumen. */
  beds: [SoundName, number][];
  /** Cuánto rebota el sonido: 1 es una calle entre casas. */
  echo: number;
  /** Edificios altos que devuelven cada tronido, ya separado del que llega directo. */
  towers?: Vec[];
  /** De dónde llegan las campanadas de Año Nuevo. */
  bell: Vec;
  update(time: number, scale: number): void;
  /** Lo que arde o se mueve por su cuenta. */
  tick?(show: Show, dt: number): void;
  /** El jugador se fue a otro lugar: hay que callar lo que siga sonando. */
  leave?(): void;
}
