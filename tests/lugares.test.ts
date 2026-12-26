import { describe, expect, it } from 'vitest';
import { GROUPS } from '../src/core/catalog';
import { outside } from '../src/core/ground';
import { Obstacles } from '../src/core/obstacles';
import { below, CAROLS, chord, parse, piece, PROGRAM, REST, turn } from '../src/core/villancicos';

describe('la banda del pueblo', () => {
  it.each(PROGRAM)('%s: cada compás suma lo justo y hay un acorde para cada uno', (name) => {
    const { meter, parts } = CAROLS[name];
    for (const [, tune, chords] of parts) {
      const all = parse(tune);
      let step = 0;
      for (const { steps } of all) {
        // Ninguna nota cruza la raya del compás.
        expect(Math.floor((step + steps - 1) / (meter * 4))).toBe(Math.floor(step / (meter * 4)));
        step += steps;
      }
      expect(step).toBe(chords.split(' ').length * meter * 4);
      // Si alguna letra no se entendiera, al rearmar la frase faltaría algo.
      expect(tune.replace(/[a-gA-Gz]#?'?\d+/g, '').trim()).toBe('');
    }
  });
  it.each(PROGRAM)('%s: toca en orden, sin pasarse del final y al alcance de las trompetas', (name) => {
    const { seconds, notes } = piece(name);
    expect(notes[0].at).toBe(0);
    for (let i = 1; i < notes.length; i++) expect(notes[i].at).toBeGreaterThanOrEqual(notes[i - 1].at);
    for (const n of notes) expect(n.at + n.long).toBeLessThanOrEqual(seconds);
    expect(seconds).toBeGreaterThan(30);
    expect(seconds).toBeLessThan(60);
    for (const n of notes.filter((x) => x.voice === 'trompeta')) {
      expect(n.midi).toBeGreaterThanOrEqual(60);
      expect(n.midi).toBeLessThanOrEqual(82);
    }
  });
  it('la segunda voz va por debajo y dentro del acorde', () => {
    expect(chord('G').tones).toEqual([7, 11, 2]);
    expect(chord('Em').tones).toEqual([4, 7, 11]);
    expect(chord('C', -5).tones).toEqual([7, 11, 2]);
    expect(below(76, chord('C').tones)).toBe(72);
    expect(below(74, chord('G').tones)).toBe(71);
  });
  it('lee las notas con octava, sostenido y silencio', () => {
    expect(parse("a4 F#2 C'1 z8")).toEqual([{ midi: 69, steps: 4 }, { midi: 78, steps: 2 }, { midi: 84, steps: 1 }, { midi: null, steps: 8 }]);
  });
  it('los alterna, descansa entre uno y otro y vuelve a empezar', () => {
    expect(turn(-1).beat).toBeNull();
    expect(turn(0)).toMatchObject({ round: 0, carol: PROGRAM[0], next: PROGRAM[1], beat: 0 });
    const long = piece(PROGRAM[0]).seconds;
    expect(turn(long + REST / 2)).toMatchObject({ round: 0, beat: null });
    expect(turn(long + REST)).toMatchObject({ round: 1, carol: PROGRAM[1], beat: 0 });
    const all = PROGRAM.reduce((s, n) => s + piece(n).seconds + REST, 0);
    expect(turn(all + 0.01)).toMatchObject({ round: PROGRAM.length, carol: PROGRAM[0] });
    expect(turn(0, 3).carol).toBe(PROGRAM[3]);
  });
});

describe('la bahía', () => {
  const zones = [{ x0: -3, x1: 3, z0: -10, z1: 8 }, { x0: -9, x1: 9, z0: -20, z1: -10 }, { x0: 9, x1: 12, z0: -16, z1: -14 }];
  const has = (r: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
  it('todo lo que no es muelle queda cerrado y el muelle queda libre', () => {
    const water = outside(zones, 50);
    for (let x = -49.5; x < 50; x += 1) for (let z = -49.5; z < 50; z += 1) {
      expect(water.some((r) => has(r, x, z))).toBe(!zones.some((r) => has(r, x, z)));
    }
  });
  it('no hay pared entre el muelle y su plataforma', () => {
    for (const r of outside(zones, 50)) expect(r.x0 < 0 && r.x1 > 0 && r.z0 <= -10 && r.z1 >= -10).toBe(false);
  });
  it('lo que cae pasa de largo el muelle y llega al agua, más abajo', () => {
    const o = new Obstacles();
    o.deck = { x0: 0, x1: 0, z0: 0, z1: 0 };
    o.waterline = -0.75;
    o.box({ x0: -9, x1: 9, z0: -20, z1: -10, y0: -0.35, y1: 0 });
    o.box({ x0: -50, x1: 50, z0: -50, z1: 8, y0: -30, y1: -0.75 });
    const fall = (x: number) => 5 - 10 * o.hit({ x, y: 5, z: -15 }, { x, y: -5, z: -15 })!.f;
    expect(fall(0)).toBeCloseTo(0);
    expect(fall(20)).toBeCloseTo(-0.75);
  });
});

it('ninguna categoría pasa de nueve, que son las teclas que hay', () => {
  for (const g of Object.values(GROUPS)) expect(g.length).toBeLessThanOrEqual(9);
});
