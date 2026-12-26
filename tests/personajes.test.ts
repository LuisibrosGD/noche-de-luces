import { describe, expect, it } from 'vitest';
import { CAST, cast, linesOf, Patience, type Moment } from '../src/core/characters';
import { Flight, type Airspace } from '../src/core/flight';
import { FuseNetwork } from '../src/core/fuseNetwork';
import { Obstacles } from '../src/core/obstacles';
import { seeded } from '../src/core/random';
import { barrelShots } from '../src/core/schedule';

const homes: [number, number, boolean][] = [[20, 0, false], [1, 0, false], [2, 0, true], [9, 0, true], [3, 0, false], [5, 0, false], [6, 0, false], [7, 0, false]];

describe('Personajes', () => {
  it('pone a los de siempre cerca de donde empieza el jugador', () => {
    const c = cast(homes, { x: 0, z: 0 });
    expect(c[1].name).toBe('Doña Chelo');
    expect(c[2].name).toBe('Toñito');
    expect(c[0].temper).toBe('comun');
    expect(c).toHaveLength(homes.length);
  });
  it('cada quien es adulto o niño según su casa y ningún nombre se repite', () => {
    const c = cast(homes, { x: 0, z: 0 });
    c.forEach((p, i) => expect(p.kid).toBe(homes[i][2]));
    expect(new Set(c.map((p) => p.name)).size).toBe(c.length);
  });
  it('todos tienen algo que decir en los momentos comunes', () => {
    for (const p of cast(homes, { x: 0, z: 0 })) for (const m of ['saludo', 'elogio', 'susto', 'enciende'] as Moment[]) expect(linesOf(p, m).length).toBeGreaterThan(0);
  });
  it('las frases caben en el globo de texto', () => {
    for (const p of CAST) for (const l of Object.values(p.lines).flat()) expect(l.length).toBeLessThanOrEqual(36);
  });
});

describe('Paciencia', () => {
  it('se acaba con varios tronidos seguidos y vuelve a empezar', () => {
    const p = new Patience();
    expect([1, 2, 3, 4, 5].map((t) => p.spend(1, 5, t))).toEqual([false, false, false, false, true]);
    expect(p.spend(1, 5, 6)).toBe(false);
  });
  it('no se gasta con ruidos leves, lejanos ni espaciados', () => {
    const p = new Patience();
    for (let t = 0; t < 40; t++) expect(p.spend(0.3, 5, t)).toBe(false);
    for (let t = 40; t < 80; t++) expect(p.spend(1, 80, t)).toBe(false);
    for (let i = 0; i < 20; i++) expect(p.spend(1, 5, 100 + i * 20)).toBe(false);
  });
});

describe('Dron', () => {
  const air: Airspace = { x: 0, z: 0, reach: 50, floor: 0, ceiling: 90 };
  const still = { ahead: 0, side: 0, lift: 0, fast: false };
  const fly = (f: Flight, s: number, stick: Partial<typeof still>, pitch = 0, hit: ConstructorParameters<typeof Object>[0] | ((a: never, b: never) => null) = () => null) => {
    for (let i = 0; i < s * 60; i++) f.step(1 / 60, { ...still, ...stick }, 0, pitch, air, hit as never);
  };
  it('avanza hacia donde mira, también hacia arriba', () => {
    const f = new Flight();
    f.start({ x: 0, y: 2, z: 0 });
    fly(f, 3, { ahead: 1 }, 0.8);
    expect(f.p.z).toBeLessThan(-5);
    expect(f.p.y).toBeGreaterThan(10);
  });
  it('no sale de su zona ni baja del suelo', () => {
    const f = new Flight();
    f.start({ x: 0, y: 2, z: 0 });
    fly(f, 20, { ahead: 1, fast: true });
    expect(Math.hypot(f.p.x, f.p.z)).toBeLessThanOrEqual(50.001);
    fly(f, 20, { lift: -1 });
    expect(f.p.y).toBeCloseTo(0.3);
    fly(f, 30, { lift: 1, fast: true });
    expect(f.p.y).toBe(90);
  });
  it('no atraviesa paredes, ni yendo rápido', () => {
    const o = new Obstacles();
    o.box({ x0: -5, x1: 5, y0: 0, y1: 20, z0: -12, z1: -10 });
    const f = new Flight();
    f.start({ x: 0, y: 2, z: 0 });
    fly(f, 5, { ahead: 1, fast: true }, 0, ((a: never, b: never) => o.hit(a, b)) as never);
    expect(f.p.z).toBeGreaterThan(-10);
  });
});

describe('Barril y mortero', () => {
  it('el barril suelta cien cohetes en orden y en menos de cinco segundos', () => {
    const s = barrelShots(seeded(3));
    expect(s).toHaveLength(100);
    s.forEach((x, i) => i && expect(x.at).toBeGreaterThanOrEqual(s[i - 1].at));
    expect(s.at(-1)!.at).toBeLessThan(5);
  });
  it('un artículo recargado se puede volver a unir y encender', () => {
    const n = new FuseNetwork(1);
    n.link(1, 2, 1);
    n.ignite(1, 0);
    expect(n.update(1.1)).toEqual([2]);
    n.rearm(1);
    n.rearm(2);
    expect(n.link(1, 2, 1)).not.toBeNull();
    n.ignite(1, 5);
    expect(n.update(6.1)).toEqual([2]);
  });
});
