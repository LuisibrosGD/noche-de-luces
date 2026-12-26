import { positionAt, type Air, type Vec } from './ballistics';

export interface Block { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
export interface Ball { x: number; y: number; z: number; r: number }
/** `f` es la fracción del tramo recorrida al chocar y `n`, hacia dónde mira la superficie. */
export interface Hit { f: number; n: Vec }

const UP: Vec = { x: 0, y: 1, z: 0 };

/** Lo sólido de la calle, en formas simples: suelo, cajas, esferas y cables. */
export class Obstacles {
  private blocks: Block[] = [];
  private balls: Ball[] = [];
  private cables: { a: Vec; b: Vec; r: number }[] = [];
  /** Por encima de esta altura no hay nada con qué chocar. */
  top = 0;
  /** Hasta dónde llega el piso; null es sin fin. Más allá, como en una azotea, se cae. */
  deck: { x0: number; x1: number; z0: number; z1: number } | null = null;
  /** Dónde el suelo es agua: apaga en vez de rebotar. */
  water: ((x: number, z: number) => boolean) | null = null;
  /** Altura de esa agua. */
  waterline = 0;

  box(b: Block) {
    this.blocks.push(b);
    this.top = Math.max(this.top, b.y1);
  }

  sphere(b: Ball) {
    this.balls.push(b);
    this.top = Math.max(this.top, b.y + b.r);
  }

  cable(a: Vec, b: Vec, r: number) {
    this.cables.push({ a, b, r });
  }

  /** Primer choque en el tramo recto de `p` a `q`. */
  hit(p: Vec, q: Vec, cables = false): Hit | null {
    if (p.y > this.top && q.y > this.top) return null;
    let best: Hit | null = null;
    const keep = (f: number, n: Vec) => {
      if (f >= 0 && f <= 1 && (!best || f < best.f)) best = { f, n };
    };
    const d = { x: q.x - p.x, y: q.y - p.y, z: q.z - p.z };
    if (d.y < 0 && p.y >= 0 && q.y <= 0) {
      const f = p.y / -d.y, x = p.x + d.x * f, z = p.z + d.z * f, k = this.deck;
      if (!k || (x > k.x0 && x < k.x1 && z > k.z0 && z < k.z1)) keep(f, UP);
    }

    for (const b of this.blocks) {
      if ((p.x < b.x0 && q.x < b.x0) || (p.x > b.x1 && q.x > b.x1) || (p.z < b.z0 && q.z < b.z0) ||
        (p.z > b.z1 && q.z > b.z1) || (p.y > b.y1 && q.y > b.y1)) continue;
      let enter = -Infinity, exit = Infinity;
      let n: Vec = UP;
      for (const [a, s, lo, hi] of [['x', d.x, b.x0, b.x1], ['y', d.y, b.y0, b.y1], ['z', d.z, b.z0, b.z1]] as const) {
        if (Math.abs(s) < 1e-9) {
          if (p[a] < lo || p[a] > hi) enter = Infinity;
          continue;
        }
        const t0 = ((s > 0 ? lo : hi) - p[a]) / s;
        const t1 = ((s > 0 ? hi : lo) - p[a]) / s;
        if (t0 > enter) {
          enter = t0;
          n = { x: 0, y: 0, z: 0, [a]: s > 0 ? -1 : 1 };
        }
        exit = Math.min(exit, t1);
      }
      if (enter <= exit) keep(enter, n);
    }

    const dd = d.x * d.x + d.y * d.y + d.z * d.z || 1e-12;
    for (const s of this.balls) {
      const m = { x: p.x - s.x, y: p.y - s.y, z: p.z - s.z };
      const b = (m.x * d.x + m.y * d.y + m.z * d.z) / dd;
      const c = (m.x * m.x + m.y * m.y + m.z * m.z - s.r * s.r) / dd;
      if (c < 0 || b * b < c) continue;
      const f = -b - Math.sqrt(b * b - c);
      keep(f, { x: (m.x + d.x * f) / s.r, y: (m.y + d.y * f) / s.r, z: (m.z + d.z * f) / s.r });
    }

    if (cables) for (const c of this.cables) {
      const f = nearest(p, d, c.a, c.b, c.r);
      if (f !== null) keep(f, { x: 0, y: -Math.sign(d.y) || 1, z: 0 });
    }
    return best;
  }

  /** Primer choque de una trayectoria con aire y gravedad durante `life` segundos. */
  path(p: Vec, v: Vec, life: number, air: Air, cables = false): { t: number; p: Vec; n: Vec } | null {
    const reach = (Math.hypot(v.x, v.y, v.z) + air.gravity * life * 0.5) * life;
    const steps = Math.min(16, Math.max(4, Math.ceil(reach / 0.8)));
    let from = p;
    for (let i = 1; i <= steps; i++) {
      const to = positionAt(p, v, (life * i) / steps, air);
      const h = this.hit(from, to, cables);
      if (h) {
        // El arco se recorre en tramos rectos: el punto se toma del tramo para no quedar dentro de la pared.
        const at = { x: from.x + (to.x - from.x) * h.f, y: from.y + (to.y - from.y) * h.f, z: from.z + (to.z - from.z) * h.f };
        return { t: (life * (i - 1 + h.f)) / steps, p: at, n: h.n };
      }
      from = to;
    }
    return null;
  }
}

/** Fracción de p→p+d en que pasa a menos de `r` del segmento a-b, o null. */
function nearest(p: Vec, d: Vec, a: Vec, b: Vec, r: number): number | null {
  const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const w = { x: p.x - a.x, y: p.y - a.y, z: p.z - a.z };
  const dot = (m: Vec, n: Vec) => m.x * n.x + m.y * n.y + m.z * n.z;
  const A = dot(d, d), B = dot(d, u), C = dot(u, u), D = dot(d, w), E = dot(u, w);
  const den = A * C - B * B;
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  const s = den < 1e-9 ? 0 : clamp((B * E - C * D) / den);
  const t = clamp((B * s + E) / (C || 1e-9));
  const g = { x: w.x + d.x * s - u.x * t, y: w.y + d.y * s - u.y * t, z: w.z + d.z * s - u.z * t };
  return dot(g, g) <= r * r ? s : null;
}
