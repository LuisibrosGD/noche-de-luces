import type { Vec } from './ballistics';
import { blastEffect } from './hearing';
import { range, type Rng } from './random';

export interface Threat { x: number; z: number; r: number }

/** Cómo reacciona un vecino a un estallido de fuerza `power` a `distance` metros. */
export const reactionTo = (distance: number, power: number): 'susto' | 'nada' =>
  blastEffect(distance, power).shake > 0.06 ? 'susto' : 'nada';

export const alarmed = (distance: number, power: number) => blastEffect(distance, power).shake > 0.08;

/** Un tronido tan fuerte, para quien está a esa distancia, que puede tirar a alguien de la impresión. Los petardos y cohetes de siempre, no. */
export const knocks = (distance: number, power: number) =>
  // Más de 14, lo de un cohete, solo lo tienen las bombas: abren tan alto que hay que oírlas desde más lejos.
  power >= 2 && power / Math.max(1, distance) >= (power > 14 ? 0.2 : 0.3);

/** Cuántos de los `near` que lo oyeron así se caen: casi siempre uno o dos, a veces tres, y de vez en cuando nadie. */
export function fallers(near: number, r: Rng) {
  const luck = r();
  return Math.min(Math.ceil(near / 3), luck < 0.12 ? 0 : luck < 0.55 ? 1 : luck < 0.88 ? 2 : 3);
}

/** Segundos que tarda en llegar al suelo, cuándo empieza a pararse y cuándo ya está de pie. */
export const FALL = { down: 0.38, rise: 2.3, over: 3.3 };
/** Qué tan sentado está en el piso, de 0 a 1, a los `t` segundos de caerse. */
export function sprawl(t: number) {
  if (t <= 0 || t >= FALL.over) return 0;
  if (t < FALL.down) return (t / FALL.down) ** 2;
  if (t < FALL.rise) return 1;
  const k = (t - FALL.rise) / (FALL.over - FALL.rise);
  return 1 - k * k * (3 - 2 * k);
}

/** Un tronido fuerte tan cerca que levanta a alguien por los aires. Alcanza un poco más allá de donde se paran a verlo. */
export const hurls = (distance: number, power: number) => power >= 2 && distance <= 4.9 * Math.sqrt(power);
/** Hasta dónde empuja algo al despegar, según qué tan lejos se apartan de él. */
export const gustOf = (scare: number) => scare + 1.4;

/** Cuándo vuela el jugador: solo pegado a lo que truena, y entonces siempre, para que dependa de él y no lo interrumpa cuando mira de lejos. */
export const flings = (distance: number, power: number) => power >= 2 && distance <= 2.2 * Math.sqrt(power);
/** Lo mismo con algo que despega y empuja hasta `reach` metros a los vecinos. */
export const swept = (distance: number, reach: number) => distance <= reach * 0.4;

/** Un vuelo: velocidad con que sale y segundos que tarda en caer. */
export interface Toss { v: Vec; time: number }
const G = 9.8;
export const tossed = (p: Vec, { v }: Toss, t: number): Vec => ({ x: p.x + v.x * t, y: p.y + v.y * t - (G / 2) * t * t, z: p.z + v.z * t });

/**
 * Vuelo de alguien parado en `p` que sale empujado hacia `away`. Prueba primero lo más lejos y derecho; si algo estorba, gira hacia
 * los lados y se acorta. `clear` dice si un tramo está libre y `lands`, si ahí se puede caer. Es null cuando no hay por dónde.
 */
export function toss(p: Vec, away: { x: number; z: number }, r: Rng, height: (x: number, z: number) => number, clear: (a: Vec, b: Vec) => boolean, lands: (x: number, z: number) => boolean): Toss | null {
  const base = Math.atan2(away.x, away.z), up = range(r, 7.8, 9.4), far = range(r, 2.8, 4.2), side = r() < 0.5 ? 1 : -1, STEP = 0.06;
  for (const k of [1, 0.6, 0.25]) for (const turn of [0, 0.5, -0.5, 1, -1, 1.55, -1.55, 2.2, -2.2, 3.1]) {
    const a = base + turn * side, v = { x: Math.sin(a) * far * k, y: up * (0.7 + 0.3 * k), z: Math.cos(a) * far * k };
    let last = p;
    for (let t = STEP; t < 4; t += STEP) {
      const q = tossed(p, { v, time: 0 }, t);
      if (!clear(last, q)) break;
      if (q.y <= height(q.x, q.z)) {
        if (lands(q.x, q.z)) return { v, time: t };
        break;
      }
      last = q;
    }
  }
  return null;
}

/** Hacia dónde apartarse de lo que está encendido: más fuerte cuanto más cerca. */
export function pushAway(p: { x: number; z: number }, threats: Threat[]): { x: number; z: number } {
  let x = 0, z = 0;
  for (const t of threats) {
    const dx = p.x - t.x, dz = p.z - t.z;
    const d = Math.hypot(dx, dz) || 0.01;
    if (d >= t.r) continue;
    const k = (1 - d / t.r + 0.25) / d;
    x += dx * k;
    z += dz * k;
  }
  return { x, z };
}
