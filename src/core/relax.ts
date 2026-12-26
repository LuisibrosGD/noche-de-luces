import { pick, range, type Rng } from './random';

/** Figuras que saben abrir en el cielo; se llaman igual que en `items/show`. */
export type Bloom = 'peonia' | 'crisantemo' | 'sauce' | 'anillo' | 'palmera' | 'crepitante' | 'corazon' | 'llanto';

export interface Bloomed {
  /** Segundos desde que empezó la vuelta. */
  at: number;
  /** De -1, orilla izquierda de la vista, a 1. */
  side: number;
  /** De 0, sobre los techos, a 1, lo más alto. */
  high: number;
  kind: Bloom;
  scale: number;
  /** Sus dos colores, de 0 a 1 dentro de la paleta. */
  color: number;
  pair: number;
  crackers: boolean;
}

type Act = (r: Rng) => { shots: Bloomed[]; length: number };
const shot = (r: Rng, at: number, side: number, high: number, kind: Bloom, scale: number, color = r(), pair = r(), crackers = false): Bloomed => ({ at, side, high, kind, scale, color, pair, crackers });

/** De uno en uno y despacio: el siguiente abre cuando el anterior ya se apaga. */
const calm: Act = (r) => {
  const shots: Bloomed[] = [];
  let at = 0, side = pick(r, [-1, 1]) * range(r, 0.2, 0.6);
  for (let i = 0; i < 7; i++) {
    shots.push(shot(r, at, side, range(r, 0.25, 0.9), pick(r, ['sauce', 'llanto', 'crisantemo', 'palmera', 'sauce']), range(r, 0.9, 1.5)));
    // Cambia de lado, para que no se encimen.
    side = -Math.sign(side) * range(r, 0.1, 0.75);
    at += range(r, 2.9, 3.9);
  }
  return { shots, length: at };
};

/** Parejas iguales a los dos lados y, entre una y otra, algo al centro. */
const pairs: Act = (r) => {
  const shots: Bloomed[] = [];
  let at = 0;
  for (let i = 0; i < 6; i++) {
    const kind = pick(r, ['peonia', 'anillo', 'corazon', 'palmera', 'peonia'] as const), c = r(), p = r(), side = range(r, 0.4, 0.85), high = range(r, 0.2, 0.7), scale = range(r, 0.7, 1);
    for (const s of [-1, 1]) shots.push(shot(r, at, s * side, high, kind, scale, c, p));
    shots.push(shot(r, at + 1.1, range(r, -0.1, 0.1), range(r, 0.6, 1), pick(r, ['crisantemo', 'peonia', 'anillo']), range(r, 0.8, 1.2), p, c, i % 3 === 2));
    at += range(r, 2.7, 3.2);
  }
  return { shots, length: at };
};

/** Una fila que corre de lado a lado, regresa y se abre desde el centro. */
const sweep: Act = (r) => {
  const n = 9, x = (i: number) => (2 * i) / (n - 1) - 1, shots: Bloomed[] = [];
  let at = 0;
  for (const way of ['ida', 'vuelta', 'centro']) {
    const c = r(), p = r();
    for (let i = 0; i < n; i++) {
      const step = way === 'ida' ? i : way === 'vuelta' ? n - 1 - i : Math.abs(i - (n - 1) / 2) * 1.8;
      shots.push(shot(r, at + step * 0.24, x(i) * 0.95, 0.25 + 0.45 * (1 - x(i) ** 2), 'peonia', 0.42, c, p));
    }
    at += 4.6;
  }
  return { shots, length: at };
};

/** Sauces en hilera que caen juntos, como una cortina. */
const curtain: Act = (r) => {
  const shots: Bloomed[] = [];
  const kinds: Bloom[] = r() < 0.5 ? ['sauce', 'llanto'] : ['llanto', 'sauce'];
  kinds.forEach((kind, k) => {
    for (let i = 0; i < 6; i++) shots.push(shot(r, k * 6 + Math.abs(i - 2.5) * 0.12, (i - 2.5) / 2.7, 0.75, kind, 0.75));
  });
  return { shots, length: 12.5 };
};

/** Cada vez más seguido, y un remate con crackers en todo el cielo. */
const finale: Act = (r) => {
  const shots: Bloomed[] = [];
  let at = 0;
  for (let i = 0; i < 22; i++) {
    shots.push(shot(r, at, range(r, -0.95, 0.95), range(r, 0.1, 1), pick(r, ['peonia', 'crisantemo', 'palmera', 'anillo', 'crepitante']), range(r, 0.5, 0.95), r(), r(), i % 6 === 5));
    at += 0.95 - i * 0.028;
  }
  at += 1;
  const kind = pick(r, ['crisantemo', 'sauce', 'palmera'] as const), c = r(), p = r();
  for (let i = 0; i < 7; i++) shots.push(shot(r, at + Math.abs(i - 3) * 0.1, (i - 3) / 3.2, 0.5 + 0.35 * (1 - ((i - 3) / 3) ** 2), kind, 0.95, c, p, true));
  return { shots, length: at + 4 };
};

/** Silencio después del final, para que se despeje el humo y se oiga la noche. */
export const REST = 8;

/** Una vuelta del show sin fin: calma, juego, calma, juego, cortina y final. Cada una sale distinta; al terminar se pide otra. */
export function relaxRound(r: Rng): { shots: Bloomed[]; length: number } {
  const [one, two] = r() < 0.5 ? [pairs, sweep] : [sweep, pairs];
  const shots: Bloomed[] = [];
  let start = 0;
  for (const act of [calm, one, calm, two, curtain, finale]) {
    const { shots: s, length } = act(r);
    shots.push(...s.map((x) => ({ ...x, at: x.at + start })).sort((a, b) => a.at - b.at));
    start += length + 1.6;
  }
  return { shots, length: start + REST };
}
