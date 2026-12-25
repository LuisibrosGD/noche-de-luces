import { expect, it } from 'vitest';
import { Jump } from '../src/core/jump';

function fly(dt: number) {
  const j = new Jump();
  j.start();
  let top = 0, t = 0, landings = 0;
  while (t < 3) {
    if (j.update(dt)) landings++;
    top = Math.max(top, j.height);
    t += dt;
    if (landings) break;
  }
  return { top, t, landings, end: j.height };
}

it('sube cerca de medio metro y vuelve al suelo una sola vez', () => {
  const f = fly(1 / 60);
  expect(f.top).toBeGreaterThan(0.45);
  expect(f.top).toBeLessThan(0.7);
  expect(f.t).toBeLessThan(0.9);
  expect(f.landings).toBe(1);
  expect(f.end).toBe(0);
});
it('salta casi igual en una computadora lenta', () => {
  expect(Math.abs(fly(1 / 20).top - fly(1 / 144).top)).toBeLessThan(0.05);
});
it('no se puede saltar otra vez en el aire', () => {
  const j = new Jump();
  expect(j.start()).toBe(true);
  j.update(0.1);
  expect(j.start()).toBe(false);
});
