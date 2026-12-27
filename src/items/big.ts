import * as THREE from 'three';
import { RACK_SHELL, RACKS, rackShots, rackX } from '../core/battery';
import { gustOf } from '../core/crowdRules';
import { dolls, FLOAT, LAYERS, UNFOLD } from '../core/matrioska';
import { barrelShots } from '../core/schedule';
import { CLASSIC, shellOf } from '../core/shells';
import { comet } from './effects';
import type { Item } from './item';
import { bombModel, scorch } from './models';
import { WIND } from '../engine/trajectory';
import { Flicker, type RGB } from '../engine/sparks';
import { any, C, mul, rnd, VIVID } from './palette';
import type { BurstKind, Show } from './show';
import type { Vec } from '../core/ballistics';

/** Barril con cien cohetes que salen casi juntos. */
export function barril(it: Item) {
  const { show } = it;
  const shots = barrelShots(Math.random);
  const parts = ['varas', 'cabezas'].map((n) => it.group.getObjectByName(n) as THREE.InstancedMesh);
  it.group.add(scorch(1.4));
  let i = 0;
  it.effect = (t) => {
    while (i < shots.length && t >= shots[i].at) {
      const { tilt, turn } = shots[i++];
      for (const p of parts) p.count = shots.length - i;
      const a = Math.random() * 7, r = Math.sqrt(Math.random()) * 0.24;
      const from = it.world(Math.cos(a) * r, 1.15, Math.sin(a) * r);
      const dir = new THREE.Vector3(Math.sin(tilt) * Math.cos(turn), Math.cos(tilt), Math.sin(tilt) * Math.sin(turn));
      const color = VIVID[i % VIVID.length];
      // Con uno de cada dos basta para oír la avalancha sin saturar las bocinas.
      if (i % 2 || i > 95) show.audio.play('launch', from, { gain: 0.75, rate: rnd(1.1, 1.7), reach: 22, echo: 0.4 });
      if (i % 12 === 0) show.blast(from, 0.35);
      comet(it, from, dir, rnd(48, 66), rnd(1.35, 1.95), mul(C.dorado, 0.55), 0.1, (p) =>
        show.burst(p, any(['peonia', 'peonia', 'crisantemo', 'crepitante'] as const), rnd(0.18, 0.28), color));
    }
    if (i >= shots.length) it.spend();
  };
}

/** Lo que hace la bomba allá arriba. `k` es su tamaño respecto a la de 8 pulgadas. Las luces con que cierra se apagan a media altura. */
export const SHELLS: ((show: Show, p: Vec, k: number, crackers: boolean) => void)[] = [
  // Una sola flor que tapa el cielo.
  (show, p, k, crackers) => show.burst(p, any(['crisantemo', 'peonia', 'sauce'] as const), 6.5 * k, undefined, undefined, { crackers, weep: true }),
  // Corona: anillo de color sobre un sauce dorado.
  (show, p, k, crackers) => {
    show.burst(p, 'sauce', 5 * k, undefined, undefined, { crackers, weep: true });
    show.burst(p, 'anillo', 4.5 * k, undefined, undefined, { weep: true });
  },
  // Racimo: abre y luego estallan nueve alrededor; con crackers, una sí y una no.
  (show, p, k, crackers) => {
    show.burst(p, 'palmera', 4.5 * k);
    const kind: BurstKind = any(['peonia', 'crisantemo'] as const), turn = Math.random() * 7, wide = Math.sqrt(k);
    for (let i = 0; i < 9; i++) {
      const a = turn + (i / 9) * Math.PI * 2;
      const q = { x: p.x + Math.cos(a) * 52 * wide, y: p.y + rnd(-9, 6) * wide, z: p.z + Math.sin(a) * 52 * wide };
      show.timeline.at(show.now + 1.15 + i * 0.11, () => show.burst(q, kind, 0.7 * k, VIVID[i % VIVID.length], undefined, { crackers: crackers && i % 2 === 0, weep: true }));
    }
  },
  // Doble: cuando la primera se apaga, otra de distinto color abre adentro.
  (show, p, k, crackers) => {
    show.burst(p, 'peonia', 6 * k);
    show.timeline.at(show.now + 1.25, () => show.burst({ x: p.x, y: p.y - 7 * Math.sqrt(k), z: p.z }, 'crisantemo', 2.6 * k, undefined, undefined, { crackers, weep: true }));
  },
];
/** Qué parte de las bombas lleva crackers. */
const CRACKING = 0.75;

/** Bomba de feria: truena el mortero, sube de 60 a 170 metros según sus pulgadas y abre enorme. */
export function bomba(it: Item) {
  const { show } = it, { flight, speed, spread, tube } = shellOf(it.caliber ?? CLASSIC);
  const from = it.world(0, 0.86, 0);
  // Se inclina un poco hacia el frente, para que no abra justo sobre la cabeza.
  const dir = new THREE.Vector3(rnd(-0.03, 0.03), 1, -0.14).normalize().transformDirection(it.group.matrixWorld);
  show.audio.play('thump', from, { gain: 2.4 * Math.sqrt(tube), rate: 0.62 / Math.sqrt(tube), reach: 45, echo: 0.9 });
  show.flare(from, mul(C.naranja, 3), 1.1 * tube, 0.1);
  show.lights.flash({ x: from.x, y: from.y + 0.5, z: from.z }, C.naranja, 260 * tube, 0.3, show.now);
  show.puffs(from, 14, { spread: 0.12, speed: 1.6, size: 0.35 * tube, grow: 0.7 * tube, alpha: 0.3, life: 5 });
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * 7, s = rnd(0.2, 2.2);
    show.sparks.emit({ p: from, v: { x: Math.cos(a) * s, y: rnd(5, 17), z: Math.sin(a) * s }, birth: show.now, life: rnd(0.2, 0.7), color: mul(C.dorado, 4), color2: mul(C.brasa, 2), size: 0.03, drag: 3, trail: 0.05, segments: 2 });
  }
  show.blast(from, 0.9 * tube);
  show.gust(from, gustOf(it.spec.scare * it.size));
  const shell = any(SHELLS), crackers = Math.random() < CRACKING;
  comet(it, from, dir, speed, flight, C.dorado, 0.4 * tube, (p) => shell(show, p, spread, crackers));
  // El mortero se recarga mucho antes de que se apague lo que lanzó, y la repetición no debe cortarlo.
  it.shining = show.now + flight + 3.5;
  const recoil = it.group.getObjectByName('mortero')!;
  it.effect = (t) => {
    recoil.position.y = -0.05 * Math.exp(-t * 9) * Math.cos(t * 30);
    if (t < 1.8) return;
    recoil.position.y = 0;
    // El mortero sirve otra vez; el de los vecinos ya no, para que no se quede estorbando.
    if (it.owner === 'jugador') it.reload();
    else it.spend();
  };
}

/** La más chica de todas: unas chispas de su color que titilan y crackers. Son tantas que con más taparían a las otras. */
function tiny(show: Show, p: Vec, color: RGB) {
  const { now, sparks } = show;
  for (let i = 0; i < 13; i++) {
    const y = 1 - (2 * (i + 0.5)) / 13, s = Math.sqrt(1 - y * y), a = i * 2.39996, speed = rnd(14, 18);
    sparks.emit({ p, v: { x: Math.cos(a) * s * speed, y: y * speed, z: Math.sin(a) * s * speed }, birth: now, life: rnd(1.1, 1.8), color: mul(color, 2.6), color2: mul(C.dorado, 2), size: 0.42, drag: 1.7, gravity: 3, flicker: Flicker.Twinkle, solid: false });
  }
  for (let i = 0; i < 9; i++) {
    const birth = now + rnd(0.45, 1.5), q = { x: p.x + rnd(-6, 6), y: p.y + rnd(-7, 4), z: p.z + rnd(-6, 6) };
    sparks.emit({ p: q, v: { x: 0, y: 0, z: 0 }, birth, life: rnd(0.07, 0.14), color: mul(C.blanco, 4.5), size: 0.48, gravity: 0 });
    for (let j = 0; j < 2; j++) sparks.emit({ p: q, v: { x: rnd(-9, 9), y: rnd(-9, 9), z: rnd(-9, 9) }, birth, life: rnd(0.16, 0.36), color: mul(C.dorado, 3.4), color2: mul(C.naranja, 1.8), size: 0.2, drag: 4, gravity: 4, trail: 0.05, segments: 1, solid: false });
  }
  show.flare(p, mul(color, 1.6), 1.6, 0.12);
}

/** Bomba matrioska: abre, suelta siete más chicas, cada una suelta otras seis y cada una de esas, cuatro. */
export function matrioska(it: Item) {
  const { show } = it, { flight, speed } = shellOf(CLASSIC), from = it.world(0, 0.42, 0);
  // Más echada hacia el frente que la bomba: lo que abre es muy ancho y justo encima no se vería completo.
  const dir = new THREE.Vector3(rnd(-0.03, 0.03), 1, -0.36).normalize().transformDirection(it.group.matrixWorld);
  show.audio.play('thump', from, { gain: 2.4, rate: 0.6, reach: 45, echo: 0.9 });
  show.flare(from, mul(C.naranja, 3), 1.1, 0.1);
  show.lights.flash({ x: from.x, y: from.y + 0.5, z: from.z }, C.naranja, 260, 0.3, show.now);
  show.puffs(from, 14, { spread: 0.14, speed: 1.6, size: 0.35, grow: 0.7, alpha: 0.3, life: 5 });
  show.blast(from, 0.9);
  show.gust(from, gustOf(it.spec.scare));
  const hue = Math.floor(Math.random() * VIVID.length), colorOf = (family: number) => VIVID[(hue + family) % VIVID.length];
  comet(it, from, dir, speed, flight, C.dorado, 0.42, (p) => {
    show.burst(p, 'crisantemo', 2.4, C.dorado, C.plata);
    const start = show.now, air = { ...FLOAT, wind: { ...WIND } };
    let heard = 0;
    for (const d of dolls(Math.random, { ...p }, air.wind)) {
      const color = colorOf(d.family), last = d.layer === LAYERS.length - 1;
      show.timeline.at(start + d.at, () => show.sparks.emit({
        p: d.from, v: d.v, birth: show.now, life: d.life * 1.06, color: mul(color, 3.4), size: [1.15, 0.72, 0.4][d.layer], trail: 0.4, segments: last ? 2 : 5, turn: 2, solid: false, ...FLOAT,
      }));
      show.timeline.at(start + d.at + d.life, () => {
        if (!last) return show.burst(d.to, 'peonia', d.layer ? 0.32 : 1, color, color);
        tiny(show, d.to, color);
        // Con unas cuantas se oye el chisporroteo de todas.
        if (heard++ % 24 === 0) show.audio.play('crackle', d.to, { gain: 2.2, rate: rnd(0.95, 1.2), reach: 100, echo: 0.35 });
      });
    }
  });
  it.shining = show.now + flight + UNFOLD + 2.5;
  const lid = it.group.getObjectByName('tapa')!, shut = lid.position.y, UP = 5.6, down = (2 * UP) / 9.8;
  let landed = false;
  it.effect = (t) => {
    // La tapa salta, da una vuelta y cae en su lugar.
    const k = Math.min(1, t / down);
    lid.position.y = shut + (k < 1 ? UP * t - 4.9 * t * t : 0);
    lid.rotation.set(-Math.PI * 2 * k, 0, 0);
    if (k === 1 && !landed) {
      landed = true;
      show.audio.play('step', it.world(0, 0.4, 0), { gain: 0.9, rate: 1.3, echo: 0.1 });
    }
    if (t < 1.8) return;
    if (it.owner === 'jugador') it.reload();
    else it.spend();
  };
}

/** Fila de morteros con una sola mecha: barre el cielo en abanico o en ola y acaba con todos a la vez. */
export function bateria(it: Item) {
  const { show } = it, rack = RACKS[it.rack ?? 0], shots = rackShots(Math.random, rack), { speed, flight } = RACK_SHELL;
  it.group.add(scorch(1.2));
  const kinds: BurstKind[] = [any(['peonia', 'crisantemo'] as const), any(['anillo', 'peonia', 'palmera'] as const), any(['sauce', 'crisantemo'] as const)];
  const hue = Math.floor(Math.random() * VIVID.length);
  // Hasta que se apague la última, la repetición no debe cortar.
  it.shining = show.now + shots[shots.length - 1].at + flight + 3.5;
  let i = 0;
  it.effect = (t) => {
    while (i < shots.length && t >= shots[i].at) {
      const { tube, tilt, lift, finale, round, crackers } = shots[i++];
      const x = rackX(tube, rack.tubes), from = it.world(x + Math.sin(tilt) * 0.66, Math.cos(tilt) * 0.66, 0);
      // Un poco hacia el frente, para que no abra sobre la cabeza de quien lo encendió.
      const dir = new THREE.Vector3(Math.sin(tilt), Math.cos(tilt), -0.12).normalize().transformDirection(it.group.matrixWorld);
      // En el final salen juntos: con la mitad de los truenos se oye igual y no satura.
      if (!finale || tube % 2 === 0) show.audio.play('thump', from, { gain: 1.7, rate: rnd(0.8, 0.9), reach: 34, echo: 0.7 });
      show.blast(from, 0.45);
      show.flare(from, mul(C.naranja, 2.4), 0.5, 0.08);
      const color = VIVID[(hue + tube + round * 3) % VIVID.length];
      comet(it, from, dir, speed * lift, flight, finale ? C.dorado : color, 0.24, (p) => show.burst(p, kinds[round], finale ? 1.1 : 0.95, color, undefined, { crackers }));
    }
    if (i >= shots.length) it.spend();
  };
}

/** Mete una bomba por la boca del mortero. Si se enciende antes, ya se da por cargada. */
export function loadShell(it: Item) {
  const { show } = it;
  const ball = bombModel();
  it.group.add(ball);
  const born = show.now;
  it.arrive = () => {
    const t = show.now - born;
    const done = t > 0.95 || it.state !== 'idle';
    // Se sostiene un instante sobre la boca y luego cae.
    ball.position.set(0, 1.32 - Math.max(0, t - 0.45) ** 2 * 4.9, 0);
    if (!done) return;
    ball.removeFromParent();
    it.arrive = null;
    show.audio.play('step', it.world(0, 0.4, 0), { gain: 0.9, rate: 0.7, echo: 0.1 });
  };
}
