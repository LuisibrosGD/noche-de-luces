import { Body } from '../core/body';
import { Flicker, type RGB } from '../engine/sparks';
import { bang } from './effects';
import type { Item } from './item';
import { BRIDGE, bridgeAt, cascadeX, CASCADE_TUBES, scorch } from './models';
import { any, C, mul, rnd, VIVID } from './palette';

/** Corre por el suelo sin rumbo, rebota en lo que encuentra y termina en tronido. */
export function buscapies(it: Item) {
  const { show } = it;
  const LIFE = rnd(4, 5.2);
  const g = it.group;
  const body = (it.body ??= new Body({ x: g.position.x, y: g.position.y + 0.04, z: g.position.z }, { x: 0, y: 0, z: 0 }, 0.035));
  let heading = Math.random() * Math.PI * 2;
  let turn = 0;
  const loop = show.audio.loop('whizz', body.p, 0.9, rnd(0.95, 1.15), 9);
  it.stopEffect = () => loop.stop();
  let debt = 0;
  it.effect = (t, dt) => {
    if (t > LIFE) return bang(it, 0.5);
    turn += (rnd(-1, 1) * 90 - turn * 3) * dt;
    heading += turn * dt;
    const speed = 8.5 * Math.min(1, t * 3 + 0.2);
    const k = 1 - Math.exp(-dt * 7);
    const dir = { x: Math.sin(heading), z: Math.cos(heading) };
    body.v = { x: body.v.x + (dir.x * speed - body.v.x) * k, y: body.v.y, z: body.v.z + (dir.z * speed - body.v.z) * k };
    if (Math.random() < 0.7 * dt) body.v.y = rnd(1.5, 3);
    const before = { ...body.v };
    body.step(dt, show.world);
    // Si una pared le cambió el rumbo, sigue hacia donde rebotó.
    if (before.x * body.v.x < -0.05 || before.z * body.v.z < -0.05) {
      heading = Math.atan2(body.v.x, body.v.z);
      turn = 0;
      show.audio.play('step', body.p, { gain: 0.5, rate: 2 });
    }
    g.position.set(body.p.x, body.p.y - 0.03, body.p.z);
    g.rotation.set(0, heading + Math.PI, t * 14);
    const tail = { x: body.p.x - dir.x * 0.1, y: body.p.y + 0.02, z: body.p.z - dir.z * 0.1 };
    loop.move(tail);
    debt += 420 * dt;
    for (; debt >= 1; debt--) {
      const back = Math.random() * dt;
      const s = rnd(2, 6);
      show.sparks.emit({
        p: { x: tail.x - body.v.x * back, y: tail.y, z: tail.z - body.v.z * back },
        v: { x: -dir.x * s + rnd(-1, 1), y: rnd(0.2, 2.2), z: -dir.z * s + rnd(-1, 1) }, birth: show.now, life: rnd(0.2, 0.75),
        color: mul(C.dorado, 2.4), color2: mul(C.brasa, 1.8), size: 0.018, drag: 1.6, trail: 0.05,
      });
    }
    show.flare(tail, mul(C.amarillo, 1.3), 0.13, 0.04);
    show.lights.glow({ x: tail.x, y: tail.y + 0.3, z: tail.z }, C.dorado, 9);
    if (Math.random() < 22 * dt) show.smoke.emit({ p: tail, v: { x: 0, y: 0.4, z: 0 }, birth: show.now, life: 2.6, size: 0.1, grow: 0.25, alpha: 0.2 });
  };
}

/** Gira en su sitio soltando un aro de chispas que cambia de color. */
export function trompo(it: Item) {
  const { show, group: g } = it;
  const LIFE = 8;
  const colors: RGB[] = [C.dorado, any(VIVID), any(VIVID), C.blanco];
  const home = g.position.clone();
  g.add(scorch(0.7));
  const mark = g.children[g.children.length - 1];
  // La marca se queda en el suelo mientras el disco gira.
  g.parent!.attach(mark);
  const loop = show.audio.loop('whizz', home, 0.55, 0.7, 7);
  it.stopEffect = () => { loop.stop(); g.parent?.updateMatrixWorld(); g.attach(mark); };
  let angle = 0;
  let debt = 0;
  it.effect = (t, dt) => {
    if (t > LIFE) {
      const p = it.world(0, 0.1, 0);
      show.flare(p, mul(C.blanco, 2), 0.5, 0.08);
      show.audio.play('crackle', p, { gain: 0.7, reach: 12 });
      for (let i = 0; i < 90; i++) {
        const a = Math.random() * 7, s = rnd(1, 5);
        show.sparks.emit({ p, v: { x: Math.cos(a) * s, y: rnd(2, 6), z: Math.sin(a) * s }, birth: show.now, life: rnd(0.6, 1.5), color: mul(C.blanco, 2.4), size: 0.035, drag: 1.4, flicker: Flicker.Strobe });
      }
      return it.spend();
    }
    const power = Math.min(1, 0.3 + t) * Math.min(1, (LIFE - t) * 1.5);
    loop.level(power);
    const step = 26 * power * dt;
    g.position.set(home.x + Math.sin(t * 1.9) * 0.14 * power, home.y + 0.015, home.z + Math.cos(t * 1.4) * 0.14 * power);
    g.rotation.y = angle;
    const color = colors[Math.min(3, Math.floor((t / LIFE) * 4))];
    debt += 620 * power * dt;
    for (; debt >= 1; debt--) {
      const a = -(angle + Math.random() * step) + (Math.floor(Math.random() * 3) / 3) * Math.PI * 2;
      const s = rnd(3.2, 5.8) * power;
      const c = Math.cos(a), n = Math.sin(a);
      show.sparks.emit({
        p: { x: g.position.x + c * 0.09, y: home.y + 0.06, z: g.position.z + n * 0.09 },
        v: { x: n * s + c * 1.2, y: rnd(0.3, 1.6), z: -c * s + n * 1.2 }, birth: show.now, life: rnd(0.35, 0.8),
        color: mul(color, 1.9), color2: mul(color, 1.3), size: 0.018, drag: 1.5, gravity: 7, trail: 0.07, segments: 2,
      });
    }
    angle += step;
    show.flare({ x: g.position.x, y: home.y + 0.08, z: g.position.z }, mul(color, 0.9), 0.3, 0.04);
    show.lights.glow({ x: home.x, y: home.y + 0.5, z: home.z }, color, 18 * power);
    if (Math.random() < 8 * dt) show.smoke.emit({ p: { x: home.x, y: home.y + 0.1, z: home.z }, v: { x: 0, y: 0.7, z: 0 }, birth: show.now, life: 3, size: 0.2, grow: 0.3, alpha: 0.14 });
  };
}

/** Cortina de chispas plateadas que cae de una cuerda y rebota en el suelo. */
export function cascada(it: Item) {
  const { show } = it;
  const LIFE = 24;
  const SPREAD = 1.6; // segundos que tarda el fuego en ir del centro a las puntas
  const mid = it.world(0, 2.7, 0);
  const loop = show.audio.loop('fountain', mid, 0.8, 0.75, 10);
  it.stopEffect = () => loop.stop();
  let debt = 0;
  it.effect = (t, dt) => {
    if (t > LIFE) return it.spend();
    const lit = Math.min(1, t / SPREAD);
    const power = Math.min(1, (LIFE - t) / 2.5);
    loop.level(lit * power);
    debt += 1250 * lit * power * dt;
    for (; debt >= 1; debt--) {
      const i = Math.floor(Math.random() * CASCADE_TUBES);
      const x = cascadeX(i);
      if (Math.abs(x) / 1.92 > lit) continue;
      const p = it.world(x + rnd(-0.03, 0.03), 2.82, 0);
      show.sparks.emit({
        p, v: { x: rnd(-0.55, 0.55), y: rnd(-1.6, 0.5), z: rnd(-0.55, 0.55) }, birth: show.now - Math.random() * dt, life: rnd(0.9, 1.7),
        color: mul(C.blanco, 0.8), color2: mul(C.dorado, 0.9), size: 0.018, drag: 1.3, gravity: 6.2, trail: 0.09, segments: 2, turn: 0.75,
      });
    }
    for (const x of [-1.4, 0, 1.4]) {
      if (Math.abs(x) / 1.92 > lit) continue;
      const p = it.world(x, 1.7, 0.2);
      show.lights.glow(p, [1, 0.86, 0.66], 14 * power * rnd(0.85, 1.1));
    }
    if (Math.random() < 12 * dt) {
      const p = it.world(rnd(-1.8, 1.8) * lit, 2.9, 0);
      show.smoke.emit({ p, v: { x: 0, y: 0.8, z: 0 }, birth: show.now, life: 5, size: 0.3, grow: 0.4, alpha: 0.13 });
    }
  };
}

/** Cascada de puente: treinta metros de chispas que caen desde nueve de altura. */
export function puente(it: Item) {
  const { show } = it, { half, tubes } = BRIDGE;
  const LIFE = 34, SPREAD = 3.2;
  const loops = [-0.5, 0.5].map((k) => show.audio.loop('fountain', it.world(k * half, 5, 0), 1.1, 0.62, 16));
  it.stopEffect = () => { for (const l of loops) l.stop(); };
  let debt = 0;
  it.effect = (t, dt) => {
    if (t > LIFE) return it.spend();
    // El fuego corre del centro a las puntas y se acaba en el mismo orden.
    const lit = Math.min(1, t / SPREAD), out = Math.max(0, (t - (LIFE - 5)) / 3.6), level = lit * (1 - Math.min(1, out));
    for (const l of loops) l.level(level);
    debt += 4300 * dt;
    for (; debt >= 1; debt--) {
      const i = Math.floor(Math.random() * tubes), far = Math.abs((2 * i) / (tubes - 1) - 1);
      if (far > lit || far < out - rnd(0, 0.2)) continue;
      const { x, y } = bridgeAt(i);
      show.sparks.emit({
        p: it.world(x + rnd(-0.22, 0.22), y - 0.28, rnd(-0.05, 0.05)), v: { x: rnd(-0.6, 0.6), y: rnd(-3, -0.4), z: rnd(-0.6, 0.6) }, birth: show.now - Math.random() * dt, life: rnd(1.2, 2.2),
        // Con que rebote una de cada tres basta: calcular el choque de todas costaría de más.
        color: mul(C.blanco, 0.62), color2: mul(C.dorado, 0.85), size: 0.042, drag: 0.7, gravity: 8, trail: 0.13, turn: 0.72, flicker: Flicker.Twinkle, solid: Math.random() < 0.35,
      });
    }
    for (const k of [-0.8, -0.4, 0, 0.4, 0.8]) {
      if (Math.abs(k) > lit || Math.abs(k) < out) continue;
      show.lights.glow(it.world(k * half, 4.2, 0), [1, 0.9, 0.74], 55 * rnd(0.88, 1.08));
    }
    if (level > 0 && Math.random() < 16 * dt) {
      const x = rnd(-half, half) * lit;
      show.smoke.emit({ p: it.world(x, 8.6, 0), v: { x: 0, y: 1.1, z: 0 }, birth: show.now, life: 6, size: 0.8, grow: 0.8, alpha: 0.12 });
    }
  };
}
