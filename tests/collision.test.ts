import { describe, expect, it } from 'vitest';
import { positionAt, velocityAt } from '../src/core/ballistics';
import { Body } from '../src/core/body';
import { Obstacles } from '../src/core/obstacles';
import { alarmed, pushAway, reactionTo } from '../src/core/crowdRules';

const street = () => {
  const o = new Obstacles();
  o.box({ x0: 7, x1: 16, y0: 0, y1: 4, z0: -10, z1: 10 });
  o.sphere({ x: 0, y: 5, z: -20, r: 1.5 });
  o.cable({ x: -5, y: 5, z: 5 }, { x: 5, y: 5, z: 5 }, 0.1);
  return o;
};

describe('velocidad', () => {
  it('es la derivada de la posición', () => {
    const p = { x: 0, y: 1, z: 0 }, v = { x: 5, y: 8, z: -2 }, air = { drag: 0.8, gravity: 9.8 };
    const a = positionAt(p, v, 0.5, air), b = positionAt(p, v, 0.501, air), d = velocityAt(v, 0.5, air);
    expect((b.y - a.y) / 0.001).toBeCloseTo(d.y, 1);
    expect((b.x - a.x) / 0.001).toBeCloseTo(d.x, 1);
  });
});

describe('obstáculos', () => {
  it('detecta la pared y su lado', () => {
    const h = street().hit({ x: 5, y: 2, z: 0 }, { x: 9, y: 2, z: 0 })!;
    expect(h.f).toBeCloseTo(0.5);
    expect(h.n).toEqual({ x: -1, y: 0, z: 0 });
  });
  it('deja pasar por encima del techo', () => {
    expect(street().hit({ x: 5, y: 6, z: 0 }, { x: 9, y: 6, z: 0 })).toBeNull();
  });
  it('detecta suelo, árbol y, solo si se pide, cables', () => {
    const o = street();
    expect(o.hit({ x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 })!.n.y).toBe(1);
    expect(o.hit({ x: 0, y: 5, z: -15 }, { x: 0, y: 5, z: -20 })!.f).toBeCloseTo(0.7);
    expect(o.hit({ x: 0, y: 4, z: 5 }, { x: 0, y: 6, z: 5 })).toBeNull();
    expect(o.hit({ x: 0, y: 4, z: 5 }, { x: 0, y: 6, z: 5 }, true)).not.toBeNull();
  });
  it('algo que nace dentro de un obstáculo no choca con él', () => {
    expect(street().hit({ x: 8, y: 2, z: 0 }, { x: 8.5, y: 2, z: 0 })).toBeNull();
  });
  it('encuentra cuándo choca una trayectoria', () => {
    const h = street().path({ x: 0, y: 2, z: 0 }, { x: 14, y: 0, z: 0 }, 2, { drag: 0, gravity: 0 })!;
    expect(h.t).toBeCloseTo(0.5, 1);
    expect(h.p.x).toBeCloseTo(7, 1);
  });
});

describe('objeto lanzado', () => {
  it('rebota en la pared, nunca la atraviesa y termina quieto en el suelo', () => {
    const b = new Body({ x: 4, y: 1.5, z: 0 }, { x: 12, y: 2, z: 0 }, 0.03);
    for (let i = 0; i < 600; i++) {
      b.step(1 / 60, street());
      expect(b.p.x).toBeLessThan(7);
      expect(b.p.y).toBeGreaterThan(0);
    }
    expect(b.p.x).toBeLessThan(6.9);
    expect(Math.hypot(b.v.x, b.v.y, b.v.z)).toBeLessThan(0.05);
    expect(b.p.y).toBeLessThan(0.06);
    expect(b.p.y).toBeGreaterThan(0.025);
  });
});

describe('vecinos', () => {
  it('se asustan de cerca, no de lejos', () => {
    expect(reactionTo(4, 1)).toBe('susto');
    expect(reactionTo(30, 1)).toBe('nada');
    expect(reactionTo(12, 2.4)).toBe('susto');
  });
  it('se apartan de lo encendido y no se mueven si está lejos', () => {
    const near = pushAway({ x: 1, z: 0 }, [{ x: 0, z: 0, r: 4 }]);
    expect(near.x).toBeGreaterThan(0);
    expect(pushAway({ x: 9, z: 0 }, [{ x: 0, z: 0, r: 4 }])).toEqual({ x: 0, z: 0 });
  });
  it('la alarma salta con lo fuerte y cercano', () => {
    expect(alarmed(4, 1)).toBe(true);
    expect(alarmed(20, 1)).toBe(false);
    expect(alarmed(11, 2.4)).toBe(true);
    expect(alarmed(75, 14)).toBe(false);
  });
});
