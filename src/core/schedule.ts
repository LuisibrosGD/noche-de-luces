import { range, type Rng } from './random';

export interface Shot {
  /** Segundos desde que se consume la mecha. */
  at: number;
  /** Inclinación respecto a la vertical, en radianes. */
  tilt: number;
  finale: boolean;
  /** Al abrir termina en crackers. */
  crackers?: boolean;
}

/** Cuáles de `n` tiros llevan crackers antes del final: uno al azar de cada `every` y nunca dos seguidos, porque en todos cansarían. */
export function sprinkle(r: Rng, n: number, every: number): Set<number> {
  const out = new Set<number>();
  for (let from = 0; from === 0 || from + every <= n; from += every) out.add(from + Math.floor(r() * Math.max(1, Math.min(n, every - 1))));
  return out;
}

export function candleShots(r: Rng): Shot[] {
  const shots: Shot[] = [];
  let at = 0.3;
  for (let i = 0; i < 8; i++) {
    shots.push({ at, tilt: range(r, -0.04, 0.04), finale: i === 7 });
    at += range(r, 1.35, 1.9);
  }
  return shots;
}

/** Crackers en los tiros elegidos y en todos los del final. */
function crackle(shots: Shot[], some: Set<number>) {
  shots.forEach((s, i) => { s.crackers = s.finale || some.has(i); });
}

/** 25 tiros: uno a uno, luego en abanico y al final una ráfaga de cinco. */
export function cakeShots(r: Rng): Shot[] {
  const shots: Shot[] = [];
  let at = 0.2;
  for (let i = 0; i < 25; i++) {
    const fan = i >= 10;
    const finale = i >= 20;
    const tilt = fan ? ((i % 5) - 2) * 0.17 : range(r, -0.06, 0.06);
    shots.push({ at, tilt, finale });
    at += finale ? 0.12 : fan ? (i % 5 === 4 ? 1.3 : 0.38) : range(r, 0.95, 1.25);
    if (i === 19) at += 0.7;
  }
  crackle(shots, sprinkle(r, 20, 4));
  return shots;
}

export interface BarrelShot { at: number; tilt: number; /** Hacia qué lado se inclina, en radianes. */ turn: number }

/** Cien cohetes casi juntos: dos se adelantan, sale la avalancha y cuatro rezagados cierran. */
export function barrelShots(r: Rng): BarrelShot[] {
  return Array.from({ length: 100 }, (_, i) => {
    const at = i < 2 ? 0.1 + i * 0.35 : i < 96 ? 0.9 + Math.sqrt((i - 2) / 94) * 1.5 + range(r, 0, 0.12) : 3 + (i - 96) * 0.42;
    // Raíz cuadrada para que cubran el cielo parejo en vez de amontonarse en el centro.
    return { at, tilt: i < 2 ? 0.04 : Math.sqrt(r()) * 0.42, turn: range(r, 0, Math.PI * 2) };
  }).sort((a, b) => a.at - b.at);
}

export interface WhistlerShot { at: number; /** De qué lado sale: -1 o 1. */ side: number; /** Radio de la espiral, en metros. */ wide: number; finale: boolean }

/** Silbadores: salen en parejas que se cruzan y al final cuatro a la vez. */
export function whistlerShots(r: Rng): WhistlerShot[] {
  const shots: WhistlerShot[] = [];
  for (let i = 0; i < 6; i++) {
    const finale = i >= 4, at = 0.2 + Math.min(i, 4) * 1.45 + (i === 5 ? 0.18 : 0);
    for (const side of [-1, 1]) shots.push({ at: at + (side > 0 ? 0.07 : 0), side, wide: range(r, 1.5, 2.4) * (i === 5 ? 1.6 : 1), finale });
  }
  return shots;
}

/** Llorona, 25 tiros: lloran uno tras otro, luego de dos en dos, y los últimos cinco juntos. */
export function lloronaShots(r: Rng): Shot[] {
  const shots: Shot[] = [];
  let at = 0.2;
  for (let i = 0; i < 25; i++) {
    const pair = i >= 10, finale = i >= 20;
    const tilt = finale ? (i - 22) * 0.15 : pair ? (i % 2 ? 0.13 : -0.13) + range(r, -0.03, 0.03) : range(r, -0.07, 0.07);
    shots.push({ at, tilt, finale });
    at += finale ? 0.09 : pair ? (i % 2 ? 1.5 : 0.22) : range(r, 1.2, 1.5);
    if (i === 19) at += 0.5;
  }
  crackle(shots, sprinkle(r, 20, 5));
  return shots;
}

/** Una docena de avellanas: cada vez más seguidas y las tres últimas casi a la vez. */
export function avellanaShots(r: Rng): Shot[] {
  let at = 0.15;
  return Array.from({ length: 12 }, (_, i) => {
    const shot = { at, tilt: range(r, -0.09, 0.09), finale: i >= 9 };
    at += i >= 8 ? (i === 8 ? 1.2 : 0.14) : 1 - i * 0.075;
    return shot;
  });
}

/** Salva de 21 camaretazos, pareja como un saludo. */
export const SALUTE = 21;
export const saluteAt = (i: number) => 0.1 + i * 0.78;

export interface Bee { wake: number; heading: number; /** Metros por segundo que avanza ya en el aire. */ speed: number; spin: number; life: number }
/** Segundos que gira en el piso antes de despegar. */
export const BEE_GROUND = 1.15;

/** Abejitas: despiertan a destiempo y cada una toma su rumbo. */
export function beeSwarm(r: Rng, n = 10): Bee[] {
  const turn = r() * Math.PI * 2;
  return Array.from({ length: n }, (_, i) => ({
    wake: 0.1 + i * 0.42 + range(r, 0, 0.2), heading: turn + i * 2.4 + range(r, -0.25, 0.25), speed: range(r, 1.6, 3.8), spin: r() < 0.5 ? -1 : 1, life: BEE_GROUND + range(r, 2, 2.7),
  }));
}

/** Dónde va una abejita a los `t` segundos de despertar, respecto a donde estaba. */
export function beeAt(b: Bee, t: number) {
  const g = Math.min(t, BEE_GROUND), u = Math.max(0, t - BEE_GROUND);
  // En el piso abre círculos; en el aire los sigue mientras se aleja.
  const wide = 0.42 * Math.min(1, t / 0.6) + 0.5 * Math.min(1, u), a = b.heading + b.spin * (9 * g + 7.5 * u);
  const out = 0.35 * g + b.speed * u;
  return {
    x: Math.sin(b.heading) * out + (Math.sin(a) - Math.sin(b.heading)) * wide,
    y: 1.1 * u + 2.9 * u * u,
    z: Math.cos(b.heading) * out + (Math.cos(a) - Math.cos(b.heading)) * wide,
  };
}

export interface MatShot { at: number; /** Qué tan lejos de la mecha, de 0 a 1. */ along: number; /** 1 es un petardo. */ power: number }

/** Tapete: truena parejo de punta a punta, cada vez más aprisa, y remata con tres fuertes. */
export function matShots(r: Rng, n = 170, seconds = 9): MatShot[] {
  const shots: MatShot[] = Array.from({ length: n }, (_, i) => {
    const along = (i + 1) / n;
    return { at: 0.05 + seconds * (1 - (1 - along) ** 1.25) * 0.98 + range(r, 0, 0.05), along, power: range(r, 0.2, 0.42) };
  });
  for (let i = 0; i < 3; i++) shots.push({ at: seconds + 0.35 + i * 0.32, along: 1, power: 1.5 + i * 0.7 });
  return shots.sort((a, b) => a.at - b.at);
}
