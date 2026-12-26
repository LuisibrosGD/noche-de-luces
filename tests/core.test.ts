import { describe, expect, it } from 'vitest';
import { positionAt } from '../src/core/ballistics';
import { FuseNetwork } from '../src/core/fuseNetwork';
import { cakeShots, candleShots } from '../src/core/schedule';
import { blastEffect, soundDelay } from '../src/core/hearing';
import { Timeline } from '../src/core/timeline';
import { seeded } from '../src/core/random';

describe('trayectorias', () => {
  const o = { x: 0, y: 0, z: 0 };
  it('sin aire se comporta como caída libre', () => {
    const p = positionAt(o, { x: 10, y: 20, z: 0 }, 1, { drag: 0, gravity: 9.8 });
    expect(p.x).toBeCloseTo(10, 1);
    // El modelo siempre conserva un mínimo de aire, así que se admite 10 cm de diferencia.
    expect(Math.abs(p.y - (20 - 4.9))).toBeLessThan(0.1);
  });
  it('el aire frena la chispa hasta un alcance límite', () => {
    const p = positionAt(o, { x: 40, y: 0, z: 0 }, 60, { drag: 2, gravity: 0 });
    expect(p.x).toBeCloseTo(20, 3);
  });
  it('el viento arrastra', () => {
    const p = positionAt(o, o, 10, { drag: 5, gravity: 0, wind: { x: 1, y: 0, z: 0 } });
    expect(p.x).toBeGreaterThan(9);
  });
});

describe('mechas unidas', () => {
  const run = (net: FuseNetwork, until: number) => {
    const fired: [number, number][] = [];
    for (let t = 0; t <= until; t += 0.01) for (const id of net.update(t)) fired.push([id, t]);
    return fired;
  };
  it('el fuego llega al siguiente según la distancia', () => {
    const net = new FuseNetwork(0.5);
    net.link(1, 2, 2);
    net.link(2, 3, 1);
    net.ignite(1, 0);
    const fired = run(net, 10);
    expect(fired.map((f) => f[0])).toEqual([2, 3]);
    expect(fired[0][1]).toBeCloseTo(4, 1);
    expect(fired[1][1]).toBeCloseTo(6, 1);
  });
  it('si se prende por los dos lados, se consume al encontrarse sin repetir', () => {
    const net = new FuseNetwork(1);
    net.link(1, 2, 4);
    net.ignite(1, 0);
    net.ignite(2, 0);
    expect(run(net, 10)).toEqual([]);
    expect(net.links.length).toBe(0);
  });
  it('un ciclo prende cada artículo una sola vez', () => {
    const net = new FuseNetwork(1);
    net.link(1, 2, 1); net.link(2, 3, 1); net.link(3, 1, 1);
    net.ignite(1, 0);
    expect(run(net, 10).map((f) => f[0]).sort()).toEqual([2, 3]);
  });
  it('no une dos veces lo mismo ni un artículo consigo', () => {
    const net = new FuseNetwork(1);
    expect(net.link(1, 2, 1)).not.toBeNull();
    expect(net.link(2, 1, 1)).toBeNull();
    expect(net.link(1, 1, 1)).toBeNull();
  });
  it('retirar un artículo corta sus mechas', () => {
    const net = new FuseNetwork(1);
    net.link(1, 2, 1); net.link(2, 3, 1);
    net.ignite(1, 0);
    net.remove(2);
    expect(run(net, 5)).toEqual([]);
  });
  it('lo que se recarga no apaga la mecha que ya encendió, ni se vuelve a prender con ella', () => {
    const net = new FuseNetwork(1);
    net.link(1, 2, 8); net.link(2, 3, 1);
    net.ignite(1, 0);
    net.update(3);
    net.rearm(1);
    expect(net.burning).toBe(true);
    expect(run(net, 12).map((f) => f[0])).toEqual([2, 3]);
    expect(net.burning).toBe(false);
  });
  it('lo que se retira solo deja pasar el fuego por donde estaba', () => {
    const net = new FuseNetwork(1);
    net.link(1, 2, 1); net.link(2, 3, 1);
    net.retire(2);
    net.ignite(1, 0);
    expect(run(net, 5).map((f) => f[0])).toEqual([2, 3]);
  });
  it('una mecha apagada entre dos que ya no están se recoge', () => {
    const net = new FuseNetwork(1);
    net.link(1, 2, 1); net.link(2, 3, 1);
    net.retire(1); net.retire(2);
    expect(net.links).toHaveLength(1);
  });
});

describe('orden de disparos', () => {
  it('la candela tira 8 bolas con pausa entre ellas', () => {
    const s = candleShots(seeded(1));
    expect(s.length).toBe(8);
    for (let i = 1; i < s.length; i++) expect(s[i].at - s[i - 1].at).toBeGreaterThan(1);
  });
  it('la torta tira 25 en orden y cierra con ráfaga', () => {
    const s = cakeShots(seeded(1));
    expect(s.length).toBe(25);
    for (let i = 1; i < s.length; i++) expect(s[i].at).toBeGreaterThan(s[i - 1].at);
    expect(s[24].at - s[20].at).toBeLessThan(s[4].at - s[0].at);
  });
});

describe('oído', () => {
  it('el trueno a 343 m tarda un segundo', () => {
    expect(soundDelay(343)).toBeCloseTo(1);
  });
  it('de cerca aturde y de lejos no', () => {
    expect(blastEffect(1, 1).ringing).toBeGreaterThan(0.5);
    expect(blastEffect(12, 1).ringing).toBe(0);
    expect(blastEffect(1, 1).shake).toBeGreaterThan(blastEffect(8, 1).shake);
    expect(blastEffect(0, 5).shake).toBeLessThanOrEqual(1);
  });
});

describe('línea de tiempo', () => {
  it('ejecuta en orden aunque un paso programe otro', () => {
    const tl = new Timeline();
    const log: string[] = [];
    tl.at(2, () => log.push('b'));
    tl.at(1, () => { log.push('a'); tl.at(1.5, () => log.push('a2')); });
    tl.update(3);
    expect(log).toEqual(['a', 'a2', 'b']);
  });
  it('clear cancela lo pendiente', () => {
    const tl = new Timeline();
    let n = 0;
    tl.at(1, () => n++);
    tl.clear();
    tl.update(5);
    expect(n).toBe(0);
  });
});
