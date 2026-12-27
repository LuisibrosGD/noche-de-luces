import * as THREE from 'three';
import type { Vec } from './core/ballistics';
import { tossed, type Toss } from './core/crowdRules';
import { Jump } from './core/jump';
import type { Box, Place } from './world/place';

const EYE = 1.62;
const RADIUS = 0.28;
/** Altura de los ojos sentado en el piso, segundos que se queda ahí y cuántos tarda en pararse. */
const SEAT = { eye: 0.78, stay: 0.9, rise: 0.8 };
/** Segundos de respiro entre un vuelo y otro. */
const REST = 5;

/** Caminar, mirar, agacharse y temblar. */
export class Player {
  readonly pos = new THREE.Vector3(0.6, 0, 9);
  yaw = 0;
  pitch = 0.02;
  crouch = false;
  onStep: (p: THREE.Vector3) => void = () => {};
  onLand: (p: THREE.Vector3) => void = () => {};
  /** Cayó sentado después de salir volando. */
  onCrash: (p: THREE.Vector3) => void = () => {};
  private flight: (Toss & { from: Vec; t: number; lean: number }) | null = null;
  /** Metros sobre el suelo durante el vuelo y segundos desde que cayó. */
  private lift = 0;
  private since = 99;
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
    this.steady();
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

  /** Sale volando, si no viene ya de otro vuelo. */
  hurl(t: Toss) {
    this.flight = { ...t, from: { x: this.pos.x, y: this.floor, z: this.pos.z }, t: 0, lean: Math.random() < 0.5 ? 1 : -1 };
  }

  /** Corta el vuelo y lo deja de pie. */
  steady() {
    this.flight = null;
    this.lift = 0;
    this.since = 99;
  }

  get flying() { return !!this.flight; }
  /** Ya se paró y pasó un rato desde su último vuelo. */
  get rested() { return !this.flight && this.since > SEAT.stay + SEAT.rise + REST; }
  /** Metros que lo separan del suelo. */
  get height() { return this.lift + this.air.height; }
  /** Cuánto va del vuelo, de 0 a 1. */
  get soaring() { return this.flight ? Math.min(1, this.flight.t / this.flight.time) : 0; }
  /** Qué tan sentado está en el piso, de 0 a 1. */
  get seated() {
    const k = Math.min(1, Math.max(0, (this.since - SEAT.stay) / SEAT.rise));
    return 1 - k * k * (3 - 2 * k);
  }

  jump() {
    if (!this.crouch && !this.flight && this.seated < 0.1) this.air.start();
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
    // Volando o en el piso no camina.
    const still = !!this.flight || this.seated > 0.4;
    const k = (...c: string[]) => (!still && c.some((x) => this.keys.has(x)) ? 1 : 0);
    const f = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
    const s = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
    const speed = (this.crouch ? 0.9 : k('ShiftLeft', 'ShiftRight') ? 5.6 : 2.9) / Math.max(1, Math.hypot(f, s));
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const ease = 1 - Math.exp(-dt * 11);
    this.vel.x += ((s * cos - f * sin) * speed - this.vel.x) * ease;
    this.vel.y += ((-f * cos - s * sin) * speed - this.vel.y) * ease;
    if (this.flight) this.soar(this.flight, dt);
    else this.since += dt;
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
    const pace = this.air.grounded && !this.flight ? this.vel.length() : 0;
    const before = Math.floor(this.walked / 0.78);
    this.walked += pace * dt;
    if (Math.floor(this.walked / 0.78) !== before) this.onStep(this.pos);
    this.floor += (this.place.height(this.pos.x, this.pos.z) - this.floor) * (1 - Math.exp(-dt * 14));
    this.eye += ((this.crouch ? 1.02 : EYE) - (EYE - SEAT.eye) * (this.flight ? 0 : this.seated) * (this.crouch ? 0.4 : 1) - this.eye) * (1 - Math.exp(-dt * 9));
    this.shake *= Math.exp(-dt * 3.2);
    const q = this.shake * this.shake;
    const n = (a: number) => Math.sin(time * a) * Math.sin(time * a * 0.63 + a);
    const bob = Math.min(1, pace / 3) * 0.022;
    this.camera.position.set(
      this.pos.x + n(71) * q * 0.09,
      this.floor + this.eye + this.height - this.dip + Math.sin((this.walked / 0.78) * Math.PI * 2) * bob + n(83) * q * 0.09,
      this.pos.z,
    );
    // Se ladea al volar, pero no da la maroma completa: vista desde adentro marearía.
    const tip = Math.sin(this.soaring * Math.PI), lean = this.flight ? this.flight.lean * 0.26 * tip : 0;
    this.camera.rotation.set(this.pitch + n(61) * q * 0.06, this.yaw + n(53) * q * 0.06, n(47) * q * 0.07 + lean, 'YXZ');
  }

  private soar(f: NonNullable<Player['flight']>, dt: number) {
    f.t = Math.min(f.time, f.t + dt);
    const q = tossed(f.from, f, f.t);
    this.pos.x = q.x;
    this.pos.z = q.z;
    this.vel.set(0, 0);
    this.floor = this.place.height(q.x, q.z);
    this.lift = Math.max(0, q.y - this.floor);
    if (f.t < f.time) return;
    this.flight = null;
    this.lift = 0;
    this.since = 0;
    this.dip = 0.16;
    this.addShake(0.42);
    this.onCrash(this.pos);
  }
}
