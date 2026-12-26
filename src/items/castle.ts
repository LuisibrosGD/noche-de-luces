import * as THREE from 'three';
import type { LoopHandle, SoundName } from '../engine/audio';
import { Flicker, type RGB } from '../engine/sparks';
import type { Item } from './item';
import { CROWN_Y, STAR, TALL, WHEELS } from './models';
import { any, C, mul, rnd, VIVID } from './palette';

type Span = readonly [number, number];
type Wheel = { name: string; x: number; y: number; r: number; dir: number };

/** Potencia de un acto en este instante: entra y sale poco a poco. */
const level = (t: number, [a, b]: Span) => Math.max(0, Math.min(1, (t - a) / 1.2, (b - t) / 1.2));

/** Lo que comparten los castillos: sonidos por acto, ruedas, figuras de luces y corona. */
function rig(it: Item) {
  const { show, group: g } = it;
  const loops = new Map<string, LoopHandle>();
  it.stopEffect = () => loops.forEach((l) => l.stop());
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(g.quaternion);
  const front = new THREE.Vector3(0, 0, 1).applyQuaternion(g.quaternion);

  const sound = (key: string, name: SoundName, on: number, p: THREE.Vector3, rate: number, gain = 0.65) => {
    let l = loops.get(key);
    if (on > 0) {
      if (!l) loops.set(key, (l = show.audio.loop(name, p, gain, rate, 11)));
      l.level(on);
    } else if (l) {
      l.stop();
      loops.delete(key);
    }
    return l;
  };

  /** Rueda parada, de cara al público. Se llama en cada cuadro, aunque esté apagada, para que frene sola. */
  const wheel = (w: Wheel) => {
    const node = g.getObjectByName(w.name)!;
    let angle = 0, spin = 0, debt = 0;
    return (on: number, color: RGB, dt: number, glow = 30) => {
      spin += (on * 11 - spin) * (1 - Math.exp(-dt * (on > spin / 11 ? 1.1 : 0.6)));
      const turn = spin * w.dir * dt;
      if (on > 0) {
        debt += 420 * on * dt;
        for (; debt >= 1; debt--) {
          const a = angle + turn * Math.random() + (Math.floor(Math.random() * 4) / 4) * Math.PI * 2;
          const c = Math.cos(a), s = Math.sin(a);
          const p = it.world(w.x + c * w.r * 0.95, w.y + s * w.r * 0.95, 0.36);
          // El chorro sale hacia atrás del giro: es lo que empuja la rueda.
          const jet = rnd(3.5, 6);
          const vx = (s * w.dir) * jet + c * 1.4, vy = (-c * w.dir) * jet + s * 1.4;
          show.sparks.emit({
            p, v: { x: side.x * vx + front.x * rnd(-0.4, 0.4), y: vy, z: side.z * vx + front.z * rnd(-0.4, 0.4) }, birth: show.now,
            life: rnd(0.4, 1.1), color: mul(color, 1.8), color2: mul(color, 1.2), size: 0.026, drag: 1.4, gravity: 7, trail: 0.08, segments: 2,
          });
        }
        show.lights.glow(it.world(w.x, w.y, 0.9), color, glow * on * rnd(0.85, 1.1));
      }
      angle += turn;
      node.rotation.z = angle;
    };
  };

  /** Figura de luces que se va dibujando mientras el fuego recorre su contorno. */
  const figure = (f: { y: number; z: number; points: [number, number][] }) => {
    let wait = 0;
    return (on: number, since: number, color: RGB, dt: number) => {
      if (on <= 0) return;
      wait += dt;
      if (wait > 0.05) {
        wait = 0;
        const drawn = Math.min(f.points.length, Math.floor((since / 1.6) * f.points.length));
        for (let i = 0; i < drawn; i++) {
          const [x, y] = f.points[i];
          const p = it.world(x, f.y + y, f.z + 0.03);
          show.sparks.emit({ p, v: { x: 0, y: 0, z: 0 }, birth: show.now, life: 0.13, color: mul(i % 6 === 0 ? C.blanco : color, 2.2 * on), size: 0.06, gravity: 0, solid: false });
          if (Math.random() < 0.06) show.sparks.emit({ p, v: { x: rnd(-0.4, 0.4), y: rnd(-0.5, 0.6), z: rnd(-0.4, 0.4) }, birth: show.now, life: rnd(0.5, 1.2), color: mul(C.dorado, 1.8), size: 0.018, drag: 1, gravity: 7 });
        }
      }
      show.lights.glow(it.world(0, f.y, 1.1), color, 42 * on * rnd(0.9, 1.05));
    };
  };

  /** La corona gira en la punta y sale volando en el segundo `fly`. */
  const crown = (base: number, [from, fly]: Span) => {
    const node = g.getObjectByName('corona')!;
    let angle = 0, debt = 0, whistled = false;
    return (t: number, dt: number) => {
      const spinning = level(t, [from, fly + 4]);
      if (spinning <= 0) return;
      const up = Math.max(0, t - fly);
      const y = base + up * 2.5 + 3.6 * up * up;
      angle += (6 + 16 * spinning) * dt;
      node.position.y = y;
      node.rotation.y = -angle;
      const at = it.world(0, y, 0);
      sound('corona', 'whizz', spinning, at, 0.8, 0.9)?.move(at);
      if (up > 0 && !whistled) {
        whistled = true;
        show.audio.play('whistle', at, { gain: 0.9, reach: 40, echo: 0.4 });
      }
      debt += 640 * spinning * dt;
      for (; debt >= 1; debt--) {
        const a = angle + (Math.floor(Math.random() * 6) / 6) * Math.PI * 2;
        const c = Math.cos(a), s = Math.sin(a), jet = rnd(2.5, 5);
        show.sparks.emit({
          p: { x: at.x + c * 0.42, y: at.y, z: at.z + s * 0.42 }, v: { x: s * jet + c, y: up > 0 ? rnd(-9, -4) : rnd(-1.5, 0.5), z: -c * jet + s },
          birth: show.now, life: rnd(0.4, 1), color: mul(C.blanco, 1.8), color2: mul(C.dorado, 1.6), size: up > 0 ? 0.05 : 0.026, drag: 1.3, trail: 0.08,
        });
      }
      show.lights.glow({ x: at.x, y: at.y - 0.6, z: at.z }, C.dorado, 46 * spinning);
    };
  };

  /** La corona revienta arriba; devuelve dónde. */
  const finale = (size: number) => {
    const node = g.getObjectByName('corona')!;
    const p = it.world(0, node.position.y, 0);
    node.visible = false;
    show.burst(p, 'sauce', size);
    for (let i = 0; i < 40; i++) {
      show.sparks.emit({ p, v: { x: rnd(-9, 9), y: rnd(-4, 9), z: rnd(-9, 9) }, birth: show.now, life: rnd(1, 2), color: mul(C.blanco, 3), size: 0.2, drag: 1, gravity: 5, flicker: Flicker.Strobe });
    }
    return p;
  };

  /** Aplausos al arrancar cada acto. */
  const applause = (acts: [number, number][]) => {
    let next = 0;
    return (t: number) => {
      if (next >= acts.length || t <= acts[next][0]) return;
      const y = acts[next++][1];
      show.onSky.forEach((f) => f(it.world(0, y, 0.4), 0.9));
    };
  };
  const haze = (on: number, y0: number, y1: number, dt: number) => {
    if (Math.random() >= 16 * dt * on) return;
    show.smoke.emit({ p: it.world(rnd(-1, 1), rnd(y0, y1), 0.3), v: { x: 0, y: 0.9, z: 0 }, birth: show.now, life: 6, size: 0.4, grow: 0.45, alpha: 0.15 });
  };
  return { sound, wheel, figure, crown, finale, applause, haze, side, front };
}

/** Momentos del castillo, en segundos: ruedas bajas, ruedas altas, estrella y corona. */
const ACTS = { low: [0, 13], high: [10, 23], star: [21, 36.5], crown: [33, 38], end: 41.2 } as const;

export function castillo(it: Item) {
  const { show } = it;
  const k = rig(it);
  const wheels = WHEELS.map((w) => ({ turn: k.wheel(w), color: any(VIVID) }));
  const starColor = any([C.rojo, C.verde, C.turquesa, C.rosa]);
  const star = k.figure(STAR), crown = k.crown(CROWN_Y, ACTS.crown), clap = k.applause([[3, 2.4], [13, 4], [23.5, STAR.y]]);
  it.effect = (t, dt) => {
    const low = level(t, ACTS.low), high = level(t, ACTS.high), lit = level(t, ACTS.star);
    k.sound('low', 'fountain', low, it.world(0, 2.35, 0.4), 0.8);
    k.sound('high', 'fountain', high, it.world(0, 4.05, 0.4), 0.95);
    k.sound('star', 'fountain', lit * 0.5, it.world(0, STAR.y, 0.4), 1.2);
    wheels.forEach((w, i) => w.turn(i < 2 ? low : high, t - (i < 2 ? ACTS.low : ACTS.high)[0] < 5 ? C.dorado : w.color, dt));
    clap(t);
    star(lit, t - ACTS.star[0], starColor, dt);
    if (t < ACTS.end) crown(t, dt);
    k.haze(Math.max(low, high, lit), 2, 5.5, dt);
    if (t >= ACTS.end) {
      const p = k.finale(0.9);
      show.timeline.at(show.now + 0.35, () => show.burst({ x: p.x - 9, y: p.y + 5, z: p.z }, 'peonia', 0.55));
      show.timeline.at(show.now + 0.6, () => show.burst({ x: p.x + 9, y: p.y + 4, z: p.z }, 'crisantemo', 0.55));
      it.spend();
    }
  };
}

/** El castillo andino arde cuerpo por cuerpo, de abajo hacia arriba: ruedas, girándula, ruedas, cascada, sol y corona. */
const TALL_ACTS = { low: [0, 12], hoop: [9, 21], high: [18, 30], rain: [27, 41], sun: [38, 55], crown: [51, 56.5], end: 60 } as const;

export function castillon(it: Item) {
  const { show, group: g } = it;
  const k = rig(it);
  const wheels = TALL.wheels.map((w) => ({ turn: k.wheel(w), color: any(VIVID) }));
  const sun = k.figure(TALL.sun), sunColor = any([C.dorado, C.rojo, C.amarillo]);
  const crown = k.crown(TALL.crown, TALL_ACTS.crown);
  const clap = k.applause([[2.5, 2.6], [11, TALL.hoop.y], [20, 7.4], [29, TALL.rain.y], [40, TALL.sun.y]]);
  const hoop = g.getObjectByName('girandula')!, hoopColor = any(VIVID), rainColor = any([C.plata, C.dorado, C.blanco]);
  let angle = 0, spin = 0, hoopDebt = 0, rainDebt = 0, shots = 0;

  it.effect = (t, dt) => {
    const low = level(t, TALL_ACTS.low), round = level(t, TALL_ACTS.hoop), high = level(t, TALL_ACTS.high), rain = level(t, TALL_ACTS.rain), lit = level(t, TALL_ACTS.sun);
    k.sound('low', 'fountain', low, it.world(0, 2.6, 0.4), 0.75);
    k.sound('hoop', 'whizz', round * 0.8, it.world(0, TALL.hoop.y, 0), 0.7);
    k.sound('high', 'fountain', high, it.world(0, 7.4, 0.4), 0.95);
    k.sound('rain', 'fountain', rain, it.world(0, TALL.rain.y, 0.4), 0.65, 0.8);
    k.sound('sun', 'fountain', lit * 0.5, it.world(0, TALL.sun.y, 0.4), 1.2);
    wheels.forEach((w, i) => w.turn(i < 2 ? low : high, t - (i < 2 ? TALL_ACTS.low : TALL_ACTS.high)[0] < 4 ? C.dorado : w.color, dt, 40));
    clap(t);

    // Girándula: gira acostada y avienta el fuego hacia todos lados.
    spin += (round * 9 - spin) * (1 - Math.exp(-dt * 1.2));
    const turn = spin * dt;
    if (round > 0) {
      hoopDebt += 620 * round * dt;
      for (; hoopDebt >= 1; hoopDebt--) {
        const a = angle + turn * Math.random() + (Math.floor(Math.random() * 6) / 6) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), jet = rnd(3, 5.5);
        const color = t - TALL_ACTS.hoop[0] < 4 ? C.dorado : hoopColor;
        const p = it.world(c * TALL.hoop.r, TALL.hoop.y, s * TALL.hoop.r);
        const vx = c * 2.2 + s * jet, vz = s * 2.2 - c * jet;
        show.sparks.emit({
          p, v: { x: k.side.x * vx + k.front.x * vz, y: rnd(0.4, 2.4), z: k.side.z * vx + k.front.z * vz }, birth: show.now,
          life: rnd(0.6, 1.5), color: mul(color, 1.8), color2: mul(C.dorado, 1.3), size: 0.028, drag: 1.2, gravity: 6, trail: 0.09, segments: 2,
        });
      }
      show.lights.glow(it.world(0, TALL.hoop.y - 0.6, 1.2), hoopColor, 44 * round * rnd(0.85, 1.1));
    }
    angle += turn;
    hoop.rotation.y = -angle;

    // Cascada que baja casi hasta el suelo.
    if (rain > 0) {
      rainDebt += 760 * rain * dt;
      for (; rainDebt >= 1; rainDebt--) {
        const p = it.world(rnd(-1, 1) * TALL.rain.w, TALL.rain.y - 0.08, 0.3);
        show.sparks.emit({
          p, v: { x: rnd(-0.35, 0.35), y: rnd(-1.4, 0), z: rnd(-0.35, 0.35) }, birth: show.now, life: rnd(1.3, 2.5),
          color: mul(rainColor, 2), color2: mul(C.dorado, 1.1), size: 0.026, drag: 1.5, gravity: 7.5, trail: 0.12, segments: 2,
        });
      }
      show.lights.glow(it.world(0, TALL.rain.y - 1.6, 1.2), rainColor, 52 * rain * rnd(0.85, 1.1));
    }

    sun(lit, t - TALL_ACTS.sun[0], sunColor, dt);
    if (t < TALL_ACTS.end) crown(t, dt);
    k.haze(Math.max(low, round, high, rain, lit), 2, 12, dt);

    // Entre un cuerpo y otro suben bombas desde los costados.
    if (shots < 4 && t > [12, 21, 32, 44][shots]) {
      const s = shots++ % 2 ? 1 : -1, from = it.world(s * 0.9, 0.6, -0.6), T = 1.7, top = rnd(30, 36);
      show.audio.play('launch', from, { gain: 0.9, reach: 26, echo: 0.4 });
      show.sparks.emit({ p: from, v: { x: s * 2, y: top / T + 4.9 * T, z: 0 }, birth: show.now, life: T, color: mul(C.dorado, 2.4), size: 0.1, drag: 0.01, trail: 0.3, segments: 4, solid: false });
      show.timeline.at(show.now + T, () => show.burst({ x: from.x + s * 2 * T, y: from.y + top, z: from.z }, any(['peonia', 'crisantemo', 'sauce'] as const), 0.7));
    }

    if (t >= TALL_ACTS.end) {
      const p = k.finale(1.25);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        show.timeline.at(show.now + 0.4 + i * 0.22, () => show.burst({ x: p.x + Math.cos(a) * 15, y: p.y + 5 + rnd(-3, 4), z: p.z + Math.sin(a) * 9 }, any(['peonia', 'crisantemo'] as const), 0.6));
      }
      it.spend();
    }
  };
}
