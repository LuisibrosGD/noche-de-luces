import * as THREE from 'three';
import { Body } from '../core/body';
import type { Vec } from '../core/ballistics';
import { WIND } from '../engine/trajectory';
import type { RGB } from '../engine/sparks';
import type { Figure } from '../world/people';
import { comet, thunder } from './effects';
import type { Item } from './item';
import { CONES, scorch, shreds } from './models';
import { any, C, mul, rnd, VIVID } from './palette';

/** Petardo bajo un bote: truena y el bote sale volando. */
export function bote(it: Item) {
  const p = it.world(0, 0.1, 0);
  thunder(it.show, p, 1);
  it.group.add(shreds(), scorch(1));
  flyCan(it, 1);
}

/** Manda el bote hacia arriba con un golpe de `power` (1 es un petardo). Sirve también si ya estaba en el suelo o en el aire. */
export function flyCan(it: Item, power: number, from?: Vec) {
  const { show } = it;
  const can = it.group.getObjectByName('bote') ?? it.loose;
  if (!can) return;
  if (!it.loose) {
    it.group.parent!.attach(can);
    it.loose = can;
    it.extras.push(can);
  }
  const body = it.body ?? new Body({ x: can.position.x, y: can.position.y + 0.08, z: can.position.z }, { x: 0, y: 0, z: 0 }, 0.07, 0.34);
  const away = from ? { x: body.p.x - from.x, z: body.p.z - from.z } : { x: rnd(-1, 1), z: rnd(-1, 1) };
  const d = Math.hypot(away.x, away.z) || 1;
  const up = 12.6 * Math.sqrt(power) * rnd(0.9, 1.08);
  body.v = { x: body.v.x + (away.x / d) * up * 0.07 + WIND.x * 0.3, y: Math.max(0, body.v.y) + up, z: body.v.z + (away.z / d) * up * 0.07 + WIND.z * 0.3 };
  it.body = body;
  show.audio.play('clank', body.p, { gain: 1.1, reach: 22, echo: 0.6 });
  const axis = new THREE.Vector3(rnd(-1, 1), rnd(-0.3, 0.3), rnd(-1, 1)).normalize();
  const spin = rnd(9, 17);
  const base = body.p.y;
  let top = base, rest = 0;
  it.run((_t, dt) => {
    const knock = body.step(dt, show.world);
    top = Math.max(top, body.p.y);
    can.position.set(body.p.x, body.p.y, body.p.z);
    if (knock) show.audio.play('clank', body.p, { gain: Math.min(0.9, knock * 0.09), rate: rnd(1, 1.25), reach: 16 });
    const speed = Math.hypot(body.v.x, body.v.y, body.v.z);
    if (speed > 0.6) can.rotateOnAxis(axis, spin * Math.min(1, speed / 5) * dt);
    rest = speed < 0.6 ? rest + dt : 0;
    if (rest < 0.4 && body.p.y > -25) return;
    show.record('bote', top - base, it);
    show.onCan(top - base, it);
    it.body = null;
    it.spend();
  });
}

/** Globo de papel con fuego adentro: se infla, sube y se lo lleva el viento. */
export function cantoya(it: Item) {
  const { show, group: g } = it;
  const LIFE = 105;
  const paper = g.getObjectByName('papel') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  paper.material = paper.material.clone();
  const cold = new THREE.Color(0.16, 0.1, 0.07), warm = new THREE.Color(1.35, 0.6, 0.2);
  const v = { x: 0, y: 0, z: 0 };
  let stuck = 0, seen = false;
  it.stopEffect = () => paper.material.dispose();
  it.effect = (t, dt) => {
    const full = Math.min(1, t / 3);
    const flame = Math.min(1, t / 0.8) * Math.min(1, (LIFE - t) / 9);
    paper.scale.set(0.72 + 0.28 * full, 0.5 + 0.5 * full, 0.72 + 0.28 * full);
    paper.material.color.lerpColors(cold, warm, Math.max(0, flame) * (0.9 + 0.1 * Math.sin(t * 13) * Math.sin(t * 7.1)));
    if (t > LIFE) { it.gone = true; return; }
    const p = g.position;
    if (t > 3.2) {
      if (!seen) {
        seen = true;
        show.onSky.forEach((f) => f({ x: p.x, y: p.y + 2.5, z: p.z }, 0.35));
      }
      const k = 1 - Math.exp(-dt * 0.55);
      v.x += (WIND.x * 0.75 - v.x) * k;
      v.z += (WIND.z * 0.75 - v.z) * k;
      v.y += (1.45 * flame - v.y) * k;
      const c = { x: p.x, y: p.y + 0.5, z: p.z };
      const q = { x: c.x + v.x * dt, y: c.y + v.y * dt, z: c.z + v.z * dt };
      const ahead = { x: c.x + v.x * dt + Math.sign(v.x) * 0.3, y: q.y + 0.45, z: c.z + v.z * dt + Math.sign(v.z) * 0.3 };
      const hit = show.world.hit(c, ahead, true);
      if (hit) {
        // Resbala por lo que toca; si de plano se atora, se quema.
        const into = Math.min(0, v.x * hit.n.x + v.y * hit.n.y + v.z * hit.n.z);
        v.x -= hit.n.x * into * 1.2; v.y -= hit.n.y * into * 1.2; v.z -= hit.n.z * into * 1.2;
        stuck += dt;
        if (hit.n.y < 0) { v.x += (hit.n.x || 0.6) * dt; v.z += 0.5 * dt; }
      } else stuck = Math.max(0, stuck - dt * 0.5);
      p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
      g.rotation.set(v.z * 0.07, g.rotation.y + dt * 0.15, -v.x * 0.07);
      show.lifted(it, p.y > 4);
      if (stuck > 5) {
        const burn = { x: p.x, y: p.y + 0.4, z: p.z };
        for (let i = 0; i < 60; i++) show.sparks.emit({ p: burn, v: { x: rnd(-1, 1), y: rnd(0, 2.5), z: rnd(-1, 1) }, birth: show.now, life: rnd(0.5, 1.6), color: mul(C.naranja, 2), color2: C.brasa, size: 0.05, gravity: 1.5 });
        show.puffs(burn, 6, { spread: 0.3, speed: 0.6, size: 0.4, grow: 0.5, alpha: 0.25, life: 4 });
        it.gone = true;
        return;
      }
    }
    const fire = { x: p.x, y: p.y + 0.14, z: p.z };
    show.flare(fire, mul(C.naranja, 1.4 * flame), 0.13 * rnd(0.85, 1.15), 0.04);
    if (p.y < 14) show.lights.glow({ x: p.x, y: p.y + 0.3, z: p.z }, C.dorado, 7 * flame * rnd(0.9, 1.1));
  };
}

const CANDY = ['#e8303a', '#f6c02a', '#2fae6a', '#3f7fe0', '#d84fb0', '#f3efe4', '#ef7a24'].map((c) => new THREE.Color(c));

/** Piñata de siete picos: cada pico lanza chispas y al final revienta en dulces. */
export function pinata(it: Item) {
  const { show } = it;
  const FIRE = 8.5;
  const star = it.group.getObjectByName('pinata')!;
  const loop = show.audio.loop('whizz', it.world(0, 2.05, 0), 0.6, 0.85, 8);
  it.stopEffect = () => loop.stop();
  const center = it.world(0, 2.05, 0);
  let angle = 0, debt = 0, popped = 0;
  let candy: { mesh: THREE.InstancedMesh; bodies: (Body | null)[]; q: THREE.Quaternion[] } | null = null;
  let since = 0;

  const burst = () => {
    loop.stop();
    star.visible = false;
    thunder(show, center, 0.7);
    for (let i = 0; i < 170; i++) {
      const y = rnd(-1, 1), a = Math.random() * 7, r = Math.sqrt(1 - y * y), s = rnd(2, 8), c = any(VIVID);
      show.sparks.emit({ p: center, v: { x: Math.cos(a) * r * s, y: y * s + 1.5, z: Math.sin(a) * r * s }, birth: show.now, life: rnd(0.6, 1.7), color: mul(c, 2.2), size: 0.035, drag: 2, trail: 0.05 });
    }
    const n = 54;
    const mesh = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.024, 0.035, 4, 8), new THREE.MeshStandardMaterial({ roughness: 0.45 }), n);
    mesh.frustumCulled = false;
    const bodies = Array.from({ length: n }, (_, i) => {
      mesh.setColorAt(i, any(CANDY));
      const a = Math.random() * 7, s = rnd(0.4, 3.4);
      return new Body({ x: center.x + rnd(-0.2, 0.2), y: center.y + rnd(-0.2, 0.2), z: center.z + rnd(-0.2, 0.2) }, { x: Math.cos(a) * s, y: rnd(0.5, 4), z: Math.sin(a) * s }, 0.026, 0.3);
    });
    candy = { mesh, bodies, q: bodies.map(() => new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6)))) };
    it.group.parent!.add(mesh);
    it.extras.push(mesh);
    show.onCandy(center);
    show.record('pinata', 1, it);
  };

  it.effect = (t, dt) => {
    if (!candy) {
      const power = Math.min(1, t * 1.2);
      angle += (1.5 + 5.5 * power) * dt * (t < FIRE * 0.5 ? 1 : 1.35);
      star.rotation.set(Math.sin(t * 3.1) * 0.13 * power, angle, Math.cos(t * 2.7) * 0.13 * power);
      star.updateWorldMatrix(true, false);
      const left = 1 - popped / CONES.length;
      debt += 640 * power * left * dt;
      for (; debt >= 1; debt--) {
        const i = popped + Math.floor(Math.random() * (CONES.length - popped));
        const d = CONES[i];
        const tip = star.localToWorld(new THREE.Vector3(d[0], d[1], d[2]).multiplyScalar(0.72));
        const out = tip.clone().sub(center).normalize();
        const s = rnd(2, 4.8), color = VIVID[i % VIVID.length];
        show.sparks.emit({
          p: tip, v: { x: out.x * s + rnd(-0.6, 0.6), y: out.y * s + rnd(-0.4, 0.9), z: out.z * s + rnd(-0.6, 0.6) }, birth: show.now - Math.random() * dt,
          life: rnd(0.4, 1), color: mul(color, 1.8), color2: mul(C.dorado, 1.6), size: 0.02, drag: 1.4, trail: 0.06, segments: 2,
        });
      }
      show.lights.glow({ x: center.x, y: center.y, z: center.z }, C.dorado, 26 * power * rnd(0.85, 1.1));
      const due = Math.floor(((t - 2.5) / (FIRE - 2.5)) * CONES.length);
      if (due > popped && popped < CONES.length) {
        const d = CONES[popped++];
        const tip = star.localToWorld(new THREE.Vector3(d[0], d[1], d[2]).multiplyScalar(0.6));
        star.getObjectByName(`pico${popped - 1}`)!.visible = false;
        show.audio.play('pop', tip, { gain: 1, reach: 20, echo: 0.5 });
        show.flare(tip, mul(C.blanco, 3), 0.6, 0.09);
        show.blast(tip, 0.25);
      }
      if (t > FIRE) { burst(); since = t; }
      return;
    }
    const m = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
    const kids = show.pickers();
    candy.bodies.forEach((b, i) => {
      if (b && Math.hypot(b.v.x, b.v.y, b.v.z) > 0.25) b.step(dt, show.world);
      if (b && t - since > 2 && (t - since > 24 || kids.some((k) => Math.hypot(k.x - b.p.x, k.z - b.p.z) < 0.5) && Math.random() < 2.5 * dt)) candy!.bodies[i] = null;
      if (b) m.compose(pos.set(b.p.x, b.p.y, b.p.z), candy!.q[i], one);
      else m.makeScale(0, 0, 0);
      candy!.mesh.setMatrixAt(i, m);
    });
    candy.mesh.instanceMatrix.needsUpdate = true;
    if (candy.bodies.every((b) => !b)) it.spend();
  };
}

/** Torito de feria: alguien lo carga y corre entre la gente echando chispas. */
export function torito(it: Item) {
  const { show, group: g } = it;
  const LIFE = 24;
  const fig = g.getObjectByName('cargador')!.userData.figure as Figure;
  const bull = g.getObjectByName('toro')!;
  const loop = show.audio.loop('whizz', g.position, 0.75, 0.8, 9);
  it.stopEffect = () => loop.stop();
  let heading = g.rotation.y, speed = 0, stride = 0, debt = 0, plan = 0, want = heading, shots = 0, blocked = 0;
  const free = (x: number, z: number) => !show.place.solids.some((b) => x > b.x0 - 0.5 && x < b.x1 + 0.5 && z > b.z0 - 0.5 && z < b.z1 + 0.5);
  it.effect = (t, dt) => {
    const p = g.position;
    const left = LIFE - t;
    if (t > plan) {
      plan = t + rnd(0.7, 1.6);
      // Casi siempre embiste hacia el jugador; a veces cambia de idea.
      const chase = Math.random() < 0.55 && Math.hypot(show.body.x - p.x, show.body.z - p.z) > 1.8;
      want = chase ? Math.atan2(show.body.x - p.x, show.body.z - p.z) + rnd(-0.5, 0.5) : heading + rnd(-1.7, 1.7);
    }
    const turn = Math.atan2(Math.sin(want - heading), Math.cos(want - heading));
    heading += Math.max(-3.4 * dt, Math.min(3.4 * dt, turn));
    speed += ((left > 1.2 ? 3.7 : 0) - speed) * (1 - Math.exp(-dt * 3));
    const nx = p.x + Math.sin(heading) * speed * dt, nz = p.z + Math.cos(heading) * speed * dt;
    const ax = p.x + Math.sin(heading) * 0.9, az = p.z + Math.cos(heading) * 0.9;
    if (free(nx, nz)) { p.x = nx; p.z = nz; } else if (free(nx, p.z)) p.x = nx; else if (free(p.x, nz)) p.z = nz;
    if (!free(ax, az)) {
      blocked += dt;
      want = heading + (it.id % 2 ? 1 : -1) * 2;
      plan = t + 0.5 + Math.min(blocked, 1);
    } else blocked = 0;
    p.y += (show.place.height(p.x, p.z) - p.y) * (1 - Math.exp(-dt * 12));
    g.rotation.set(0, heading, 0);
    stride += speed * dt * 4.4;
    const swing = Math.min(1, speed / 2.5);
    fig.legs.forEach((l, i) => { l.rotation.x = Math.sin(stride + i * Math.PI) * 0.8 * swing; });
    bull.rotation.set(Math.sin(stride) * 0.08 + Math.sin(t * 2.3) * 0.07, 0, Math.sin(stride * 0.5) * 0.12);
    bull.position.y = 1.5 + Math.abs(Math.sin(stride)) * 0.05;
    const power = Math.min(1, 0.3 + t) * Math.min(1, left / 1.4);
    loop.move({ x: p.x, y: 1.6, z: p.z });
    loop.level(power);
    // Dos rehiletes a los costados y una fuente en el lomo.
    debt += 760 * power * dt;
    bull.updateWorldMatrix(true, false);
    for (; debt >= 1; debt--) {
      const kind = Math.floor(Math.random() * 3), spin = t * 17 + Math.floor(Math.random() * 3) * 2.094;
      const color: RGB = kind === 0 ? C.verde : kind === 1 ? C.rosa : C.dorado;
      const local = kind < 2 ? new THREE.Vector3(kind ? 0.4 : -0.4, 0.1 + Math.cos(spin) * 0.2, Math.sin(spin) * 0.2) : new THREE.Vector3(0, 0.4, -0.1);
      const at = bull.localToWorld(local);
      const s = rnd(2.4, 4.6);
      const dir = kind < 2 ? new THREE.Vector3((kind ? 1 : -1) * 0.35, -Math.sin(spin), Math.cos(spin)) : new THREE.Vector3(rnd(-0.35, 0.35), 1.25, rnd(-0.35, 0.35));
      dir.multiplyScalar(s).applyQuaternion(g.quaternion);
      show.sparks.emit({ p: at, v: { x: dir.x, y: dir.y, z: dir.z }, birth: show.now - Math.random() * dt, life: rnd(0.35, 0.95), color: mul(color, 1.8), color2: mul(C.dorado, 1.5), size: 0.02, drag: 1.3, trail: 0.06, segments: 2 });
    }
    show.lights.glow({ x: p.x, y: 2, z: p.z }, C.dorado, 32 * power * rnd(0.8, 1.1));
    if (Math.random() < 9 * dt) show.smoke.emit({ p: { x: p.x, y: 2, z: p.z }, v: { x: 0, y: 0.7, z: 0 }, birth: show.now, life: 3.5, size: 0.3, grow: 0.35, alpha: 0.14 });
    const due = Math.floor(t / 2.6);
    if (due > shots && left > 1.5) {
      shots = due;
      const from = bull.localToWorld(new THREE.Vector3(0, 0.45, 0));
      show.audio.play('thump', from, { gain: 0.8, rate: 1.4, reach: 16 });
      comet(it, from, new THREE.Vector3(rnd(-0.12, 0.12), 1, rnd(-0.12, 0.12)).normalize(), 25, 1.05, any(VIVID), 0.18, (q) => {
        const c = any(VIVID);
        for (let k = 0; k < 40; k++) {
          const a = Math.random() * 7, y = rnd(-1, 1), r = Math.sqrt(1 - y * y), s = rnd(4, 9);
          show.sparks.emit({ p: q, v: { x: Math.cos(a) * r * s, y: y * s, z: Math.sin(a) * r * s }, birth: show.now, life: rnd(0.5, 1), color: mul(c, 3), size: 0.12, drag: 2.2, gravity: 5, trail: 0.1 });
        }
        show.lights.burst(q, c, 0.5, 0.5, show.now);
        show.audio.play('pop', q, { gain: 0.9, reach: 40, echo: 0.5 });
      });
    }
    const near = Math.hypot(show.body.x - p.x, show.body.z - p.z);
    if (near < 1.3) show.onBlast(0.16, 0);
    show.beside(it, near, dt);
    if (left <= 0) {
      thunder(show, { x: p.x, y: 2.1, z: p.z }, 0.8);
      it.spend();
    }
  };
}
