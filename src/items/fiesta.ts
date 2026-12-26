import * as THREE from 'three';
import type { Vec } from '../core/ballistics';
import { CENTER, SWARM, Swarm } from '../core/formation';
import { secondsToNewYear } from '../core/newYear';
import { matShots, whistlerShots } from '../core/schedule';
import { Flicker, type RGB } from '../engine/sparks';
import { WIND } from '../engine/trajectory';
import type { LoopHandle } from '../engine/audio';
import { launch, thunder } from './effects';
import type { Item } from './item';
import { MAT_LENGTH, scorch, SMOKES, WHISTLER_X } from './models';
import { any, C, mul, rnd, VIVID } from './palette';
import type { Show } from './show';

const up = new THREE.Vector3(0, 1, 0);

/** Cohete que suelta luces colgadas de paracaídas: bajan despacio y el viento se las lleva. */
export function paracaidas(it: Item) {
  launch(it, (p) => release(it, p), (p) => release(it, p));
}

function release(it: Item, from: Vec) {
  const { show } = it;
  const N = 9, LIFE = 27;
  show.flare(from, mul(C.blanco, 3), 4, 0.12);
  show.puffs(from, 10, { spread: 1.6, speed: 3, size: 2.4, grow: 1, alpha: 0.16, life: 5 });
  show.audio.play('boom', from, { gain: 0.9, rate: 1.5, reach: 80, echo: 0.6 });
  show.blast(from, 5);
  show.onSky.forEach((f) => f(from, 0.8));
  // Baña la calle con luz pareja mientras bajan.
  show.lights.burst(from, C.dorado, 0.9, LIFE, show.now);

  const domes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.42).translate(0, 0.7, 0), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N);
  const cords = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.9, 0.05, 0.95, 7, 1, true).translate(0, 0.48, 0), new THREE.MeshBasicMaterial({ color: 0x6a6258, wireframe: true }), N);
  const parts = [domes, cords];
  const flares = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2 + rnd(-0.2, 0.2), s = i ? rnd(15, 27) : 1.5, c: RGB = VIVID[(i + it.id) % VIVID.length];
    domes.setColorAt(i, new THREE.Color(...mul(c, 0.6)));
    return { p: { ...from }, v: { x: Math.cos(a) * s, y: rnd(1, 6), z: Math.sin(a) * s }, c, fall: rnd(1.15, 1.55), sway: rnd(0, 7), down: false };
  });
  for (const m of parts) {
    m.frustumCulled = false;
    it.group.parent!.add(m);
    it.extras.push(m);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  let debt = 0;
  it.run((t, dt) => {
    const open = Math.min(1, t / 0.9), fire = Math.min(1, t * 4) * Math.min(1, Math.max(0, (LIFE - t) / 3));
    debt += 50 * dt;
    flares.forEach((f, i) => {
      const k = 1 - Math.exp(-dt * (0.4 + 2.2 * open));
      if (!f.down) {
        f.v.x += (WIND.x * 0.9 - f.v.x) * k;
        f.v.z += (WIND.z * 0.9 - f.v.z) * k;
        f.v.y += (-f.fall - f.v.y) * k;
        const next = { x: f.p.x + f.v.x * dt, y: f.p.y + f.v.y * dt, z: f.p.z + f.v.z * dt };
        // Se queda donde caiga, sea calle o azotea.
        if (show.world.hit(f.p, next)) f.down = true;
        else f.p = next;
      }
      const rock = f.down ? 0 : 0.22;
      q.setFromEuler(e.set(Math.sin(t * 1.4 + f.sway) * rock, f.sway, Math.cos(t * 1.1 + f.sway) * rock));
      m.compose(new THREE.Vector3(f.p.x, f.p.y + 0.15, f.p.z), q, new THREE.Vector3(open, 0.35 + 0.65 * open, open).multiplyScalar(fire > 0 ? 1.8 : 0));
      for (const o of parts) o.setMatrixAt(i, m);
      if (fire <= 0 || f.p.y < -5) return;
      show.flare(f.p, mul(f.c, 3 * fire * rnd(0.85, 1.1)), 0.62, 0.035);
      show.flare(f.p, mul(f.c, 0.16 * fire), 3.4, 0.035);
      if (f.p.y < 32) show.lights.glow({ x: f.p.x, y: f.p.y - 0.4, z: f.p.z }, f.c, 95 * fire);
    });
    for (; debt >= 1; debt--) {
      const f = any(flares);
      if (fire > 0.2) show.sparks.emit({ p: f.p, v: { x: rnd(-0.5, 0.5), y: rnd(-1.5, 0), z: rnd(-0.5, 0.5) }, birth: show.now, life: rnd(0.7, 1.5), color: mul(f.c, 2.4), color2: mul(C.dorado, 1.4), size: 0.09, drag: 1.4, gravity: 5, flicker: Flicker.Twinkle });
      if (Math.random() < 0.13) show.smoke.emit({ p: f.p, v: { x: 0, y: 0.3, z: 0 }, birth: show.now, life: 6, size: 0.4, grow: 0.35, alpha: 0.1 });
    }
    for (const o of parts) o.instanceMatrix.needsUpdate = true;
    it.sky = flares[0].p;
    if (t > LIFE) it.gone = true;
  });
}

/** Cometas que suben en espiral, chiflando, por parejas que se cruzan en el aire. */
export function silbador(it: Item) {
  const { show } = it;
  const shots = whistlerShots(Math.random);
  const T = 2.1;
  type Flyer = { born: number; from: THREE.Vector3; dir: THREE.Vector3; a: THREE.Vector3; b: THREE.Vector3; side: number; wide: number; color: RGB; loop: LoopHandle; prev: THREE.Vector3; debt: number; finale: boolean };
  let flying: Flyer[] = [], i = 0;
  it.stopEffect = () => { flying.forEach((f) => f.loop.stop()); flying = []; };
  it.group.add(scorch(1));

  const where = (f: Flyer, t: number) => {
    const s = 36 * t - 6.2 * t * t, r = f.wide * Math.min(1, t / 0.5), turn = f.side * t * 11.5;
    return f.from.clone().addScaledVector(f.dir, s).addScaledVector(f.a, Math.cos(turn) * r).addScaledVector(f.b, Math.sin(turn) * r)
      .add(new THREE.Vector3(WIND.x * t * t * 0.3, 0, WIND.z * t * t * 0.3));
  };
  const end = (f: Flyer, p: THREE.Vector3) => {
    f.loop.stop();
    const n = f.finale ? 110 : 60;
    for (let k = 0; k < n; k++) {
      const y = rnd(-1, 1), a = Math.random() * 7, r = Math.sqrt(1 - y * y), s = rnd(7, 13) * (f.finale ? 1.4 : 1);
      show.sparks.emit({ p, v: { x: Math.cos(a) * r * s, y: y * s, z: Math.sin(a) * r * s }, birth: show.now, life: rnd(0.6, 1.3), color: mul(f.color, 3), color2: mul(C.dorado, 2), size: 0.17, drag: 2, gravity: 4, trail: 0.14, flicker: Flicker.Strobe });
    }
    show.flare(p, mul(C.blanco, 3), 2, 0.1);
    show.lights.burst(p, f.color, 0.8, 0.8, show.now);
    show.puffs(p, 3, { spread: 0.7, speed: 1, size: 1, grow: 0.6, alpha: 0.12, life: 4 });
    show.audio.play('pop', p, { gain: 1.1, reach: 50, echo: 0.5 });
    show.blast(p, 2.2);
    show.onSky.forEach((g) => g(p, 0.35));
  };

  it.effect = (t, dt) => {
    while (i < shots.length && t >= shots[i].at) {
      const { side, wide, finale } = shots[i];
      const from = it.world(side * WHISTLER_X[Math.floor(i / 2) % WHISTLER_X.length], 0.46, 0);
      // Cada lado apunta hacia el otro, para que las dos espirales se entrelacen.
      const dir = new THREE.Vector3(-side * 0.13, 1, rnd(-0.07, 0.03)).normalize().applyQuaternion(it.group.quaternion);
      const a = new THREE.Vector3(1, 0, 0).cross(dir).normalize(), b = dir.clone().cross(a);
      const color = VIVID[(i * 3 + it.id) % VIVID.length];
      flying.push({ born: show.now, from, dir, a, b, side, wide, color, finale, prev: from.clone(), debt: 0, loop: show.audio.loop('squeal', from, 0.42, rnd(0.9, 1.12), 36) });
      show.audio.play('thump', from, { gain: 0.7, rate: 1.5, reach: 16 });
      show.flare(from, mul(color, 3), 0.7, 0.08);
      show.puffs(from, 3, { spread: 0.08, speed: 0.8, size: 0.2, grow: 0.4, alpha: 0.24, life: 3 });
      i++;
    }
    flying = flying.filter((f) => {
      const age = show.now - f.born, p = where(f, age);
      const crash = age > 0.08 ? show.world.hit(f.prev, p, true) : null;
      if (crash || age > T) { end(f, crash ? f.prev : p); return false; }
      f.loop.move(p.clone());
      f.debt += 330 * dt;
      const out = p.clone().sub(f.prev);
      for (; f.debt >= 1; f.debt--) {
        const back = Math.random(), q = p.clone().addScaledVector(out, -back);
        show.sparks.emit({ p: q, v: { x: rnd(-0.7, 0.7), y: rnd(-1.6, 0.2), z: rnd(-0.7, 0.7) }, birth: show.now - back * dt, life: rnd(0.8, 2), color: mul(f.color, 2.6), color2: mul(C.dorado, 1.4), size: 0.11, drag: 1.6, gravity: 2.5, turn: 0.55 });
      }
      show.flare(p, mul(f.color, 3), 0.6, 0.04);
      show.lights.glow(p, f.color, 60);
      if (Math.random() < 16 * dt) show.smoke.emit({ p, v: { x: 0, y: 0, z: 0 }, birth: show.now, life: 3.5, size: 0.3, grow: 0.4, alpha: 0.12 });
      f.prev = p;
      return true;
    });
    if (i >= shots.length && !flying.length) it.spend();
  };
}

/** Tira de petardos trenzados que truena de punta a punta. */
export function tapete(it: Item) {
  const { show } = it;
  const shots = matShots(Math.random);
  const strip = it.group.getObjectByName('tira') as THREE.InstancedMesh;
  const paper = it.group.getObjectByName('papelitos') as THREE.InstancedMesh;
  const all = strip.count, bits = paper.userData.total as number;
  const floor = (p: THREE.Vector3) => { p.y = Math.max(p.y, show.place.height(p.x, p.z) + 0.05); return p; };
  let i = 0;
  it.effect = (t) => {
    while (i < shots.length && t >= shots[i].at) {
      const { along, power } = shots[i];
      const p = floor(it.world(rnd(-0.07, 0.07), 0.05, -along * MAT_LENGTH));
      it.focus = p;
      // Los que quedan son los del fondo: la lista está ordenada del final hacia la mecha.
      strip.count = Math.floor(all * (1 - along));
      paper.count = Math.floor(bits * along);
      if (power > 1) thunder(show, p, power);
      else crack(show, p, power, i);
      if (i % 22 === 10) {
        const mark = scorch(rnd(0.7, 1));
        mark.position.z = -along * MAT_LENGTH;
        it.group.add(mark);
      }
      i++;
    }
    if (i >= shots.length) it.spend();
  };
}

/** Tronido chico y barato: el tapete suelta casi veinte por segundo. */
function crack(show: Show, p: Vec, power: number, i: number) {
  const q = Math.sqrt(power);
  show.flare(p, mul(C.blanco, 4), 0.85 * q, 0.06);
  show.flare(p, mul(C.naranja, 0.8), 2 * q, 0.1);
  if (i % 2) show.lights.flash({ x: p.x, y: p.y + 0.3, z: p.z }, [1, 0.74, 0.45], 210 * power, 0.13, show.now);
  for (let k = 0; k < 24; k++) {
    const a = Math.random() * 7, e = Math.random() * 1.5, s = rnd(3, 13) * q;
    show.sparks.emit({ p, v: { x: Math.cos(a) * Math.cos(e) * s, y: Math.sin(e) * s, z: Math.sin(a) * Math.cos(e) * s }, birth: show.now, life: rnd(0.12, 0.5), color: mul(C.dorado, 4), color2: mul(C.brasa, 2), size: 0.024, drag: 4, trail: 0.05 });
  }
  if (i % 2) show.puffs(p, 2, { spread: 0.2, speed: 0.9, size: 0.34, grow: 0.5, alpha: 0.26, life: 5 });
  show.audio.play('snap', p, { gain: 2.1 * q, rate: rnd(0.9, 1.25), reach: 24, echo: 0.55 });
  if (i % 4 === 0) show.blast(p, power);
}

/** Bote de humo: una columna de color que se lleva el viento. */
export function humo(it: Item) {
  const { show } = it;
  const LIFE = 26;
  const color = SMOKES[it.id % SMOKES.length];
  const p = it.world(0, 0.2, 0);
  const hiss = show.audio.loop('fountain', p, 0.22, 0.6, 6);
  it.stopEffect = () => hiss.stop();
  let debt = 0;
  it.effect = (t, dt) => {
    if (t > LIFE) return it.spend();
    const power = Math.min(1, t / 1.4) * Math.min(1, (LIFE - t) / 3);
    hiss.level(power);
    debt += (14 + 14 * power) * dt;
    for (; debt >= 1; debt--) {
      show.smoke.emit({
        p: { x: p.x + rnd(-0.03, 0.03), y: p.y + 0.05, z: p.z + rnd(-0.03, 0.03) }, v: { x: rnd(-0.5, 0.5), y: rnd(1.6, 3) * (0.4 + 0.6 * power), z: rnd(-0.5, 0.5) },
        birth: show.now - Math.random() * dt, life: rnd(8, 12), size: rnd(0.16, 0.26), grow: rnd(0.38, 0.58), alpha: 0.46 * (0.35 + 0.65 * power), drag: 0.9, gravity: -0.32, color,
      });
    }
    if (t < 1.2) for (let k = 0; k < 3; k++) show.sparks.emit({ p, v: { x: rnd(-0.6, 0.6), y: rnd(1, 3), z: rnd(-0.6, 0.6) }, birth: show.now, life: rnd(0.15, 0.4), color: mul(C.dorado, 3), size: 0.014, drag: 2 });
  };
}

/** Cien drones que despegan de su caja y dibujan figuras en el cielo. */
export function drones(it: Item) {
  const { show } = it;
  const now = new Date();
  // El año que viene; pasadas las doce, el que acaba de empezar.
  const swarm = new Swarm(now.getMonth() === 0 && now.getDate() < 7 ? now.getFullYear() : new Date(now.getTime() + secondsToNewYear(now) * 1000 + 1000).getFullYear());
  const parked = it.group.getObjectByName('enjambre')!;
  parked.visible = false;
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), new THREE.MeshBasicMaterial({ fog: false }), SWARM);
  mesh.frustumCulled = false;
  it.group.parent!.add(mesh);
  it.extras.push(mesh);
  const m = new THREE.Matrix4(), c = new THREE.Color(), base = it.group.position.clone(), yaw = it.group.rotation.y;
  const center = new THREE.Vector3(0, CENTER.y, CENTER.z).applyAxisAngle(up, yaw).add(base);
  let shown = 0;
  show.audio.play('click', base, { gain: 0.8 });
  it.stopEffect = () => {
    parked.visible = true;
    mesh.removeFromParent();
    it.extras = [];
    it.sky = null;
  };
  it.effect = (t) => {
    if (t > swarm.length) return it.owner === 'jugador' ? (it.stopEffect!(), it.reload()) : it.spend();
    it.sky = t > 3 && t < swarm.length - 5 ? center : null;
    mesh.visible = true;
    for (let i = 0; i < SWARM; i++) {
      const d = swarm.at(i, t);
      const p = new THREE.Vector3(d.x, d.y, d.z).applyAxisAngle(up, yaw).add(base);
      // Junto a la caja son chicos; arriba el brillo los hace verse más grandes.
      const size = 0.035 + 0.2 * Math.min(1, d.y / 26);
      m.makeScale(size, size, size).setPosition(p);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.setRGB(d.c[0], d.c[1], d.c[2]).multiplyScalar(3.2));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
    if (shown < swarm.ready.length && t >= swarm.ready[shown] - 0.6) {
      shown++;
      show.onSky.forEach((f) => f(center, 0.39));
    }
  };
}
