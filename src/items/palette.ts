import type { RGB } from '../engine/sparks';

export const C = {
  rojo: [1, 0.07, 0.04], naranja: [1, 0.3, 0.05], dorado: [1, 0.52, 0.14], amarillo: [1, 0.8, 0.2],
  verde: [0.1, 1, 0.2], turquesa: [0.08, 0.85, 0.75], azul: [0.1, 0.25, 1], violeta: [0.55, 0.12, 1],
  rosa: [1, 0.15, 0.5], blanco: [1, 0.92, 0.8], plata: [0.7, 0.84, 1], brasa: [0.9, 0.16, 0.02],
} as const satisfies Record<string, RGB>;

export const VIVID: RGB[] = [C.rojo, C.verde, C.azul, C.violeta, C.rosa, C.turquesa, C.amarillo, C.naranja];
export const mul = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
export const any = <T>(l: readonly T[]): T => l[Math.floor(Math.random() * l.length)];
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
