import type { Vec } from './ballistics';

/** Valores ordenados en el tiempo. */
export class Track<T> {
  readonly times: number[] = [];
  readonly values: T[] = [];

  get length() { return this.times.length; }
  get last(): T | undefined { return this.values[this.values.length - 1]; }

  push(t: number, v: T) {
    this.times.push(t);
    this.values.push(v);
  }

  /** Posición del último valor anotado en `t` o antes; -1 si todavía no había ninguno. */
  at(t: number) {
    let lo = 0, hi = this.times.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.times[mid] <= t) lo = mid + 1;
      else hi = mid;
    }
    return lo - 1;
  }

  /** Olvida lo anterior a `t`, menos el valor que seguía vigente en ese momento. Devuelve lo olvidado. */
  trim(t: number): T[] {
    const n = this.at(t);
    if (n <= 0) return [];
    this.times.splice(0, n);
    return this.values.splice(0, n);
  }

  clear() { this.times.length = this.values.length = 0; }
}

/** Segundos que se conservan, los que se dejan correr al final y los que espera por si enciendes algo más. */
const KEEP = 240, TAIL = 4, WAIT = 12;

/** Decide cuándo empieza y termina una toma: arranca con la primera mecha y se cierra cuando todo queda en calma. */
export class Take {
  from = 0;
  recording = false;
  private lastFire = -Infinity;
  private told = false;
  private now = 0;

  update(now: number, burning: boolean): 'empieza' | 'lista' | 'cierra' | null {
    this.now = now;
    if (burning) {
      this.lastFire = now;
      this.told = false;
      if (!this.recording) {
        this.recording = true;
        this.from = now;
        return 'empieza';
      }
    }
    if (!this.recording) return null;
    this.from = Math.max(this.from, now - KEEP);
    if (now - this.lastFire >= WAIT) {
      this.recording = false;
      return 'cierra';
    }
    if (!this.told && now - this.lastFire >= TAIL) {
      this.told = true;
      return 'lista';
    }
    return null;
  }

  get to() { return Math.min(this.now, this.lastFire + TAIL); }
  get ready() { return this.to - this.from > 1.5; }

  clear() {
    this.recording = false;
    this.lastFire = -Infinity;
    this.from = 0;
  }
}

/** Tramo de `length` segundos con más que ver. En un empate gana el más tarde: lo mejor suele ir al final. */
export function bestWindow(events: readonly number[], from: number, to: number, length: number): [number, number] {
  if (to - from <= length) return [from, to];
  let best = to - length, most = -1;
  // Un tramo bueno arranca justo antes de algo o termina con el show.
  for (const a of [to - length, ...events.map((t) => t - 1.5)]) {
    if (a < from || a > to - length) continue;
    const n = events.filter((t) => t >= a && t <= a + length - 0.5).length;
    if (n > most || (n === most && a > best)) { most = n; best = a; }
  }
  return [best, best + length];
}

export type CameraKind = 'ras' | 'tuya' | 'lejos' | 'alta' | 'vuelta';
export const CAMERAS: Record<CameraKind, string> = { ras: 'A ras del suelo', tuya: 'Desde tus ojos', lejos: 'De lejos', alta: 'Desde arriba', vuelta: 'Alrededor' };

/** Distancia, altura y giro por segundo de cada cámara, y qué tanto abre la lente. */
const RIGS: Record<Exclude<CameraKind, 'tuya'>, { r: number; h: number; spin: number; fov: number }> = {
  ras: { r: 7, h: 0.7, spin: 0.03, fov: 84 }, lejos: { r: 46, h: 13, spin: 0.012, fov: 62 },
  alta: { r: 21, h: 27, spin: 0.05, fov: 68 }, vuelta: { r: 15, h: 4.2, spin: 0.09, fov: 74 },
};
const ORDER: CameraKind[] = ['ras', 'lejos', 'tuya', 'vuelta', 'alta'];
const LENGTH = 7;

export interface Shot { kind: CameraKind; from: number; to: number; fov: number; at: (t: number) => Vec }

/** Elige las cámaras de la repetición: ninguna queda detrás de una pared ni se repite la misma seguida. */
export class Director {
  private turn = 0;

  constructor(
    private stage: (t: number) => Vec,
    private height: (x: number, z: number) => number,
    /** Nada estorba entre dos puntos. */
    private clear: (a: Vec, b: Vec) => boolean,
    /** Hacia dónde miraba el jugador: las cámaras buscan primero ese mismo lado. */
    private yaw = 0,
  ) {}

  next(t: number): Shot {
    for (;;) {
      const kind = ORDER[this.turn++ % ORDER.length];
      const shot = this.frame(kind, t);
      if (shot) return shot;
    }
  }

  private frame(kind: CameraKind, t: number): Shot | null {
    const base = { kind, from: t, to: t + LENGTH };
    // Siempre se puede: es por donde ya anduvo el jugador.
    if (kind === 'tuya') return { ...base, fov: 72, at: () => ({ x: 0, y: 0, z: 0 }) };
    const { r, h, spin, fov } = RIGS[kind], c = this.stage(t + 1), heart = { x: c.x, y: c.y + 1.3, z: c.z };
    for (const near of [1, 0.72, 0.5]) for (const rise of [1, 1.7]) for (let i = 0; i < 12; i++) {
      // 0, 1, -1, 2, -2… doceavos de vuelta desde el lado del jugador.
      const a0 = this.yaw + 0.35 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 6;
      const at = (now: number): Vec => {
        const a = a0 + spin * (now - t), x = c.x + Math.sin(a) * r * near, z = c.z + Math.cos(a) * r * near;
        return { x, y: Math.max(c.y, this.height(x, z)) + h * near * rise, z };
      };
      const free = [0, 0.5, 1].every((k) => this.clear(heart, at(t + k * LENGTH)));
      if (free) return { ...base, fov, at };
    }
    return null;
  }
}
