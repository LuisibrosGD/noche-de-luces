import type { ItemType } from './catalog';
import { RACK_SHELL } from './battery';
import { type Caliber, CLASSIC, shellOf } from './shells';

/** Segundos entre que se enciende y que luce: un cohete debe salir antes para reventar a tiempo. */
export const LEAD: Partial<Record<ItemType, number>> = {
  cohete: 1.9, paracaidas: 1.9, torta: 1.65, candela: 1.45, llorona: 2.65, silbador: 2.3, avellanas: 1.55, barril: 1.75,
  tuya1: 1.65, tuya2: 1.65, tuya3: 1.65, tuya4: 1.65, tuya5: 1.65, tuya6: 1.65, pinata: 0.6, bateria: 0.15 + RACK_SHELL.flight, puente: 1.5, matrioska: shellOf(CLASSIC).flight,
};
export const leadOf = (t: ItemType, caliber: Caliber | null = null) => (caliber ? shellOf(caliber).flight : LEAD[t] ?? 0);

/** Qué tan vistoso es cada uno: al acomodar un show, lo grande va en los golpes fuertes y en el final. */
const WEIGHT: Partial<Record<ItemType, number>> = {
  castillon: 10, matrioska: 10, castillo: 9, barril: 9, bateria: 9, bomba: 8, puente: 8, tuya1: 7, tuya2: 7, tuya3: 7, tuya4: 7, tuya5: 7, tuya6: 7, torta: 7, llorona: 7, pavoreal: 7, drones: 6, mamarata: 6,
  silbador: 5, avellanas: 5, camaretazos: 5, tapete: 5, cascada: 4, paracaidas: 4, cohete: 3, candela: 3, torito: 3, volcan: 2,
};
export const weightOf = (t: ItemType) => WEIGHT[t] ?? 1;

export interface Cue { id: number; /** En qué segundo debe lucir. */ at: number; lead: number }

/** Dice qué encender conforme avanza la canción. Un salto hacia adelante no se come a nadie. */
export class Conductor {
  private queue: { id: number; t: number }[];
  constructor(cues: Cue[]) {
    this.queue = cues.map((c) => ({ id: c.id, t: c.at - c.lead })).sort((a, b) => a.t - b.t);
  }

  /** Segundo en que hay que empezar para alcanzar a encender lo primero; nunca después del cero. */
  get start() { return Math.min(-1, (this.queue[0]?.t ?? 0) - 0.4); }
  get done() { return !this.queue.length; }

  update(now: number): number[] {
    const out: number[] = [];
    while (this.queue.length && this.queue[0].t <= now) out.push(this.queue.shift()!.id);
    return out;
  }
}

export interface Beat { t: number; /** De 0 a 1. */ strength: number }

const HOP = 512;

/** Golpes de una canción: donde la fuerza sube de repente, sobre todo en los graves. */
export function findBeats(x: Float32Array, rate: number): Beat[] {
  const n = Math.floor(x.length / HOP);
  if (n < 8) return [];
  const loud = new Float32Array(n), k = 1 - Math.exp((-2 * Math.PI * 160) / rate);
  let low = 0;
  for (let i = 0; i < n; i++) {
    let e = 0, b = 0;
    for (let j = i * HOP; j < (i + 1) * HOP; j++) {
      low += k * (x[j] - low);
      b += low * low;
      e += x[j] * x[j];
    }
    loud[i] = Math.log10(1e-5 + (3 * b + e) / HOP);
  }
  const rise = new Float32Array(n);
  for (let i = 2; i < n; i++) rise[i] = Math.max(0, loud[i] - (loud[i - 1] + loud[i - 2]) / 2);
  const step = HOP / rate, wide = Math.round(0.7 / step), near = Math.round(0.12 / step);
  // Suma corrida, para saber cuánto sube normalmente alrededor de cada punto.
  const sum = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + rise[i];
  const out: Beat[] = [];
  let top = 1e-6;
  for (let i = 2; i < n; i++) {
    const a = Math.max(0, i - wide), b = Math.min(n, i + wide + 1);
    if (rise[i] < 0.12 || rise[i] < 2.2 * ((sum[b] - sum[a]) / (b - a))) continue;
    let peak = true;
    for (let j = Math.max(0, i - near); j <= Math.min(n - 1, i + near) && peak; j++) if (rise[j] > rise[i] || (rise[j] === rise[i] && j < i)) peak = false;
    if (!peak) continue;
    // Un golpe luce por lo que sube y también por lo fuerte que queda sonando.
    const strength = rise[i] * (1 + Math.max(0, loud[Math.min(n - 1, i + 1)] + 3));
    top = Math.max(top, strength);
    out.push({ t: i * step, strength });
  }
  return out.map((b) => ({ t: b.t, strength: b.strength / top }));
}

/** Reparte los artículos sobre los golpes: uno por tramo, lo más vistoso en los más fuertes y lo máximo al final. */
export function arrange(items: { id: number; type: ItemType; /** Segundos que luce, si es de lo que dura mucho. */ lasts?: number }[], beats: Beat[], length: number): Map<number, number> {
  const out = new Map<number, number>();
  const n = items.length;
  if (!n) return out;
  // Deja un respiro al principio y al final, para que nada quede cortado.
  const from = Math.min(2, length * 0.1), to = Math.max(from + 0.1, length - Math.min(4, length * 0.1));
  const slots = Array.from({ length: n }, (_, i) => {
    const a = from + ((to - from) * i) / n, b = from + ((to - from) * (i + 1)) / n;
    const best = beats.filter((x) => x.t >= a && x.t < b).sort((p, q) => q.strength - p.strength)[0];
    return { t: best?.t ?? (a + b) / 2, strength: i === n - 1 ? 2 : (best?.strength ?? 0) };
  }).sort((a, b) => b.strength - a.strength || a.t - b.t);
  const put = (id: number, k: number) => out.set(id, Math.round(slots.splice(k, 1)[0].t * 100) / 100);
  // Lo largo elige primero: debe acabar con la canción y, si no cabe, al menos empezar con ella.
  const long = items.filter((i) => i.lasts).sort((a, b) => b.lasts! - a.lasts!);
  for (const i of long) {
    const fits = slots.findIndex((s) => s.t + i.lasts! <= length);
    put(i.id, fits >= 0 ? fits : slots.reduce((best, s, k) => (s.t < slots[best].t ? k : best), 0));
  }
  items.filter((i) => !i.lasts).sort((a, b) => weightOf(b.type) - weightOf(a.type) || a.id - b.id).forEach((it) => put(it.id, 0));
  return out;
}
