import * as THREE from 'three';
import { aimAt, type Vec } from '../core/ballistics';
import { BAZUCA_PARTS, BAZUCA_SHELL, bazucaShots, type HandShot, VARITA_TUBES, varitaShots, VARITAS, type VaritaSize } from '../core/varita';
import { WIND } from '../engine/trajectory';
import { SHELLS } from './big';
import { comet, pop } from './effects';
import { Flock, share, weep } from './flock';
import type { Item } from './item';
import { MUZZLE, varitaTube } from './models';
import { any, C, mul, rnd, VIVID } from './palette';
import type { BurstKind } from './show';

/** De dónde sale el tiro y con qué dirección y fuerza, para que a los `flight` segundos esté a `far` metros justo donde mira el jugador. */
function aimed(it: Item, { side, up }: HandShot, far: number, flight: number, tube = { x: 0, z: 0 }) {
  const { eye, gaze, world } = it.show, q = it.group.quaternion;
  let from = it.world(tube.x, MUZZLE, tube.z);
  // Con la punta metida en una pared, el tiro saldría del otro lado.
  if (world.hit(eye, from)) from = eye.clone().setY(eye.y - 0.12);
  const to = gaze.clone().addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(q), side).addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(q), up)
    .normalize().multiplyScalar(far).add(eye);
  const v = aimAt(from, to, flight, { drag: 0.55, gravity: 9.8, wind: WIND }), speed = Math.hypot(v.x, v.y, v.z);
  return { from, speed, dir: new THREE.Vector3(v.x, v.y, v.z).divideScalar(speed) };
}

/** Humito y chispas que escupe la boca entre tiro y tiro. Son pocas: arden a un metro de los ojos. */
function smolder(it: Item, dt: number, strength: number) {
  const { show } = it, tip = it.world(0, MUZZLE, 0), out = new THREE.Vector3(0, 1, 0).applyQuaternion(it.group.quaternion);
  for (let k = share(55 * strength, dt); k > 0; k--) {
    const s = rnd(1, 3.4);
    show.sparks.emit({
      p: tip, v: { x: out.x * s + rnd(-0.6, 0.6), y: out.y * s + rnd(-0.4, 0.8), z: out.z * s + rnd(-0.6, 0.6) }, birth: show.now, life: rnd(0.15, 0.45),
      color: mul(C.dorado, 3), color2: mul(C.brasa, 2), size: 0.007, drag: 2.5, trail: 0.03,
    });
  }
  show.lights.glow({ x: tip.x + out.x, y: tip.y + out.y + 0.2, z: tip.z + out.z }, C.dorado, 2.4 * strength * rnd(0.7, 1.2));
}

/** Tamaño de sus estallidos: con más tiros, más chicos. */
const BLOOM: Record<VaritaSize, number> = { 10: 0.46, 25: 0.38, 50: 0.3, 100: 0.26 };
const KINDS: BurstKind[] = ['peonia', 'peonia', 'crisantemo', 'palmera'];

/** Varita que se sostiene y dispara misiles hacia donde se mira. */
export function varita(it: Item) {
  const { show } = it, size = it.wand ?? VARITAS[0], shots = varitaShots(size, Math.random), flock = new Flock(it), tubes = VARITA_TUBES[size];
  const hue = Math.floor(Math.random() * VIVID.length), FLIGHT = 1.2;
  let i = 0;
  const shoot = (s: HandShot, n: number) => {
    const { from, dir, speed } = aimed(it, s, 36, FLIGHT, varitaTube(n % tubes, tubes)), color = VIVID[(hue + n * 3) % VIVID.length];
    it.kick = s.finale ? 0.7 : 0.9;
    show.audio.play('shot', from, { gain: 0.75, rate: rnd(1.05, 1.2), reach: 18, echo: 0.35 });
    const open = (p: Vec, crashed = false) => {
      // Contra una pared solo chispea: a unos pasos, un estallido completo taparía toda la vista.
      if (crashed || (tubes > 1 && !s.crackers && !s.weeps && n % 2)) return pop(show, p, color, crashed ? 24 : 44);
      show.burst(p, any(KINDS), BLOOM[size] * (s.weeps ? 1.25 : 1), color, undefined, { crackers: s.crackers });
    };
    if (s.weeps) weep(flock, show, from, dir, 0.7, open, { power: 0.78, life: rnd(1.8, 2), near: true });
    else comet(it, from, dir, speed, FLIGHT, color, 0.17, open, true);
  };
  it.effect = (t, dt) => {
    while (!it.quitting && i < shots.length && t >= shots[i].at) shoot(shots[i], i++);
    flock.update(dt);
    const over = it.quitting || i >= shots.length;
    it.note = over || t > 6 ? '' : `Apunta con la vista · ${size} tiros`;
    if (!over) smolder(it, dt, 1);
    else if (!flock.busy) it.spend();
  };
}

/** Bazuca al hombro: ráfagas de bombas de tres pulgadas, en cuatro partes. */
export function bazuca(it: Item) {
  const { show } = it, shots = bazucaShots(Math.random), flock = new Flock(it), { flight, spread } = BAZUCA_SHELL;
  const drum = it.group.getObjectByName('tambor')!, hue = Math.floor(Math.random() * VIVID.length);
  let i = 0, began = 0;
  const shoot = (s: (typeof shots)[number], n: number) => {
    const { from, dir, speed } = aimed(it, s, 62, flight), color = VIVID[(hue + n * 3) % VIVID.length];
    it.kick = 1.6;
    show.audio.play('thump', from, { gain: s.finale ? 1.5 : 1.9, rate: rnd(0.84, 0.94), reach: 34, echo: 0.75 });
    show.jolt(from, 0.8, s.finale ? 0.3 : 0.38);
    if (s.weeps) return weep(flock, show, from, dir, 0.8, (p) => show.burst(p, 'peonia', 0.85, color), { near: true });
    comet(it, from, dir, speed, flight, C.dorado, 0.24, (p, crashed) => {
      if (crashed) return show.burst(p, 'peonia', 0.3, color);
      if (!s.finale) return any([SHELLS[0], SHELLS[1], SHELLS[3]])(show, p, spread * 0.8, s.crackers);
      show.burst(p, n % 2 ? 'crisantemo' : 'peonia', 1.15, color, undefined, { weep: true });
      // Más chicos que el estallido: son diez a la vez y con su tamaño completo no cabrían todas las chispas.
      show.crackers(p, 0.7, 2.2, true);
    }, true);
  };
  it.effect = (t, dt) => {
    while (!it.quitting && i < shots.length && t >= shots[i].at) {
      if (i && shots[i].part !== shots[i - 1].part) began = t;
      shoot(shots[i], i++);
    }
    // Lo que sigue en el aire cuando ya soltó la última; la repetición no debe cortarlo.
    it.shining = show.now + flight + 3.5;
    drum.rotation.y += (i * (Math.PI / 3) - drum.rotation.y) * (1 - Math.exp(-dt * 22));
    flock.update(dt);
    const over = it.quitting || i >= shots.length, part = shots[Math.max(0, i - 1)].part;
    it.note = over || t - began > 3.5 ? '' : `Parte ${part + 1} de ${BAZUCA_PARTS.length}: ${BAZUCA_PARTS[part]}`;
    if (!over) smolder(it, dt, 1.4);
    else if (!flock.busy) it.spend();
  };
}
