import { describe, expect, it } from 'vitest';
import type { Vec } from '../src/core/ballistics';
import { bestWindow, Director, Take, Track } from '../src/core/tape';

describe('pista', () => {
  const t = new Track<string>();
  for (const [at, v] of [[1, 'a'], [2, 'b'], [5, 'c']] as const) t.push(at, v);
  it('encuentra lo vigente en cada instante', () => {
    expect([0.5, 1, 1.9, 2, 4.9, 9].map((x) => t.at(x))).toEqual([-1, 0, 0, 1, 1, 2]);
  });
  it('al recortar conserva lo que seguía vigente', () => {
    expect(t.trim(3)).toEqual(['a']);
    expect(t.values).toEqual(['b', 'c']);
    expect(t.trim(1)).toEqual([]);
  });
});

describe('toma', () => {
  const run = (fires: [number, number][], end: number) => {
    const take = new Take(), log: [string, number][] = [];
    for (let i = 0; i <= end * 10; i++) {
      const now = i / 10, what = take.update(now, fires.some(([a, b]) => now >= a && now < b));
      if (what) log.push([what, Math.round(now)]);
    }
    return { take, log };
  };
  it('empieza con la mecha y se cierra cuando todo queda en calma', () => {
    const { take, log } = run([[10, 20]], 60);
    expect(log).toEqual([['empieza', 10], ['lista', 24], ['cierra', 32]]);
    expect(take.from).toBeCloseTo(10);
    expect(take.to).toBeCloseTo(23.9);
    expect(take.ready).toBe(true);
  });
  it('junta lo que se enciende seguido y separa lo que no', () => {
    expect(run([[10, 20], [28, 30]], 60).log.map((l) => l[0])).toEqual(['empieza', 'lista', 'lista', 'cierra']);
    expect(run([[10, 20], [40, 45]], 60).take.from).toBeCloseTo(40);
  });
  it('conserva solo los últimos cuatro minutos', () => {
    const { take } = run([[0, 400]], 400);
    expect(take.to - take.from).toBeCloseTo(240, 0);
  });
  it('sin nada encendido no hay repetición', () => expect(run([], 5).take.ready).toBe(false));
});

describe('cámaras', () => {
  const stage = () => ({ x: 0, y: 0, z: 0 });
  it('nunca repite la misma seguida y pasa por todas', () => {
    const d = new Director(stage, () => 0, () => true);
    const seen = Array.from({ length: 10 }, (_, i) => d.next(i * 7).kind);
    expect(new Set(seen).size).toBe(5);
    seen.forEach((k, i) => i && expect(k).not.toBe(seen[i - 1]));
  });
  it('no se mete detrás de las casas', () => {
    // Calle de 14 metros de ancho.
    const free = (_: Vec, b: Vec) => Math.abs(b.x) < 7 || b.y > 6;
    const d = new Director(stage, () => 0, free);
    for (let i = 0; i < 10; i++) {
      const s = d.next(i * 7);
      if (s.kind === 'tuya') continue;
      for (const t of [s.from, s.to]) expect(free(stage(), s.at(t))).toBe(true);
    }
  });
  it('en un cuarto cerrado se queda con los ojos del jugador', () => {
    const d = new Director(stage, () => 0, () => false);
    expect([d.next(0).kind, d.next(7).kind]).toEqual(['tuya', 'tuya']);
  });
});

describe('tramo para el video', () => {
  it('usa todo si es corto', () => { expect(bestWindow([3], 0, 20, 30)).toEqual([0, 20]); });
  it('se queda con la parte más llena', () => {
    const [a, b] = bestWindow([5, 40, 42, 44, 46, 90], 0, 100, 30);
    expect(b - a).toBe(30);
    expect(a).toBeLessThan(40);
    expect(b).toBeGreaterThan(46);
  });
  it('en un empate prefiere el final, y sin nada también', () => {
    expect(bestWindow([10, 80], 0, 100, 30)[0]).toBeGreaterThan(50);
    expect(bestWindow([], 0, 100, 30)).toEqual([70, 100]);
  });
});
