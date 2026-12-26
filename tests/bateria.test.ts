import { describe, expect, it } from 'vitest';
import { positionAt } from '../src/core/ballistics';
import { RACK_SHELL, RACKS, rackShots, rackX, readRack, turnRack } from '../src/core/battery';
import { pack, unpack } from '../src/core/plan';
import { bounces } from '../src/core/hearing';
import { seeded } from '../src/core/random';

describe('batería de morteros', () => {
  it('cada tubo tira lo mismo, en orden, y el final sale junto con crackers en todos', () => {
    for (const rack of RACKS) for (let seed = 0; seed < 20; seed++) {
      const shots = rackShots(seeded(seed), rack), last = shots.filter((s) => s.finale);
      expect(shots).toHaveLength(rack.tubes * 3);
      for (let t = 0; t < rack.tubes; t++) expect(shots.filter((s) => s.tube === t)).toHaveLength(3);
      for (let i = 1; i < shots.length; i++) expect(shots[i].at).toBeGreaterThanOrEqual(shots[i - 1].at - 0.02);
      expect(last).toHaveLength(rack.tubes);
      expect(last[last.length - 1].at - last[0].at).toBeLessThan(0.2);
      expect(last.every((s) => s.crackers)).toBe(true);
      const some = shots.filter((s) => !s.finale && s.crackers).length;
      expect(some).toBeGreaterThan(0);
      expect(some).toBeLessThan(rack.tubes);
    }
  });
  it('los tubos se abren hacia afuera y el abanico más que la ola', () => {
    const wide = (i: number) => Math.max(...rackShots(seeded(1), RACKS[i]).map((s) => Math.abs(s.tilt)));
    expect(wide(0)).toBeGreaterThan(wide(1));
    for (const s of rackShots(seeded(2), RACKS[0])) expect(Math.sign(s.tilt)).toBe(Math.sign(rackX(s.tube, 10)));
  });
  it('ninguna bomba abre cuando ya viene de bajada', () => {
    for (const rack of RACKS) for (const { lift, tilt } of rackShots(seeded(3), rack)) {
      const v = { x: 0, y: RACK_SHELL.speed * lift * Math.cos(tilt), z: 0 }, at = (t: number) => positionAt({ x: 0, y: 0, z: 0 }, v, t, { drag: 0.55, gravity: 9.8 }).y;
      expect(at(RACK_SHELL.flight)).toBeGreaterThan(at(RACK_SHELL.flight - 0.05));
      expect(at(RACK_SHELL.flight)).toBeGreaterThan(40);
    }
  });
  it('se recorren todas y viajan en el enlace', () => {
    let i = 0;
    for (const want of [1, 2, 3, 0]) expect((i = turnRack(i))).toBe(want);
    expect(turnRack(0, -1)).toBe(3);
    for (const bad of [undefined, null, 9, -1, 1.5, '1', NaN]) expect(readRack(bad)).toBe(0);
    const raw = pack({
      name: 'x', place: 'calle', hour: 'noche', weather: 'despejado', view: { x: 0, z: 0, yaw: 0, pitch: 0 }, links: [], song: '',
      items: [{ type: 'bateria', x: 0, z: 0, yaw: 0, cue: null, cake: null, rack: 3 }, { type: 'puente', x: 0, z: 5, yaw: 0, cue: null, cake: null }],
    });
    expect(unpack(raw)!.items.map((n) => n.rack)).toEqual([3, undefined]);
  });
});

describe('ecos entre las torres', () => {
  const o = { x: 0, y: 0, z: 0 }, near = { x: 5, y: 0, z: 0 }, mid = { x: 60, y: 0, z: 0 }, far = { x: 0, y: 0, z: -150 };
  it('llegan primero los de las torres cercanas y solo los que se distinguen del directo', () => {
    expect(bounces({ x: 0, y: 80, z: 0 }, o, [far, near, mid]).map((e) => e.at)).toEqual([mid, far]);
    expect(bounces({ x: 0, y: 80, z: 0 }, o, [far, near, mid], 1)).toHaveLength(1);
    expect(bounces(o, o, [mid])[0].path).toBe(120);
    expect(bounces(o, o, [])).toEqual([]);
  });
});
