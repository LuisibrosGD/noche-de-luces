import { describe, expect, it } from 'vitest';
import { positionAt } from '../src/core/ballistics';
import { CHALLENGES, Challenges } from '../src/core/challenges';
import { justArrived, remaining, secondsToNewYear } from '../src/core/newYear';
import { Obstacles } from '../src/core/obstacles';

describe('Año Nuevo', () => {
  it('cuenta los segundos hasta la medianoche del 31', () => {
    expect(secondsToNewYear(new Date(2026, 11, 31, 23, 59, 50))).toBe(10);
  });
  it('reconoce el año recién llegado solo durante diez minutos', () => {
    expect(justArrived(new Date(2027, 0, 1, 0, 0, 0))).toBe(2027);
    expect(justArrived(new Date(2027, 0, 1, 0, 10, 0))).toBeNull();
    expect(justArrived(new Date(2026, 11, 31, 23, 59, 59))).toBeNull();
  });
  it('escribe el tiempo según cuánto falta', () => {
    expect(remaining(86400 * 6 + 3600 * 3)).toBe('6 días y 3 h');
    expect(remaining(86400)).toBe('1 día y 0 h');
    expect(remaining(3 * 3600 + 5 * 60)).toBe('3 h 05 min');
    expect(remaining(597.4)).toBe('09:58');
    expect(remaining(-4)).toBe('00:00');
  });
});

describe('Retos', () => {
  it('se cumplen al llegar a la meta y se avisan una sola vez', () => {
    const c = new Challenges();
    expect(c.report('cadena', 9)).toBeNull();
    expect(c.report('cadena', 10)?.id).toBe('cadena');
    expect(c.report('cadena', 12)).toBeNull();
    expect(c.list).toEqual(['cadena']);
  });
  it('recuerda los guardados e ignora los que no existen', () => {
    const c = new Challenges(['bote', 'inventado']);
    expect(c.has('bote')).toBe(true);
    expect(c.list).toEqual(['bote']);
  });
  it('no repite identificadores', () => {
    expect(new Set(CHALLENGES.map((c) => c.id)).size).toBe(CHALLENGES.length);
  });
});

describe('Suelo de cada lugar', () => {
  it('en la azotea lo que pasa la orilla sigue cayendo', () => {
    const o = new Obstacles();
    o.deck = { x0: -8, x1: 8, z0: -7, z1: 7 };
    expect(o.hit({ x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 })?.f).toBeCloseTo(0.5);
    expect(o.hit({ x: 12, y: 1, z: 0 }, { x: 12, y: -1, z: 0 })).toBeNull();
  });
  it('una caja por debajo del piso también detiene', () => {
    const o = new Obstacles();
    o.deck = { x0: -8, x1: 8, z0: -7, z1: 7 };
    o.box({ x0: 10, x1: 20, y0: -9, y1: -0.5, z0: -5, z1: 5 });
    expect(o.hit({ x: 12, y: 1, z: 0 }, { x: 12, y: -1, z: 0 })?.f).toBeCloseTo(0.75);
  });
});

describe('Viento', () => {
  it('se lleva las chispas y el arrastre no supera la velocidad del viento', () => {
    const air = { drag: 1.6, gravity: 3.6, wind: { x: 5, y: 0, z: 0 } };
    const p = positionAt({ x: 0, y: 50, z: 0 }, { x: 0, y: 0, z: 0 }, 2, air);
    expect(p.x).toBeGreaterThan(5);
    expect(p.x).toBeLessThan(10);
  });
});
