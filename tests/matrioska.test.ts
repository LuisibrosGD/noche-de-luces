import { describe, expect, it } from 'vitest';
import { positionAt } from '../src/core/ballistics';
import { dolls, FLOAT, LAYERS, UNFOLD } from '../src/core/matrioska';
import { seeded } from '../src/core/random';
import { CLASSIC, shellOf } from '../src/core/shells';

describe('bomba matrioska', () => {
  const p = { x: 0, y: shellOf(CLASSIC).height * 0.9, z: 0 }, wind = { x: 2, y: 0, z: 0 };
  const all = Array.from({ length: 30 }, (_, i) => dolls(seeded(i + 1), p, wind));
  it('cada estallido suelta los que le tocan y todos salen de donde abrió su madre', () => {
    for (const list of all) {
      let mothers = 1;
      LAYERS.forEach(({ n }, layer) => {
        const mine = list.filter((d) => d.layer === layer);
        expect(mine).toHaveLength(mothers * n);
        for (const d of mine) {
          if (!layer) expect(d.from).toEqual(p);
          else expect(list.some((m) => m.layer === layer - 1 && m.family === d.family && m.to === d.from && m.at + m.life === d.at)).toBe(true);
        }
        mothers *= n;
      });
    }
  });
  it('llega a donde dice, con viento y todo', () => {
    for (const d of all[0]) expect(positionAt(d.from, d.v, d.life, { ...FLOAT, wind })).toEqual(d.to);
  });
  it('llena el cielo sin bajar a los techos y termina a tiempo', () => {
    for (const list of all) {
      const last = list.filter((d) => d.layer === LAYERS.length - 1);
      for (const d of last) {
        expect(d.to.y).toBeGreaterThan(20);
        expect(d.at + d.life).toBeLessThanOrEqual(UNFOLD);
      }
      const wide = Math.max(...last.map((d) => d.to.x)) - Math.min(...last.map((d) => d.to.x));
      expect(wide).toBeGreaterThan(140);
    }
  });
});
