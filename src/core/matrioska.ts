import { positionAt, type Vec } from './ballistics';
import { range, type Rng } from './random';

/** Capas de adentro: cuántas suelta cada estallido, a cuántos metros llegan y en cuántos segundos abren. */
export const LAYERS = [
  { n: 7, reach: 64, life: 1.3 },
  { n: 6, reach: 36, life: 1.05 },
  { n: 4, reach: 20, life: 0.85 },
] as const;
/** Se abre más a lo ancho que a lo alto: así llena el cielo sin bajar a los techos. */
const FLAT = 0.6;
/** Freno del aire y gravedad con que vuela cada bola; quien la dibuje debe usar los mismos. */
export const FLOAT = { drag: 1.5, gravity: 3.6 };

export interface Doll {
  /** Capa a la que pertenece, desde 0. */
  layer: number;
  /** De cuál de las primeras salió: todas las de una familia comparten color. */
  family: number;
  /** Segundos desde que abrió la grande hasta que sale esta, y los que tarda en abrir. */
  at: number;
  life: number;
  from: Vec;
  v: Vec;
  /** Dónde abre. */
  to: Vec;
}

/** Todas las bolas que salen de un estallido en `p`: cada una abre y suelta otras más chicas, hasta la última capa. */
export function dolls(r: Rng, p: Vec, wind: Vec): Doll[] {
  const out: Doll[] = [];
  const open = (from: Vec, at: number, layer: number, family: number) => {
    const { n, reach, life } = LAYERS[layer], turn = range(r, 0, Math.PI * 2), lean = range(r, -0.5, 0.5);
    for (let i = 0; i < n; i++) {
      // Repartidas de manera pareja alrededor y ladeadas, para que no todas las familias abran igual.
      const y = 1 - (2 * (i + 0.5)) / n, s = Math.sqrt(1 - y * y), a = turn + i * 2.39996;
      const d = { x: s * Math.cos(a), y: y * Math.cos(lean) - s * Math.sin(a) * Math.sin(lean), z: y * Math.sin(lean) + s * Math.sin(a) * Math.cos(lean) };
      // Las hermanas abren una tras otra, no de golpe.
      const last = life * range(r, 0.92, 1.12), speed = (reach * range(r, 0.92, 1.08) * FLOAT.drag) / (1 - Math.exp(-FLOAT.drag * life));
      const v = { x: d.x * speed, y: d.y * speed * FLAT, z: d.z * speed }, to = positionAt(from, v, last, { ...FLOAT, wind }), kin = layer ? family : i;
      out.push({ layer, family: kin, at, life: last, from, v, to });
      if (layer + 1 < LAYERS.length) open(to, at + last, layer + 1, kin);
    }
  };
  open(p, 0, 0, 0);
  return out;
}

/** Cuánto puede tardar en abrir la última, desde que abrió la primera. */
export const UNFOLD = LAYERS.reduce((s, l) => s + l.life * 1.12, 0);
