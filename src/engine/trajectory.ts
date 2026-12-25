import type { Vec } from '../core/ballistics';

/** Viento constante: las chispas se calculan enteras al nacer y no pueden cambiar de rumbo después. */
export const WIND: Vec = { x: 0.7, y: 0, z: -0.3 };

/** Misma fórmula que positionAt en src/core/ballistics.ts. */
export const TRAJECTORY_GLSL = /* glsl */ `
vec3 trajectory(vec3 p, vec3 v, float t, float k, float g) {
  vec3 terminal = vec3(${WIND.x.toFixed(3)}, -g / k, ${WIND.z.toFixed(3)});
  return p + terminal * t + (v - terminal) * (1.0 - exp(-k * t)) / k;
}`;
