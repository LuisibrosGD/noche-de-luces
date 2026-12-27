import * as THREE from 'three';
import { gustOf } from '../core/crowdRules';
import { positionAt, type Vec } from '../core/ballistics';
import { cakeSchedule, type CakeShot, STARTERS } from '../core/cake';
import { tortaShots, USUAL } from '../core/torta';
import { candleShots } from '../core/schedule';
import { Flicker, type RGB } from '../engine/sparks';
import { WIND } from '../engine/trajectory';
import { Flock, muzzle, weep } from './flock';
import type { Item } from './item';
import { cakeTube, scorch, shreds } from './models';
import { any, C, mul, rnd, VIVID } from './palette';
import { randomKind, type Show } from './show';

/** Tronido en `p`: destello, chispas, humo, sonido y sacudida. `power` 1 es un petardo; `tone` mayor que 1 suena más seco. */
export function thunder(show: Show, p: Vec, power: number, tone = 1) {
  const q = Math.sqrt(power);
  show.flare(p, mul(C.blanco, 4.5), 1 * q, 0.08);
  show.flare(p, mul(C.naranja, 1), 2.6 * q, 0.15);
  show.lights.flash(p, [1, 0.78, 0.5], 420 * power, 0.2, show.now);
  for (let i = 0; i < 130 * q; i++) {
    const a = Math.random() * 7;
    const e = Math.random() * 1.5;
    const s = rnd(4, 17) * q;
    show.sparks.emit({
      p, v: { x: Math.cos(a) * Math.cos(e) * s, y: Math.sin(e) * s, z: Math.sin(a) * Math.cos(e) * s }, birth: show.now,
      life: rnd(0.15, 0.6), color: mul(C.dorado, 4.5), color2: mul(C.brasa, 2), size: 0.03, drag: 4, trail: 0.05, segments: 2,
    });
  }
  show.puffs(p, Math.round(16 * q), { spread: 0.25 * q, speed: 1.5 * q, size: 0.35 * q, grow: 0.4, alpha: 0.34, life: 4.5 });
  show.audio.play('bang', p, { gain: 1.7 * q, rate: tone / Math.sqrt(q), reach: 26 * q, echo: 0.75 / tone });
  if (power > 1.5) show.audio.play('boom', p, { gain: 0.8, rate: 1.3, reach: 40, echo: 0.6 });
  show.blast(p, power);
}

/** El artículo entero truena y deja sus restos. */
export function bang(it: Item, power: number, tone = 1) {
  const { show } = it;
  const q = Math.sqrt(power);
  const p = it.world(0, 0, 0);
  p.y += 0.12;
  if (it.type === 'paloma' && it.body && !it.dropped && p.y > show.place.height(p.x, p.z) + 1.2) show.record('aire', 1, it);
  thunder(show, p, power, tone);
  it.group.clear();
  it.group.rotation.set(0, Math.random() * 7, 0);
  // Los restos solo quedan si estalló en el suelo, no en el aire ni en la mano.
  const floor = show.place.height(p.x, p.z);
  if (Math.abs(it.group.position.y - floor) < 0.3 && !show.world.water?.(p.x, p.z)) {
    it.group.position.y = floor;
    it.group.add(shreds(), scorch(1.1 * q));
  }
  it.spend();
}

export function volcan(it: Item) {
  const { show } = it;
  const LIFE = 17;
  const p = it.world(0, 0.32, 0);
  const main = any(VIVID);
  it.group.add(scorch(0.9));
  const hiss = show.audio.loop('fountain', p, 0.95, 0.9, 9);
  it.stopEffect = () => hiss.stop();
  it.effect = (t, dt) => {
    if (t > LIFE) return it.spend();
    // Arranca tímido, se mantiene y da un último chorro antes de morir.
    const power = Math.min(1, 0.25 + t / 2.2) * (t > LIFE - 3.4 ? 1.3 : 1) * Math.min(1, (LIFE - t) / 0.9);
    hiss.level(power);
    spout(show, p, { power, dt, color: main, mix: t > LIFE * 0.42 ? 0.45 : 0, crackle: t > LIFE - 6 ? 0.3 : 0 });
    if (t > LIFE - 6 && Math.random() < 1.6 * dt) show.audio.play('crackle', p, { gain: 0.35, reach: 14, echo: 0.2 });
  };
}

/** El chorro de un volcán en este cuadro. `mix` es qué parte sale de `color` y no dorada; `crackle`, qué parte parpadea. */
export function spout(show: Show, p: Vec, { power, dt, color, mix, crackle = 0 }: { power: number; dt: number; color: RGB; mix: number; crackle?: number }) {
  for (let i = Math.floor(520 * power * dt + Math.random()); i > 0; i--) {
    const a = Math.random() * 7;
    const spread = Math.abs(rnd(-1, 1) * rnd(0, 1)) * 0.3;
    const s = rnd(5.2, 9.8) * (0.45 + 0.6 * power);
    const colored = Math.random() < mix, blink = Math.random() < crackle;
    show.sparks.emit({
      p, v: { x: Math.cos(a) * Math.sin(spread) * s, y: Math.cos(spread) * s, z: Math.sin(a) * Math.sin(spread) * s },
      birth: show.now - Math.random() * dt, life: rnd(0.7, 1.6), color: colored ? mul(color, 1.5) : mul(C.dorado, 1.35),
      color2: colored ? mul(color, 1.3) : mul(C.brasa, 1.5), size: blink ? 0.036 : 0.02, drag: 0.7, gravity: 9.2,
      trail: 0.075, segments: 2, flicker: blink ? Flicker.Strobe : Flicker.None, turn: 0.6,
    });
  }
  const light: RGB = mix ? [(color[0] + 1) / 2, (color[1] + 0.6) / 2, (color[2] + 0.2) / 2] : C.dorado;
  show.lights.glow({ x: p.x, y: p.y + 1.5 * power, z: p.z }, mix > 0.5 ? color : light, 62 * power * rnd(0.78, 1.1));
  show.flare({ x: p.x, y: p.y + 0.08, z: p.z }, mul(C.dorado, 0.9 * power), 0.32 * rnd(0.8, 1.1), 0.04);
  if (Math.random() < 14 * dt) {
    show.smoke.emit({ p: { x: p.x, y: p.y + rnd(0.3, 2.4) * power, z: p.z }, v: { x: rnd(-0.3, 0.3), y: 1.3, z: rnd(-0.3, 0.3) }, birth: show.now, life: 5, size: 0.35, grow: 0.42, alpha: 0.15 });
  }
}

export function cohete(it: Item) {
  const kind = randomKind();
  launch(it, (p) => { it.show.burst(p, kind); it.spend(); }, (p) => { it.show.burst(p, kind, 0.35); it.spend(); });
}

/** Vuelo de un cohete con su vara: al llegar arriba llama a `open` y, si se estrella antes, a `crashed`. */
export function launch(it: Item, open: (p: Vec) => void, crashed: (p: Vec) => void) {
  const { show } = it;
  const rocket = it.group.getObjectByName('cohete')!;
  const base = it.world(0, 0, 0);
  const dir = new THREE.Vector3(rnd(-0.09, 0.09), 1, rnd(-0.09, 0.09)).normalize();
  const T = rnd(1.75, 2.05);
  // Sale de la calle con su propia orientación, por eso deja de pertenecer a la botella.
  it.group.parent!.attach(rocket);
  show.audio.play('launch', base, { gain: 1, reach: 22, echo: 0.4 });
  show.gust(base, gustOf(it.spec.scare));
  const whistle = show.audio.loop('whistle', base, 0.5, 2 / T, 40);
  const tail = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  show.puffs(it.world(0, 0.4, 0), 8, { spread: 0.15, speed: 0.9, size: 0.2, grow: 0.4, alpha: 0.26, life: 3 });
  it.stopEffect = () => { whistle.stop(); rocket.removeFromParent(); };
  let debt = 0;
  let prev = base.clone().setY(base.y + 0.8);
  it.effect = (t, dt) => {
    const s = 7 * t + 19.5 * t * t;
    const wob = 0.5 * Math.min(1, t);
    rocket.position.copy(base).addScaledVector(dir, s);
    rocket.position.x += Math.sin(t * 13) * wob * 0.5;
    rocket.position.z += Math.cos(t * 11) * wob * 0.5;
    // El viento lo va ladeando.
    rocket.position.x += WIND.x * t * t * 0.4;
    rocket.position.z += WIND.z * t * t * 0.4;
    rocket.quaternion.setFromUnitVectors(up, dir);
    tail.copy(rocket.position).addScaledVector(dir, 0.5);
    whistle.move(tail.clone());
    const crash = t > 0.05 ? show.world.hit(prev, tail, true) : null;
    if (crash) {
      // Da contra una casa, un árbol o un cable: estalla ahí mismo.
      show.record('choque', 1, it);
      it.stopEffect?.();
      it.stopEffect = null;
      return crashed(prev.clone().lerp(tail, crash.f).addScaledVector(new THREE.Vector3(crash.n.x, crash.n.y, crash.n.z), 0.4));
    }
    prev = tail.clone();
    if (t >= T) {
      it.stopEffect?.();
      it.stopEffect = null;
      return open(tail);
    }
    const speed = 7 + 39 * t;
    debt += 460 * dt;
    for (; debt >= 1; debt--) {
      const back = Math.random() * dt;
      show.sparks.emit({
        p: { x: tail.x - dir.x * speed * back, y: tail.y - dir.y * speed * back, z: tail.z - dir.z * speed * back },
        v: { x: rnd(-1.3, 1.3), y: speed * 0.18 - rnd(3, 9), z: rnd(-1.3, 1.3) }, birth: show.now - back, life: rnd(0.3, 0.95),
        color: mul(C.dorado, 4), color2: mul(C.brasa, 2.4), size: 0.075, drag: 1.8, trail: 0.05,
      });
    }
    show.flare(tail, mul(C.amarillo, 2.4), 0.55, 0.035);
    show.lights.glow(tail, C.dorado, 75);
    if (Math.random() < 34 * dt) show.smoke.emit({ p: tail, v: { x: 0, y: 0, z: 0 }, birth: show.now, life: 4, size: 0.25, grow: 0.4, alpha: 0.17 });
  };
}

/** Bola de color que sale de un tubo; al terminar su vuelo ejecuta `end`, que sabe si fue porque chocó. Con `near` sale de las manos: el fogonazo y el humo son mínimos para no tapar la vista. */
export function comet(it: Item, from: THREE.Vector3, dir: THREE.Vector3, speed: number, flight: number, color: RGB, size: number, end: (p: Vec, crashed: boolean) => void, near = false) {
  const { show } = it;
  const v = { x: dir.x * speed, y: dir.y * speed, z: dir.z * speed };
  const air = { drag: 0.55, gravity: 9.8, wind: { ...WIND } };
  const p = { x: from.x, y: from.y, z: from.z };
  const crash = show.world.path(p, v, flight, air, true);
  if (crash) flight = crash.t;
  // Visto desde atrás, el rastro se encima sobre sí mismo: desde las manos va más corto y tenue.
  // Vive un instante más que el vuelo para que el destello del estallido tape su final.
  show.sparks.emit({ p, v, birth: show.now, life: flight * (crash ? 2 : 1.12), cut: crash ? flight : undefined, solid: false, color: mul(color, near ? 2.2 : 4), size, trail: near ? 0.2 : 0.42, segments: 5, turn: 2, ...air });
  for (let i = 0; i < 26; i++) {
    const at = (i / 26) * flight * 0.9;
    const q = positionAt(p, v, at, air);
    show.sparks.emit({ p: q, v: { x: rnd(-0.8, 0.8), y: rnd(-1, 1), z: rnd(-0.8, 0.8) }, birth: show.now + at, life: rnd(0.3, 0.8), color: mul(C.dorado, 2), color2: C.brasa, size: size * 0.35, drag: 1.5 });
  }
  muzzle(show, p, dir, color, near);
  show.timeline.at(show.now + flight, () => end(positionAt(p, v, flight, air), !!crash));
}

/** Bolita que se deshace en chispas de su color, sin estallido. */
export function pop(show: Show, p: Vec, color: RGB, n: number) {
  for (let k = 0; k < n; k++) {
    const a = Math.random() * 7, y = rnd(-1, 1), r = Math.sqrt(1 - y * y), s = rnd(5, 9);
    show.sparks.emit({ p, v: { x: Math.cos(a) * r * s, y: y * s, z: Math.sin(a) * r * s }, birth: show.now, life: rnd(0.5, 1), color: mul(color, 3.2), size: 0.13, drag: 2.2, gravity: 5, trail: 0.12, flicker: Flicker.Twinkle });
  }
  show.flare(p, mul(C.blanco, 3), 1.6, 0.1);
  show.lights.burst(p, color, 0.55, 0.6, show.now);
  show.audio.play('pop', p, { gain: 0.9, reach: 45, echo: 0.5 });
  show.puffs(p, 2, { spread: 0.6, speed: 0.8, size: 0.9, grow: 0.5, alpha: 0.12, life: 3.5 });
}

/** Ejecuta los disparos en su momento; se detiene si se retira el artículo. */
function fire(it: Item, shots: { at: number }[], shoot: (i: number) => void) {
  let i = 0;
  it.effect = (t) => {
    while (i < shots.length && t >= shots[i].at) shoot(i++);
    if (i >= shots.length) it.spend();
  };
}

function aim(it: Item, tilt: number) {
  const roll = rnd(-0.03, 0.03);
  return new THREE.Vector3(Math.sin(tilt), Math.cos(tilt), roll).normalize().applyQuaternion(it.group.quaternion);
}

export function candela(it: Item) {
  const { show } = it;
  const shots = candleShots(Math.random);
  fire(it, shots, (i) => {
    const from = it.world(0, 0.73, 0);
    const color = VIVID[(i * 3 + it.id) % VIVID.length];
    show.audio.play('shot', from, { gain: 0.95, rate: 1.1, reach: 18 });
    comet(it, from, aim(it, shots[i].tilt), 27, 1.15, color, 0.2, (p) => pop(show, p, color, shots[i].finale ? 70 : 28));
  });
}

/** Torta de 16 a 200 tiros. */
export const torta = (it: Item) => cake(it, tortaShots(it.shots ?? USUAL, Math.random));

/** Torta armada por el jugador: dispara su receta. */
export const tuya = (it: Item) => cake(it, cakeSchedule(it.cake ?? STARTERS[0], Math.random));

function cake(it: Item, shots: CakeShot[]) {
  const { show } = it;
  const flock = new Flock(it);
  it.group.add(scorch(1.2));
  let i = 0;
  it.effect = (t, dt) => {
    while (i < shots.length && t >= shots[i].at) shoot(i++);
    flock.update(dt);
    if (i >= shots.length && !flock.busy) it.spend();
  };
  const shoot = (i: number) => {
    const { tilt, effect, scale, crackers, weeps, ...s } = shots[i], tube = cakeTube(i, shots.length);
    const from = it.world(tube.x, 0.25, tube.z), color = C[s.color];
    show.audio.play('thump', from, { gain: 0.95 + 0.6 * scale, rate: 1.2 - 0.35 * scale, reach: 24, echo: 0.5 });
    show.blast(from, 0.25);
    const open = (p: Vec) => {
      if (effect !== 'cometa') return show.burst(p, effect, scale, color, C[s.second], { crackers: crackers || effect === 'crepitante' });
      if (crackers) show.crackers(p, scale * 0.6, 0.35);
      // Solo el cometa: se deshace en unas cuantas chispas, sin estallar.
      for (let k = 0; k < 16 + 30 * scale; k++) {
        const a = Math.random() * 7, y = rnd(-1, 1), r = Math.sqrt(1 - y * y), v = rnd(2, 6);
        show.sparks.emit({ p, v: { x: Math.cos(a) * r * v, y: y * v, z: Math.sin(a) * r * v }, birth: show.now, life: rnd(0.5, 1.1), color: mul(color, 2.6), size: 0.13, drag: 1.6, gravity: 5, flicker: Flicker.Twinkle });
      }
      show.lights.burst(p, color, 0.3, 0.5, show.now);
    };
    // Más fuerte que en la llorona, porque aquí compite con otros estallidos. Los que lloran juntos bajan la voz, para que no griten.
    if (weeps) weep(flock, show, from, aim(it, tilt), flock.busy ? 0.8 : 1.1, open);
    else comet(it, from, aim(it, tilt), rnd(47, 51), rnd(1.4, 1.55), color, 0.2 + 0.16 * scale, open);
  };
}
