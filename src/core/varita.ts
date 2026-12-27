import { range, type Rng } from './random';
import { sprinkle } from './schedule';
import { shellOf } from './shells';

/** De cuántos tiros hay varitas. */
export const VARITAS = [10, 25, 50, 100] as const;
export type VaritaSize = (typeof VARITAS)[number];
/** Una medida válida, venga de donde venga. */
export const readVarita = (v: unknown): VaritaSize => (VARITAS.includes(v as VaritaSize) ? (v as VaritaSize) : VARITAS[0]);
export const turnVarita = (n: VaritaSize, by = 1): VaritaSize => VARITAS[(VARITAS.indexOf(n) + by + VARITAS.length) % VARITAS.length];
/** Tubos que lleva atados cada una. */
export const VARITA_TUBES: Record<VaritaSize, number> = { 10: 1, 25: 1, 50: 3, 100: 7 };

/** Un tiro de algo que se sostiene: sale hacia donde mira el jugador, con un desvío en radianes. */
export interface HandShot {
  at: number;
  side: number;
  up: number;
  /** Sube llorando. */
  weeps: boolean;
  crackers: boolean;
  finale: boolean;
}

/** Los de más tiros los sueltan más seguidos, para que ninguna canse el brazo. */
const PACE: Record<VaritaSize, { gap: number; last: number; every: number; weepEvery: number }> = {
  10: { gap: 1.25, last: 2, every: 4, weepEvery: 4 },
  25: { gap: 0.9, last: 6, every: 5, weepEvery: 5 },
  50: { gap: 0.66, last: 12, every: 6, weepEvery: 7 },
  100: { gap: 0.5, last: 26, every: 7, weepEvery: 9 },
};
/** Cuántos tiros son la ráfaga con que cierra. */
export const varitaFinale = (n: VaritaSize) => PACE[n].last;

/** Tiros de una varita: uno tras otro, en las grandes también en parejas, y una ráfaga con crackers para acabar. */
export function varitaShots(n: VaritaSize, r: Rng): HandShot[] {
  const { gap, last, every, weepEvery } = PACE[n], early = n - last, out: HandShot[] = [];
  const some = sprinkle(r, early, every), sad = sprinkle(r, early, weepEvery);
  let at = 0.1;
  for (let i = 0; i < early; i++) {
    // De vez en cuando dos tubos sueltan a la vez.
    const pair = n >= 50 && i % 9 >= 7, left = i % 9 === 7;
    out.push({ at, side: (pair ? (left ? -0.09 : 0.09) : 0) + range(r, -0.03, 0.03), up: range(r, -0.03, 0.03), weeps: sad.has(i), crackers: some.has(i), finale: false });
    at += pair && left ? 0.06 : gap * range(r, 0.85, 1.15) * (pair ? 1.6 : 1);
  }
  at += 0.6;
  for (let i = 0; i < last; i++) {
    // Barre de un lado a otro para que no abran todos encimados.
    out.push({ at, side: Math.sin(i * 1.1) * 0.15 + range(r, -0.02, 0.02), up: range(r, -0.05, 0.06), weeps: false, crackers: true, finale: true });
    at += last > 2 ? 0.26 - 0.13 * (i / last) : 0.35;
  }
  return out;
}

/** Lo que tira la bazuca. */
export const BAZUCA_SHELL = shellOf(3);
/** Partes de su espectáculo, en orden. */
export const BAZUCA_PARTS = ['de una en una', 'ráfagas de tres', 'lloronas y bombas', 'ráfaga final'] as const;
export interface BazucaShot extends HandShot { part: number }

/** Bombas de tres pulgadas en cuatro partes, cada vez más juntas. */
export function bazucaShots(r: Rng): BazucaShot[] {
  const out: BazucaShot[] = [];
  let at = 0.2;
  const shoot = (part: number, side: number, up: number, crackers: boolean, weeps = false) =>
    out.push({ at, part, side: side + range(r, -0.02, 0.02), up: up + range(r, -0.02, 0.02), crackers, weeps, finale: part === 3 });
  const lone = Math.floor(r() * 4);
  for (let i = 0; i < 4; i++) {
    shoot(0, 0, 0, i === lone);
    at += 1.35;
  }
  at += 0.5;
  for (let n = 0; n < 5; n++) {
    for (let k = 0; k < 3; k++) {
      const s = n % 2 ? 1 - k : k - 1;
      // Una de cada ráfaga sí y otra no: todas con crackers cansarían antes del final.
      shoot(1, s * 0.24, s === 0 ? 0.1 : 0, n % 2 === 0 && k === 1);
      at += 0.17;
    }
    at += 1.75;
  }
  at += 0.4;
  for (let n = 0; n < 3; n++) {
    for (const s of [-1, 1]) {
      shoot(2, s * 0.22, 0.02, false, true);
      at += 0.16;
    }
    at += 0.7;
    shoot(2, 0, 0.08, n === 2);
    at += 1.9;
  }
  at += 0.4;
  for (let i = 0; i < 10; i++) {
    shoot(3, (i / 4.5 - 1) * (i % 2 ? 1 : -1) * 0.4, i % 3 === 1 ? 0.14 : 0, true);
    at += 0.15;
  }
  return out;
}
