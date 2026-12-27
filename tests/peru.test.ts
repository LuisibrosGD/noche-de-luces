import { describe, expect, it } from 'vitest';
import { avellanaShots, BEE_GROUND, beeAt, beeSwarm, lloronaShots, SALUTE, saluteAt } from '../src/core/schedule';
import { FAN, PAVO, pavoShow } from '../src/core/pavo';
import { seeded } from '../src/core/random';

describe('pirotecnia peruana', () => {
  it('la llorona da 25 tiros en orden y los últimos cinco lloran juntos', () => {
    const s = lloronaShots(seeded(2));
    expect(s).toHaveLength(25);
    for (let i = 1; i < 25; i++) expect(s[i].at).toBeGreaterThan(s[i - 1].at);
    const end = s.filter((x) => x.finale);
    expect(end).toHaveLength(5);
    // Un llanto dura cerca de dos segundos y medio: al final se enciman.
    expect(end[4].at - end[0].at).toBeLessThan(0.6);
  });
  it('el pavo real mezcla cinco tiros de torta con seis de llorona, después de los crackers y antes de tronar', () => {
    for (let seed = 0; seed < 200; seed++) {
      const { shots, salvo, boom } = pavoShow(seeded(seed)), cake = shots.filter((s) => !s.weeps);
      expect(cake).toHaveLength(5);
      expect(shots).toHaveLength(11);
      expect(shots[0].at).toBeGreaterThan(PAVO.crackle);
      for (let i = 1; i < 11; i++) expect(shots[i].at).toBeGreaterThan(shots[i - 1].at);
      // Cada torta sale acompañada de una llorona.
      for (const c of cake) expect(shots.some((s) => s.weeps && s.at > c.at && s.at - c.at < 0.4)).toBe(true);
      // La descarga va después de los tiros y se alcanza a ver antes del trueno.
      expect(salvo - shots[10].at).toBeGreaterThan(1.5);
      expect(boom - salvo).toBeGreaterThan(2.5);
      for (const s of shots) expect(boom - s.at).toBeGreaterThan(4);
      for (const s of shots.filter((x) => !x.high)) expect(Math.abs(s.tilt)).toBeGreaterThan(0.6);
    }
  });
  it('la mitad de las tortas del pavo real va al suelo, y ninguna llorona', () => {
    expect(FAN).toHaveLength(5);
    for (let seed = 0; seed < 200; seed++) {
      const { shots } = pavoShow(seeded(seed));
      expect(shots.filter((s) => s.ground).length + FAN.filter((s) => s.ground).length).toBe(5);
      expect(shots.some((s) => s.ground && (s.weeps || s.high))).toBe(false);
    }
  });
  it('en uno de cada diez pavos reales se escapa un tiro al cielo, y solo uno', () => {
    const loose = Array.from({ length: 5000 }, (_, seed) => pavoShow(seeded(seed)).shots.filter((s) => s.high).length);
    expect(Math.max(...loose)).toBe(1);
    expect(loose.filter(Boolean).length / 5000).toBeCloseTo(0.1, 1);
    expect(loose.filter(Boolean).length / 5000).toBeGreaterThan(0.08);
  });
  it('las avellanas son una docena y cada vez salen más seguidas', () => {
    const s = avellanaShots(seeded(6));
    expect(s).toHaveLength(12);
    const gaps = s.slice(1).map((x, i) => x.at - s[i].at);
    for (let i = 1; i < 8; i++) expect(gaps[i]).toBeLessThan(gaps[i - 1]);
    expect(s[11].at - s[9].at).toBeLessThan(0.4);
  });
  it('la salva son 21 camaretazos a paso parejo', () => {
    expect(SALUTE).toBe(21);
    for (let i = 1; i < SALUTE; i++) expect(saluteAt(i) - saluteAt(i - 1)).toBeCloseTo(0.78);
  });
  it('las abejitas giran en el piso, despegan sin saltos y se separan', () => {
    const all = beeSwarm(seeded(9));
    for (const b of all) {
      expect(beeAt(b, 0)).toEqual({ x: 0, y: 0, z: 0 });
      expect(beeAt(b, BEE_GROUND * 0.9).y).toBe(0);
      let p = beeAt(b, 0);
      for (let t = 0.02; t < b.life; t += 0.02) {
        const q = beeAt(b, t);
        expect(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) / 0.02).toBeLessThan(25);
        p = q;
      }
      expect(p.y).toBeGreaterThan(8);
      expect(p.y).toBeLessThan(35);
    }
    const ends = all.map((b) => beeAt(b, b.life));
    const near = ends.map((p, i) => Math.min(...ends.filter((_, j) => j !== i).map((q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z))));
    expect(Math.min(...near)).toBeGreaterThan(0.5);
  });
});
