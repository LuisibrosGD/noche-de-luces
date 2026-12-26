import * as THREE from 'three';
import type { LoopHandle } from '../engine/audio';
import { Flicker, type RGB } from '../engine/sparks';
import type { Item } from './item';
import { CROWN_Y, STAR, WHEELS } from './models';
import { any, C, mul, rnd, VIVID } from './palette';

/** Momentos del castillo, en segundos: ruedas bajas, ruedas altas, estrella y corona. */
const ACTS = { low: [0, 13], high: [10, 23], star: [21, 36.5], crown: [33, 38], fly: 38, end: 41.2 } as const;

export function castillo(it: Item) {
  const { show, group: g } = it;
  const wheels = WHEELS.map((w) => ({ ...w, node: g.getObjectByName(w.name)!, color: any(VIVID), angle: 0, spin: 0, debt: 0 }));
  const crown = g.getObjectByName('corona')!;
  const starColor = any([C.rojo, C.verde, C.turquesa, C.rosa]);
  const loops: Partial<Record<'low' | 'high' | 'star' | 'crown', LoopHandle>> = {};
  it.stopEffect = () => Object.values(loops).forEach((l) => l.stop());
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(g.quaternion);
  const front = new THREE.Vector3(0, 0, 1).applyQuaternion(g.quaternion);

  /** Potencia de un acto en este instante: entra y sale poco a poco. */
  const level = (t: number, [a, b]: readonly [number, number]) => Math.max(0, Math.min(1, (t - a) / 1.2, (b - t) / 1.2));
  const sound = (key: keyof typeof loops, on: number, p: THREE.Vector3, rate: number) => {
    if (on > 0) (loops[key] ??= show.audio.loop(key === 'crown' ? 'whizz' : 'fountain', p, key === 'crown' ? 0.9 : 0.65, rate, 11)).level(on);
    else if (loops[key]) {
      loops[key].stop();
      delete loops[key];
    }
  };

  let lances = 0;
  let crownDebt = 0;
  let crownAngle = 0;
  let whistled = false;
  let applause = 0;
  it.effect = (t, dt) => {
    const low = level(t, ACTS.low), high = level(t, ACTS.high), star = level(t, ACTS.star);
    sound('low', low, it.world(0, 2.35, 0.4), 0.8);
    sound('high', high, it.world(0, 4.05, 0.4), 0.95);
    sound('star', star * 0.5, it.world(0, STAR.y, 0.4), 1.2);

    wheels.forEach((w, i) => {
      const on = i < 2 ? low : high;
      w.spin += (on * 11 - w.spin) * (1 - Math.exp(-dt * (on > w.spin / 11 ? 1.1 : 0.6)));
      const turn = w.spin * w.dir * dt;
      if (on > 0) {
        const act = i < 2 ? ACTS.low : ACTS.high;
        const color: RGB = t - act[0] < 5 ? C.dorado : w.color;
        w.debt += 420 * on * dt;
        for (; w.debt >= 1; w.debt--) {
          const a = w.angle + turn * Math.random() + (Math.floor(Math.random() * 4) / 4) * Math.PI * 2;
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
        show.lights.glow(it.world(w.x, w.y, 0.9), color, 30 * on * rnd(0.85, 1.1));
      }
      w.angle += turn;
      w.node.rotation.z = w.angle;
    });

    // Cada acto nuevo arranca aplausos.
    if (applause < 3 && t > [3, 13, 23.5][applause]) {
      show.onSky.forEach((f) => f(it.world(0, [2.4, 4, STAR.y][applause], 0.4), 0.9));
      applause++;
    }

    if (star > 0) {
      lances += dt;
      if (lances > 0.05) {
        lances = 0;
        // La estrella se va dibujando mientras el fuego recorre su contorno.
        const drawn = Math.min(60, Math.floor(((t - ACTS.star[0]) / 1.6) * 60));
        for (let i = 0; i < drawn; i++) {
          const [x, y] = STAR.points[i];
          const p = it.world(x, STAR.y + y, STAR.z + 0.03);
          show.sparks.emit({ p, v: { x: 0, y: 0, z: 0 }, birth: show.now, life: 0.13, color: mul(i % 6 === 0 ? C.blanco : starColor, 2.2 * star), size: 0.06, gravity: 0, solid: false });
          if (Math.random() < 0.06) show.sparks.emit({ p, v: { x: rnd(-0.4, 0.4), y: rnd(-0.5, 0.6), z: rnd(-0.4, 0.4) }, birth: show.now, life: rnd(0.5, 1.2), color: mul(C.dorado, 1.8), size: 0.018, drag: 1, gravity: 7 });
        }
      }
      show.lights.glow(it.world(0, STAR.y, 1.1), starColor, 42 * star * rnd(0.9, 1.05));
    }

    const spinning = level(t, [ACTS.crown[0], ACTS.fly + 4]);
    if (spinning > 0 && t < ACTS.end) {
      const fly = Math.max(0, t - ACTS.fly);
      const y = CROWN_Y + fly * 2.5 + 3.6 * fly * fly;
      crownAngle += (6 + 16 * spinning) * dt;
      crown.position.y = y;
      crown.rotation.y = -crownAngle;
      const at = it.world(0, y, 0);
      sound('crown', spinning, at, 0.8);
      loops.crown?.move(at);
      if (fly > 0 && !whistled) {
        whistled = true;
        show.audio.play('whistle', at, { gain: 0.9, reach: 40, echo: 0.4 });
      }
      crownDebt += 640 * spinning * dt;
      for (; crownDebt >= 1; crownDebt--) {
        const a = crownAngle + (Math.floor(Math.random() * 6) / 6) * Math.PI * 2;
        const c = Math.cos(a), s = Math.sin(a), jet = rnd(2.5, 5);
        show.sparks.emit({
          p: { x: at.x + c * 0.42, y: at.y, z: at.z + s * 0.42 }, v: { x: s * jet + c, y: fly > 0 ? rnd(-9, -4) : rnd(-1.5, 0.5), z: -c * jet + s },
          birth: show.now, life: rnd(0.4, 1), color: mul(C.blanco, 1.8), color2: mul(C.dorado, 1.6), size: fly > 0 ? 0.05 : 0.026, drag: 1.3, trail: 0.08,
        });
      }
      show.lights.glow({ x: at.x, y: at.y - 0.6, z: at.z }, C.dorado, 46 * spinning);
    }

    if (Math.random() < 16 * dt * Math.max(low, high, star)) {
      const p = it.world(rnd(-1, 1), rnd(2, 5.5), 0.3);
      show.smoke.emit({ p, v: { x: 0, y: 0.9, z: 0 }, birth: show.now, life: 6, size: 0.4, grow: 0.45, alpha: 0.15 });
    }

    if (t >= ACTS.end) {
      const p = it.world(0, crown.position.y, 0);
      crown.visible = false;
      show.burst(p, 'sauce', 0.9);
      show.timeline.at(show.now + 0.35, () => show.burst({ x: p.x - 9, y: p.y + 5, z: p.z }, 'peonia', 0.55));
      show.timeline.at(show.now + 0.6, () => show.burst({ x: p.x + 9, y: p.y + 4, z: p.z }, 'crisantemo', 0.55));
      for (let i = 0; i < 40; i++) {
        show.sparks.emit({ p, v: { x: rnd(-9, 9), y: rnd(-4, 9), z: rnd(-9, 9) }, birth: show.now, life: rnd(1, 2), color: mul(C.blanco, 3), size: 0.2, drag: 1, gravity: 5, flicker: Flicker.Strobe });
      }
      it.spend();
    }
  };
}
