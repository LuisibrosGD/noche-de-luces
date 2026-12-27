export interface Vec { x: number; y: number; z: number }
export interface Air { drag: number; gravity: number; wind?: Vec }

/**
 * Posición exacta de una chispa con rozamiento del aire tras `t` segundos.
 * El shader de src/engine/trajectory.ts usa la misma fórmula: si cambia una, cambia la otra.
 */
export function positionAt(p: Vec, v: Vec, t: number, air: Air): Vec {
  const k = Math.max(air.drag, 0.01);
  const w = air.wind ?? { x: 0, y: 0, z: 0 };
  const terminal = { x: w.x, y: w.y - air.gravity / k, z: w.z };
  const f = (1 - Math.exp(-k * t)) / k;
  return {
    x: p.x + terminal.x * t + (v.x - terminal.x) * f,
    y: p.y + terminal.y * t + (v.y - terminal.y) * f,
    z: p.z + terminal.z * t + (v.z - terminal.z) * f,
  };
}

/** Gravedad con la que algo lanzado en `p` pasa por la altura `y` justo a los `t` segundos. */
export function gravityToReach(p: Vec, v: Vec, y: number, t: number, drag: number): number {
  const k = Math.max(drag, 0.01), f = (1 - Math.exp(-k * t)) / k;
  return ((p.y + v.y * f - y) * k) / (t - f);
}

/** Velocidad con que hay que lanzar algo desde `p` para que a los `t` segundos esté en `q`. */
export function aimAt(p: Vec, q: Vec, t: number, air: Air): Vec {
  const k = Math.max(air.drag, 0.01), f = (1 - Math.exp(-k * t)) / k, w = air.wind ?? { x: 0, y: 0, z: 0 };
  const go = (a: number, b: number, end: number) => end + (b - a - end * t) / f;
  return { x: go(p.x, q.x, w.x), y: go(p.y, q.y, w.y - air.gravity / k), z: go(p.z, q.z, w.z) };
}

export function velocityAt(v: Vec, t: number, air: Air): Vec {
  const k = Math.max(air.drag, 0.01);
  const w = air.wind ?? { x: 0, y: 0, z: 0 };
  const e = Math.exp(-k * t);
  const ty = w.y - air.gravity / k;
  return { x: w.x + (v.x - w.x) * e, y: ty + (v.y - ty) * e, z: w.z + (v.z - w.z) * e };
}

/** Rebote contra una superficie de normal `n`: `bounce` devuelve hacia afuera y `slide` conserva lo que resbala. */
export function reflect(v: Vec, n: Vec, bounce: number, slide: number): Vec {
  const d = v.x * n.x + v.y * n.y + v.z * n.z;
  const f = (a: number, m: number) => (a - d * m) * slide - d * m * bounce;
  return { x: f(v.x, n.x), y: f(v.y, n.y), z: f(v.z, n.z) };
}
