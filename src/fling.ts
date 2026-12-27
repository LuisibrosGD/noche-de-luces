import type { Vec } from './core/ballistics';
import { toss, type Toss } from './core/crowdRules';
import type { Show } from './items/show';

/** Vuelo de quien está parado en `p` cuando algo truena en `from`; null si no hay por dónde. Nunca cae sobre lo de `avoid`. */
export function fling({ place, world }: Show, p: Vec, from: Vec, avoid: { x: number; z: number; r: number }[]): Toss | null {
  const free = (x: number, z: number) => !place.solids.some((b) => x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3);
  const lift = (q: Vec, h: number) => ({ x: q.x, y: q.y + h, z: q.z });
  // Se revisa a la altura de las rodillas y de la cabeza, para no atravesar balcones, toldos ni ramas.
  return toss(p, { x: p.x - from.x, z: p.z - from.z }, Math.random, place.height,
    (a, b) => free(b.x, b.z) && !world.hit(lift(a, 0.6), lift(b, 0.6)) && !world.hit(lift(a, 1.8), lift(b, 1.8)),
    (x, z) => !world.water?.(x, z) && avoid.every((q) => Math.hypot(x - q.x, z - q.z) > q.r));
}
