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
