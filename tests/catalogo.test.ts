import { describe, expect, it } from 'vitest';
import { GROUP_IDS, groupOf, GROUPS, Picker, TYPES } from '../src/core/catalog';

describe('barra por categorías', () => {
  it('no repite artículos y cada categoría cabe en las teclas del 1 al 9', () => {
    expect(new Set(TYPES).size).toBe(TYPES.length);
    for (const g of GROUP_IDS) expect(GROUPS[g].length).toBeLessThanOrEqual(9);
  });
  it('la rueda recorre todos y regresa al primero', () => {
    const p = new Picker(TYPES[0]);
    const seen = TYPES.map(() => { const t = p.selected; p.step(1); return t; });
    expect(seen).toEqual([...TYPES]);
    expect(p.selected).toBe(TYPES[0]);
    expect(p.step(-1)).toBe(TYPES[TYPES.length - 1]);
  });
  it('cada categoría recuerda lo último que se eligió en ella', () => {
    const p = new Picker('candela');
    p.turn(1);
    expect(p.group).toBe('mano');
    p.turn(-1);
    expect(p.selected).toBe('candela');
    for (let i = 0; i < GROUP_IDS.length; i++) p.turn(1);
    expect(p.selected).toBe('candela');
  });
  it('los números eligen dentro de la categoría abierta', () => {
    const p = new Picker('cohete');
    expect(p.number(2)).toBe(GROUPS.aire[1]);
    expect(p.number(9)).toBe(GROUPS.aire[1]);
    expect(groupOf(p.selected)).toBe('aire');
  });
});
