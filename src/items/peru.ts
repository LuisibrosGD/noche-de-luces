import * as THREE from 'three';
import type { Vec } from '../core/ballistics';
import { avellanaShots, BEE_GROUND, beeAt, beeSwarm, lloronaShots, SALUTE, saluteAt } from '../core/schedule';
import type { LoopHandle } from '../engine/audio';
import { Flicker, type RGB } from '../engine/sparks';
import { WIND } from '../engine/trajectory';
import { bang, thunder } from './effects';
import type { Item } from './item';
import { avellanaX, SALUTE_LENGTH, scorch } from './models';
import { any, C, mul, rnd, VIVID } from './palette';
import type { BurstKind } from './show';

const up = new THREE.Vector3(0, 1, 0);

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
class Flock {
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
const share = (perSecond: number, dt: number) => Math.floor(perSecond * dt + Math.random());

/** Torta que llora: cada tiro sube gimiendo, con una cola blanca que gotea, y revienta en colores. */
export function llorona(it: Item) {
  const { show } = it;
  const shots = lloronaShots(Math.random);
  const flock = new Flock(it);
  it.group.add(scorch(1.2));
  let i = 0;
  it.effect = (t, dt) => {
    for (; i < shots.length && t >= shots[i].at; i++) {
      const { tilt, finale, crackers } = shots[i], color = VIVID[(i * 3 + it.id) % VIVID.length];
      const from = it.world(((i % 5) - 2) * 0.074, 0.28, (Math.floor(i / 5) - 2) * 0.074);
      const dir = new THREE.Vector3(Math.sin(tilt), Math.cos(tilt), rnd(-0.05, 0.05)).normalize().applyQuaternion(it.group.quaternion);
      const phase = rnd(0, 7), wind = { ...WIND }, life = rnd(2.35, 2.6);
      show.audio.play('thump', from, { gain: 0.9, rate: 1.25, reach: 20, echo: 0.4 });
      show.flare(from, mul(C.plata, 3), 0.8, 0.08);
      show.lights.flash({ x: from.x, y: from.y + 0.4, z: from.z }, C.plata, 80, 0.3, show.now);
      show.puffs(from, 3, { spread: 0.08, speed: 0.7, size: 0.18, grow: 0.4, alpha: 0.24, life: 3 });
      flock.add({
        life,
        // La toma dura 2.9 s: más rápido, se acabaría antes de reventar.
        loop: show.audio.loop('wail', from, finale ? 0.36 : 0.55, rnd(0.96, 1.05), 42),
        where: (s) => {
          const sway = 0.5 * Math.min(1, s);
          return from.clone().addScaledVector(dir, 37 * s - 7 * s * s)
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
        end: (p) => show.burst(p, finale ? 'llanto' : any(['peonia', 'crisantemo', 'anillo'] as BurstKind[]), finale ? 0.62 : 0.4, color, undefined, { crackers }),
      });
    }
    flock.update(dt);
    if (i >= shots.length && !flock.busy) it.spend();
  };
}

/** Una docena de cohetes de caña que salen de su bastidor y truenan blanco a media altura. */
export function avellanas(it: Item) {
  const { show } = it;
  const shots = avellanaShots(Math.random);
  const flock = new Flock(it);
  let i = 0;
  it.effect = (t, dt) => {
    for (; i < shots.length && t >= shots[i].at; i++) {
      const { tilt, finale } = shots[i];
      const cane = it.group.getObjectByName(`avellana${i}`)!;
      const from = it.world(avellanaX(i), 0.05, 0);
      const dir = new THREE.Vector3(tilt, 1, rnd(-0.08, 0.08)).normalize().applyQuaternion(it.group.quaternion);
      const wind = { ...WIND };
      show.audio.play('launch', from, { gain: 0.75, rate: 1.35, reach: 20, echo: 0.35 });
      show.puffs(it.world(avellanaX(i), 0.3, 0), 5, { spread: 0.12, speed: 0.8, size: 0.2, grow: 0.4, alpha: 0.26, life: 3 });
      flock.add({
        life: rnd(1.25, 1.5),
        where: (s) => from.clone().addScaledVector(dir, 5 * s + 13.5 * s * s).add(new THREE.Vector3(wind.x * s * s * 0.3, 0, wind.z * s * s * 0.3)),
        draw: (p, step, d) => {
          cane.position.copy(it.group.worldToLocal(p.clone()));
          cane.quaternion.setFromUnitVectors(up, dir.clone().applyQuaternion(it.group.quaternion.clone().invert()));
          for (let k = share(240, d); k > 0; k--) {
            const back = Math.random();
            show.sparks.emit({ p: p.clone().addScaledVector(step, -back), v: { x: rnd(-0.9, 0.9), y: rnd(-5, -1), z: rnd(-0.9, 0.9) }, birth: show.now - back * d, life: rnd(0.25, 0.8), color: mul(C.dorado, 3.4), color2: mul(C.brasa, 2), size: 0.06, drag: 1.8 });
          }
          if (Math.random() < 24 * d) show.smoke.emit({ p, v: { x: 0, y: 0, z: 0 }, birth: show.now, life: 3.5, size: 0.2, grow: 0.36, alpha: 0.16 });
          show.flare(p, mul(C.amarillo, 2), 0.4, 0.035);
          show.lights.glow(p, C.dorado, 40);
        },
        end: (p) => {
          cane.visible = false;
          crackInTheSky(it, p, finale);
        },
      });
    }
    flock.update(dt);
    if (i >= shots.length && !flock.busy) it.spend();
  };
}

/** Tronido seco en el aire: más ruido y destello que color. */
function crackInTheSky(it: Item, p: Vec, strong: boolean) {
  const { show } = it, q = strong ? 1.3 : 1;
  show.flare(p, mul(C.blanco, 4), 3.2 * q, 0.1);
  show.flare(p, mul(C.blanco, 0.25), 13 * q, 0.22);
  show.lights.burst(p, C.blanco, 1.1 * q, 0.3, show.now);
  for (let k = 0; k < 90 * q; k++) {
    const y = rnd(-1, 1), a = Math.random() * 7, r = Math.sqrt(1 - y * y), s = rnd(10, 24) * q;
    show.sparks.emit({ p, v: { x: Math.cos(a) * r * s, y: y * s, z: Math.sin(a) * r * s }, birth: show.now, life: rnd(0.35, 0.95), color: mul(C.blanco, 3.4), color2: mul(C.dorado, 2), size: 0.16, drag: 2.6, gravity: 5, trail: 0.1, flicker: Flicker.Twinkle });
  }
  show.puffs(p, 7, { spread: 1, speed: 1.8, size: 1.3, grow: 0.7, alpha: 0.22, life: 5 });
  show.audio.play('bang', p, { gain: 2.1 * q, rate: 0.85, reach: 60, echo: 0.9 });
  show.blast(p, 6);
  show.onSky.forEach((f) => f(p, 0.35));
}

/** Giran en el piso zumbando, despegan y cada una se va por su lado. */
export function abejitas(it: Item) {
  const { show } = it;
  const swarm = beeSwarm(Math.random);
  const flock = new Flock(it);
  let i = 0;
  it.group.add(scorch(0.7));
  it.effect = (t, dt) => {
    for (; i < swarm.length && t >= swarm[i].wake; i++) {
      const bee = swarm[i], fig = it.group.getObjectByName(`abeja${i}`)!;
      const from = fig.getWorldPosition(new THREE.Vector3()), color = any([C.verde, C.amarillo, C.rosa, C.turquesa, C.naranja] as RGB[]);
      const wind = { ...WIND };
      flock.add({
        life: bee.life,
        loop: show.audio.loop('buzz', from, 0.6, rnd(0.85, 1.3), 11),
        where: (s) => {
          const o = beeAt(bee, s), u = Math.max(0, s - BEE_GROUND), x = from.x + o.x + wind.x * u * 0.4, z = from.z + o.z + wind.z * u * 0.4;
          // En el piso sigue el desnivel de la calle; ya arriba no.
          const base = s < BEE_GROUND ? show.place.height(x, z) - show.place.height(from.x, from.z) : 0;
          return new THREE.Vector3(x, from.y + o.y + Math.max(0, base), z);
        },
        draw: (p, step, d, s) => {
          const air = s > BEE_GROUND;
          fig.position.copy(it.group.worldToLocal(p.clone()));
          fig.rotation.set(air ? -0.5 : 0, s * 26 * bee.spin, 0);
          for (let k = share(air ? 300 : 230, d); k > 0; k--) {
            const back = Math.random(), a = s * 26 + rnd(-0.4, 0.4), v = rnd(1, 3);
            show.sparks.emit({
              p: p.clone().addScaledVector(step, -back), v: { x: Math.cos(a) * v, y: air ? rnd(-3, -0.5) : rnd(0.2, 1.4), z: Math.sin(a) * v }, birth: show.now - back * d,
              life: rnd(0.3, 0.95), color: mul(air ? color : C.dorado, 2.6), color2: mul(C.dorado, 1.8), size: air ? 0.05 : 0.022, drag: 1.8, turn: 0.6,
            });
          }
          show.flare(p, mul(air ? color : C.amarillo, 1.8), air ? 0.32 : 0.16, 0.04);
          show.lights.glow({ x: p.x, y: p.y + 0.25, z: p.z }, air ? color : C.dorado, air ? 26 : 10);
          if (Math.random() < 9 * d) show.smoke.emit({ p, v: { x: 0, y: 0.2, z: 0 }, birth: show.now, life: 2.6, size: 0.12, grow: 0.25, alpha: 0.14 });
        },
        end: (p) => {
          fig.visible = false;
          for (let k = 0; k < 55; k++) {
            const y = rnd(-1, 1), a = Math.random() * 7, r = Math.sqrt(1 - y * y), v = rnd(3, 7);
            show.sparks.emit({ p, v: { x: Math.cos(a) * r * v, y: y * v, z: Math.sin(a) * r * v }, birth: show.now, life: rnd(0.4, 1), color: mul(color, 3), color2: mul(C.blanco, 2.4), size: 0.08, drag: 2.2, gravity: 4, flicker: Flicker.Strobe });
          }
          show.flare(p, mul(C.blanco, 2.6), 0.9, 0.08);
          show.lights.flash(p, color, 120, 0.3, show.now);
          show.audio.play('pop', p, { gain: 0.8, rate: 1.4, reach: 30, echo: 0.4 });
          show.blast(p, 0.6);
        },
      });
    }
    flock.update(dt);
    if (i >= swarm.length && !flock.busy) it.spend();
  };
}

/** Tronido seco: puro golpe. */
export const rata = (it: Item) => bang(it, 1.9, 1.35);

/** Tierra levantada: con color propio, porque pasado el destello no queda luz que la muestre. */
const DUST: RGB = [0.62, 0.5, 0.4];

/** El tronido más fuerte que se pone en el suelo: levanta un anillo de polvo y a los vecinos. */
export function mamarata(it: Item) {
  const { show } = it, p = it.world(0, 0.2, 0);
  bang(it, 8);
  show.audio.play('boom', p, { gain: 1.9, rate: 0.62, reach: 70, echo: 1 });
  show.flare(p, mul(C.naranja, 0.5), 9, 0.3);
  show.lights.burst({ x: p.x, y: p.y + 3, z: p.z }, C.naranja, 1.5, 0.5, show.now);
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2, s = rnd(7, 9.5);
    show.smoke.emit({ p: { x: p.x + Math.cos(a) * 0.5, y: p.y + 0.4, z: p.z + Math.sin(a) * 0.5 }, v: { x: Math.cos(a) * s, y: rnd(0.2, 0.9), z: Math.sin(a) * s }, birth: show.now, life: rnd(4, 6), size: 0.6, grow: 0.6, alpha: 0.5, drag: 1.7, color: DUST });
  }
  // La columna que queda subiendo.
  for (let i = 0; i < 26; i++) {
    show.smoke.emit({ p: { x: p.x + rnd(-0.4, 0.4), y: p.y + rnd(0, 1.5), z: p.z + rnd(-0.4, 0.4) }, v: { x: rnd(-0.5, 0.5), y: rnd(2, 7), z: rnd(-0.5, 0.5) }, birth: show.now, life: rnd(6, 9), size: 0.7, grow: 0.6, alpha: 0.42, drag: 1, color: DUST });
  }
}

const leaf = [0xa98a4e, 0x8c6d36, 0xc2a566, 0x75602f].map((c) => new THREE.Color(c));

/** Truena y avienta por todos lados la hoja de plátano en la que venía envuelta. */
export function chapana(it: Item) {
  const { show } = it, N = 46, FALL = 9;
  const from = it.world(0, 0.08, 0);
  bang(it, 2.3, 0.82);
  const shape = new THREE.PlaneGeometry(0.075, 0.19, 1, 3).rotateX(-Math.PI / 2);
  // Un poco curva, como hoja seca.
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i++) at.setY(i, 0.9 * at.getZ(i) ** 2);
  shape.computeVertexNormals();
  const bits = new THREE.InstancedMesh(shape, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }), N);
  bits.position.copy(from);
  bits.castShadow = true;
  bits.frustumCulled = false;
  it.group.parent!.add(bits);
  it.extras.push(bits);
  const wind = { ...WIND };
  const all = Array.from({ length: N }, (_, i) => {
    bits.setColorAt(i, leaf[i % leaf.length]);
    const a = Math.random() * 7, s = rnd(1.5, 9);
    return { p: from.clone(), v: new THREE.Vector3(Math.cos(a) * s, rnd(3, 11), Math.sin(a) * s), spin: new THREE.Vector3(rnd(-9, 9), rnd(-4, 4), rnd(-9, 9)), e: new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6)), size: rnd(0.45, 1.15), sway: rnd(0, 7), down: false };
  });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  it.run((t, dt) => {
    all.forEach((b, i) => {
      if (!b.down) {
        // Pesan casi nada: el aire las frena enseguida y bajan planeando.
        const k = 1 - Math.exp(-dt * 2.6);
        b.v.x += (wind.x * 0.7 + Math.sin(t * 3.1 + b.sway) * 0.9 - b.v.x) * k;
        b.v.z += (wind.z * 0.7 + Math.cos(t * 2.7 + b.sway) * 0.9 - b.v.z) * k;
        b.v.y += (-1.5 - b.v.y) * k;
        const next = b.p.clone().addScaledVector(b.v, dt);
        const floor = show.world.water?.(next.x, next.z) ? show.world.waterline + 0.04 : show.place.height(next.x, next.z) + 0.012;
        if (show.world.hit(b.p, next)) b.v.set(0, Math.min(0, b.v.y), 0);
        else b.p.copy(next);
        const calm = Math.max(0.25, 1 - t / 3);
        b.e.x += b.spin.x * calm * dt;
        b.e.y += b.spin.y * calm * dt;
        b.e.z += b.spin.z * calm * dt;
        if (b.p.y <= floor) {
          b.p.y = floor;
          b.e.set(rnd(-0.12, 0.12), b.e.y, rnd(-0.12, 0.12));
          b.down = true;
        }
      }
      bits.setMatrixAt(i, m.compose(b.p.clone().sub(from), q.setFromEuler(b.e), new THREE.Vector3().setScalar(b.size)));
    });
    bits.instanceMatrix.needsUpdate = true;
    if (t > FALL || all.every((b) => b.down)) it.spend();
  });
}

/** Salva de 21: cada tubo escupe una llamarada y un aro de humo, a paso de saludo. */
export function camaretazos(it: Item) {
  const { show } = it;
  let i = 0;
  it.effect = (t) => {
    for (; i < SALUTE && t >= saluteAt(i); i++) {
      const p = it.world(0, 0.2, -(i / (SALUTE - 1)) * SALUTE_LENGTH), last = i === SALUTE - 1;
      it.focus = p;
      thunder(show, p, last ? 3.4 : 1.7, 0.8);
      for (let k = 0; k < 70; k++) {
        const s = rnd(6, 24);
        show.sparks.emit({ p, v: { x: rnd(-0.09, 0.09) * s, y: s, z: rnd(-0.09, 0.09) * s }, birth: show.now, life: rnd(0.15, 0.6), color: mul(C.amarillo, 4), color2: mul(C.naranja, 2.4), size: 0.04, drag: 3, trail: 0.05 });
      }
      show.flare({ x: p.x, y: p.y + 0.8, z: p.z }, mul(C.naranja, 1.6), 0.9, 0.1);
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        show.smoke.emit({ p: { x: p.x + Math.cos(a) * 0.22, y: p.y + 0.5, z: p.z + Math.sin(a) * 0.22 }, v: { x: Math.cos(a) * 0.8, y: 4.6, z: Math.sin(a) * 0.8 }, birth: show.now, life: rnd(4, 5), size: 0.2, grow: 0.22, alpha: 0.3, drag: 0.9 });
      }
    }
    if (i >= SALUTE && t > saluteAt(SALUTE - 1) + 0.4) it.spend();
  };
}
