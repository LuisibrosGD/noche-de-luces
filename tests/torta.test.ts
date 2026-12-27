import { describe, expect, it } from 'vitest';
import { arrange } from '../src/core/conductor';
import { pack, unpack, type Plan } from '../src/core/plan';
import { seeded } from '../src/core/random';
import { readTorta, tortaFinale, TORTAS, tortaSeconds, tortaShots, turnTorta, USUAL } from '../src/core/torta';

describe('tortas de 16, 25, 100 y 200 tiros', () => {
  it('salen todos los tiros, en orden y sin apuntar al suelo', () => {
    for (const n of TORTAS) for (let seed = 0; seed < 30; seed++) {
      const s = tortaShots(n, seeded(seed));
      expect(s).toHaveLength(n);
      for (let i = 1; i < n; i++) expect(s[i].at).toBeGreaterThan(s[i - 1].at);
      expect(Math.max(...s.map((x) => Math.abs(x.tilt)))).toBeLessThan(0.52);
    }
  });
  it('las grandes duran entre dos y tres minutos', () => {
    for (const n of [100, 200] as const) {
      expect(tortaSeconds(n)).toBeGreaterThan(115);
      expect(tortaSeconds(n)).toBeLessThan(185);
    }
    for (let i = 1; i < TORTAS.length; i++) expect(tortaSeconds(TORTAS[i])).toBeGreaterThan(tortaSeconds(TORTAS[i - 1]));
  });
  it('crackers en unos cuantos, nunca dos seguidos, y en todo el final', () => {
    for (const n of TORTAS) for (let seed = 0; seed < 30; seed++) {
      const s = tortaShots(n, seeded(seed)), early = n - tortaFinale(n), some = s.slice(0, early);
      expect(s.slice(early).every((x) => x.crackers)).toBe(true);
      expect(some.filter((x) => x.crackers).length).toBeGreaterThan(0);
      expect(some.filter((x) => x.crackers).length).toBeLessThan(early / 3);
      for (let i = 1; i < early; i++) expect(some[i].crackers && some[i - 1].crackers).toBe(false);
    }
  });
  it('algunos suben llorando, solo en unas partes y nunca en el final', () => {
    for (const n of TORTAS) for (let seed = 0; seed < 30; seed++) {
      const s = tortaShots(n, seeded(seed)), early = n - tortaFinale(n), sad = s.filter((x) => x.weeps).length;
      expect(sad).toBeGreaterThan(0);
      expect(sad).toBeLessThan(early / 2);
      expect(s.slice(early).some((x) => x.weeps)).toBe(false);
    }
  });
  it('dos grandes no salen iguales', () => {
    const look = (seed: number) => tortaShots(200, seeded(seed)).map((s) => s.effect + s.color).join();
    expect(look(1)).not.toBe(look(2));
  });
  it('se cambian en círculo y lo que no se entiende es la de siempre', () => {
    let n = readTorta(16);
    for (let i = 0; i < TORTAS.length; i++) n = turnTorta(n);
    expect(n).toBe(16);
    expect(turnTorta(16, -1)).toBe(200);
    for (const bad of [undefined, 17, '200', null]) expect(readTorta(bad)).toBe(USUAL);
  });
  it('viajan en el enlace, y los de antes traen la de 25', () => {
    const plan: Plan = { name: 'x', place: 'calle', hour: 'noche', weather: 'despejado', view: { x: 0, z: 0, yaw: 0, pitch: 0 }, song: '', links: [], items: [{ type: 'torta', x: 0, z: 0, yaw: 0, cue: null, cake: null, shots: 200 }] };
    const raw = JSON.parse(JSON.stringify(pack(plan)));
    expect(unpack(raw)!.items[0].shots).toBe(200);
    raw[6][0].length = 5;
    expect(unpack(raw)!.items[0].shots).toBe(25);
  });
  it('con música, una larga empieza a tiempo para terminar con la canción', () => {
    const items = [{ id: 1, type: 'torta' as const, lasts: 160 }, ...[2, 3, 4, 5].map((id) => ({ id, type: 'bomba' as const }))];
    const cues = arrange(items, [], 200);
    expect(cues.size).toBe(5);
    expect(cues.get(1)! + 160).toBeLessThanOrEqual(200);
    // Si no cabe de ningún modo, va primero.
    expect(arrange(items, [], 100).get(1)).toBe(Math.min(...arrange(items, [], 100).values()));
  });
});
