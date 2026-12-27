import * as THREE from 'three';
import { positionAt, type Vec } from '../core/ballistics';
import { FAN, PAVO, pavoShow } from '../core/pavo';
import { Flicker, type RGB } from '../engine/sparks';
import { WIND } from '../engine/trajectory';
import { comet, spout } from './effects';
import { Flock, share, weep } from './flock';
import type { Item } from './item';
import { scorch } from './models';
import { any, C, mul, rnd, VIVID } from './palette';
import { mamarata } from './peru';
import type { Show } from './show';

/** Los colores de su cola, en el orden en que pasa de uno a otro. */
const TAIL: RGB[] = [C.verde, C.turquesa, C.azul, C.violeta, C.rosa, C.rojo, C.naranja, C.amarillo];
/** Segundos que dura cada color. */
const HUE = 1.3;

function tailColor(t: number): RGB {
  const i = Math.floor(t / HUE), k = Math.max(0, (t / HUE - i) * 4 - 3), a = TAIL[i % TAIL.length], b = TAIL[(i + 1) % TAIL.length];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

/** Granitos que salen con el chorro y revientan alrededor, a la altura de la cara. */
function grains(show: Show, p: Vec, dt: number) {
  const air = { drag: 0.7, gravity: 9.2, wind: { ...WIND } };
  for (let i = share(190, dt); i > 0; i--) {
    const a = Math.random() * 7, lean = rnd(0.05, 0.75), s = rnd(5.5, 11.5), late = rnd(0.35, 1.05);
    const v = { x: Math.cos(a) * Math.sin(lean) * s, y: Math.cos(lean) * s, z: Math.sin(a) * Math.sin(lean) * s }, o = positionAt(p, v, late, air), birth = show.now + late;
    show.sparks.emit({ p: o, v: { x: 0, y: 0, z: 0 }, birth, life: rnd(0.05, 0.1), color: mul(C.blanco, 5), size: 0.24, gravity: 0 });
    for (let k = 0; k < 6; k++) {
      show.sparks.emit({ p: o, v: { x: rnd(-6, 6), y: rnd(-6, 6), z: rnd(-6, 6) }, birth, life: rnd(0.15, 0.38), color: mul(C.dorado, 4), color2: mul(C.naranja, 2), size: 0.04, drag: 4, gravity: 4, trail: 0.06, segments: 1 });
    }
  }
}

/** Con qué fuerza sale el tiro que va al suelo: cae a unos diez metros. */
const SKIM = 15.5;

/** Estallido de torta en chiquito: `show.burst` está hecho para verse a cincuenta metros. En el suelo abre como media bola. */
function low(show: Show, p: Vec, color: RGB, second: RGB, kind: number, gain = 1.15, ground = false) {
  if (ground) p = { x: p.x, y: p.y + 0.35, z: p.z };
  const ring = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-0.6, 0.6), 0, rnd(-0.6, 0.6))), v = new THREE.Vector3();
  const N = 170;
  for (let i = 0; i < N; i++) {
    const a = i * 2.39996, edge = !ground && kind === 1 && i < 95, y = edge ? 0 : ground ? 1 - (i + 0.5) / N : 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), s = edge ? 20 : rnd(14.5, 17.5) * (i % 3 ? 1 : 0.5);
    v.set(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(s);
    if (edge) v.applyQuaternion(ring);
    const tone = i % 3 ? color : second;
    show.sparks.emit({
      p, v: { x: v.x, y: v.y, z: v.z }, birth: show.now, life: rnd(1, 1.6) * (kind === 2 ? 1.4 : 1), color: mul(tone, 2.8), color2: mul(kind === 2 ? C.dorado : second, 2.2), size: 0.11, drag: 2, gravity: 3.6,
      trail: kind === 2 ? 0.4 : 0.16, segments: kind === 2 ? 4 : 2, turn: 0.5, flicker: kind === 2 ? Flicker.Twinkle : Flicker.None,
    });
  }
  show.flare(p, mul(C.blanco, 2.6), 1.5, 0.09);
  show.lights.flash(p, color, 280, 0.5, show.now);
  show.puffs(p, ground ? 9 : 4, { spread: 0.6, speed: 0.9, size: 0.7, grow: 0.5, alpha: 0.13, life: 3.5 });
  show.audio.play('bang', p, { gain, rate: rnd(0.95, 1.08), reach: 34, echo: 0.6 });
  show.blast(p, 1.4);
}

/** Volcán que cambia de color, suelta crackers sin apagarse, tira tandas de torta y llorona al aire y al suelo, cinco de una y truena como la mamá rata. */
export function pavoreal(it: Item) {
  const { show } = it, p = it.world(0, 0.4, 0), { shots, salvo, boom } = pavoShow(Math.random);
  const flock = new Flock(it), hiss = show.audio.loop('fountain', p, 1, 0.95, 9), landed = it.stopEffect!;
  it.group.add(scorch(1));
  it.stopEffect = () => { hiss.stop(); landed(); };
  let i = 0, crunch = PAVO.dance, fanned = false;
  const shoot = () => {
    const { tilt, turn, weeps, high, ground } = shots[i], color = VIVID[(i * 3 + it.id) % VIVID.length], second = any(VIVID.filter((c) => c !== color)), kind = i % 3;
    const dir = new THREE.Vector3(Math.sin(tilt) * Math.cos(turn), Math.cos(tilt), Math.sin(tilt) * Math.sin(turn)).normalize().applyQuaternion(it.group.quaternion);
    const open = (q: Vec) => (high ? show.burst(q, any(['peonia', 'crisantemo', 'palmera'] as const), 0.55, color, second, { crackers: true }) : low(show, q, color, second, kind, ground ? 1.3 : 1.15, ground));
    show.audio.play('thump', p, { gain: 1, rate: high ? 1 : 1.3, reach: 20, echo: 0.4 });
    show.blast(p, 0.25);
    if (weeps) weep(flock, show, p, dir, 0.85, open, high ? {} : { power: 0.36, life: 1.45 });
    else comet(it, p, dir, high ? 49 : ground ? SKIM : rnd(20, 22), high ? 1.45 : ground ? 2 : rnd(0.66, 0.76), color, high ? 0.28 : 0.14, open);
  };
  // Los cinco salen y abren juntos: con uno solo que suene fuerte ya se oye el golpe, y así no satura.
  const volley = () => {
    fanned = true;
    show.audio.play('thump', p, { gain: 1.7, rate: 0.9, reach: 30, echo: 0.6 });
    show.flare(p, mul(C.blanco, 2.4), 1.2, 0.1);
    show.puffs(p, 8, { spread: 0.2, speed: 1.6, size: 0.35, grow: 0.5, alpha: 0.2, life: 3.5 });
    show.blast(p, 0.6);
    FAN.forEach(({ tilt, ground }, k) => {
      const color = VIVID[(k + it.id) % VIVID.length], dir = new THREE.Vector3(Math.sin(tilt), Math.cos(tilt), 0).applyQuaternion(it.group.quaternion);
      comet(it, p, dir, ground ? SKIM : 24, ground ? 2 : 0.8, color, 0.14, (q) => low(show, q, color, C.dorado, tilt ? 0 : 2, tilt ? 0.6 : 1.5, ground));
    });
  };
  it.effect = (t, dt) => {
    if (t >= boom) return mamarata(it);
    const cracking = t > PAVO.dance && t < PAVO.crackle, main = tailColor(t);
    // Justo antes de tronar se apaga de golpe: es el aviso.
    const power = Math.min(1, 0.25 + t / 1.8) * (t > boom - 0.6 ? 0.18 : 1);
    hiss.level(power);
    spout(show, p, { power, dt, color: main, mix: 0.85 });
    if (cracking) {
      grains(show, p, dt);
      if (t > crunch) {
        crunch = t + 0.32;
        show.audio.play('crackle', { x: p.x, y: p.y + 2, z: p.z }, { gain: 2.4, rate: rnd(0.85, 1.15), reach: 34, echo: 0.4 });
      }
    }
    while (i < shots.length && t >= shots[i].at) { shoot(); i++; }
    if (!fanned && t >= salvo) volley();
    flock.update(dt);
  };
}
