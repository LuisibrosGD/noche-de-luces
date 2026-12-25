import type { Vec } from './ballistics';

export type Tint = readonly [number, number, number];
/** Lugar de un dron dentro de la figura, en metros desde su centro, y su color. */
export interface Dot extends Vec { c: Tint }
export interface Shape { dots: Dot[]; /** Gira completa en vez de mecerse: solo las que tienen volumen. */ spins: boolean }

export const SWARM = 100;
const GOLD: Tint = [1, 0.62, 0.16], RED: Tint = [1, 0.08, 0.1], GREEN: Tint = [0.08, 0.95, 0.25], WHITE: Tint = [0.95, 0.95, 1], BLUE: Tint = [0.12, 0.4, 1], PINK: Tint = [1, 0.2, 0.62];
const PARTY = [RED, GREEN, BLUE, GOLD, PINK];

type Line = [number, number][];

/** Reparte `n` puntos parejos a lo largo de varios trazos, como si fueran uno solo. */
export function trace(lines: Line[], n: number): [number, number][] {
  const legs = lines.flatMap((l) => l.slice(1).map((b, i) => ({ a: l[i], b, d: Math.hypot(b[0] - l[i][0], b[1] - l[i][1]) })));
  const total = legs.reduce((s, l) => s + l.d, 0);
  return Array.from({ length: n }, (_, i) => {
    let left = (total * (i + 0.5)) / n;
    const leg = legs.find((l) => (left -= l.d) <= 0) ?? legs[legs.length - 1];
    const f = 1 + Math.min(0, left) / leg.d;
    return [leg.a[0] + (leg.b[0] - leg.a[0]) * f, leg.a[1] + (leg.b[1] - leg.a[1]) * f];
  });
}

/** Números en una caja de 2 de ancho por 3 de alto. */
const DIGITS: Record<string, Line[]> = {
  0: [[[0.5, 0], [0, 0.6], [0, 2.4], [0.5, 3], [1.5, 3], [2, 2.4], [2, 0.6], [1.5, 0], [0.5, 0]]],
  1: [[[0.3, 2.3], [1, 3], [1, 0]], [[0.3, 0], [1.7, 0]]],
  2: [[[0, 2.3], [0.5, 3], [1.5, 3], [2, 2.4], [2, 1.9], [0, 0], [2, 0]]],
  3: [[[0, 2.6], [0.5, 3], [1.5, 3], [2, 2.5], [2, 2], [1.4, 1.6], [0.8, 1.6]], [[1.4, 1.6], [2, 1.1], [2, 0.5], [1.5, 0], [0.5, 0], [0, 0.4]]],
  4: [[[1.5, 0], [1.5, 3], [0, 1], [2, 1]]],
  5: [[[2, 3], [0.2, 3], [0, 1.7], [1.4, 1.8], [2, 1.3], [2, 0.6], [1.4, 0], [0.4, 0], [0, 0.4]]],
  6: [[[1.7, 3], [0.6, 2.2], [0, 1.2], [0, 0.6], [0.5, 0], [1.5, 0], [2, 0.5], [2, 1.1], [1.5, 1.6], [0.5, 1.6], [0, 1.1]]],
  7: [[[0, 3], [2, 3], [0.7, 0]]],
  8: [[[0.5, 1.6], [0, 2.1], [0, 2.5], [0.5, 3], [1.5, 3], [2, 2.5], [2, 2.1], [1.5, 1.6], [0.5, 1.6], [0, 1.1], [0, 0.5], [0.5, 0], [1.5, 0], [2, 0.5], [2, 1.1], [1.5, 1.6]]],
  9: [[[0.3, 0], [1.4, 0.8], [2, 1.8], [2, 2.4], [1.5, 3], [0.5, 3], [0, 2.5], [0, 1.9], [0.5, 1.4], [1.5, 1.4], [2, 1.9]]],
};

export function year(n: number): Shape {
  const text = String(n), each = Math.floor(SWARM / text.length), step = 2.9, k = 3;
  const wide = step * (text.length - 1) + 2;
  const dots = [...text].flatMap((d, i) => trace(DIGITS[d], i ? each : SWARM - each * (text.length - 1))
    .map(([x, y]): Dot => ({ x: (x + i * step - wide / 2) * k, y: (y - 1.5) * k, z: 0, c: i % 2 ? WHITE : GOLD })));
  return { dots, spins: false };
}

export function star(): Shape {
  const tip = Array.from({ length: 11 }, (_, i): [number, number] => {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2, d = i % 2 ? 5.6 : 14;
    return [Math.cos(a) * d, Math.sin(a) * d];
  });
  return { spins: false, dots: trace([tip], SWARM).map(([x, y]) => ({ x, y, z: 0, c: Math.hypot(x, y) > 9.5 ? WHITE : GOLD })) };
}

export function heart(): Shape {
  const line = Array.from({ length: 81 }, (_, i): [number, number] => {
    const a = (i / 80) * Math.PI * 2;
    return [12.5 * Math.sin(a) ** 3, 0.78 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) + 1.6];
  });
  return { spins: false, dots: trace([line], SWARM).map(([x, y], i) => ({ x, y, z: 0, c: i % 4 ? RED : PINK })) };
}

/** Pino navideño: espiral de abajo hacia arriba, tronco y estrella en la punta. */
export function tree(): Shape {
  const dots: Dot[] = [];
  const LEAVES = 86;
  for (let i = 0; i < LEAVES; i++) {
    // Con la raíz, las vueltas de abajo, que son más anchas, llevan más drones.
    const h = 1 - Math.sqrt(1 - i / LEAVES), r = 9.5 * (1 - h) + 0.4, a = h * Math.PI * 2 * 6.5;
    dots.push({ x: Math.cos(a) * r, y: -9 + h * 22, z: Math.sin(a) * r, c: i % 5 === 2 ? PARTY[Math.floor(i / 5) % PARTY.length] : GREEN });
  }
  for (let i = 0; i < 8; i++) dots.push({ x: Math.cos(i * 1.57) * 1.2, y: -10.5 - Math.floor(i / 4) * 1.8, z: Math.sin(i * 1.57) * 1.2, c: [1, 0.3, 0.06] });
  for (let i = 0; i < 6; i++) dots.push({ x: i ? Math.cos(i * 1.2566) * 1.3 : 0, y: 14.6 + (i ? Math.sin(i * 1.2566) * 1.3 : 0), z: 0, c: GOLD });
  return { dots, spins: true };
}

/** Esfera de colores, como un estallido detenido en el aire. */
export function globe(): Shape {
  return {
    spins: true, dots: Array.from({ length: SWARM }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / SWARM, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      return { x: Math.cos(a) * r * 11, y: y * 11, z: Math.sin(a) * r * 11, c: PARTY[Math.floor(((y + 1) / 2) * 4.999)] };
    }),
  };
}

/** Reparte los lugares de `to` entre los drones de `from` para que vuelen poco y no se crucen. */
export function assign(from: Vec[], to: Dot[]): Dot[] {
  const out = [...to];
  const cost = (a: Vec, b: Vec) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
  for (let pass = 0, moved = true; moved && pass < 40; pass++) {
    moved = false;
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      if (cost(from[i], out[j]) + cost(from[j], out[i]) < cost(from[i], out[i]) + cost(from[j], out[j]) - 1e-9) {
        [out[i], out[j]] = [out[j], out[i]];
        moved = true;
      }
    }
  }
  return out;
}

const RISE = 8, HOLD = 8.5, MORPH = 4.5, SCALE = 1.3;
/** Altura del centro de las figuras y qué tan adelante de la caja se forman. */
export const CENTER = { y: 48, z: -46 };
const ease = (u: number) => { const k = Math.min(1, Math.max(0, u)); return k * k * k * (k * (k * 6 - 15) + 10); };

/** Vuelo completo del enjambre, en metros desde la caja: y hacia arriba y -z hacia el frente. */
export class Swarm {
  private stops: Dot[][];
  private spins: boolean[];
  /** Momento en que queda lista cada figura. */
  readonly ready: number[];
  readonly length: number;

  constructor(n: number) {
    const shapes = [globe(), star(), tree(), heart(), year(n)];
    // Salen de la caja en cuadrícula y a ella regresan.
    const pad = Array.from({ length: SWARM }, (_, i): Dot => ({ x: ((i % 10) - 4.5) * 0.12, y: 0.05, z: (Math.floor(i / 10) - 4.5) * 0.12, c: WHITE }));
    this.stops = [pad];
    for (const s of shapes) this.stops.push(assign(this.stops[this.stops.length - 1], s.dots));
    this.stops.push(pad);
    this.spins = [false, ...shapes.map((s) => s.spins), false];
    this.ready = shapes.map((_, i) => RISE + i * (HOLD + MORPH));
    this.length = this.ready[this.ready.length - 1] + HOLD + RISE;
  }

  /** Dónde está el dron `i` a los `t` segundos de despegar. */
  at(i: number, t: number): Dot {
    const last = this.stops.length - 1;
    let k = this.ready.filter((r) => t >= r + HOLD).length;
    const start = k === 0 ? 0 : this.ready[k - 1] + HOLD;
    const span = k === 0 || k === last - 1 ? RISE : MORPH;
    // Cada uno arranca un poco después que el anterior: se ve como una parvada y no como un bloque.
    const late = ((i * 37) % SWARM) / SWARM;
    const u = Math.min(1, Math.max(0, (t - start - late * span * 0.22) / (span * 0.78)));
    const p = this.place(k, i, t), q = this.place(++k, i, t);
    // Al despegar y al bajar, primero libra los techos y luego avanza.
    const up = k === 1 ? ease(u * 1.35) : k === last ? ease(u * 1.35 - 0.35) : ease(u);
    const over = k === 1 ? ease(u * 1.35 - 0.35) : k === last ? ease(u * 1.35) : ease(u);
    const mix = (a: number, b: number, f: number) => a + (b - a) * f;
    return {
      x: mix(p.x, q.x, over), y: mix(p.y, q.y, up), z: mix(p.z, q.z, over),
      c: [mix(p.c[0], q.c[0], ease(u)), mix(p.c[1], q.c[1], ease(u)), mix(p.c[2], q.c[2], ease(u))],
    };
  }

  private place(k: number, i: number, t: number): Dot {
    const d = this.stops[k][i];
    if (k === 0 || k === this.stops.length - 1) return d;
    const turn = this.spins[k] ? t * 0.45 : Math.sin(t * 0.5) * 0.16;
    const c = Math.cos(turn), s = Math.sin(turn);
    // Flotan: nunca quedan clavados del todo.
    return { x: (d.x * c + d.z * s) * SCALE, y: CENTER.y + d.y * SCALE + Math.sin(t * 1.3 + i) * 0.12, z: CENTER.z + (d.z * c - d.x * s) * SCALE, c: d.c };
  }
}
