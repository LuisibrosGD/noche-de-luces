import * as THREE from 'three';
import { Jump } from './core/jump';
import type { Box, Place } from './world/place';

const EYE = 1.62;
const RADIUS = 0.28;

/** Caminar, mirar, agacharse y temblar. */
export class Player {
  readonly pos = new THREE.Vector3(0.6, 0, 9);
  yaw = 0;
  pitch = 0.02;
  crouch = false;
  onStep: (p: THREE.Vector3) => void = () => {};
  onLand: (p: THREE.Vector3) => void = () => {};
  private air = new Jump();
  /** Cuánto se flexionan las rodillas al caer, en metros. */
  private dip = 0;
  /** Cosas colocadas que estorban el paso, además de las de la calle. */
  extra: Box[] = [];
  private keys = new Set<string>();
  private vel = new THREE.Vector2();
  private eye = EYE;
  private floor = 0;
  private walked = 0;
  private shake = 0;

  private place!: Place;

  constructor(private camera: THREE.PerspectiveCamera) {}

  enter(place: Place) {
    this.place = place;
    const { x, z, yaw } = place.spawn;
    this.pos.set(x, 0, z);
    this.yaw = yaw;
    this.pitch = -0.12;
    this.floor = place.height(x, z);
    this.extra = [];
  }

  key(code: string, down: boolean) {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }

  pressed(...codes: string[]) { return codes.some((c) => this.keys.has(c)); }

  releaseKeys() { this.keys.clear(); }

  look(dx: number, dy: number) {
    this.yaw -= dx;
    this.pitch = Math.max(-1.52, Math.min(1.52, this.pitch - dy));
  }

  jump() {
    if (!this.crouch) this.air.start();
  }

  addShake(v: number) { this.shake = Math.min(1, Math.max(this.shake, v)); }

  /** Altura del suelo bajo los pies. */
  get ground() { return this.floor; }

  get velocity() { return { x: this.vel.x, z: this.vel.y }; }

  private within(b: Box) {
    const { x, z } = this.pos;
    return x > b.x0 - RADIUS && x < b.x1 + RADIUS && z > b.z0 - RADIUS && z < b.z1 + RADIUS;
  }

  private blocked(x: number, z: number) {
    const inside = (b: Box) => x > b.x0 - RADIUS && x < b.x1 + RADIUS && z > b.z0 - RADIUS && z < b.z1 + RADIUS;
    // Si algo se colocó encima del jugador, puede salir caminando.
    return this.place.solids.some(inside) || this.extra.some((b) => inside(b) && !this.within(b));
  }

  update(dt: number, time: number) {
    const k = (...c: string[]) => (c.some((x) => this.keys.has(x)) ? 1 : 0);
    const f = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
    const s = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
    const speed = (this.crouch ? 0.9 : k('ShiftLeft', 'ShiftRight') ? 5.6 : 2.9) / Math.max(1, Math.hypot(f, s));
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const ease = 1 - Math.exp(-dt * 11);
    this.vel.x += ((s * cos - f * sin) * speed - this.vel.x) * ease;
    this.vel.y += ((-f * cos - s * sin) * speed - this.vel.y) * ease;
    // Cada eje por separado, para resbalar junto a las paredes en vez de quedarse pegado.
    const nx = this.pos.x + this.vel.x * dt;
    if (!this.blocked(nx, this.pos.z)) this.pos.x = nx;
    const nz = this.pos.z + this.vel.y * dt;
    if (!this.blocked(this.pos.x, nz)) this.pos.z = nz;

    if (this.air.update(dt)) {
      this.dip = 0.09;
      this.onLand(this.pos);
    }
    this.dip *= Math.exp(-dt * 9);
    // En el aire no hay pasos ni balanceo.
    const pace = this.air.grounded ? this.vel.length() : 0;
    const before = Math.floor(this.walked / 0.78);
    this.walked += pace * dt;
    if (Math.floor(this.walked / 0.78) !== before) this.onStep(this.pos);
    this.floor += (this.place.height(this.pos.x, this.pos.z) - this.floor) * (1 - Math.exp(-dt * 14));
    this.eye += ((this.crouch ? 1.02 : EYE) - this.eye) * (1 - Math.exp(-dt * 9));
    this.shake *= Math.exp(-dt * 3.2);
    const q = this.shake * this.shake;
    const n = (a: number) => Math.sin(time * a) * Math.sin(time * a * 0.63 + a);
    const bob = Math.min(1, pace / 3) * 0.022;
    this.camera.position.set(
      this.pos.x + n(71) * q * 0.09,
      this.floor + this.eye + this.air.height - this.dip + Math.sin((this.walked / 0.78) * Math.PI * 2) * bob + n(83) * q * 0.09,
      this.pos.z,
    );
    this.camera.rotation.set(this.pitch + n(61) * q * 0.06, this.yaw + n(53) * q * 0.06, n(47) * q * 0.07, 'YXZ');
  }
}
