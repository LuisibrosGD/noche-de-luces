import * as THREE from 'three';
import type { Vec } from './core/ballistics';
import type { LoopHandle } from './engine/audio';
import { sparklerModel } from './items/models';
import { C, mul, rnd } from './items/palette';
import type { Show } from './items/show';

export const skin = new THREE.MeshStandardMaterial({ color: 0xa8714c, roughness: 0.75 });
const sleeve = new THREE.MeshStandardMaterial({ color: 0x26364a, roughness: 0.95 });
const plastic = new THREE.MeshStandardMaterial({ color: 0xc8231c, roughness: 0.3 });
const steel = new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.3, metalness: 0.8 });
const SPARKLER_LIFE = 45;

/** Lo que dispara mientras se sostiene, y cuánto lo empujó el último tiro. */
export interface Wield { type: 'varita' | 'bazuca'; kick: number }
/** Dónde va respecto a los ojos y a qué altura de su tubo se agarra. Abajo y a la derecha, para dejar libre el cielo. */
const HOLD = { varita: { x: 0.215, y: -0.245, z: -0.34, grip: 0.09 }, bazuca: { x: 0.25, y: -0.27, z: -0.5, grip: -0.14 } };
/** Acuesta un modelo que apunta hacia arriba para que apunte al frente. */
const AHEAD = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const FIST = AHEAD.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 3));

/** Puño cerrado alrededor del eje y, con el antebrazo hacia el jugador. */
function fist(mirror: number) {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x * mirror, y, z);
    o.rotation.set(rx, ry * mirror, rz * mirror);
    g.add(o);
  };
  const palm = new THREE.SphereGeometry(0.042, 20, 14);
  palm.scale(0.85, 1.12, 0.95);
  add(palm, skin, 0.026, 0, 0.018);
  for (let i = 0; i < 4; i++) {
    const y = 0.031 - i * 0.0195;
    const curl = new THREE.TorusGeometry(0.021, 0.0105 - i * 0.0006, 10, 16, Math.PI * 1.25);
    add(curl, skin, 0.002, y, 0, Math.PI / 2, 0, 0.7);
  }
  add(new THREE.CapsuleGeometry(0.0115, 0.036, 6, 12), skin, 0.004, 0.047, 0.014, 0.9, 0, 0.5);
  return g;
}

/** Antebrazo que se estira del codo, fijo junto al cuerpo, a la muñeca. */
export class Arm {
  readonly group = new THREE.Group();
  constructor(private elbow: THREE.Vector3) {
    const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.066, 0.86, 20), sleeve);
    cloth.position.y = -0.07;
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.031, 0.2, 18), skin);
    wrist.position.y = 0.42;
    this.group.add(cloth, wrist);
  }
  follow(hand: THREE.Vector3) {
    const d = hand.clone().sub(this.elbow);
    const len = d.length();
    this.group.position.copy(this.elbow).addScaledVector(d, 0.5);
    this.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(len));
    this.group.scale.set(1, len, 1);
  }
}

/** Lo que se ve de uno mismo: encendedor en la derecha y bengala en la izquierda. */
export class Hands {
  private right = new THREE.Group();
  private left = new THREE.Group();
  private stick = sparklerModel();
  private armR = new Arm(new THREE.Vector3(0.42, -0.62, 0.05));
  private armL = new Arm(new THREE.Vector3(-0.42, -0.72, 0.02));
  private lighter = new THREE.Group();
  private swing = 0;
  private raise = 0;
  private raiseL = 0;
  private litAt = -1;
  private hiss: LoopHandle | null = null;
  private debt = 0;
  private prevTip = new THREE.Vector3();
  /** Marca, en la cámara, de dónde queda lo que dispara. */
  private gun = new THREE.Object3D();
  private lift = 0;

  constructor(private camera: THREE.PerspectiveCamera, private show: Show) {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.0125, 0.055, 6, 14), plastic);
    body.position.y = 0.018;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0125, 0.02, 14), steel);
    cap.position.y = 0.064;
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.014, 12).rotateZ(Math.PI / 2), steel);
    wheel.position.set(0, 0.077, 0.006);
    this.lighter.add(body, cap, wheel);
    this.right.add(fist(1), this.lighter);
    this.left.add(fist(-1), this.stick.group);
    this.left.rotation.set(-0.42, 0, 0.12);
    camera.add(this.right, this.left, this.armR.group, this.armL.group, this.gun);
  }

  /** Con el dron en el aire no se ven las manos. */
  hide() {
    for (const g of [this.right, this.left, this.armR.group, this.armL.group]) g.visible = false;
    this.raise = this.raiseL = 0;
  }

  get sparkling() { return this.litAt >= 0; }

  lightSparkler() {
    if (this.sparkling) return false;
    this.litAt = this.show.now;
    this.stick.group.visible = true;
    this.stick.burn(0);
    this.raiseL = 0;
    return true;
  }

  dropSparkler() {
    this.hiss?.stop();
    this.hiss = null;
    this.litAt = -1;
  }

  /** Dónde queda lo que se sostiene en la mano derecha. */
  grip() {
    return { p: this.right.localToWorld(new THREE.Vector3(0, 0.03, 0)), q: this.right.getWorldQuaternion(new THREE.Quaternion()) };
  }

  /** Dónde queda lo que dispara. */
  aiming() { return { p: this.gun.getWorldPosition(new THREE.Vector3()), q: this.gun.getWorldQuaternion(new THREE.Quaternion()) }; }

  throwing() { this.swing = 0.22; }

  /** Sostiene lo que dispara: la varita con la derecha; la bazuca, al hombro y con las dos. */
  private shoulder(dt: number, { type, kick }: Wield) {
    const { gun, right, left } = this, h = HOLD[type], heavy = type === 'bazuca', ease = 1 - Math.exp(-dt * 8);
    this.lift += (1 - this.lift) * ease;
    const t = this.show.now, down = 1 - this.lift, back = kick * (heavy ? 0.034 : 0.026);
    gun.position.set(h.x + Math.sin(t * 1.3) * 0.0016, h.y - down * 0.42 + Math.sin(t * 0.9 + 1) * 0.0022, h.z + back);
    gun.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), kick * 0.035 - down * 0.7).multiply(AHEAD);
    gun.updateMatrix();
    const at = (y: number, z: number) => new THREE.Vector3(0, y, z).applyMatrix4(gun.matrix);
    this.lighter.visible = false;
    this.raise = 1;
    right.visible = true;
    right.position.copy(at(h.grip, heavy ? -0.105 : 0));
    if (heavy) right.rotation.set(-0.2, 0, 0);
    else right.quaternion.copy(FIST);
    this.armR.group.visible = true;
    this.armR.follow(right.position.clone().add(new THREE.Vector3(0.03, -0.015, 0.03)));
    if (!heavy) return;
    this.stick.group.visible = false;
    this.raiseL = 1;
    left.visible = true;
    left.position.copy(at(0.32, -0.11));
    left.rotation.set(0, 0, 0.05);
    this.armL.group.visible = true;
    this.armL.follow(left.position.clone().add(new THREE.Vector3(-0.03, -0.015, 0.03)));
  }

  /** `reach`: punta de la mecha que se está encendiendo; `ready`: hay algo al alcance. */
  update(dt: number, reach: Vec | null, ready: boolean, carrying: boolean, wield: Wield | null = null) {
    const ease = (v: number) => 1 - Math.exp(-dt * v);
    this.camera.updateMatrixWorld();

    if (wield) this.shoulder(dt, wield);
    else {
      this.lift = 0;
      this.lead(dt, reach, ready, carrying);
    }
    if (wield?.type === 'bazuca') return;

    this.raiseL += ((this.sparkling ? 1 : 0) - this.raiseL) * ease(6);
    this.left.visible = this.raiseL > 0.02;
    this.left.position.set(-0.2, -0.62 + 0.4 * this.raiseL, -0.5);
    this.left.rotation.set(-0.42, 0, 0.12);
    if (reach && this.sparkling) this.left.position.z -= 0.18;
    this.glitter(dt);
  }

  /** La derecha: el encendedor o lo que se va a aventar. */
  private lead(dt: number, reach: Vec | null, ready: boolean, carrying: boolean) {
    const { show, camera } = this, ease = (v: number) => 1 - Math.exp(-dt * v);
    this.swing = Math.max(0, this.swing - dt);
    this.lighter.visible = !carrying && this.swing === 0;
    const want = carrying || this.swing > 0 ? 1 : reach && !this.sparkling ? 1 : ready && !this.sparkling ? 0.72 : 0;
    this.raise += (want - this.raise) * ease(9);
    this.right.visible = this.raise > 0.02;
    const rest = new THREE.Vector3(0.24, -0.55 + 0.33 * Math.min(1, this.raise / 0.72), -0.46);
    if (reach && !this.sparkling) {
      // La llama va hacia la mecha hasta donde alcanza el brazo.
      const t = camera.worldToLocal(new THREE.Vector3(reach.x, reach.y, reach.z));
      t.y -= 0.115;
      if (t.length() > 0.95) t.setLength(0.95);
      rest.copy(t);
    }
    if (carrying) rest.set(0.27, -0.13, -0.46);
    else if (this.swing > 0) rest.set(0.05, -0.06, -0.82);
    this.right.position.lerp(rest, ease(this.swing > 0 ? 26 : 10));
    this.right.rotation.set(-camera.rotation.x * 0.8, 0, 0.1);
    this.armR.group.visible = this.right.visible;
    this.armR.follow(this.right.position.clone().add(new THREE.Vector3(0.03, -0.01, 0.03)));
    if (reach && !this.sparkling) {
      const f = this.right.localToWorld(new THREE.Vector3(0, 0.1, 0));
      const h = rnd(0.9, 1.1);
      show.flare(f, mul(C.naranja, 1.6), 0.03 * h, 0.03);
      show.flare({ x: f.x, y: f.y + 0.012, z: f.z }, mul(C.amarillo, 1.8), 0.017 * h, 0.03);
      show.flare({ x: f.x, y: f.y - 0.012, z: f.z }, mul(C.azul, 0.9), 0.012, 0.03);
      show.lights.glow({ x: f.x, y: f.y + 0.22, z: f.z }, C.dorado, 0.3 * h);
    }
  }

  /** La izquierda, con su bengala. */
  private glitter(dt: number) {
    const { show, camera } = this;
    this.armL.group.visible = this.left.visible;
    this.armL.follow(this.left.position.clone().add(new THREE.Vector3(-0.03, -0.01, 0.03)));
    if (!this.sparkling) return;
    const t = (show.now - this.litAt) / SPARKLER_LIFE;
    if (t >= 1) return this.dropSparkler();
    camera.updateMatrixWorld();
    const tip = this.stick.group.localToWorld(new THREE.Vector3(0, this.stick.burn(t), 0));
    this.hiss ??= show.audio.loop('hiss', tip, 0.55, 1.3);
    this.hiss.move(tip);
    if (this.debt === 0) this.prevTip.copy(tip);
    this.debt += 620 * dt;
    for (; this.debt >= 1; this.debt--) {
      const y = rnd(-1, 1), a = Math.random() * 7, r = Math.sqrt(1 - y * y), s = rnd(0.5, 2.7);
      // Se reparten entre la punta anterior y la actual para dejar un trazo continuo al mover la mano.
      const p = tip.clone().lerp(this.prevTip, Math.random());
      show.sparks.emit({
        p, v: { x: Math.cos(a) * r * s, y: y * s + 0.3, z: Math.sin(a) * r * s }, birth: show.now - Math.random() * dt,
        life: rnd(0.07, 0.3), color: mul(C.amarillo, 3.4), color2: mul(C.naranja, 2.4), size: 0.0042, drag: 4, gravity: 6, trail: 0.022,
      });
    }
    this.debt = Math.max(this.debt, 1e-6);
    this.prevTip.copy(tip);
    show.flare(tip, mul(C.blanco, 2.2), 0.028 * rnd(0.8, 1.15), 0.05);
    show.flare(tip, mul(C.dorado, 0.35), 0.13 * rnd(0.85, 1.1), 0.05);
    // Un poco adelante de la punta: pegada a la mano la quemaría de blanco.
    const ahead = camera.localToWorld(this.left.position.clone().add(new THREE.Vector3(0, 0.4, -0.35)));
    show.lights.glow(ahead, [1, 0.72, 0.42], 4 * rnd(0.75, 1.15));
    if (Math.random() < 5 * dt) show.smoke.emit({ p: tip, v: { x: 0, y: 0.35, z: 0 }, birth: show.now, life: 1.6, size: 0.03, grow: 0.14, alpha: 0.12 });
  }
}
