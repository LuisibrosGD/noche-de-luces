import type { Vec } from '../core/ballistics';

/** Viento de este momento. Cada partícula se queda con el que había al nacer, porque su trayectoria se calcula entera. */
export const WIND: Vec = { x: 0.7, y: 0, z: -0.3 };

/** Misma fórmula que positionAt en src/core/ballistics.ts; `w` es el viento en x y z. */
export const TRAJECTORY_GLSL = /* glsl */ `
vec3 trajectory(vec3 p, vec3 v, float t, float k, float g, vec2 w) {
  vec3 terminal = vec3(w.x, -g / k, w.y);
  return p + terminal * t + (v - terminal) * (1.0 - exp(-k * t)) / k;
}`;
