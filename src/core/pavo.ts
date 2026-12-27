import { range, type Rng } from './random';

/** Segundos que solo cambia de color, y hasta cuándo suelta crackers sin apagarse. */
export const PAVO = { dance: 9, crackle: 15 } as const;
/** De cada cuántos pavos reales a uno se le escapa un tiro al cielo. */
export const ESCAPE = 0.1;

export interface PavoShot {
  at: number;
  /** Cuánto se ladea y hacia qué lado de atrás o de adelante, en radianes. */
  tilt: number; turn: number;
  /** Es de los de la llorona. */
  weeps: boolean;
  /** Se escapó: sube hasta el cielo como los de una torta. */
  high: boolean;
  /** Sale casi acostado y abre en el suelo. */
  ground: boolean;
}

/** Los cinco que tira juntos: un abanico, como su cola, con los de las orillas al suelo. */
export const FAN = [{ tilt: -1.33, ground: true }, { tilt: -0.62, ground: false }, { tilt: 0, ground: false }, { tilt: 0.62, ground: false }, { tilt: 1.33, ground: true }] as const;

/** Cinco tandas, cada una con un tiro de torta y uno de llorona (la tercera, dos); luego cinco de una, y a qué segundo truena todo. */
export function pavoShow(r: Rng): { shots: PavoShot[]; salvo: number; boom: number } {
  const shots: PavoShot[] = [], first = r() < 0.5 ? -1 : 1, up = Math.floor(r() * 5), other = (up + 1 + Math.floor(r() * 4)) % 5;
  let at = PAVO.crackle + 0.8;
  for (let i = 0; i < 5; i++) {
    // Tres de estos cinco y dos del abanico: la mitad exacta de sus tiros de torta va al suelo.
    const side = i % 2 ? -first : first, ground = i !== up && i !== other;
    const shot = (late: number, way: number, weeps: boolean) => shots.push({
      at: at + late, tilt: way * (weeps || !ground ? range(r, 0.62, 0.9) : range(r, 1.28, 1.36)), turn: range(r, -0.5, 0.5), weeps, high: false, ground: !weeps && ground,
    });
    shot(0, side, false);
    // La llorona sale por el otro lado, para que no se tapen.
    shot(0.25, -side, true);
    if (i === 2) shot(0.5, side, true);
    at += 1.7;
  }
  if (r() < ESCAPE) {
    const free = shots.filter((s) => !s.ground);
    Object.assign(free[Math.floor(r() * free.length)], { high: true, tilt: range(r, -0.08, 0.08) });
  }
  // Se deja limpio el aire para que la descarga se vea completa.
  const salvo = at + 0.9;
  // Uno que se fue al cielo tarda más: se espera a que luzca antes de tronar.
  return { shots, salvo, boom: Math.max(salvo + 2.8, ...shots.filter((s) => s.high).map((s) => s.at + 4.2)) };
}
