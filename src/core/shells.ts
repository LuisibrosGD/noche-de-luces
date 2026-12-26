import { gravityToReach, positionAt, type Vec } from './ballistics';

/** Medidas de la bomba de feria, en pulgadas. */
export const CALIBERS = [3, 4, 5, 6, 7, 8, 10, 12] as const;
export type Caliber = (typeof CALIBERS)[number];
/** La que había antes de poder elegir: los shows viejos se quedan con ella. */
export const CLASSIC: Caliber = 8;

/** Una medida válida, venga de donde venga. */
export const readCaliber = (v: unknown): Caliber => (CALIBERS.includes(v as Caliber) ? (v as Caliber) : CLASSIC);
/** La medida que sigue; después de la más grande vuelve a la más chica. */
export const turnCaliber = (c: Caliber, by = 1): Caliber => CALIBERS[(CALIBERS.indexOf(c) + by + CALIBERS.length) % CALIBERS.length];

/** Altura de un techo cualquiera y caída de las luces de la llorona, que se apagan casi donde abrieron. */
const ROOF = 8, WEEP = 5.2;

/** Gravedad de una luz con que cierra una bomba: se apaga a medio camino entre donde lo haría una de la llorona y los techos. */
export function sink(p: Vec, v: Vec, life: number, drag: number) {
  // Su último tramo ya casi no se ve: cuenta la altura que lleva un poco antes de acabar.
  const seen = life * 0.88, high = positionAt(p, v, seen, { drag, gravity: WEEP }).y;
  return Math.max(WEEP, gravityToReach(p, v, (high + ROOF) / 2, seen, drag));
}

/** Freno del aire y gravedad con los que sube la bomba; los mismos que usa `comet`. */
const DRAG = 0.55, GRAVITY = 9.8;

/** Cómo es cada medida: a más pulgadas, más alto, más ancho y más tarda en abrir. */
export function shellOf(c: Caliber) {
  const k = c / CLASSIC, flight = 3.1 * k ** 0.36, height = 126 * k ** 0.75;
  return {
    /** Segundos y metros que sube. */
    flight, height,
    /** Velocidad con que sale para llegar justo a esa altura en ese tiempo. */
    speed: ((height + (GRAVITY * flight) / DRAG) * DRAG) / (1 - Math.exp(-DRAG * flight)) - GRAVITY / DRAG,
    /** Tamaño del estallido respecto a la de 8; con él crecen también sus chispas. */
    spread: k ** 1.5,
    /** Tamaño del mortero respecto al de 8. Los chicos no encogen tanto, para que se sigan viendo. */
    tube: k ** 0.8,
  };
}
