import { describe, expect, it } from 'vitest';
import { exposureFor, lensFov, lift, NORMAL, sway, tapeClock, tiles, turnZoom, ZOOMS } from '../src/core/phone';

const rad = Math.PI / 180;

describe('celular', () => {
  it('el acercamiento avanza de uno en uno y se detiene en los extremos', () => {
    expect(ZOOMS).toContain(NORMAL);
    let z = NORMAL;
    for (let i = 0; i < 20; i++) z = turnZoom(z, 1);
    expect(z).toBe(ZOOMS[ZOOMS.length - 1]);
    for (let i = 0; i < 20; i++) z = turnZoom(z, -1);
    expect(z).toBe(ZOOMS[0]);
    expect(turnZoom(ZOOMS[0], 1)).toBe(ZOOMS[1]);
  });
  it('acostado ve a lo ancho lo mismo que de pie a lo alto', () => {
    for (const z of ZOOMS) {
      const tall = Math.tan((lensFov(z, false) * rad) / 2), flat = Math.tan((lensFov(z, true) * rad) / 2) * (16 / 9);
      expect(flat).toBeCloseTo(tall, 6);
    }
  });
  it('al doble de acercamiento las cosas se ven del doble', () => {
    const size = (z: number) => 1 / Math.tan((lensFov(z, false) * rad) / 2);
    expect(size(2) / size(1)).toBeCloseTo(2, 6);
    expect(size(0.5) / size(1)).toBeCloseTo(0.5, 6);
  });
  it('apunta más arriba que la vista, pero nunca se pasa del cenit', () => {
    expect(lift(0.3)).toBeGreaterThan(0.12);
    for (let p = -1.52; p <= 1.52; p += 0.02) {
      expect(lift(p)).toBeGreaterThanOrEqual(0);
      expect(p + lift(p)).toBeLessThan(Math.PI / 2);
    }
  });
  it('el pulso apenas mueve la imagen, también de cerca', () => {
    for (const z of ZOOMS) for (let t = 0; t < 60; t += 0.05) {
      const { yaw, pitch, roll } = sway(t, z), view = lensFov(z, false) * rad;
      expect(Math.max(Math.abs(yaw), Math.abs(pitch), Math.abs(roll)) / view).toBeLessThan(0.05);
    }
  });
  it('mientras más luz, menos se abre el sensor, sin llegar a apagarse', () => {
    for (let g = 0; g < 40; g += 0.5) {
      expect(exposureFor(g + 0.5)).toBeLessThanOrEqual(exposureFor(g));
      expect(exposureFor(g)).toBeGreaterThan(0.3);
    }
  });
  it('el reloj cuenta minutos y segundos', () => {
    expect([0, 7.9, 60, 599.9].map(tapeClock)).toEqual(['00:00', '00:07', '01:00', '09:59']);
  });
  it('los pedazos cubren el video completo sin encimarse y caben en la ventana', () => {
    for (const [w, h, mw, mh] of [[720, 1280, 1920, 950], [1080, 1920, 1366.5, 641.2], [1920, 1080, 1280, 720], [720, 1280, 720, 1280]]) {
      const seen = new Uint8Array(w * h);
      for (const t of tiles(w, h, mw, mh)) {
        expect(t.w <= mw && t.h <= mh).toBe(true);
        for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.w; x++) seen[y * w + x]++;
      }
      expect(seen.every((n) => n === 1)).toBe(true);
    }
    expect(tiles(720, 1280, 1920, 950)).toHaveLength(2);
  });
});
