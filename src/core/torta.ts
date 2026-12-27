import type { CakeShot, ColorId, EffectId } from './cake';
import { pick, range, type Rng, seeded } from './random';
import { sprinkle } from './schedule';

/** De cuántos tiros hay tortas, como las que se venden en Perú. */
export const TORTAS = [16, 25, 100, 200] as const;
export type TortaSize = (typeof TORTAS)[number];
/** La única que había antes: la que toman los enlaces y lo guardado de entonces. */
export const USUAL: TortaSize = 25;
export const readTorta = (v: unknown): TortaSize => (TORTAS.includes(v as TortaSize) ? (v as TortaSize) : USUAL);
export const turnTorta = (n: TortaSize, by = 1): TortaSize => TORTAS[(TORTAS.indexOf(n) + by + TORTAS.length) % TORTAS.length];
/** Tamaño de la caja respecto a la de 25. */
export const TORTA_BOX: Record<TortaSize, number> = { 16: 0.88, 25: 1, 100: 1.35, 200: 1.7 };

/** Una parte del espectáculo: tandas de varios tiros con un respiro entre una y otra. */
interface Act {
  /** Cuántas tandas y de cuántos tiros. */
  rounds: number; each: number;
  /** Segundos entre los tiros de una tanda y de descanso al terminarla. */
  step: number; rest: number;
  /** Hacia dónde sale el tiro `k` de la tanda `n`. */
  lean: (k: number, n: number) => number;
  effect: (k: number, n: number) => EffectId;
  color: (k: number, n: number) => ColorId;
  second?: (k: number, n: number) => ColorId;
  scale: number;
  /** Parte tranquila, en la que se alcanza a oír un tiro que sube llorando. */
  quiet?: boolean;
}

const BRIGHT: readonly ColorId[] = ['rojo', 'verde', 'violeta', 'amarillo', 'turquesa', 'rosa', 'azul', 'naranja'];
/** Abre `n` tiros de `-wide` a `wide`. */
const fan = (k: number, n: number, wide: number) => (n > 1 ? (2 * k) / (n - 1) - 1 : 0) * wide;

/** Lo que sabe hacer una torta. Cada una se arma con varias de estas partes, en distinto orden. */
const ACTS = {
  /** De uno en uno, grandes y sin prisa. Son de los que tardan en apagarse, para que el cielo no se quede vacío. */
  solos: (r: Rng, rounds: number, rest: number, scale: number): Act => {
    const c = Math.floor(r() * 8), kinds = pick(r, [['palmera', 'crisantemo', 'sauce'], ['crisantemo', 'sauce', 'anillo'], ['sauce', 'palmera', 'crisantemo']] as const);
    return { rounds, each: 1, step: 0, rest, lean: () => range(r, -0.07, 0.07), effect: (_, n) => kinds[n % 3], color: (_, n) => BRIGHT[(c + n * 3) % 8], scale, quiet: true };
  },
  /** Barridos que van y vienen. */
  abanico: (r: Rng, rounds: number, each: number, step: number, rest: number, scale: number): Act => {
    const c = Math.floor(r() * 8);
    return { rounds, each, step, rest, lean: (k, n) => fan(n % 2 ? each - 1 - k : k, each, 0.33), effect: (_, n) => (n % 3 === 2 ? 'crisantemo' : 'peonia'), color: (_, n) => BRIGHT[(c + n * 3) % 8], scale };
  },
  /** Parejas iguales, una a cada lado. */
  parejas: (r: Rng, rounds: number, rest: number, scale: number): Act => {
    const c = Math.floor(r() * 8), kind = pick(r, ['palmera', 'sauce', 'crisantemo'] as const);
    return { rounds, each: 2, step: 0.04, rest, lean: (k, n) => (k ? 1 : -1) * (n % 2 ? 0.13 : 0.26), effect: (_, n) => (n % 2 ? 'anillo' : kind), color: (_, n) => BRIGHT[(c + n * 3) % 8], scale, quiet: true };
  },
  /** Cometas veloces que no estallan: llenan el espacio de abajo. */
  cometas: (r: Rng, rounds: number): Act => {
    const c = Math.floor(r() * 8);
    return { rounds, each: 5, step: 0.13, rest: 0.75, lean: (k, n) => fan(n % 2 ? 4 - k : k, 5, 0.4), effect: () => 'cometa', color: (k, n) => BRIGHT[(c + n + k * 2) % 8], scale: 0.35 };
  },
  /** Sauces de tres en tres que caen como cortina. */
  cortina: (_: Rng, rounds: number, rest: number, scale: number): Act => ({
    rounds, each: 3, step: 0.05, rest, lean: (k) => fan(k, 3, 0.27), effect: () => 'sauce', color: (_, n) => (n % 2 ? 'plata' : 'dorado'), second: (_, n) => (n % 2 ? 'azul' : 'naranja'), scale, quiet: true,
  }),
  /** La bandera: rojo, blanco y rojo. */
  bandera: (_: Rng, rounds: number, rest: number, scale: number): Act => ({
    rounds, each: 3, step: 0.05, rest, lean: (k) => fan(k, 3, 0.3), effect: (_, n) => (n % 2 ? 'crisantemo' : 'peonia'), color: (k) => (k === 1 ? 'plata' : 'rojo'), second: (k) => (k === 1 ? 'plata' : 'rojo'), scale,
  }),
  corazones: (_: Rng, rounds: number, scale: number): Act => ({
    rounds, each: 2, step: 0.04, rest: 2.7, lean: (k) => (k ? 0.2 : -0.2), effect: () => 'corazon', color: (_, n) => (n % 2 ? 'rosa' : 'rojo'), scale,
  }),
  /** Uno a cada lado, parejo como un paso. */
  zigzag: (r: Rng, rounds: number, rest: number, scale: number): Act => {
    const c = Math.floor(r() * 8);
    return { rounds, each: 1, step: 0, rest, lean: (_, n) => (n % 2 ? 1 : -1) * (0.12 + 0.05 * (n % 3)), effect: (_, n) => (n % 3 ? 'crisantemo' : 'palmera'), color: (_, n) => BRIGHT[(c + n * 5) % 8], scale };
  },
};

function shuffle<T>(r: Rng, list: T[]) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

interface Recipe {
  acts: (r: Rng) => Act[];
  /** Tiros de la ráfaga, cada vez más seguidos, y los que salen todos juntos para cerrar. */
  rush: number; last: number;
  /** Tamaño de los estallidos del final. */
  scale: number;
  /** Antes del final, uno de cada cuántos lleva crackers. */
  every: number;
  /** En cuántas partes hay tiros que suben llorando. */
  weeping: number;
}

/** Con pocos tiros son más gruesos; con muchos, más chicos y más variados. */
const RECIPES: Record<TortaSize, Recipe> = {
  16: { acts: (r) => [ACTS.solos(r, 5, 2.5, 0.95), ACTS.parejas(r, 3, 2.5, 0.85)], rush: 0, last: 5, scale: 0.95, every: 4, weeping: 1 },
  25: { acts: (r) => [ACTS.solos(r, 6, 2.1, 0.7), ACTS.abanico(r, 2, 5, 0.36, 1.9, 0.5), ACTS.parejas(r, 2, 2.2, 0.6)], rush: 0, last: 5, scale: 0.75, every: 5, weeping: 1 },
  100: {
    acts: (r) => [
      ACTS.solos(r, 8, 3, 0.75),
      ...shuffle(r, [ACTS.abanico(r, 4, 5, 0.8, 1.9, 0.5), ACTS.parejas(r, 6, 2.7, 0.6), ACTS.cortina(r, 3, 3.9, 0.6), ACTS.bandera(r, 3, 2.9, 0.6), ACTS.zigzag(r, 11, 2.05, 0.55)]),
      ACTS.cometas(r, 2),
    ],
    rush: 14, last: 7, scale: 0.62, every: 6, weeping: 2,
  },
  200: {
    acts: (r) => [
      ACTS.solos(r, 8, 2.4, 0.8),
      ...shuffle(r, [
        ACTS.abanico(r, 6, 5, 0.34, 2, 0.48), ACTS.parejas(r, 9, 2.2, 0.6), ACTS.cometas(r, 5), ACTS.cortina(r, 5, 3.7, 0.6), ACTS.bandera(r, 6, 2.6, 0.58), ACTS.corazones(r, 3, 0.75), ACTS.zigzag(r, 24, 0.85, 0.48),
      ]),
      ACTS.solos(r, 5, 2.9, 1),
    ],
    rush: 42, last: 9, scale: 0.62, every: 7, weeping: 3,
  },
};

/** Segundos de respiro entre una parte y otra. */
const PAUSE = 0.4;

/** Todos los tiros de una torta, en orden. Dos del mismo tamaño nunca salen iguales. */
export function tortaShots(size: TortaSize, r: Rng): CakeShot[] {
  const { acts, rush, last, scale, every, weeping } = RECIPES[size], out: CakeShot[] = [], list = acts(r);
  const sad = new Set(shuffle(r, list.filter((a) => a.quiet)).slice(0, weeping));
  let at = 0.2;
  const shoot = (tilt: number, effect: EffectId, color: ColorId, second: ColorId, k: number, weeps = false) =>
    out.push({ at, tilt: tilt + range(r, -0.02, 0.02), effect, color, second, scale: k, crackers: false, weeps });
  for (const a of list) {
    // Una tanda sí y una no: si todas lloraran, cansaría y se perdería la sorpresa.
    for (let n = 0; n < a.rounds; n++) {
      for (let k = 0; k < a.each; k++) {
        const color = a.color(k, n);
        shoot(a.lean(k, n), a.effect(k, n), color, a.second?.(k, n) ?? BRIGHT[(BRIGHT.indexOf(color) + 3) % 8], a.scale, sad.has(a) && n % 2 === 1);
        if (k < a.each - 1) at += a.step;
      }
      at += a.rest;
    }
    at += PAUSE;
  }
  const early = out.length;
  for (let i = 0; i < rush; i++) {
    const row = Math.floor(i / 7), k = i % 7;
    shoot(fan(row % 2 ? 6 - k : k, 7, 0.36), row % 2 ? 'crisantemo' : 'peonia', BRIGHT[(row * 3) % 8], 'dorado', scale * 0.62);
    at += 0.36 - 0.2 * (i / rush);
  }
  if (rush) at += 1.3;
  // El cierre abre desde el centro hacia las orillas, casi a la vez.
  const order = Array.from({ length: last }, (_, k) => k).sort((a, b) => Math.abs(a - (last - 1) / 2) - Math.abs(b - (last - 1) / 2));
  for (const k of order) {
    shoot(fan(k, last, 0.48), k % 2 ? 'crisantemo' : 'sauce', k % 2 ? 'rojo' : 'dorado', k % 2 ? 'rosa' : 'naranja', scale);
    at += 0.13;
  }
  const some = sprinkle(r, early, every);
  out.forEach((s, i) => { s.crackers = i >= early || some.has(i); });
  return out;
}

/** Cuántos tiros son el final. */
export const tortaFinale = (size: TortaSize) => RECIPES[size].rush + RECIPES[size].last;
/** Segundos del primer tiro a que se apaga el último. */
export const tortaSeconds = (size: TortaSize) => tortaShots(size, seeded(1)).at(-1)!.at + 5;
