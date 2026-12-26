import { describe, expect, it } from 'vitest';
import { ENDLESS, RECORDED, takesOf, trimmed } from '../src/engine/takes';
import credits from '../docs/sonidos.md?raw';
import cuts from '../tools/sonidos.py?raw';

describe('grabaciones', () => {
  it('cada sonido tiene sus tomas y ningún archivo queda sin usar', () => {
    for (const name of RECORDED) expect(takesOf(name).length, name).toBeGreaterThan(0);
    const used = RECORDED.reduce((n, name) => n + takesOf(name).length, 0);
    expect(used).toBe(Object.keys(import.meta.glob('../src/sounds/*')).length);
  });
  it('viajan dentro del código, para que el juego abra sin internet', () => {
    for (const name of RECORDED) for (const url of takesOf(name)) expect(url.startsWith('data:audio/mpeg;base64,')).toBe(true);
  });
  it('lo que truena seguido tiene varias tomas', () => {
    for (const name of RECORDED) if (!ENDLESS.has(name)) expect(takesOf(name).length, name).toBeGreaterThanOrEqual(3);
  });
  it('todo original que se recorta tiene anotados su autor y su licencia', () => {
    const used = new Set([...cuts.matchAll(/\('(\d{6}|[a-z]+_\d\d)', [\d.]+,/g)].map((m) => m[1]));
    expect(used.size).toBeGreaterThan(20);
    for (const id of used) {
      const [kind, n] = id.split('_');
      expect(n ? new RegExp(`${kind}_[\\d, ]*${n}`).test(credits) : credits.includes(`/s/${id}/`), id).toBe(true);
    }
  });
  it('a un bucle se le quita solo el silencio de las orillas', () => {
    expect(trimmed(new Float32Array([0, 0, 0.5, 0, -0.5, 0]))).toEqual([2, 5]);
    expect(trimmed(new Float32Array([0.5, 0.5]))).toEqual([0, 2]);
  });
});
