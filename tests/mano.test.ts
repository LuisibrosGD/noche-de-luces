import { describe, expect, it } from 'vitest';
import { aimAt, positionAt } from '../src/core/ballistics';
import { handOnly, HANDHELD } from '../src/core/catalog';
import { CAST, linesOf } from '../src/core/characters';
import { FALL, fallers, flings, gustOf, hurls, knocks, sprawl, swept, toss, tossed } from '../src/core/crowdRules';
import { unpack } from '../src/core/plan';
import { seeded } from '../src/core/random';
import { BAZUCA_PARTS, bazucaShots, readVarita, turnVarita, varitaFinale, VARITAS, varitaShots } from '../src/core/varita';

const seeds = Array.from({ length: 30 }, (_, i) => i);

describe('varita', () => {
  it('suelta justo los tiros que dice, en orden', () => {
    for (const n of VARITAS) for (const s of seeds) {
      const shots = varitaShots(n, seeded(s));
      expect(shots).toHaveLength(n);
      for (let i = 1; i < n; i++) expect(shots[i].at).toBeGreaterThan(shots[i - 1].at);
      expect(Math.max(...shots.map((x) => Math.hypot(x.side, x.up)))).toBeLessThan(0.25);
    }
  });
  it('a más tiros más dura, sin pasar de un minuto', () => {
    const long = VARITAS.map((n) => varitaShots(n, seeded(1)).at(-1)!.at);
    for (let i = 1; i < long.length; i++) expect(long[i]).toBeGreaterThan(long[i - 1]);
    expect(long[0]).toBeGreaterThan(8);
    expect(long.at(-1)!).toBeLessThan(60);
  });
  it('crackers en unos cuantos y en todo el final; el llanto, nunca en el final', () => {
    for (const n of VARITAS) for (const s of seeds) {
      const shots = varitaShots(n, seeded(s)), early = shots.slice(0, n - varitaFinale(n)), end = shots.slice(early.length);
      expect(end.every((x) => x.crackers && x.finale && !x.weeps)).toBe(true);
      expect(early.filter((x) => x.crackers).length).toBeLessThanOrEqual(early.length / 3);
      expect(early.some((x) => x.crackers)).toBe(true);
      expect(early.some((x) => x.weeps)).toBe(true);
    }
  });
  it('se cambia en círculo y lo que no se entiende es la de 10', () => {
    expect(turnVarita(100)).toBe(10);
    expect(turnVarita(10, -1)).toBe(100);
    for (const bad of [undefined, 12, '25', null]) expect(readVarita(bad)).toBe(10);
  });
});

describe('bazuca', () => {
  it('pasa por todas sus partes, en orden, y cierra con crackers', () => {
    for (const s of seeds) {
      const shots = bazucaShots(seeded(s));
      expect(new Set(shots.map((x) => x.part)).size).toBe(BAZUCA_PARTS.length);
      for (let i = 1; i < shots.length; i++) {
        expect(shots[i].at).toBeGreaterThan(shots[i - 1].at);
        expect(shots[i].part).toBeGreaterThanOrEqual(shots[i - 1].part);
      }
      expect(shots.filter((x) => x.finale).every((x) => x.crackers)).toBe(true);
      const early = shots.filter((x) => !x.finale);
      expect(early.filter((x) => x.crackers).length).toBeLessThan(early.length / 3);
    }
  });
});

describe('apuntar con la mano', () => {
  it('lo lanzado llega a donde se mira, con gravedad y viento', () => {
    const air = { drag: 0.55, gravity: 9.8, wind: { x: 4, y: 0, z: -2 } }, p = { x: 1, y: 1.4, z: 9 }, q = { x: -12, y: 30, z: -20 };
    const end = positionAt(p, aimAt(p, q, 1.7, air), 1.7, air);
    expect(Math.hypot(end.x - q.x, end.y - q.y, end.z - q.z)).toBeLessThan(1e-6);
  });
  it('lo que solo existe en la mano no viaja en un enlace', () => {
    for (const t of [...HANDHELD, 'bengala'] as const) {
      expect(handOnly(t)).toBe(true);
      expect(unpack([2, 'x', 'calle', 'noche', 'despejado', [0, 0, 0, 0], [[t, 0, 0, 0, -1]], [], [], ''])).toBeNull();
    }
  });
});

describe('salir volando', () => {
  const p = { x: 0, y: 0.15, z: 0 }, flat = () => 0.15, free = () => true;
  it('solo lo fuerte y cercano levanta a alguien', () => {
    // Se paran a 7 metros de una paloma, a 10 de la mamá rata y a 3 de un cohete.
    expect(hurls(7.1, 2.6)).toBe(true);
    expect(hurls(10.2, 6)).toBe(true);
    expect(gustOf(3)).toBeGreaterThan(3.5);
    expect(hurls(1, 1)).toBe(false);
    // Lo que abre en el cielo, por fuerte que sea, no.
    expect(hurls(60, 14)).toBe(false);
    expect(hurls(40, 10)).toBe(false);
    expect(hurls(169, 88)).toBe(false);
  });
  it('sale hacia el otro lado, sube más que una persona y cae en el piso', () => {
    for (const s of seeds) {
      const t = toss(p, { x: 1, z: 0 }, seeded(s), flat, free, free)!, end = tossed(p, t, t.time), top = tossed(p, t, t.v.y / 9.8).y;
      expect(end.x).toBeGreaterThan(3);
      expect(top).toBeGreaterThan(2.5);
      expect(top).toBeLessThan(5.5);
      expect(end.y).toBeLessThanOrEqual(0.15);
      expect(end.y).toBeGreaterThan(-0.7);
    }
  });
  it('el jugador solo vuela pegado a lo que truena', () => {
    expect(flings(3, 2.6)).toBe(true);
    expect(flings(7, 2.6)).toBe(false);
    expect(flings(0.5, 1)).toBe(false);
    expect(flings(9, 8)).toBe(false);
    // Junto al cohete sí; un paso atrás, ya no.
    // La distancia va hasta el pecho, a 0.9 metros del piso.
    expect(swept(Math.hypot(1.4, 0.9), gustOf(3))).toBe(true);
    expect(swept(Math.hypot(2, 0.9), gustOf(3))).toBe(false);
  });
  it('con una pared detrás se va de lado, y encerrado no vuela', () => {
    for (const s of seeds) {
      const t = toss(p, { x: 1, z: 0 }, seeded(s), flat, (_, b) => b.x < 1, free)!;
      expect(tossed(p, t, t.time).x).toBeLessThan(1);
      expect(toss(p, { x: 1, z: 0 }, seeded(s), flat, () => false, free)).toBeNull();
      expect(toss(p, { x: 1, z: 0 }, seeded(s), flat, free, () => false)).toBeNull();
    }
  });
});

describe('caerse del susto', () => {
  it('solo lo fuerte tira a alguien', () => {
    // Petardo junto a los pies y cohete o tiro de torta en el cielo: no.
    expect(knocks(2, 1)).toBe(false);
    expect(knocks(60, 14)).toBe(false);
    expect(knocks(50, 13)).toBe(false);
    // Paloma cerca, mamá rata y bombas: sí.
    expect(knocks(6, 2.6)).toBe(true);
    expect(knocks(15, 6)).toBe(true);
    expect(knocks(126, 50)).toBe(true);
    // Hasta la bomba más chica con su estallido más leve.
    expect(knocks(62, 14.5)).toBe(true);
  });
  it('se caen unos cuantos, casi siempre, pero nunca todos', () => {
    const all = seeds.flatMap((s) => [fallers(8, seeded(s)), fallers(8, seeded(s + 500))]);
    expect(Math.max(...all)).toBeLessThanOrEqual(3);
    for (const n of [0, 1, 2, 3]) expect(all).toContain(n);
    expect(all.filter((n) => n > 0).length / all.length).toBeGreaterThan(0.75);
    expect(fallers(0, seeded(3))).toBe(0);
  });
  it('se cae, se queda un momento y siempre se vuelve a parar', () => {
    expect(sprawl(0)).toBe(0);
    expect(sprawl(FALL.down)).toBe(1);
    expect(sprawl(1.5)).toBe(1);
    expect(sprawl(FALL.over)).toBe(0);
    expect(sprawl(99)).toBe(0);
  });
  it('todos tienen qué decir y cabe en su globo', () => {
    for (const c of [...CAST, { name: 'x', temper: 'comun', kid: false, lines: {} } as const, { name: 'y', temper: 'comun', kid: true, lines: {} } as const]) {
      for (const m of ['caida', 'vuelo'] as const) {
        expect(linesOf(c, m).length).toBeGreaterThan(0);
        for (const l of linesOf(c, m)) expect(l.length).toBeLessThanOrEqual(36);
      }
    }
  });
});
