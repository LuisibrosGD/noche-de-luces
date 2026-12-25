import { describe, expect, it } from 'vitest';
import { assign, globe, heart, star, SWARM, Swarm, trace, tree, year } from '../src/core/formation';
import { Roamer } from '../src/core/herd';
import { seeded } from '../src/core/random';
import { matShots, whistlerShots } from '../src/core/schedule';

const far = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe('show de drones', () => {
  it('cada figura usa los cien drones y ninguno queda encimado', () => {
    for (const s of [globe(), star(), tree(), heart(), ...Array.from({ length: 10 }, (_, i) => year(2027 + i * 111))]) {
      expect(s.dots).toHaveLength(SWARM);
      const near = s.dots.map((d, i) => Math.min(...s.dots.filter((_, j) => j !== i).map((o) => far(d, o))));
      expect(near.filter((d) => d < 0.25).length).toBeLessThan(6);
    }
  });
  it('el trazo reparte los puntos a la misma distancia', () => {
    const p = trace([[[0, 0], [10, 0], [10, 10]]], 20);
    for (let i = 1; i < 10; i++) expect(p[i][0] - p[i - 1][0]).toBeCloseTo(1);
    expect(p[19]).toEqual([10, 9.5]);
  });
  it('al cambiar de figura vuelan menos que sin repartir', () => {
    const a = star().dots, b = heart().dots.slice().reverse();
    const total = (to: typeof b) => a.reduce((s, d, i) => s + far(d, to[i]), 0);
    const c = assign(a, b);
    expect(total(c)).toBeLessThan(total(b));
    expect(new Set(c).size).toBe(SWARM);
  });
  it('despega de la caja, vuelve a ella y nunca da saltos', () => {
    const s = new Swarm(2027);
    for (const i of [0, 31, 99]) {
      expect(s.at(i, 0).y).toBeLessThan(0.1);
      expect(s.at(i, s.length).y).toBeLessThan(0.1);
      let p = s.at(i, 0);
      for (let t = 0.05; t < s.length; t += 0.05) {
        const q = s.at(i, t);
        expect(far(p, q) / 0.05).toBeLessThan(30);
        p = q;
      }
    }
  });
  it('libra los techos antes de avanzar', () => {
    const s = new Swarm(2027);
    for (let t = 0; t < s.length; t += 0.1) for (const i of [3, 50, 97]) {
      const d = s.at(i, t);
      if (Math.hypot(d.x, d.z) > 7) expect(d.y).toBeGreaterThan(9);
    }
  });
});

describe('silbadores y tapete', () => {
  it('los silbadores salen en parejas, una de cada lado', () => {
    const s = whistlerShots(seeded(3));
    expect(s.filter((x) => x.side < 0)).toHaveLength(s.length / 2);
    expect(s.filter((x) => x.finale)).toHaveLength(4);
    for (let i = 1; i < s.length; i++) expect(s[i].at).toBeGreaterThanOrEqual(s[i - 1].at);
  });
  it('el tapete truena de punta a punta y remata con lo más fuerte', () => {
    const s = matShots(seeded(5));
    expect(s[0].along).toBeLessThan(0.05);
    expect(s[s.length - 1].along).toBe(1);
    // Nunca se queda callado a medio camino.
    for (let i = 1; i < s.length; i++) expect(s[i].at - s[i - 1].at).toBeLessThan(0.45);
    expect(Math.max(...s.slice(0, -3).map((x) => x.power))).toBeLessThan(s[s.length - 1].power);
  });
});

describe('animales del rancho', () => {
  const pen = { x0: 0, x1: 16, z0: 0, z1: 14 };
  it('nunca se salen del corral, ni asustados', () => {
    const r = seeded(8), cow = new Roamer(8, 7, pen, { walk: 0.7, run: 4, margin: 1 }, r);
    for (let i = 0; i < 6000; i++) {
      if (i % 400 === 0) cow.startle({ x: r() * 16, z: r() * 14 });
      cow.update(1 / 60, i % 900 < 200 ? [{ x: 8, z: 7, r: 6 }] : []);
      expect(cow.x).toBeGreaterThanOrEqual(1);
      expect(cow.x).toBeLessThanOrEqual(15);
      expect(cow.z).toBeGreaterThanOrEqual(1);
      expect(cow.z).toBeLessThanOrEqual(13);
    }
  });
  it('corren lejos de lo que tronó', () => {
    const cow = new Roamer(5, 5, pen, { walk: 0.7, run: 4, margin: 1 }, seeded(4));
    cow.startle({ x: 0, z: 0 });
    for (let i = 0; i < 120; i++) cow.update(1 / 60, []);
    expect(Math.hypot(cow.x, cow.z)).toBeGreaterThan(9);
  });
});
