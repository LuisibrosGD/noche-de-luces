import * as THREE from 'three';
import { Body } from '../core/body';
import type { Vec } from '../core/ballistics';
import type { LoopHandle } from '../engine/audio';
import { castillo, castillon } from './castle';
import { bang, candela, cohete, torta, tuya, volcan } from './effects';
import { buscapies, cascada, puente, trompo } from './ground';
import { type Cake } from '../core/cake';
import { RACKS } from '../core/battery';
import { type Caliber, CLASSIC, shellOf } from '../core/shells';
import { TORTA_BOX, type TortaSize, USUAL } from '../core/torta';
import { buildModel, dressCake, dressMortar, dressRack, dressTorta, dressVarita, isRocket, paintCan, rocketBody, SPECS, type ItemType } from './models';
import { drones, humo, paracaidas, silbador, tapete } from './fiesta';
import { type VaritaSize, VARITAS } from '../core/varita';
import { HANDHELD } from '../core/catalog';
import { bazuca, varita } from './handheld';
import { C, mul, rnd } from './palette';
import type { Show } from './show';
import { barril, bateria, bomba, loadShell, matrioska } from './big';
import { pavoreal } from './pavo';
import { abejitas, avellanas, camaretazos, chapana, llorona, mamarata, rata } from './peru';
import { bote, cantoya, pinata, torito } from './toys';

const FUSE_STEPS = 24;
const fuseMaterial = new THREE.MeshStandardMaterial({ color: 0x3f8a4a, roughness: 0.9 });
/** Segundos que un artículo gastado permanece en la calle. */
const LINGER = 30;

/** Qué hace cada uno cuando se consume su mecha. */
const EFFECTS: Record<ItemType, (it: Item) => void> = {
  petardo: (it) => bang(it, 1),
  paloma: (it) => bang(it, 2.6),
  bengala: (it) => it.spend(),
  volcan, cohete, candela, torta, buscapies, trompo, cascada, puente, castillo, bote, cantoya, pinata, torito, barril, bomba, matrioska, bateria,
  paracaidas, silbador, tapete, humo, drones,
  llorona, avellanas, abejitas, rata, mamarata, chapana, camaretazos, castillon, pavoreal, varita, bazuca,
  tuya1: tuya, tuya2: tuya, tuya3: tuya, tuya4: tuya, tuya5: tuya, tuya6: tuya,
};

/** Chisporroteo de una mecha encendida en `p`. */
export function fuseSpit(show: Show, p: Vec, dt: number, strength = 1) {
  const n = 110 * strength * dt;
  for (let i = Math.floor(n + Math.random()); i > 0; i--) {
    const a = Math.random() * 7;
    const s = rnd(0.4, 1.7);
    show.sparks.emit({
      p, v: { x: Math.cos(a) * s, y: rnd(-0.2, 1.5), z: Math.sin(a) * s }, birth: show.now, life: rnd(0.1, 0.38),
      color: mul(C.dorado, 4), color2: mul(C.naranja, 2), size: 0.012, drag: 3, trail: 0.03,
    });
  }
  show.flare(p, mul(C.amarillo, 1.2), 0.05 * rnd(0.7, 1.2), 0.04);
  show.lights.glow(p, C.dorado, 0.55 * strength * rnd(0.6, 1.2));
  if (Math.random() < 9 * dt) {
    show.smoke.emit({ p, v: { x: 0, y: 0.35, z: 0 }, birth: show.now, life: rnd(1.4, 2.4), size: 0.05, grow: 0.16, alpha: 0.22 });
  }
}

/** Lo que distingue a uno de otro del mismo tipo. */
export interface Make {
  /** Receta, si es una torta del jugador. */
  cake?: Cake | null;
  /** Pulgadas, si es una bomba. */
  caliber?: Caliber | null;
  /** Cuál de `RACKS`, si es una batería. */
  rack?: number | null;
  /** Cuántos tiros, si es una torta de las de siempre. */
  shots?: TortaSize | null;
  /** Cuántos tiros, si es una varita. */
  wand?: VaritaSize | null;
}

export type State = 'idle' | 'fuse' | 'active' | 'spent';

/** Cómo se llama, con lo que lo distingue de otros iguales. */
export function nameOf(type: ItemType, { cake, caliber, rack, shots, wand }: Make) {
  if (type === 'varita') return `Varita de ${wand ?? VARITAS[0]} tiros`;
  if (type === 'torta') return `Torta de ${shots ?? USUAL} tiros`;
  if (type === 'bomba') return `Bomba de ${caliber ?? CLASSIC} pulgadas`;
  if (type === 'bateria') return `Batería de ${RACKS[rack ?? 0].tubes} en ${RACKS[rack ?? 0].way}`;
  return cake?.name ?? SPECS[type].name;
}

/** Un artículo desde que se coloca, o se enciende en la mano, hasta que se apaga. */
export class Item {
  readonly group = new THREE.Group();
  state: State = 'idle';
  /** Existe mientras vuela o rueda. */
  body: Body | null = null;
  /** Está en la mano del jugador. */
  held = false;
  /** Quién lo encendió: los retos solo cuentan lo del jugador. */
  owner: 'jugador' | 'vecino' = 'jugador';
  /** Ya no hay nada que dejar en el suelo: se retira de inmediato. */
  gone = false;
  /** Piezas sueltas en la calle (bote, dulces) que se retiran junto con el artículo. */
  extras: THREE.Object3D[] = [];
  /** Dónde arde ahora, si no es donde está colocado: la gente se aparta de aquí. */
  focus: Vec | null = null;
  /** Lo que tiene en el cielo ahora, para que la repetición lo encuadre. */
  sky: Vec | null = null;
  /** Lo soltó el dron, así que no cuenta como aventado. */
  dropped = false;
  /** Pieza que salió volando y aún puede recibir otro golpe. */
  loose: THREE.Object3D | null = null;
  /** Lo que el efecto hace en cada cuadro y lo que hay que apagar si se interrumpe. */
  effect: ((t: number, dt: number) => void) | null = null;
  stopEffect: (() => void) | null = null;
  /** Ya se disparó y quedó listo otra vez, como el mortero de la bomba. */
  reused = false;
  /** Hasta cuándo sigue luciendo en el cielo lo que lanzó, aunque ya esté listo otra vez. */
  shining = 0;
  /** En qué segundo del show programado luce; null si nadie lo programó. */
  cue: number | null = null;
  /** Culatazo del último disparo, si se sostiene: empuja las manos y se apaga solo. */
  kick = 0;
  /** Lo soltaron antes de tiempo: ya no dispara más. */
  quitting = false;
  /** Aviso breve para quien lo sostiene. */
  note = '';
  /** Movimiento mientras espera a que lo enciendan. */
  arrive: (() => void) | null = null;
  private curve: THREE.QuadraticBezierCurve3;
  private fuse: THREE.Mesh;
  private since = 0;
  private hiss: LoopHandle | null = null;
  private spin = 0;
  readonly cake: Cake | null;
  readonly caliber: Caliber | null;
  readonly rack: number | null;
  readonly shots: TortaSize | null;
  readonly wand: VaritaSize | null;
  /** Qué tan grande es respecto a su modelo. */
  readonly size: number;

  constructor(readonly id: number, readonly type: ItemType, position: Vec, yaw: number, readonly show: Show, { cake = null, caliber, rack, shots, wand }: Make = {}) {
    const spec = SPECS[type];
    this.group.position.set(position.x, position.y, position.z);
    this.group.rotation.y = yaw;
    this.cake = cake;
    this.caliber = type === 'bomba' ? caliber ?? CLASSIC : null;
    this.rack = type === 'bateria' ? rack ?? 0 : null;
    this.shots = type === 'torta' ? shots ?? USUAL : null;
    this.wand = type === 'varita' ? wand ?? VARITAS[0] : null;
    this.size = this.caliber ? shellOf(this.caliber).tube : this.shots ? TORTA_BOX[this.shots] : 1;
    this.group.scale.setScalar(this.size);
    this.group.add(buildModel(type));
    if (this.caliber) dressMortar(this.group, this.caliber);
    if (this.rack) dressRack(this.group, this.rack);
    if (isRocket(type)) this.group.add(rocketBody(type));
    if (type === 'humo') paintCan(this.group, id);
    if (cake) dressCake(this.group, cake);
    if (this.shots) dressTorta(this.group, this.shots);
    if (this.wand) dressVarita(this.group, this.wand);
    const a = new THREE.Vector3(...spec.fuseFrom);
    const b = new THREE.Vector3(...spec.fuseTo);
    const bow = Math.abs(a.y - b.y) > 1 ? 0 : 0.03;
    this.curve = new THREE.QuadraticBezierCurve3(a, new THREE.Vector3((a.x + b.x) / 2, bow ? Math.max(a.y, b.y) + bow : (a.y + b.y) / 2, (a.z + b.z) / 2), b);
    this.fuse = new THREE.Mesh(new THREE.TubeGeometry(this.curve, FUSE_STEPS, 0.0045, 6), fuseMaterial);
    this.fuse.visible = !spec.electric;
    this.group.add(this.fuse);
    this.group.updateMatrixWorld(true);
    if (type === 'bomba') loadShell(this);
  }

  get spec() { return SPECS[this.type]; }
  get name() { return nameOf(this.type, this); }
  /** Radio que ocupa en el suelo. */
  get room() { return this.spec.room * this.size; }

  world(x: number, y: number, z: number) {
    return this.group.localToWorld(new THREE.Vector3(x, y, z));
  }

  /** Punta de la mecha: donde se acerca el encendedor y donde se atan las uniones. */
  tip(): THREE.Vector3 {
    return this.world(...this.spec.fuseTo);
  }

  ignite() {
    if (this.state !== 'idle') return false;
    this.state = 'fuse';
    this.since = this.show.now;
    if (this.spec.electric) this.show.audio.play('click', this.tip(), { gain: 0.7, rate: 1.6 });
    else this.hiss = this.show.audio.loop('hiss', this.tip(), 0.5, 1.15);
    return true;
  }

  /** Enciende sin esperar la mecha, como en los shows que se disparan con cables. */
  fire() {
    if (this.state !== 'idle') return false;
    this.start();
    return true;
  }

  carry(p: THREE.Vector3, q: THREE.Quaternion) {
    this.group.position.copy(p);
    this.group.quaternion.copy(q);
  }

  toss(v: Vec) {
    const { x, y, z } = this.group.position;
    this.held = false;
    this.body = new Body({ x, y, z }, v, 0.035);
    this.spin = rnd(9, 15);
  }

  /** Sale de las manos: deja de disparar y cae a los pies. Lo que ya va volando sigue su camino. */
  letGo(v: Vec) {
    this.held = false;
    this.quitting = true;
    this.note = '';
    if (this.state === 'fuse') {
      this.hiss?.stop();
      this.hiss = null;
      this.fuse.visible = false;
      this.spend();
    }
    const { x, y, z } = this.group.position, { world } = this.show, thick = this.type === 'bazuca' ? 0.1 : 0.04, body = new Body({ x, y, z }, v, thick, 0.25);
    let last = this.show.now;
    const until = last + 4;
    this.spin = 4;
    this.arrive = () => {
      const { now } = this.show;
      this.tumble(body, now - last);
      last = now;
      if (body.p.y < world.waterline + thick + 0.05 && world.water?.(body.p.x, body.p.z)) {
        this.drown(body.p);
        this.group.visible = false;
        this.arrive = null;
      } else if (now > until) this.arrive = null;
    };
  }

  /** Devuelve false cuando ya hay que retirarlo. */
  update(dt: number): boolean {
    if (this.gone) return false;
    this.arrive?.();
    this.kick *= Math.exp(-dt * 13);
    const t = this.show.now - this.since;
    if (this.state === 'fuse') {
      if (this.body) {
        this.tumble(this.body, dt);
        const p = this.body.p, { world } = this.show;
        if (p.y < world.waterline + 0.08 && world.water?.(p.x, p.z)) return this.drown(p);
      }
      const left = 1 - t / this.spec.fuse;
      if (left <= 0) this.start();
      else if (!this.spec.electric) {
        this.fuse.geometry.setDrawRange(0, Math.ceil(left * FUSE_STEPS) * 36);
        const p = this.group.localToWorld(this.curve.getPoint(left));
        this.hiss?.move(p);
        fuseSpit(this.show, p, dt);
      }
    } else if (this.state === 'active') {
      this.effect?.(t, dt);
    } else if (this.state === 'spent') {
      if (t > LINGER) {
        const k = 1 - (t - LINGER);
        if (k <= 0) return false;
        this.group.scale.setScalar(k * this.size);
        for (const o of this.extras) o.scale.setScalar(k);
      }
    }
    return true;
  }

  /** El mar le apaga la mecha. */
  private drown(p: Vec) {
    this.show.audio.play('splash', p, { gain: 0.9, reach: 14, echo: 0.1 });
    this.show.puffs(p, 5, { spread: 0.1, speed: 0.4, size: 0.12, grow: 0.3, alpha: 0.22, life: 2 });
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 7, s = rnd(0.3, 1.4);
      this.show.sparks.emit({ p: { x: p.x, y: p.y, z: p.z }, v: { x: Math.cos(a) * s, y: rnd(1, 2.8), z: Math.sin(a) * s }, birth: this.show.now, life: rnd(0.3, 0.6), color: [0.1, 0.13, 0.16], size: 0.02, solid: false });
    }
    return false;
  }

  /** Pone en marcha `effect` aunque el artículo estuviera apagado o ya gastado. */
  run(effect: (t: number, dt: number) => void) {
    this.hiss?.stop();
    this.hiss = null;
    this.fuse.visible = false;
    this.state = 'active';
    this.since = this.show.now;
    this.effect = effect;
  }

  private tumble(body: Body, dt: number) {
    const knock = body.step(dt, this.show.world);
    this.group.position.set(body.p.x, body.p.y - 0.01, body.p.z);
    if (knock) this.show.audio.play('step', body.p, { gain: Math.min(0.7, knock * 0.12), rate: 2, echo: 0.1 });
    const speed = Math.hypot(body.v.x, body.v.y, body.v.z);
    if (speed > 0.8) this.group.rotateX(this.spin * Math.min(1, speed / 6) * dt);
    else {
      // Ya casi quieto, se acomoda de costado.
      const lying = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, this.id, this.type === 'petardo' || this.type === 'chapana' || HANDHELD.includes(this.type) ? Math.PI / 2 : 0));
      this.group.quaternion.slerp(lying, 1 - Math.exp(-dt * 12));
    }
  }

  dispose() {
    this.hiss?.stop();
    this.stopEffect?.();
    for (const o of this.extras) o.removeFromParent();
    this.show.lifted(this, false);
    this.fuse.geometry.dispose();
    this.group.removeFromParent();
  }

  /** Queda listo para encenderse de nuevo. */
  reload() {
    this.reused = true;
    this.effect = null;
    this.state = 'idle';
    this.fuse.visible = !this.spec.electric;
    this.fuse.geometry.setDrawRange(0, Infinity);
    if (this.type === 'bomba') loadShell(this);
  }

  spend() {
    this.stopEffect?.();
    this.stopEffect = null;
    this.effect = null;
    this.focus = this.sky = null;
    this.body = null;
    this.state = 'spent';
    this.since = this.show.now;
  }

  private start() {
    this.hiss?.stop();
    this.hiss = null;
    this.fuse.visible = false;
    this.state = 'active';
    this.since = this.show.now;
    EFFECTS[this.type](this);
  }
}
