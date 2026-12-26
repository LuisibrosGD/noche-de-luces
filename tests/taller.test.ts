import { describe, expect, it } from 'vitest';
import { cakeSchedule, cleanName, MAX_SHOTS, readCake, STARTERS, totalShots } from '../src/core/cake';
import { TUYAS } from '../src/core/catalog';
import { positionAt } from '../src/core/ballistics';
import { arrange, Conductor, findBeats, leadOf } from '../src/core/conductor';
import { autoCues, decodePlan, encodePlan, pack, unpack, type Plan } from '../src/core/plan';
import { seeded } from '../src/core/random';
import { CALIBERS, CLASSIC, readCaliber, shellOf, sink, turnCaliber } from '../src/core/shells';
import { cakeShots, lloronaShots } from '../src/core/schedule';

describe('tortas propias', () => {
  it('hay una de ejemplo por cada lugar de la barra, y todas ya son válidas', () => {
    expect(STARTERS).toHaveLength(TUYAS.length);
    for (const c of STARTERS) expect(readCake(c, STARTERS[0])).toEqual(c);
  });
  it('salen todos los tiros, en orden y con los colores elegidos', () => {
    for (const c of STARTERS) {
      const s = cakeSchedule(c, seeded(1));
      expect(s).toHaveLength(totalShots(c));
      for (let i = 1; i < s.length; i++) expect(s[i].at).toBeGreaterThan(s[i - 1].at);
      expect(s[0].color).toBe(c.stages[0].colors[0]);
    }
  });
  it('los crackers salen solo en algunos tiros, nunca dos seguidos', () => {
    for (let seed = 0; seed < 40; seed++) {
      for (let n = 1; n <= MAX_SHOTS; n++) {
        const cake = (crackers: string) => readCake({ stages: [{ shots: n, crackers }, { shots: 0 }, { shots: 0 }] }, STARTERS[0]);
        const s = cakeSchedule(cake('algunos'), seeded(seed)).map((x) => x.crackers), count = s.filter(Boolean).length;
        expect(count).toBeGreaterThan(0);
        expect(count).toBeLessThanOrEqual(Math.max(1, n / 3));
        s.forEach((on, i) => expect(on && !!s[i + 1]).toBe(false));
        expect(cakeSchedule(cake('ultimo'), seeded(seed)).map((x) => x.crackers).lastIndexOf(true)).toBe(n - 1);
        expect(cakeSchedule(cake('no'), seeded(seed)).some((x) => x.crackers)).toBe(false);
      }
    }
  });
  it('el final truena entero en crackers, aunque la receta diga otra cosa', () => {
    for (let seed = 0; seed < 40; seed++) {
      for (const [shots, early] of [[cakeShots(seeded(seed)), 5], [lloronaShots(seeded(seed)), 4]] as const) {
        expect(shots.filter((s) => s.finale).every((s) => s.crackers)).toBe(true);
        expect(shots.filter((s) => !s.finale && s.crackers)).toHaveLength(early);
      }
    }
    for (const c of STARTERS) {
      const quiet = readCake({ stages: c.stages.map((s) => ({ ...s, crackers: 'no' })) }, c), n = quiet.stages[2].shots;
      expect(cakeSchedule(quiet, seeded(1)).map((s) => s.crackers)).toEqual(Array.from({ length: totalShots(c) }, (_, i) => i >= totalShots(c) - n));
    }
  });
  it('en V salen por parejas, una a cada lado', () => {
    const s = cakeSchedule(STARTERS[0], seeded(1)).slice(-8);
    for (let i = 0; i < 8; i += 2) {
      expect(s[i + 1].at - s[i].at).toBeLessThan(0.1);
      expect(s[i].tilt * s[i + 1].tilt).toBeLessThan(0);
    }
  });
  it('lo que llega roto se corrige en vez de fallar', () => {
    for (const bad of [null, 7, 'x', {}, { stages: 4 }, { name: 5, stages: [null, { shots: NaN, colors: ['negro'], effect: '__proto__' }] }]) {
      const c = readCake(bad, STARTERS[1]);
      expect(totalShots(c)).toBeGreaterThan(0);
      expect(cakeSchedule(c, seeded(1)).length).toBe(totalShots(c));
    }
    expect(readCake({ stages: [{ shots: 9999 }] }, STARTERS[0]).stages[0].shots).toBe(MAX_SHOTS);
    expect(totalShots(readCake({ stages: [{ shots: 0 }, { shots: 0 }, { shots: 0 }] }, STARTERS[0]))).toBe(1);
  });
  it('un nombre no puede traer código', () => {
    expect(cleanName('<img src=x onerror="a()">', 'Torta', 60)).not.toMatch(/[<>"'=()&]/);
    expect(cleanName('  Doña   Chelo ¡2027! ', 'x')).toBe('Doña Chelo ¡2027');
    expect(cleanName('<<>>', 'Torta')).toBe('Torta');
  });
});

describe('bombas por pulgadas', () => {
  it('a más pulgadas, más alto, más ancho y más tarda; ninguna abre después de empezar a caer', () => {
    const all = CALIBERS.map(shellOf);
    all.forEach((s, i) => {
      const top = positionAt({ x: 0, y: 0, z: 0 }, { x: 0, y: s.speed, z: 0 }, s.flight, { drag: 0.55, gravity: 9.8, wind: { x: 0, y: 0, z: 0 } }).y;
      const before = positionAt({ x: 0, y: 0, z: 0 }, { x: 0, y: s.speed, z: 0 }, s.flight - 0.1, { drag: 0.55, gravity: 9.8, wind: { x: 0, y: 0, z: 0 } }).y;
      expect(top).toBeCloseTo(s.height, 1);
      expect(top).toBeGreaterThan(before);
      expect(leadOf('bomba', CALIBERS[i])).toBe(s.flight);
      if (!i) return;
      for (const key of ['flight', 'height', 'spread', 'tube'] as const) expect(s[key]).toBeGreaterThan(all[i - 1][key]);
    });
  });
  it('sus luces se apagan a media altura: ni arriba ni junto a los techos', () => {
    for (const { height, spread } of CALIBERS.map(shellOf)) {
      const p = { x: 0, y: height, z: 0 }, speed = 44 * Math.sqrt(6.5 * spread);
      for (const up of [-1, 0, 1]) for (const life of [4, 5.2]) {
        const v = { x: 0, y: up * speed, z: 0 }, t = life * 0.88;
        const high = positionAt(p, v, t, { drag: 1.6, gravity: 5.2 }).y, end = positionAt(p, v, t, { drag: 1.6, gravity: sink(p, v, life, 1.6) }).y;
        expect(end).toBeCloseTo((high + 8) / 2, 4);
        expect(positionAt(p, v, life, { drag: 1.6, gravity: sink(p, v, life, 1.6) }).y).toBeGreaterThan(8);
      }
    }
  });
  it('se recorren todas en los dos sentidos y lo que no existe vuelve a la de siempre', () => {
    let c = CALIBERS[0] as (typeof CALIBERS)[number];
    for (const want of [4, 5, 6, 7, 8, 10, 12, 3]) expect((c = turnCaliber(c))).toBe(want);
    expect(turnCaliber(3, -1)).toBe(12);
    for (const bad of [undefined, null, 9, '5', NaN]) expect(readCaliber(bad)).toBe(CLASSIC);
  });
});

describe('show con música', () => {
  it('enciende antes lo que tarda en lucir', () => {
    const c = new Conductor([{ id: 1, at: 5, lead: 0 }, { id: 2, at: 5, lead: 1.9 }, { id: 3, at: 0.5, lead: 3.1 }]);
    expect(c.start).toBeCloseTo(-3);
    expect(c.update(-2.7)).toEqual([]);
    expect(c.update(3.2)).toEqual([3, 2]);
    expect(c.done).toBe(false);
    expect(c.update(20)).toEqual([1]);
    expect(c.done).toBe(true);
  });
  /** Tambor a 120 por minuto, más fuerte cada cuatro, sobre un tono parejo. */
  const rate = 44100, song = new Float32Array(rate * 12);
  for (let i = 0; i < song.length; i++) {
    const t = i / rate, beat = Math.floor(t / 0.5), since = t - beat * 0.5;
    song[i] = 0.03 * Math.sin(2 * Math.PI * 440 * t) + (beat % 4 ? 0.3 : 0.9) * Math.exp(-since * 14) * Math.sin(2 * Math.PI * 70 * since);
  }
  const beats = findBeats(song, rate);
  it('encuentra los golpes en su lugar', () => {
    expect(beats.length).toBeGreaterThanOrEqual(21);
    expect(beats.length).toBeLessThanOrEqual(25);
    for (const b of beats) expect(Math.abs(b.t / 0.5 - Math.round(b.t / 0.5)) * 0.5).toBeLessThan(0.04);
  });
  it('el silencio no tiene golpes', () => { expect(findBeats(new Float32Array(rate * 3), rate)).toEqual([]); });
  it('acomoda uno por tramo y deja lo más grande para el final', () => {
    const items = [{ id: 1, type: 'barril' }, { id: 2, type: 'petardo' }, { id: 3, type: 'cohete' }, { id: 4, type: 'volcan' }] as const;
    const cues = arrange([...items], beats, 12);
    expect(cues.size).toBe(4);
    expect(Math.max(...cues.values())).toBe(cues.get(1));
    expect(new Set(cues.values()).size).toBe(4);
    for (const t of cues.values()) { expect(t).toBeGreaterThan(0); expect(t).toBeLessThan(12); }
    expect(arrange([], beats, 12).size).toBe(0);
    expect(arrange([...items], [], 30).size).toBe(4);
  });
});

describe('compartir un show', () => {
  const plan: Plan = {
    name: 'Año Nuevo', place: 'playa', hour: 'noche', weather: 'despejado', view: { x: 1.25, z: -3.5, yaw: 0.4, pitch: 0.1 }, song: 'mi canción.mp3'.replace('ó', 'o'),
    items: [
      { type: 'cohete', x: 1, z: 2, yaw: 0.5, cue: 3.25, cake: null }, { type: 'tuya2', x: -4.5, z: 0.1, yaw: 0, cue: null, cake: readCake(STARTERS[1], STARTERS[1]) },
      { type: 'tuya2', x: -5.5, z: 0.1, yaw: 0, cue: 0, cake: readCake(STARTERS[1], STARTERS[1]) },
    ],
    links: [[0, 1]],
  };
  it('llega igual del otro lado', async () => {
    const s = await encodePlan(plan);
    expect(s).toMatch(/^[\w-]+$/);
    expect(await decodePlan(s)).toEqual(plan);
  });
  it('las bombas llegan con sus pulgadas; las de un enlace viejo son de 8', () => {
    const raw = pack({ ...plan, items: [{ type: 'bomba', x: 0, z: 0, yaw: 0, cue: null, cake: null, caliber: 12 }] }) as any[];
    expect(unpack(raw)!.items[0].caliber).toBe(12);
    raw[6][0].length = 5;
    expect(unpack(raw)!.items[0].caliber).toBe(8);
  });
  it('un enlace de antes de los crackers se sigue leyendo, y solo los lleva en el final', () => {
    const raw = pack(plan) as any[];
    raw[0] = 1;
    for (const c of raw[8]) for (const s of c.slice(1)) s.length = 6;
    const old = unpack(raw)!;
    expect(old.items).toHaveLength(3);
    expect(old.items[1].cake).toEqual({ ...plan.items[1].cake!, stages: plan.items[1].cake!.stages.map((s, i) => ({ ...s, crackers: i === 2 ? 'todos' : 'no' })) });
  });
  it('un show lleno cabe en un enlace que se puede mandar', async () => {
    const r = seeded(4), full = { ...plan, items: Array.from({ length: 80 }, (_, i) => ({ ...plan.items[i % 3], x: Math.round(r() * 2000) / 100, z: Math.round(r() * 2000) / 100, cue: Math.round(r() * 18000) / 100 })) };
    expect((await encodePlan(full)).length).toBeLessThan(2500);
  });
  it('un enlace cortado, inventado o enorme no hace nada', async () => {
    const s = await encodePlan(plan);
    for (const bad of ['', 'hola', s.slice(0, 40), 'a'.repeat(30000), '<script>']) expect(await decodePlan(bad)).toBeNull();
    for (const bad of [null, [], [2], [1, 'x', 'calle', '', '', [], []], [1, 'x', 'calle', '', '', [], [['bengala', 0, 0, 0, 0], ['nada', 1]]]]) expect(unpack(bad)).toBeNull();
  });
  it('lo que no reconoce se descarta sin perder las mechas de lo demás', () => {
    const raw = pack({ ...plan, links: [[0, 2]] }) as any[];
    raw[6][1][0] = 'inventado';
    raw[6][0][1] = 1e12;
    const p = unpack(raw)!;
    expect(p.items.map((i) => i.type)).toEqual(['cohete', 'tuya2']);
    expect(p.items[0].x).toBe(500);
    expect(p.links).toEqual([[0, 1]]);
  });
  it('sin horarios enciende en fila, uno por cada grupo de mechas', () => {
    const loose = { ...plan, items: plan.items.map((i) => ({ ...i, cue: null })) };
    expect(autoCues(loose).items.map((i) => i.cue)).toEqual([2, null, 4.5]);
    expect(autoCues(plan)).toBe(plan);
  });
});
