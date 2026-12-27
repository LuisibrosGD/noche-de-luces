import * as THREE from 'three';
import type { Vec } from '../core/ballistics';
import type { RGB } from '../engine/sparks';
import type { LoopHandle } from '../engine/audio';
import { WIND } from '../engine/trajectory';
import type { Item } from './item';
import { C, mul, rnd } from './palette';
import type { Show } from './show';

interface Flyer {
  /** Dónde va a los `t` segundos de salir. */
  where: (t: number) => THREE.Vector3;
  life: number;
  loop?: LoopHandle;
  /** Lo que deja en este cuadro; `step` es lo que avanzó. */
  draw: (p: THREE.Vector3, step: THREE.Vector3, dt: number, t: number) => void;
  end: (p: THREE.Vector3) => void;
}

/** Lo que un artículo tiene volando: cada pieza sigue su camino hasta que se acaba o choca. */
export class Flock {
  private flying: (Flyer & { born: number; prev: THREE.Vector3 })[] = [];

  constructor(private it: Item) {
    it.stopEffect = () => {
      this.flying.forEach((f) => f.loop?.stop());
      this.flying = [];
    };
  }

  get busy() { return this.flying.length > 0; }

  add(f: Flyer) { this.flying.push({ ...f, born: this.it.show.now, prev: f.where(0) }); }

  update(dt: number) {
    const { show } = this.it;
    this.flying = this.flying.filter((f) => {
      const t = show.now - f.born, p = f.where(Math.min(t, f.life));
      const crash = t > 0.08 && show.world.hit(f.prev, p, true);
      if (crash || t >= f.life) {
        f.loop?.stop();
        f.end(crash ? f.prev : p);
        return false;
      }
      f.loop?.move(p.clone());
      f.draw(p, p.clone().sub(f.prev), dt, t);
      f.prev = p;
      return true;
    });
  }
}

/** Cuántas chispas tocan en este cuadro si salen `perSecond`. */
export const share = (perSecond: number, dt: number) => Math.floor(perSecond * dt + Math.random());

/** Fogonazo y humo de la boca de un tubo. Con `near` está en las manos: alumbra desde adelante y no ahúma, porque a un metro de los ojos el humo iluminado taparía todo. */
export function muzzle(show: Show, p: Vec, dir: Vec, color: RGB, near: boolean) {
  if (!near) {
    show.flare(p, mul(color, 3), 0.8, 0.08);
    show.lights.flash({ x: p.x, y: p.y + 0.4, z: p.z }, color, 90, 0.35, show.now);
    show.puffs(p, 3, { spread: 0.08, speed: 0.7, size: 0.18, grow: 0.4, alpha: 0.24, life: 3 });
    return;
  }
  const at = (d: number) => ({ x: p.x + dir.x * d, y: p.y + dir.y * d, z: p.z + dir.z * d });
  show.flare(at(0.06), mul(color, 2.2), 0.075, 0.05);
  show.lights.flash(at(1.8), color, 24, 0.22, show.now);
}

/** Un tiro que sube llorando: gime todo el camino y deja una cola blanca que gotea. Al llegar llama a `end`. Con menos `power` y `life` se queda cerca. */
export function weep(flock: Flock, show: Show, from: THREE.Vector3, dir: THREE.Vector3, gain: number, end: (p: Vec) => void, { power = 1, life = rnd(2.35, 2.6), near = false } = {}) {
  const phase = rnd(0, 7), wind = { ...WIND };
  muzzle(show, from, dir, C.plata, near);
  flock.add({
    life,
    // La toma dura 2.9 s: más rápido, se acabaría antes de reventar. Si el vuelo es corto, cabe un gemido más agudo.
    loop: show.audio.loop('wail', from, gain, rnd(0.96, 1.05) * (life < 1.8 ? 1.3 : 1), 42),
    where: (s) => {
      const sway = 0.5 * Math.min(1, s);
      return from.clone().addScaledVector(dir, (37 * s - 7 * s * s) * power)
        .add(new THREE.Vector3(Math.sin(s * 9 + phase) * sway + wind.x * s * s * 0.3, 0, Math.cos(s * 7 + phase) * sway + wind.z * s * s * 0.3));
    },
    draw: (p, step, d) => {
      for (let k = share(300, d); k > 0; k--) {
        const back = Math.random();
        show.sparks.emit({
          p: p.clone().addScaledVector(step, -back), v: { x: rnd(-0.5, 0.5), y: rnd(-1.8, 0.4), z: rnd(-0.5, 0.5) }, birth: show.now - back * d,
          life: rnd(0.6, 1.5), color: mul(C.plata, 2.8), color2: mul(C.azul, 1.1), size: 0.13, drag: 1.5, gravity: 2.2, turn: 0.7,
        });
      }
      // Las lágrimas: pocas, gordas y lentas.
      for (let k = share(13, d); k > 0; k--) {
        show.sparks.emit({ p, v: { x: rnd(-1.2, 1.2), y: rnd(0, 3), z: rnd(-1.2, 1.2) }, birth: show.now, life: rnd(1.8, 2.8), color: mul(C.plata, 3.2), color2: mul(C.turquesa, 1.6), size: 0.2, drag: 0.9, gravity: 4.5, trail: 0.22, segments: 3 });
      }
      show.flare(p, mul(C.plata, 3), 0.65, 0.035);
      show.lights.glow(p, C.plata, 60);
    },
    end,
  });
}
