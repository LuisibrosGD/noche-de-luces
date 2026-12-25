import { range, type Rng } from './random';

export interface Shot {
  /** Segundos desde que se consume la mecha. */
  at: number;
  /** Inclinación respecto a la vertical, en radianes. */
  tilt: number;
  finale: boolean;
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
