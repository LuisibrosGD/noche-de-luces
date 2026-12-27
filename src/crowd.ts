import * as THREE from 'three';
import type { Vec } from './core/ballistics';
import { cast, linesOf, Patience, type Character, type Moment } from './core/characters';
import { alarmed, FALL, fallers, hurls, knocks, pushAway, reactionTo, sprawl, tossed, type Threat, type Toss } from './core/crowdRules';
import { fling } from './fling';
import { soundDelay } from './core/hearing';
import { seeded } from './core/random';
import type { LoopHandle } from './engine/audio';
import { takesOf } from './engine/takes';
import { any, C, mul, rnd } from './items/palette';
import { randomKind, type Show } from './items/show';
import { Beast } from './herd';
import { createDog, createPerson, type DogFigure, type Figure } from './world/people';
import type { ItemType } from './core/catalog';
import { LOOKS } from './world/looks';
import type { Place, PlaceId } from './world/place';

const GREET = ['¡Feliz Año!', '¡Salud!', '¡Un abrazo!', '¡Año nuevo!'];
const DRONE = ['¡Un dron, un dron!', '¡Mírenlo, allá va!', '¡Aquí abajo, saluda!'];
const FLEW = ['¡Qué vuelazo!', '¡Jajaja! ¿Estás bien?', '¡Ya voló, ya voló!', '¡Otra vez, otra vez!', '¡Te dije que te hicieras para allá!'];
/** Lo que prenden los vecinos; lo repetido sale más. */
const THEIRS: ItemType[] = ['volcan', 'volcan', 'cohete', 'cohete', 'cohete', 'candela', 'trompo', 'cantoya', 'petardo', 'torta', 'bomba', 'paracaidas', 'paracaidas', 'silbador', 'humo', 'llorona', 'abejitas', 'avellanas'];
const SPARKLER = 24;
/** Lo que presume el tío: solo cosas grandes. */
const SHOWOFF: ItemType[] = ['bomba', 'bomba', 'matrioska', 'barril', 'torta', 'silbador', 'drones', 'llorona', 'mamarata', 'pavoreal'];

/** Algo encendido: dónde está, a qué altura mirarlo y qué tan lejos conviene estar. */
type Burning = Threat & { y: number };

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

class Neighbor {
  cheer = 0;
  /** Cuándo pegó el último brinco del susto. */
  leapt = -9;
  fright = 0;
  /** Cuándo se cayó del susto. */
  fell = -9;
  /** El vuelo que le dio un tronido: desde dónde y cuándo salió. */
  private flight: (Toss & { from: Vec; at: number }) | null = null;
  private yaw = 0;
  private pitch = 0;
  private stride = 0;
  private speed = 0;
  private open = 0;
  // brazos arriba, tapar oídos, aplaudir, abrazo, agacharse, bengala, regañar, grabar, saludar
  private pose = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  /** Hasta cuándo va tras el jugador para regañarlo, y hasta cuándo saluda o graba. */
  scolding = 0;
  waving = 0;
  filming = 0;
  /** Ya llegó junto al jugador. */
  arrived = false;
  private following = true;
  private phone: THREE.Object3D | undefined;
  /** Encargo: ir a un lugar y, si es para encender, agacharse un momento. */
  errand: { x: number; z: number; until: number; light?: () => void; crouch?: number } | null = null;
  /** Hasta cuándo le dura la bengala en la mano. */
  sparkler = 0;
  hug: Neighbor | null = null;
  private wand: THREE.Mesh | null = null;
  private debt = 0;
  private look: { x: number; y: number; z: number; until: number } | null = null;
  private stroll: { x: number; z: number } | null = null;
  private nextStroll = rnd(3, 15);
  readonly phase = Math.random() * 10;
  readonly claps = Math.random() < 0.5;
  readonly x0: number;
  readonly z0: number;

  get kid() { return this.who.kid; }

  constructor(readonly fig: Figure, x: number, z: number, readonly who: Character) {
    this.phone = fig.root.getObjectByName('celular');
    this.x0 = x;
    this.z0 = z;
    fig.root.position.set(x, 0.15, z);
    this.yaw = x > 0 ? -Math.PI / 2 : Math.PI / 2;
  }

  get pos() { return this.fig.root.position; }

  get flying() { return !!this.flight; }

  /** Sale volando; cae sentado al terminar. */
  hurl(t: Toss, now: number) {
    this.flight = { ...t, from: { x: this.pos.x, y: this.pos.y, z: this.pos.z }, at: now };
    this.fell = now + t.time - FALL.down;
    this.scolding = this.waving = this.filming = this.cheer = 0;
    this.stroll = null;
  }

  /** Cancela la caída y el vuelo, al cambiar de lugar. */
  steady() {
    if (this.flight) this.pos.set(this.x0, 0.15, this.z0);
    this.flight = null;
    this.fell = -9;
  }

  watch(p: Vec, until: number) { this.look = { x: p.x, y: p.y, z: p.z, until }; }

  /** `me` es donde está parado el jugador y `eye`, a dónde mirarlo: puede ser el dron. */
  update(dt: number, now: number, street: Place, dangers: Burning[], me: THREE.Vector3, eye: THREE.Vector3, gaze: THREE.Vector3) {
    const ease = (v: number) => 1 - Math.exp(-dt * v);
    const p = this.pos;
    const { temper } = this.who;
    const threats = temper === 'miedo' ? dangers.map((t) => ({ ...t, r: t.r * 1.5 })) : dangers;
    this.cheer = Math.max(0, this.cheer - dt);
    this.fright = Math.max(0, this.fright - dt);

    // Apartarse manda sobre todo; si no hay peligro, vuelve a su lugar o da una vuelta corta.
    const push = pushAway(p, [...threats, { x: me.x, z: me.z, r: 0.75 }]);
    const danger = Math.hypot(push.x, push.z);
    let vx = 0, vz = 0;
    let kneel = 0;
    if (this.errand && now > this.errand.until) this.errand = null;
    const since = now - this.fell, flat = sprawl(since), grounded = since < FALL.over;
    // Con algo encendido encima no se queda sentado: se para de inmediato.
    if (danger > 0.02 && since > FALL.down + 0.4 && since < FALL.rise) this.fell = now - FALL.rise;
    if (grounded) {
      // En el piso no camina a ningún lado.
    } else if (danger > 0.02) {
      const s = (this.fright > 0 ? 3.6 : 2.4) / danger;
      vx = push.x * s;
      vz = push.z * s;
      this.stroll = null;
    } else {
      if (now > this.nextStroll) {
        this.nextStroll = now + rnd(this.kid ? 5 : 12, this.kid ? 14 : 30);
        const r = this.kid ? 1.6 : 0.8;
        this.stroll = { x: this.x0 + rnd(-r, r) * 0.5, z: this.z0 + rnd(-r, r) };
      }
      const pal = this.hug;
      // En el abrazo cada quien camina hasta quedar frente a frente.
      const beside = pal && { x: (p.x + pal.pos.x) / 2 + (p.x > pal.pos.x || (p.x === pal.pos.x && p.z > pal.pos.z) ? 0.25 : -0.25), z: (p.z + pal.pos.z) / 2 };
      // Quien regaña y quien se pega al jugador caminan hacia él y se detienen a un paso.
      const gap = Math.hypot(me.x - p.x, me.z - p.z);
      const hunting = this.scolding > now;
      this.arrived = hunting && gap < 2;
      if (temper === 'pegado' && gap > 3.6) this.following = true;
      let chase: { x: number; z: number } | null = null;
      if (hunting) chase = gap > 1.55 ? { x: me.x - ((me.x - p.x) / gap) * 1.5, z: me.z - ((me.z - p.z) / gap) * 1.5 } : { x: p.x, z: p.z };
      else if (temper === 'pegado' && !this.errand && gap < 45) {
        // Se pone a un lado, nunca enfrente, y ahí se queda hasta que el jugador se aleja.
        const f = Math.hypot(gaze.x, gaze.z) || 1, gx = gaze.x / f, gz = gaze.z / f;
        const side = (p.x - me.x) * -gz + (p.z - me.z) * gx < 0 ? -1 : 1;
        chase = this.following ? { x: me.x + gx * 0.7 - gz * 1.9 * side, z: me.z + gz * 0.7 + gx * 1.9 * side } : { x: p.x, z: p.z };
        if (Math.hypot(chase.x - p.x, chase.z - p.z) < 0.35) this.following = false;
      }
      const to = beside ?? chase ?? this.errand ?? this.stroll ?? { x: this.x0, z: this.z0 };
      const sent = !!beside || !!chase || !!this.errand;
      const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz);
      // Al volver no se mete de nuevo donde algo sigue encendido.
      const safe = !threats.some((t) => Math.hypot(p.x + (dx / d) * 0.7 - t.x, p.z + (dz / d) * 0.7 - t.z) < t.r + 0.5);
      const e = beside || chase ? null : this.errand;
      if (e && d < 0.4) {
        kneel = 1;
        e.crouch = (e.crouch ?? (e.light ? 1.5 : 5)) - dt;
        if (e.crouch <= 0) {
          this.errand = null;
          e.light?.();
        }
      } else if (d > (beside ? 0.06 : 0.15) && (safe || sent) && (this.cheer <= 0 || sent)) {
        const s = Math.min((this.kid ? 1.7 : 1.1) * (sent ? (chase && d > 3 ? 2.6 : 1.7) : 1), d * 2 + (sent ? 0.4 : 0)) / d;
        vx = dx * s;
        vz = dz * s;
      }
    }
    const free = (x: number, z: number) =>
      !street.solids.some((b) => x > b.x0 - 0.25 && x < b.x1 + 0.25 && z > b.z0 - 0.25 && z < b.z1 + 0.25);
    const from = { x: p.x, z: p.z };
    if (free(p.x + vx * dt, p.z)) p.x += vx * dt;
    else if (danger > 0.02 && !grounded) vz = (Math.sign(vz) || (this.phase > 5 ? 1 : -1)) * 2.4; // contra la pared, escapa de lado
    if (free(p.x, p.z + vz * dt)) p.z += vz * dt;
    const moved = Math.hypot(p.x - from.x, p.z - from.z) / Math.max(dt, 1e-4);
    this.speed += (moved - this.speed) * ease(10);
    const ground = street.height(p.x, p.z);
    const { flight } = this, air = flight ? (now - flight.at) / flight.time : 0;
    if (flight) {
      const q = tossed(flight.from, flight, Math.min(now - flight.at, flight.time));
      p.set(q.x, Math.max(q.y, ground), q.z);
      if (air >= 1) this.flight = null;
    } else p.y += (ground - p.y) * ease(12);

    // Mirada: al estallido más reciente o, si no hay, al jugador.
    if (this.look && now > this.look.until) this.look = null;
    const eyes = 1.55 * this.fig.size;
    const near = (t: Burning) => Math.hypot(t.x - p.x, t.z - p.z) / t.r;
    const fire = threats.reduce<Burning | null>((a, t) => (!a || near(t) < near(a) ? t : a), null);
    const at = this.hug ? { x: this.hug.pos.x, y: 1.45, z: this.hug.pos.z } : this.scolding > now || this.waving > now ? { x: me.x, y: me.y + 1.5, z: me.z } : this.look ?? fire ?? { x: eye.x, y: eye.y, z: eye.z };
    const dx = at.x - p.x, dz = at.z - p.z;
    const walking = this.speed > 0.5;
    // Sale de espaldas, viendo lo que lo aventó.
    const facing = flight ? Math.atan2(-flight.v.x, -flight.v.z) : walking ? Math.atan2(vx, vz) : Math.atan2(dx, dz);
    this.yaw += wrap(facing - this.yaw) * ease(flight ? 14 : walking ? 9 : 4);
    const wantPitch = walking ? 0 : Math.max(-1.05, Math.min(0.3, -Math.atan2(at.y - eyes - p.y, Math.hypot(dx, dz))));
    this.pitch += (wantPitch - this.pitch) * ease(5);

    const { body, head, mouth, smile, brows, arms, legs, root } = this.fig;
    root.rotation.y = this.yaw;
    this.stride += this.speed * dt * (4.6 / this.fig.size);
    const swing = Math.min(1, this.speed / 2.2);
    legs.forEach((l, i) => { l.rotation.x = Math.sin(this.stride + i * Math.PI) * 0.75 * swing; });

    // La miedosa se tapa los oídos desde que ve una mecha encendida.
    const wary = temper === 'miedo' && !walking && threats.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < t.r * 1.8);
    const startled = this.fright > 0 || wary, scared = startled && !grounded ? 1 : 0;
    const hug = this.hug && !walking && !scared ? 1 : 0;
    const wave_ = this.sparkler > now && !scared && !kneel ? 1 : 0;
    const calm = !scared && !walking && !hug && !kneel && !grounded;
    const scold = calm && this.scolding > now && this.arrived ? 1 : 0;
    const film = calm && !scold && this.filming > now ? 1 : 0;
    const greet = calm && !scold && !film && !wave_ && this.waving > now ? 1 : 0;
    const happy = this.cheer > 0 && calm && !wave_ && !scold && !film && !greet ? 1 : 0;
    const want = [happy && !this.claps ? 1 : 0, scared, happy && this.claps ? 1 : 0, hug, kneel && !scared ? 1 : 0, wave_, scold, film, greet];
    this.pose.forEach((v, i) => { this.pose[i] = v + (want[i] - v) * ease(scared ? 14 : 7); });
    const [up, ears, clap, arms_, low, lit, nag, tape, hi] = this.pose;
    if (this.phone) this.phone.visible = tape > 0.3;
    const idle = Math.max(0, 1 - up - ears - clap - arms_ - low) * (1 - flat);
    // Manotea mientras cae y luego apoya las manos atrás.
    const flail = flight ? Math.min(1, air * 6) : since > 0 && since < 0.75 ? Math.sin((since / 0.75) * Math.PI) : 0, prop = flat * (1 - flail);
    const beat = Math.sin(now * 17 + this.phase);
    const wave = Math.sin(now * 7 + this.phase);
    // La mano de la bengala dibuja círculos en el aire.
    const loop = now * 6.5 + this.phase;
    for (const a of arms) {
      const wand = a.side > 0 ? lit : 0;
      const right = a.side > 0 ? 1 : 0;
      const rest = Math.max(0, idle - nag - (tape + hi) * right);
      const wag = Math.sin(now * 15 + this.phase);
      const walk = Math.sin(this.stride + (a.side > 0 ? 0 : Math.PI)) * 0.7 * swing;
      a.shoulder.rotation.set(
        (walk + Math.sin(now * 1.1 + this.phase) * 0.04) * rest - 2.75 * up - 2.1 * ears - 1.05 * clap - 1.35 * arms_ - 0.75 * low + wand * (-1.75 + 0.3 * Math.sin(loop))
          - 1.15 * nag * right + 0.25 * nag * (1 - right) + (-1.5 + this.pitch * 0.9) * tape * right
          + 0.85 * prop - (2.3 + 0.5 * Math.sin(now * 24)) * flail,
        a.side * (-0.35 * clap - 0.5 * arms_ - 0.25 * tape * right),
        a.side * (0.1 * rest + (0.35 + 0.16 * wave) * up + 0.14 * ears) - a.side * (0.16 + 0.13 * beat) * clap + wand * (0.25 + 0.3 * Math.cos(loop))
          + 0.85 * nag * (1 - right) * a.side + hi * right * (2.35 + 0.22 * Math.sin(now * 9))
          + a.side * (0.22 * prop + 0.55 * flail),
      );
      a.elbow.rotation.set((-0.22 - 0.5 * swing) * rest - 0.3 * up - 2.15 * ears - 0.75 * clap - 0.45 * arms_ - 0.3 * low - 1.2 * nag * right - 0.25 * tape * right - 0.12 * prop - 0.5 * flail,
        0,
        -a.side * 1.75 * nag * (1 - right) + 0.28 * wag * nag * right + 0.35 * hi * right * Math.sin(now * 9),
      );
    }
    const leap = Math.min(1, Math.max(0, (now - this.leapt) / 0.55));
    const hop = grounded ? 0 : (happy && this.kid ? Math.abs(Math.sin(now * 6 + this.phase)) * 0.2 : 0) + 4 * leap * (1 - leap) * 0.42;
    const crouch = ears * 0.09;
    // Al tocar el piso rebota un poquito y las piernas se le van hacia arriba.
    const thump = since > FALL.down && since < FALL.down + 0.35 ? Math.sin(((since - FALL.down) / 0.35) * Math.PI) : 0;
    body.position.y = hop + Math.abs(Math.sin(this.stride)) * 0.03 * swing - crouch - low * 0.1 - 0.655 * flat + 0.05 * thump;
    body.position.z = -0.1 * flat;
    body.rotation.x = 0.07 * swing + 0.2 * ears + 0.95 * low + 0.09 * arms_ - 0.3 * flat - 0.1 * thump;
    if (flat) legs.forEach((l, i) => {
      l.rotation.x -= 1.24 * flat + (0.4 + 0.15 * i) * thump;
      l.rotation.z = (i ? 1 : -1) * 0.16 * flat;
    });
    else legs.forEach((l) => { l.rotation.z = 0; });
    if (flight) {
      // Una maroma completa hacia atrás, girando desde la cadera y no desde los pies, mientras patalea.
      const k = Math.min(1, air / 0.9), turn = -Math.PI * 2 * k * k * (3 - 2 * k), HIP = 0.85;
      body.rotation.x += turn;
      body.position.y += HIP * (1 - Math.cos(turn));
      body.position.z -= HIP * Math.sin(turn);
      legs.forEach((l, i) => { l.rotation.x += Math.sin(now * 19 + i * Math.PI) * 0.6 * (1 - flat); });
    }
    // El cuerpo acompaña a la cabeza cuando algo estalla muy arriba.
    head.rotation.x = this.pitch * 0.9;
    body.rotation.x += this.pitch * 0.12 * (1 - swing);
    head.rotation.z = Math.sin(now * 0.8 + this.phase) * 0.03;
    if (low > 0.05) legs.forEach((l) => { l.rotation.x -= 0.95 * low; });
    const wantOpen = startled ? 1.1 : happy ? 0.75 + 0.25 * wave : this.look ? 0.4 : 0.1;
    this.open += (wantOpen - this.open) * ease(10);
    // Con la boca cerrada sonríe; al abrirla, la sonrisa da paso al asombro.
    smile.visible = this.open < 0.24;
    mouth.visible = !smile.visible;
    mouth.scale.set(1.1 - this.open * 0.35, 0.12 + this.open * 0.85, 1);
    if (nag > 0.3) {
      // Enojada: habla sin parar y con el ceño fruncido.
      smile.visible = false;
      mouth.visible = true;
      mouth.scale.set(0.9, 0.3 + 0.35 * Math.abs(Math.sin(now * 11)), 1);
    }
    brows.forEach((b, i) => {
      b.position.y = 0.205 + this.open * 0.018;
      b.rotation.z = (i ? -1 : 1) * (ears * 0.5 - nag * 0.55);
    });
  }

  /** Bengala encendida en la mano derecha. */
  glitter(dt: number, show: Show) {
    const on = this.sparkler > show.now;
    if (this.wand) this.wand.visible = on;
    if (!on) return;
    const { elbow } = this.fig.arms[1];
    if (!this.wand) {
      this.wand = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.34, 5), new THREE.MeshStandardMaterial({ color: 0x777a7d }));
      this.wand.position.set(0, -0.42, 0.03);
      elbow.add(this.wand);
    }
    elbow.updateWorldMatrix(true, false);
    const tip = elbow.localToWorld(new THREE.Vector3(0, -0.58, 0.03));
    this.debt += 170 * dt;
    for (; this.debt >= 1; this.debt--) {
      const y = rnd(-1, 1), a = Math.random() * 7, r = Math.sqrt(1 - y * y), s = rnd(0.5, 2.4);
      show.sparks.emit({
        p: tip, v: { x: Math.cos(a) * r * s, y: y * s, z: Math.sin(a) * r * s }, birth: show.now - Math.random() * dt, life: rnd(0.1, 0.32),
        color: mul(C.amarillo, 3), color2: mul(C.naranja, 2), size: 0.007, drag: 4, gravity: 5, trail: 0.025, solid: false,
      });
    }
    show.flare(tip, mul(C.blanco, 1.8), 0.05 * rnd(0.8, 1.2), 0.04);
    show.lights.glow(tip, C.dorado, 2.6 * rnd(0.8, 1.1));
  }
}

class Dog {
  private yaw: number;
  private fright = 0;
  private stride = 0;
  private bark = 0;

  constructor(readonly fig: DogFigure, readonly x0: number, readonly z0: number) {
    fig.root.position.set(x0, 0.15, z0);
    this.yaw = x0 > 0 ? -Math.PI / 2 : Math.PI / 2;
  }

  startle() { this.fright = rnd(2.5, 4); }

  update(dt: number, now: number, show: Show, street: Place, threats: Threat[], me: THREE.Vector3) {
    const p = this.fig.root.position;
    const ease = (v: number) => 1 - Math.exp(-dt * v);
    this.fright = Math.max(0, this.fright - dt);
    const push = pushAway(p, threats.map((t) => ({ ...t, r: t.r + 1.5 })));
    const d = Math.hypot(push.x, push.z);
    let vx = 0, vz = 0;
    if (d > 0.02) { vx = (push.x / d) * 4; vz = (push.z / d) * 4; }
    else {
      const hx = this.x0 - p.x, hz = this.z0 - p.z, h = Math.hypot(hx, hz);
      if (h > 0.25 && !threats.some((t) => Math.hypot(this.x0 - t.x, this.z0 - t.z) < t.r + 2)) { vx = (hx / h) * 1.6; vz = (hz / h) * 1.6; }
    }
    const free = (x: number, z: number) =>
      !street.solids.some((b) => x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3);
    if (free(p.x + vx * dt, p.z)) p.x += vx * dt; else vx = 0;
    if (free(p.x, p.z + vz * dt)) p.z += vz * dt; else vz = 0;
    p.y += (street.height(p.x, p.z) - p.y) * ease(12);
    const speed = Math.hypot(vx, vz);
    const facing = speed > 0.3 ? Math.atan2(vx, vz) : Math.atan2(me.x - p.x, me.z - p.z);
    this.yaw += wrap(facing - this.yaw) * ease(speed > 0.3 ? 10 : 3);
    this.fig.root.rotation.y = this.yaw;
    this.stride += speed * dt * 7;
    this.fig.legs.forEach((l, i) => { l.rotation.x = Math.sin(this.stride + (i === 0 || i === 3 ? 0 : Math.PI)) * Math.min(0.7, speed * 0.3); });
    this.fig.tail.rotation.set(this.fright > 0 ? 1.9 : 0, 0, this.fright > 0 ? 0 : Math.sin(now * 11) * 0.5);
    if (this.fright > 0 && now > this.bark) {
      this.bark = now + rnd(0.28, 0.75);
      show.audio.play('bark', p, { gain: 0.37, reach: 12, rate: 1.05, echo: 0.3 });
    }
    const jaw = Math.max(0, 1 - Math.abs(this.bark - now - 0.3) * 5);
    this.fig.head.rotation.x = this.fright > 0 ? -0.35 * jaw : Math.sin(now * 0.7) * 0.06;
  }
}

/** Texto breve sobre la cabeza de un vecino. */
class Shout {
  readonly sprite: THREE.Sprite;
  private canvas = document.createElement('canvas');
  private texture: THREE.CanvasTexture;
  private until = 0;
  private who: Neighbor | null = null;

  constructor() {
    this.canvas.width = 512;
    this.canvas.height = 150;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texture, transparent: true, depthWrite: false, toneMapped: false }));
    this.sprite.scale.set(1.28, 0.375, 1);
    this.sprite.renderOrder = 40;
    this.sprite.visible = false;
  }

  get busy() { return this.sprite.visible; }
  speaks(n: Neighbor) { return this.who === n && this.busy; }

  say(n: Neighbor, text: string, now: number) {
    const g = this.canvas.getContext('2d')!;
    const NAME = '600 30px "Segoe UI", system-ui, sans-serif', TEXT = '700 44px "Segoe UI", system-ui, sans-serif';
    const { name } = n.who;
    g.clearRect(0, 0, 512, 150);
    g.font = NAME;
    const tag = g.measureText(name).width;
    g.font = TEXT;
    const w = Math.min(508, Math.max(g.measureText(text).width, tag) + 50);
    g.fillStyle = 'rgba(11,13,26,.8)';
    g.beginPath();
    g.roundRect(256 - w / 2, 12, w, 122, 24);
    g.fill();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#fff3df';
    g.fillText(text, 256, 95, 468);
    g.font = NAME;
    g.fillStyle = '#ffc65c';
    g.fillText(name, 256, 43);
    this.texture.needsUpdate = true;
    this.who = n;
    // Las frases largas duran lo que se tarda en leerlas.
    this.until = now + Math.max(1.8, text.length * 0.095);
    this.sprite.visible = true;
  }

  update(now: number) {
    if (!this.who) return;
    const p = this.who.pos;
    this.sprite.position.set(p.x, p.y + 1.95 * this.who.fig.size + 0.2, p.z);
    if (now > this.until) this.sprite.visible = false;
  }
}

/** Los vecinos, sus perros y las alarmas de los autos: todo lo que responde a tu pirotecnia. */
export class Crowd {
  private people: Neighbor[] = [];
  private dogs: Dog[] = [];
  private herd: Beast[] = [];
  private built = new Map<PlaceId, { group: THREE.Group; people: Neighbor[]; dogs: Dog[]; herd: Beast[] }>();
  /** Todos los del lugar actual: gente, perros y animales. */
  group: THREE.Group | null = null;
  private shouts = [new Shout(), new Shout(), new Shout()];
  private nextVoice = 0;
  private nextErrand = 0;
  private nextSparkler = 0;
  private nextReply = 0;
  private nextAside = 0;
  private patience = new Patience();
  private replying = false;
  /** Desde cuándo se puede caer otro: uno tras otro ya no daría risa. */
  private nextFall = 0;
  private nextHurl = 0;
  private alarms: { x: number; z: number; take: number; until: number; quiet: number; loop: LoopHandle | null }[] = [];
  /** Si los vecinos también encienden, y si es momento de que lo hagan. */
  lighting = true;
  busy = false;
  /** Pide al juego que un vecino coloque y encienda algo. */
  lend: (type: ItemType, x: number, z: number) => void = () => {};
  vacant: (x: number, z: number, room: number) => boolean = () => true;

  constructor(private scene: THREE.Scene, private show: Show) {
    scene.add(...this.shouts.map((s) => s.sprite));
    show.onSky.push((p, scale) => { this.admire(p, scale); this.answer(scale); });
    show.onNoise.push((p, power) => this.hear(p, power));
    show.onGust.push((p, reach) => this.hurl(p, (d) => d <= reach, 0.6));
    show.onCandy = (p) => this.scramble(p);
    show.pickers = () => this.people.filter((n) => n.kid).map((n) => n.pos);
  }

  private get place() { return this.show.place; }

  /** Cambia a la gente del lugar actual; la crea la primera vez. */
  enter() {
    this.hush();
    if (this.group) this.scene.remove(this.group);
    const { place } = this;
    let b = this.built.get(place.id);
    if (!b) {
      const r = seeded(77 + place.id.length * 13);
      const who = cast(place.homes, place.spawn);
      const people = place.homes.map(([x, z, kid], i) => new Neighbor(createPerson(r, kid, i, LOOKS[who[i].temper]), x, z, who[i]));
      const dogs = place.dogs.map(([x, z]) => new Dog(createDog(r), x, z));
      const herd = (place.herd ?? []).map((a) => new Beast(a.kind, a.x, a.z, a.pen, r));
      const group = new THREE.Group();
      group.add(...people.map((p) => p.fig.root), ...dogs.map((d) => d.fig.root), ...herd.map((a) => a.fig.root));
      this.built.set(place.id, (b = { group, people, dogs, herd }));
    }
    ({ group: this.group, people: this.people, dogs: this.dogs, herd: this.herd } = b);
    this.scene.add(this.group);
    for (const n of this.people) { n.errand = null; n.hug = null; n.sparkler = n.scolding = n.waving = n.filming = 0; n.steady(); }
    for (const s of this.shouts) s.sprite.visible = false;
    this.alarms = place.cars.map((c, i) => ({ ...c, take: i % takesOf('alarm').length, until: 0, quiet: 0, loop: null }));
    this.nextErrand = this.show.now + rnd(12, 22);
    this.nextSparkler = this.show.now + rnd(5, 12);
    this.nextAside = this.show.now + rnd(6, 10);
  }

  /** Quiénes caminan por ahí, para que dejen huella en la nieve. */
  *walkers(): Iterable<[object, { x: number; z: number; size: number }]> {
    for (const n of this.people) if (!n.flying) yield [n, { x: n.pos.x, z: n.pos.z, size: n.fig.size }];
    for (const d of this.dogs) yield [d, { x: d.fig.root.position.x, z: d.fig.root.position.z, size: 0.36 }];
    for (const a of this.herd) yield [a, { x: a.pos.x, z: a.pos.z, size: a.kind === 'gallina' ? 0.22 : 0.62 }];
  }

  /** Esconde los globos de diálogo, que ninguna cámara vería, y devuelve con qué regresarlos. */
  mute() {
    const on = this.shouts.filter((s) => s.sprite.visible);
    for (const s of on) s.sprite.visible = false;
    return () => { for (const s of on) s.sprite.visible = true; };
  }

  private find(temper: Character['temper']) { return this.people.find((n) => n.who.temper === temper); }

  /** A quién tiene el jugador enfrente y a distancia de plática. */
  facing(): Neighbor | null {
    const { body, gaze } = this.show;
    let best: Neighbor | null = null, top = 0.86;
    for (const n of this.people) {
      const dx = n.pos.x - body.x, dz = n.pos.z - body.z, d = Math.hypot(dx, dz);
      if (d > 3.4 || n.fright > 0) continue;
      const dot = (dx * gaze.x + dz * gaze.z) / (d * Math.hypot(gaze.x, gaze.z) || 1);
      if (dot > top) { top = dot; best = n; }
    }
    return best;
  }

  greet(n: Neighbor) {
    n.waving = this.show.now + 2.2;
    this.speak(n, 'saludo');
  }

  /** Despegó el dron. */
  spotDrone() {
    const kids = this.people.filter((n) => n.kid);
    const n = this.find('pegado') ?? any(kids.length ? kids : this.people);
    n.cheer = 3;
    this.say(n, DRONE);
  }

  /** De vez en cuando alguien con carácter suelta algo suyo sin que le pregunten. */
  private aside() {
    const { show } = this;
    if (show.now < this.nextAside || this.busy) return;
    this.nextAside = show.now + rnd(9, 20);
    const near = this.people.filter((n) => (n.who.temper === 'pegado' || n.who.temper === 'sordo') && n.pos.distanceTo(show.body) < 9);
    if (near.length) this.speak(any(near), 'caracter');
  }

  /** Doña Chelo pierde la paciencia: va hasta el jugador y lo regaña. */
  private scold() {
    const { show } = this;
    const n = this.find('reganona');
    if (!n || this.busy || n.hug || n.scolding > show.now || n.pos.distanceTo(show.body) > 28) return;
    n.scolding = show.now + 14;
    n.arrived = false;
    let said = 0;
    const talk = () => {
      if (n.scolding < show.now) return;
      if (n.arrived && n.fright <= 0) {
        // Ya junto al jugador: dos regaños y se regresa.
        if (said++ === 0) n.scolding = show.now + 5.6;
        this.speak(n, 'caracter', true);
        if (said < 2) show.timeline.at(show.now + 2.9, talk);
      } else show.timeline.at(show.now + 0.25, talk);
    };
    show.timeline.at(show.now + 1.6, talk);
  }

  /** Todos a coro: el número de la cuenta regresiva. */
  chant(text: string) {
    const lead = any(this.people);
    this.voice('cheer', lead, 0.8);
    for (const n of this.people) n.cheer = Math.max(n.cheer, 0.7);
    this.say(lead, [text]);
  }

  /** Brindis: felicitaciones y porras. */
  toast() {
    this.voice(any(['cheer', 'clap'] as const), any(this.people), 0.9);
    this.say(any(this.people), GREET);
  }

  /** Abrazos de Año Nuevo entre los que están cerca. */
  set hugging(on: boolean) {
    for (const n of this.people) n.hug = null;
    if (!on) return;
    for (const n of this.people) {
      if (n.hug) continue;
      const near = this.people.filter((o) => o !== n && !o.hug && o.kid === n.kid && o.pos.distanceTo(n.pos) < 5)
        .sort((a, b) => a.pos.distanceTo(n.pos) - b.pos.distanceTo(n.pos))[0];
      if (!near) continue;
      n.hug = near;
      near.hug = n;
      n.errand = near.errand = null;
    }
  }

  /** Los niños corren por los dulces. */
  private scramble(p: Vec) {
    this.voice('cheer', any(this.people), 0.9);
    for (const n of this.people) {
      if (!n.kid) { n.cheer = rnd(2, 4); continue; }
      if (n.pos.distanceTo(new THREE.Vector3(p.x, 0, p.z)) > 30) continue;
      const go = (left: number) => {
        const a = Math.random() * 7, d = rnd(0.2, 1.7);
        n.errand = { x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d, until: this.show.now + 12, crouch: 1.3, light: left > 0 ? () => go(left - 1) : undefined };
      };
      this.show.timeline.at(this.show.now + rnd(1, 2), () => go(5));
    }
  }

  /** Cuando el jugador llena el cielo, a veces la otra cuadra le contesta. */
  private answer(scale: number) {
    const { show } = this;
    if (!this.lighting || this.busy || this.replying || scale < 0.4 || show.now < this.nextReply || Math.random() > 0.55) return;
    this.nextReply = show.now + rnd(9, 20);
    const a = rnd(-0.8, 0.8) + Math.atan2(show.gaze.x, show.gaze.z), d = rnd(60, 85);
    const x = show.eye.x + Math.sin(a) * d, z = show.eye.z + Math.cos(a) * d;
    show.timeline.at(show.now + rnd(2.2, 3.6), () => this.speak(any(this.people), 'enciende'));
    for (let i = 0, n = 1 + Math.floor(Math.random() * 3); i < n; i++) {
      const at = show.now + rnd(3, 4) + i * rnd(0.6, 1.1), px = x + rnd(-14, 14), top = d * rnd(0.55, 0.8), T = 1.6;
      // Estela que sube por detrás de las casas: v0 sale de despejar la misma fórmula de las chispas, sin rozamiento.
      show.timeline.at(at, () => show.sparks.emit({
        p: { x: px, y: 4, z }, v: { x: 0, y: (top - 4) / T + 4.9 * T, z: 0 }, birth: show.now, life: T * 1.05, color: mul(C.dorado, 3), size: 0.3, drag: 0.01, trail: 0.4, segments: 4, solid: false,
      }));
      show.timeline.at(at + T, () => {
        this.replying = true;
        show.burst({ x: px, y: top, z }, randomKind(), rnd(0.6, 0.9));
        this.replying = false;
      });
    }
  }

  /** De vez en cuando un adulto sale a prender algo y un niño enciende su bengala. */
  private host() {
    const { show, place } = this;
    const { now } = show;
    if (!this.lighting) return;
    if (now > this.nextSparkler) {
      this.nextSparkler = now + rnd(6, 16);
      const n = any(this.people.filter((k) => k.kid && k.sparkler < now && k.fright <= 0));
      if (n && this.people.filter((k) => k.sparkler > now).length < 3) {
        n.sparkler = now + SPARKLER;
        show.audio.play('click', n.pos, { gain: 0.5, reach: 6 });
      }
    }
    if (now < this.nextErrand || this.busy) return;
    this.nextErrand = now + rnd(16, 34);
    const open = place.spots.filter(([x, z]) => this.vacant(x, z, 1) && Math.hypot(x - show.body.x, z - show.body.z) > 3.2);
    if (!open.length) return;
    const [x, z] = any(open);
    const walkers = this.people.filter((n) => !n.kid && !n.errand && !n.hug && n.fright <= 0 && n.scolding < now && !['sordo', 'miedo', 'graba'].includes(n.who.temper))
      // Al tío Beto le gana el gusto: va aunque quede más lejos que los demás.
      .map((n) => ({ n, d: Math.hypot(n.pos.x - x, n.pos.z - z) - (n.who.temper === 'presumido' ? 7 : 0) })).filter((w) => w.d < 11).sort((a, b) => a.d - b.d);
    if (!walkers.length) return;
    const { n } = walkers[0];
    const proud = n.who.temper === 'presumido';
    const type = any(proud ? SHOWOFF : THEIRS);
    n.errand = {
      x: x + 0.7 * Math.sign(n.pos.x - x || 1), z, until: now + 16, light: () => {
        if (!this.vacant(x, z, 0.6)) return;
        this.lend(type, x, z);
        if (proud) show.timeline.at(show.now + 10, () => this.speak(n, 'caracter'));
      },
    };
    if (proud || Math.random() < 0.5) this.speak(n, 'enciende');
  }

  /** Dice algo suyo para ese momento. `first` le quita el turno a otro si todos hablan. */
  private speak(n: Neighbor, m: Moment, first = false) { this.say(n, linesOf(n.who, m), first); }

  private say(n: Neighbor, list: readonly string[], first = false) {
    const mine = this.shouts.find((x) => x.speaks(n));
    const s = first ? mine ?? this.shouts.find((x) => !x.busy) ?? this.shouts[0] : this.shouts.find((x) => !x.busy);
    if (s && list.length && (first || !mine)) s.say(n, any(list), this.show.now);
  }

  /** Voz de grupo, desde donde está alguno de los vecinos. */
  private voice(name: 'ooh' | 'cheer' | 'clap' | 'gasp', from: Neighbor, gain: number) {
    this.show.audio.play(name, { x: from.pos.x, y: 1.5, z: from.pos.z }, { gain, reach: 14, echo: 0.35 });
  }

  private admire(p: Vec, scale: number) {
    const { show } = this;
    for (const n of this.people) {
      show.timeline.at(show.now + rnd(0.1, 0.5), () => {
        n.watch(p, show.now + rnd(1.8, 3));
        if (n.who.temper === 'graba') n.filming = show.now + 5;
        if (Math.random() < 0.3 + scale * 0.45) n.cheer = Math.max(n.cheer, rnd(1.2, 2.8));
      });
    }
    if (show.now < this.nextVoice) return;
    this.nextVoice = show.now + rnd(1.3, 2.6);
    // Los que tienen carácter hablan más seguido que los demás.
    const stars = this.people.filter((n) => n.who.temper !== 'comun');
    const lead = any(Math.random() < 0.6 ? stars : this.people);
    show.timeline.at(show.now + rnd(0.3, 0.6), () => {
      this.voice(scale > 0.8 ? 'ooh' : any(['ooh', 'cheer', 'clap'] as const), lead, 0.75);
      if (Math.random() < 0.7) this.speak(lead, 'elogio');
    });
    if (scale > 0.8) show.timeline.at(show.now + rnd(1.4, 2), () => this.voice(any(['cheer', 'clap'] as const), any(this.people), 0.7));
  }

  private hear(p: Vec, power: number) {
    const { show } = this;
    const reach = (x: number, z: number) => Math.hypot(p.x - x, p.y - 1, p.z - z);
    const scared: Neighbor[] = [];
    for (const n of this.people) {
      const { temper } = n.who;
      // Don Rafa ni se entera; a Lupita la asusta lo que a los demás no.
      if (temper === 'sordo') continue;
      const d = reach(n.pos.x, n.pos.z) * (temper === 'miedo' ? 0.6 : 1);
      if (reactionTo(d, power) === 'nada') continue;
      scared.push(n);
      show.timeline.at(show.now + soundDelay(d) + rnd(0.02, 0.12), () => {
        n.fright = rnd(0.9, 1.7);
        // Lo descomunal los levanta del piso.
        if (power > 5) n.leapt = show.now;
        n.cheer = 0;
        n.watch(p, show.now + 2);
        // Pasado el susto, a varios les gana la risa.
        if (Math.random() < 0.5) show.timeline.at(show.now + 2, () => { n.cheer = rnd(1, 2); });
      });
    }
    if (scared.length && show.now > this.nextVoice - 1) {
      this.nextVoice = show.now + 1.4;
      const n = any(scared);
      show.timeline.at(show.now + 0.12, () => {
        this.voice('gasp', n, 0.8);
        this.speak(n, 'susto');
      });
    }
    this.hurl(p, (d) => hurls(d, power), 0.8);
    this.topple(p, power);
    const deaf = this.find('sordo');
    if (deaf && scared.length > 2 && Math.random() < 0.35) show.timeline.at(show.now + rnd(1, 1.8), () => this.speak(deaf, 'caracter'));
    const nag = this.find('reganona');
    // Solo se queja de lo que truena el jugador.
    if (nag && show.actor === 'jugador' && this.patience.spend(power, reach(nag.pos.x, nag.pos.z), show.now)) this.scold();
    for (const d of this.dogs) {
      const { x, z } = d.fig.root.position;
      if (reactionTo(reach(x, z) * 0.55, power) !== 'susto') continue;
      d.startle();
      if (show.actor === 'jugador') show.record('perro', Math.hypot(show.body.x - x, show.body.z - z));
    }
    for (const a of this.herd) show.timeline.at(show.now + soundDelay(reach(a.pos.x, a.pos.z)), () => a.hear(show, p, power));
    for (const a of this.alarms) {
      if (show.now < a.quiet || !alarmed(reach(a.x, a.z), power)) continue;
      a.until = show.now + rnd(5, 7.5);
      a.quiet = a.until + 9;
      // Cada auto tiene siempre la misma alarma, para que se reconozca cuál suena.
      a.loop = show.audio.loop('alarm', { x: a.x, y: 0.8, z: a.z }, 0.8, 1, 9, a.take);
    }
    show.record('alarmas', this.alarms.filter((a) => a.loop).length);
  }

  /** Al jugador le tocó salir volando y cae en `after` segundos. */
  tease(after: number) {
    const { show } = this;
    show.timeline.at(show.now + after + 0.5, () => {
      const n = this.laugh(show.body, null);
      if (n) this.say(n, FLEW, true);
    });
  }

  /** A los que están cerca de `p` les gana la risa. Devuelve al más cercano. */
  private laugh(p: Vec, but: Neighbor | null) {
    const { show } = this, far = (n: Neighbor) => Math.hypot(p.x - n.pos.x, p.z - n.pos.z);
    const pals = this.people.filter((n) => n !== but && !n.flying && n.who.temper !== 'sordo' && far(n) < 14).sort((a, b) => far(a) - far(b)).slice(0, 3);
    for (const n of pals) {
      n.cheer = rnd(1.5, 3);
      n.watch({ x: p.x, y: p.y + 0.8, z: p.z }, show.now + 2.5);
    }
    if (pals.length) this.voice('cheer', pals[0], 0.7);
    return pals[0];
  }

  /** A quien esté pegado a algo fuerte lo levanta por los aires, uno a la vez. Cae sentado, entero y casi siempre riéndose. */
  private hurl(p: Vec, near: (distance: number) => boolean, chance: number) {
    const { show } = this, { now, body: me } = show;
    if (now < this.nextHurl) return;
    const far = (n: Neighbor) => Math.hypot(p.x - n.pos.x, p.y - n.pos.y - 0.9, p.z - n.pos.z);
    const n = this.people.filter((x) => !x.errand && !x.hug && now - x.fell > 8 && near(far(x))).sort((a, b) => far(a) - far(b))[0];
    if (!n || Math.random() > chance) return;
    // Que no le caiga encima a nadie, ni a los perros.
    const others = [...this.people.filter((x) => x !== n).map((x) => x.pos), ...this.dogs.map((d) => d.fig.root.position)];
    const t = fling(show, n.pos, p, [{ x: me.x, z: me.z, r: 1.6 }, ...others.map(({ x, z }) => ({ x, z, r: 0.9 }))]);
    if (!t) return;
    this.nextHurl = now + rnd(3, 5);
    n.hurl(t, now);
    n.fright = t.time + 1;
    n.watch(p, now + t.time + 1);
    this.voice('gasp', n, 1);
    this.speak(n, 'vuelo', true);
    show.puffs({ x: n.pos.x, y: n.pos.y + 0.2, z: n.pos.z }, 6, { spread: 0.25, speed: 1.1, size: 0.18, grow: 0.4, alpha: 0.14, life: 1.8 });
    this.land(n, now + t.time);
    show.timeline.at(now + t.time + 0.7, () => this.laugh(n.pos, n));
  }

  /** El sentón: golpe, polvo, una frase y, ya de pie, la risa. */
  private land(n: Neighbor, at: number) {
    const { show } = this;
    show.timeline.at(at, () => {
      const q = { x: n.pos.x, y: n.pos.y + 0.12, z: n.pos.z };
      show.audio.play('step', q, { gain: 0.9, rate: 0.62, reach: 9, echo: 0.1 });
      show.puffs(q, 4, { spread: 0.22, speed: 0.45, size: 0.14, grow: 0.3, alpha: 0.12, life: 1.6 });
    });
    show.timeline.at(at + 0.62, () => this.speak(n, 'caida', true));
    show.timeline.at(at + FALL.over - FALL.down, () => { n.cheer = rnd(1.5, 3); });
  }

  /** Con algo muy fuerte, a unos cuantos les gana la impresión y caen sentados. Se levantan solos y casi siempre riéndose. */
  private topple(p: Vec, power: number) {
    const { show } = this, { now } = show;
    if (now < this.nextFall) return;
    const far = (n: Neighbor) => Math.hypot(p.x - n.pos.x, p.y - 1, p.z - n.pos.z);
    const near = this.people.filter((n) => n.who.temper !== 'sordo' && !n.errand && !n.hug && n.scolding < now && now - n.fell > 11 && knocks(far(n), power));
    if (!near.length) return;
    this.nextFall = now + rnd(2.5, 4.5);
    for (let left = fallers(near.length, Math.random); left > 0; left--) {
      const n = near.splice(Math.floor(Math.random() * near.length), 1)[0], at = now + soundDelay(far(n)) + rnd(0.03, 0.2);
      show.timeline.at(at, () => {
        n.fell = show.now;
        n.cheer = 0;
        n.fright = Math.max(n.fright, 1.2);
        n.watch(p, show.now + 1.4);
      });
      this.land(n, at + FALL.down);
    }
  }

  update(dt: number, threats: Burning[]) {
    const { show, place: street } = this;
    const me = show.body;
    this.host();
    this.aside();
    for (const n of this.people) {
      n.update(dt, show.now, street, threats, me, show.eye, show.gaze);
      n.glitter(dt, show);
      // Va dejando un hilito de humo.
      if (n.flying && Math.random() < dt * 22) show.puffs({ x: n.pos.x, y: n.pos.y + 0.8, z: n.pos.z }, 1, { spread: 0.05, speed: 0.15, size: 0.11, grow: 0.25, alpha: 0.16, life: 1.5 });
    }
    for (const d of this.dogs) d.update(dt, show.now, show, street, threats, me);
    for (const a of this.herd) a.update(dt, show, [...threats, { x: me.x, z: me.z, r: 1.6 }]);
    for (const s of this.shouts) s.update(show.now);
    for (const a of this.alarms) {
      if (!a.loop) continue;
      if (show.now > a.until) {
        a.loop.stop();
        a.loop = null;
        continue;
      }
      a.loop.level(1);
      if ((show.now * 2.2) % 1 > 0.5) continue;
      // El auto está girado 90°, así que su largo va sobre z.
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        show.flare({ x: a.x + sx * 0.66, y: 0.7, z: a.z + sz * 2.2 }, [2.4, 0.9, 0.08], 0.2, 0.05);
      }
      show.lights.glow({ x: a.x, y: 0.9, z: a.z + 2.7 }, C.naranja, 9);
      show.lights.glow({ x: a.x, y: 0.9, z: a.z - 2.7 }, C.naranja, 9);
    }
  }

  /** Detiene lo que suena; los vecinos se quedan. */
  hush() {
    for (const a of this.alarms) {
      a.loop?.stop();
      a.loop = null;
    }
  }
}
