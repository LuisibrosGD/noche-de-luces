import { range, type Rng } from './random';
import { type Shot, sprinkle } from './schedule';
import { shellOf } from './shells';

export interface Rack { tubes: 5 | 10; way: 'abanico' | 'ola' }
/** Baterías que se pueden elegir. Su lugar en la lista viaja en los enlaces: las nuevas van al final. */
export const RACKS: readonly Rack[] = [{ tubes: 10, way: 'abanico' }, { tubes: 10, way: 'ola' }, { tubes: 5, way: 'abanico' }, { tubes: 5, way: 'ola' }];

/** Una batería válida, venga de donde venga. */
export const readRack = (v: unknown) => (typeof v === 'number' && RACKS[v] ? v : 0);
/** La que sigue; después de la última vuelve a la primera. */
export const turnRack = (i: number, by = 1) => (i + by + RACKS.length) % RACKS.length;

const GAP = 0.36;
/** Distancia de cada tubo al centro de la fila, en metros. */
export const rackX = (i: number, n: number) => (i - (n - 1) / 2) * GAP;
/** Cuánto se ladea cada tubo. En la ola también se abren un poco: rectos, todos reventarían en el mismo punto. */
export const rackLean = (i: number, { tubes, way }: Rack) => ((2 * i) / (tubes - 1) - 1) * (way === 'abanico' ? 0.56 : 0.3) * (tubes === 5 ? 0.75 : 1);

/** Tira bombas de cuatro pulgadas. */
export const RACK_SHELL = shellOf(4);

export interface RackShot extends Shot { tube: number; /** Fuerza con que sale, respecto a la de siempre: en la ola sube y baja. */ lift: number; /** De qué pasada es: las de una misma pasada abren igual. */ round: number }

/** Pasadas de punta a punta y, al final, todos los tubos a la vez y con crackers. */
export function rackShots(r: Rng, rack: Rack): RackShot[] {
  const { tubes: n, way } = rack, shots: RackShot[] = [], order = Array.from({ length: n }, (_, i) => i);
  // Una lista de grupos por pasada; los de un grupo salen juntos.
  const outward = order.slice(0, Math.ceil(n / 2)).map((_, k) => [Math.ceil(n / 2) - 1 - k, Math.floor(n / 2) + k]).map(([a, b]) => (a === b ? [a] : [a, b]));
  const rounds = way === 'abanico' ? [order.map((i) => [i]), outward] : [order.map((i) => [i]), order.map((i) => [n - 1 - i])];
  let at = 0.15;
  rounds.forEach((groups, round) => {
    const gap = way === 'ola' ? 0.3 : groups === outward ? 0.42 : 0.2;
    for (const g of groups) {
      for (const tube of g) shots.push({ at: at + range(r, 0, 0.02), tilt: rackLean(tube, rack) + range(r, -0.015, 0.015), finale: false, tube, round, lift: way === 'ola' ? 0.9 + 0.1 * Math.cos((tube / (n - 1)) * Math.PI * 2 + round * Math.PI) : 1 });
      at += gap;
    }
    at += 1.5;
  });
  for (const tube of order) shots.push({ at: at + tube * 0.015, tilt: rackLean(tube, rack), finale: true, tube, round: rounds.length, lift: way === 'ola' ? 0.94 : 1 });
  const some = sprinkle(r, shots.length - n, 5);
  shots.forEach((s, i) => { s.crackers = s.finale || some.has(i); });
  return shots;
}
