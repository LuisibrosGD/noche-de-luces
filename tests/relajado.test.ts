import { describe, expect, it } from 'vitest';
import { seeded } from '../src/core/random';
import { relaxRound, REST } from '../src/core/relax';

describe('modo relajado', () => {
  const rounds = Array.from({ length: 40 }, (_, i) => relaxRound(seeded(i + 1)));
  it('va en orden, dentro de la vista y sin huecos largos antes del descanso', () => {
    for (const { shots, length } of rounds) {
      for (let i = 1; i < shots.length; i++) {
        expect(shots[i].at).toBeGreaterThanOrEqual(shots[i - 1].at);
        expect(shots[i].at - shots[i - 1].at).toBeLessThan(8);
      }
      for (const s of shots) {
        expect(Math.abs(s.side)).toBeLessThanOrEqual(1);
        expect(s.high).toBeGreaterThanOrEqual(0);
        expect(s.high).toBeLessThanOrEqual(1);
      }
      expect(length - shots[shots.length - 1].at).toBeGreaterThan(REST);
      expect(length).toBeGreaterThan(90);
      expect(length).toBeLessThan(180);
    }
  });
  it('los crackers van en pocos, pero en todo el remate', () => {
    for (const { shots } of rounds) {
      expect(shots.slice(-7).every((s) => s.crackers)).toBe(true);
      const rest = shots.slice(0, -7);
      expect(rest.filter((s) => s.crackers).length).toBeLessThan(rest.length * 0.15);
    }
  });
  it('nunca abre tantos juntos que la imagen se trabe', () => {
    for (const { shots } of rounds) for (const s of shots) {
      const near = shots.filter((x) => x.at >= s.at && x.at < s.at + 1);
      expect(near.reduce((n, x) => n + x.scale, 0)).toBeLessThan(7);
    }
  });
  it('cada vuelta es distinta', () => {
    expect(rounds[0].shots).not.toEqual(rounds[1].shots);
  });
});
