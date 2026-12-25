import * as THREE from 'three';
import type { Vec } from './core/ballistics';
import { alarmed, pushAway, reactionTo, type Threat } from './core/crowdRules';
import { soundDelay } from './core/hearing';
import { seeded } from './core/random';
import type { LoopHandle } from './engine/audio';
import { any, C, rnd } from './items/palette';
import type { Show } from './items/show';
import { createDog, createPerson, type DogFigure, type Figure } from './world/people';
import type { Street } from './world/street';

const HOMES: [number, number, boolean][] = [
  [-6.1, 11.5, false], [-5.6, 12.3, true], [-6.4, 13.1, false], [6, 7.6, false], [5.6, 8.5, true], [6.3, 9.3, false], [5.5, 10, true],
  [-6, 2.4, false], [-5.6, 3.3, true], [6.2, -5.4, false], [5.7, -4.3, false], [-6.1, -14.5, false], [-5.6, -13.4, true], [6.1, 18.6, false], [5.6, 17.6, true], [-5.8, 22, false],
];
const DOGS: [number, number][] = [[-5.4, 10.2], [5.4, -6.4]];
const PRAISE = ['¡Wow!', '¡Qué bonito!', '¡Otra, otra!', '¡Mira, mira!', '¡Bravo!', '¡Uuuh!', '¡Ese estuvo bueno!'];
const SCARED = ['¡Cuidado!', '¡Ay!', '¡Qué susto!', '¡Avisa!', '¡Mis oídos!'];

/** Algo encendido: dónde está, a qué altura mirarlo y qué tan lejos conviene estar. */
type Burning = Threat & { y: number };

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

class Neighbor {
  cheer = 0;
  fright = 0;
  private yaw = 0;
  private pitch = 0;
  private stride = 0;
  private speed = 0;
  private open = 0;
  private pose = [0, 0, 0, 0]; // brazos arriba, tapar oídos, aplaudir, caminar
  private look: { x: number; y: number; z: number; until: number } | null = null;
  private stroll: { x: number; z: number } | null = null;
  private nextStroll = rnd(3, 15);
  readonly phase = Math.random() * 10;
  readonly claps = Math.random() < 0.5;
  readonly x0: number;
  readonly z0: number;

  constructor(readonly fig: Figure, x: number, z: number, readonly kid: boolean) {
    this.x0 = x;
    this.z0 = z;
    fig.root.position.set(x, 0.15, z);
    this.yaw = x > 0 ? -Math.PI / 2 : Math.PI / 2;
  }

  get pos() { return this.fig.root.position; }

  watch(p: Vec, until: number) { this.look = { x: p.x, y: p.y, z: p.z, until }; }

  update(dt: number, now: number, street: Street, threats: Burning[], me: THREE.Vector3) {
    const ease = (v: number) => 1 - Math.exp(-dt * v);
    const p = this.pos;
    this.cheer = Math.max(0, this.cheer - dt);
    this.fright = Math.max(0, this.fright - dt);

    // Apartarse manda sobre todo; si no hay peligro, vuelve a su lugar o da una vuelta corta.
    const push = pushAway(p, [...threats, { x: me.x, z: me.z, r: 0.75 }]);
    const danger = Math.hypot(push.x, push.z);
    let vx = 0, vz = 0;
    if (danger > 0.02) {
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
      const to = this.stroll ?? { x: this.x0, z: this.z0 };
      const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz);
      // Al volver no se mete de nuevo donde algo sigue encendido.
      const safe = !threats.some((t) => Math.hypot(p.x + (dx / d) * 0.7 - t.x, p.z + (dz / d) * 0.7 - t.z) < t.r + 0.5);
      if (d > 0.15 && safe && this.cheer <= 0) {
        const s = Math.min(this.kid ? 1.7 : 1.1, d * 2) / d;
        vx = dx * s;
        vz = dz * s;
      }
    }
    const free = (x: number, z: number) =>
      Math.abs(x) < 6.95 && !street.solids.some((b) => x > b.x0 - 0.25 && x < b.x1 + 0.25 && z > b.z0 - 0.25 && z < b.z1 + 0.25);
    const from = { x: p.x, z: p.z };
    if (free(p.x + vx * dt, p.z)) p.x += vx * dt;
    else if (danger > 0.02) vz = (Math.sign(vz) || (this.phase > 5 ? 1 : -1)) * 2.4; // contra la pared, escapa de lado
    if (free(p.x, p.z + vz * dt)) p.z += vz * dt;
    const moved = Math.hypot(p.x - from.x, p.z - from.z) / Math.max(dt, 1e-4);
    this.speed += (moved - this.speed) * ease(10);
    const ground = street.height(p.x, p.z);
    p.y += (ground - p.y) * ease(12);

    // Mirada: al estallido más reciente o, si no hay, al jugador.
    if (this.look && now > this.look.until) this.look = null;
    const eyes = 1.55 * this.fig.size;
    const near = (t: Burning) => Math.hypot(t.x - p.x, t.z - p.z) / t.r;
    const fire = threats.reduce<Burning | null>((a, t) => (!a || near(t) < near(a) ? t : a), null);
    const at = this.look ?? fire ?? { x: me.x, y: 1.5, z: me.z };
    const dx = at.x - p.x, dz = at.z - p.z;
    const walking = this.speed > 0.5;
    const facing = walking ? Math.atan2(vx, vz) : Math.atan2(dx, dz);
    this.yaw += wrap(facing - this.yaw) * ease(walking ? 9 : 4);
    const wantPitch = walking ? 0 : Math.max(-1.05, Math.min(0.3, -Math.atan2(at.y - eyes - p.y, Math.hypot(dx, dz))));
    this.pitch += (wantPitch - this.pitch) * ease(5);

    const { body, head, mouth, smile, brows, arms, legs, root } = this.fig;
    root.rotation.y = this.yaw;
    this.stride += this.speed * dt * (4.6 / this.fig.size);
    const swing = Math.min(1, this.speed / 2.2);
    legs.forEach((l, i) => { l.rotation.x = Math.sin(this.stride + i * Math.PI) * 0.75 * swing; });

    const scared = this.fright > 0 ? 1 : 0;
    const happy = this.cheer > 0 && !scared && !walking ? 1 : 0;
    const want = [happy && !this.claps ? 1 : 0, scared, happy && this.claps ? 1 : 0, 1];
    this.pose.forEach((v, i) => { this.pose[i] = v + (want[i] - v) * ease(scared ? 14 : 7); });
    const [up, ears, clap] = this.pose;
    const rest = Math.max(0, 1 - up - ears - clap);
    const beat = Math.sin(now * 17 + this.phase);
    const wave = Math.sin(now * 7 + this.phase);
    for (const a of arms) {
      const walk = Math.sin(this.stride + (a.side > 0 ? 0 : Math.PI)) * 0.7 * swing;
      a.shoulder.rotation.set(
        (walk + Math.sin(now * 1.1 + this.phase) * 0.04) * rest - 2.75 * up - 2.1 * ears - 1.05 * clap,
        a.side * -0.35 * clap,
        a.side * (0.1 * rest + (0.35 + 0.16 * wave) * up + 0.14 * ears) - a.side * (0.16 + 0.13 * beat) * clap,
      );
      a.elbow.rotation.set((-0.22 - 0.5 * swing) * rest - 0.3 * up - 2.15 * ears - 0.75 * clap, 0, 0);
    }
    const hop = happy && this.kid ? Math.abs(Math.sin(now * 6 + this.phase)) * 0.2 : 0;
    const crouch = ears * 0.09;
    body.position.y = hop + Math.abs(Math.sin(this.stride)) * 0.03 * swing - crouch;
    body.rotation.x = 0.07 * swing + 0.2 * ears;
    // El cuerpo acompaña a la cabeza cuando algo estalla muy arriba.
    head.rotation.x = this.pitch * 0.9;
    body.rotation.x += this.pitch * 0.12 * (1 - swing);
    head.rotation.z = Math.sin(now * 0.8 + this.phase) * 0.03;
    const wantOpen = scared ? 1.1 : happy ? 0.75 + 0.25 * wave : this.look ? 0.4 : 0.1;
    this.open += (wantOpen - this.open) * ease(10);
    // Con la boca cerrada sonríe; al abrirla, la sonrisa da paso al asombro.
    smile.visible = this.open < 0.24;
    mouth.visible = !smile.visible;
    mouth.scale.set(1.1 - this.open * 0.35, 0.12 + this.open * 0.85, 1);
    brows.forEach((b, i) => {
      b.position.y = 0.205 + this.open * 0.018;
      b.rotation.z = (i ? -1 : 1) * ears * 0.5;
    });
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

  update(dt: number, now: number, show: Show, street: Street, threats: Threat[], me: THREE.Vector3) {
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
      Math.abs(x) < 6.95 && !street.solids.some((b) => x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3);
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
      show.audio.play('bark', p, { gain: 0.75, reach: 12, rate: 1.05, echo: 0.3 });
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
    this.canvas.height = 112;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texture, transparent: true, depthWrite: false, toneMapped: false }));
    this.sprite.scale.set(1.28, 0.28, 1);
    this.sprite.renderOrder = 40;
    this.sprite.visible = false;
  }

  get busy() { return this.sprite.visible; }
  speaks(n: Neighbor) { return this.who === n && this.busy; }

  say(n: Neighbor, text: string, now: number) {
    const g = this.canvas.getContext('2d')!;
    g.clearRect(0, 0, 512, 112);
    g.font = '700 46px "Segoe UI", system-ui, sans-serif';
    const w = Math.min(500, g.measureText(text).width + 50);
    g.fillStyle = 'rgba(11,13,26,.8)';
    g.beginPath();
    g.roundRect(256 - w / 2, 16, w, 80, 24);
    g.fill();
    g.fillStyle = '#fff3df';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 256, 58, 460);
    this.texture.needsUpdate = true;
    this.who = n;
    this.until = now + 1.7;
    this.sprite.visible = true;
  }

  update(now: number) {
    if (!this.who) return;
    const p = this.who.pos;
    this.sprite.position.set(p.x, p.y + 1.95 * this.who.fig.size + 0.14, p.z);
    if (now > this.until) this.sprite.visible = false;
  }
}

/** Los vecinos, sus perros y las alarmas de los autos: todo lo que responde a tu pirotecnia. */
export class Crowd {
  private people: Neighbor[];
  private dogs: Dog[];
  private shouts = [new Shout(), new Shout(), new Shout()];
  private nextVoice = 0;
  private alarms: { x: number; z: number; yaw: number; until: number; quiet: number; loop: LoopHandle | null }[];

  constructor(scene: THREE.Scene, private street: Street, private show: Show) {
    const r = seeded(77);
    const group = new THREE.Group();
    this.people = HOMES.map(([x, z, kid], i) => new Neighbor(createPerson(r, kid, i), x, z, kid));
    this.dogs = DOGS.map(([x, z]) => new Dog(createDog(r), x, z));
    group.add(...this.people.map((p) => p.fig.root), ...this.dogs.map((d) => d.fig.root), ...this.shouts.map((s) => s.sprite));
    scene.add(group);
    this.alarms = street.cars.map((c) => ({ ...c, until: 0, quiet: 0, loop: null }));
    show.onSky = (p, scale) => this.admire(p, scale);
    show.onNoise = (p, power) => this.hear(p, power);
  }

  private say(n: Neighbor, list: string[]) {
    const s = this.shouts.find((x) => !x.busy);
    if (s && !this.shouts.some((x) => x.speaks(n))) s.say(n, any(list), this.show.now);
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
        if (Math.random() < 0.3 + scale * 0.45) n.cheer = Math.max(n.cheer, rnd(1.2, 2.8));
      });
    }
    if (show.now < this.nextVoice) return;
    this.nextVoice = show.now + rnd(1.3, 2.6);
    const lead = any(this.people);
    show.timeline.at(show.now + rnd(0.3, 0.6), () => {
      this.voice(scale > 0.8 ? 'ooh' : any(['ooh', 'cheer', 'clap'] as const), lead, 0.75);
      if (Math.random() < 0.6) this.say(lead, PRAISE);
    });
    if (scale > 0.8) show.timeline.at(show.now + rnd(1.4, 2), () => this.voice(any(['cheer', 'clap'] as const), any(this.people), 0.7));
  }

  private hear(p: Vec, power: number) {
    const { show } = this;
    const reach = (x: number, z: number) => Math.hypot(p.x - x, p.y - 1, p.z - z);
    const scared: Neighbor[] = [];
    for (const n of this.people) {
      const d = reach(n.pos.x, n.pos.z);
      if (reactionTo(d, power) === 'nada') continue;
      scared.push(n);
      show.timeline.at(show.now + soundDelay(d) + rnd(0.02, 0.12), () => {
        n.fright = rnd(0.9, 1.7);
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
        this.say(n, SCARED);
      });
    }
    for (const d of this.dogs) if (reactionTo(reach(d.fig.root.position.x, d.fig.root.position.z) * 0.55, power) === 'susto') d.startle();
    for (const a of this.alarms) {
      if (show.now < a.quiet || !alarmed(reach(a.x, a.z), power)) continue;
      a.until = show.now + rnd(5, 7.5);
      a.quiet = a.until + 9;
      a.loop = show.audio.loop('alarm', { x: a.x, y: 0.8, z: a.z }, 0.42, rnd(0.92, 1.12), 9);
    }
  }

  update(dt: number, threats: Burning[], me: THREE.Vector3) {
    const { show, street } = this;
    for (const n of this.people) n.update(dt, show.now, street, threats, me);
    for (const d of this.dogs) d.update(dt, show.now, show, street, threats, me);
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
