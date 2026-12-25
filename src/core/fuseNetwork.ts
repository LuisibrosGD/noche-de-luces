export interface Link {
  a: number;
  b: number;
  length: number;
  /** Momento en que empezó a arder desde cada extremo, o null. */
  fromA: number | null;
  fromB: number | null;
}

/** Mechas que unen artículos. El fuego avanza a velocidad constante y prende lo que encuentra. */
export class FuseNetwork {
  links: Link[] = [];
  private lit = new Set<number>();

  constructor(readonly speed: number) {}

  link(a: number, b: number, length: number): Link | null {
    if (a === b || this.lit.has(a) || this.lit.has(b)) return null;
    if (this.links.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))) return null;
    const link: Link = { a, b, length, fromA: null, fromB: null };
    this.links.push(link);
    return link;
  }

  ignite(id: number, t: number) {
    if (this.lit.has(id)) return;
    this.lit.add(id);
    for (const l of this.links) {
      if (l.a === id) l.fromA ??= t;
      if (l.b === id) l.fromB ??= t;
    }
  }

  /** Fracción quemada desde cada extremo (0 a 1). */
  progress(l: Link, t: number): { a: number; b: number } {
    const f = (from: number | null) =>
      from === null ? 0 : Math.min(1, Math.max(0, ((t - from) * this.speed) / l.length));
    return { a: f(l.fromA), b: f(l.fromB) };
  }

  /** Avanza hasta `t` y devuelve los artículos que acaban de prenderse. */
  update(t: number): number[] {
    const fired: number[] = [];
    for (const l of [...this.links]) {
      const p = this.progress(l, t);
      if (p.a + p.b < 1) continue;
      this.links.splice(this.links.indexOf(l), 1);
      for (const id of [l.a, l.b]) {
        if (this.lit.has(id)) continue;
        this.ignite(id, t);
        fired.push(id);
      }
    }
    return fired;
  }

  remove(id: number) {
    this.links = this.links.filter((l) => l.a !== id && l.b !== id);
    this.lit.delete(id);
  }

  /** Vuelve a estar como nuevo: se puede unir y encender otra vez. */
  rearm(id: number) { this.remove(id); }

  clear() {
    this.links = [];
    this.lit.clear();
  }
}
