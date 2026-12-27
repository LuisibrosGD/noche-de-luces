import * as THREE from 'three';
import type { Vec } from './core/ballistics';
import { seeded } from './core/random';
import { bestWindow, CAMERAS, Director, Take, Track, type Shot } from './core/tape';
import type { Crowd } from './crowd';
import { PILOT } from './drone';
import type { SoundEvent, LoopHandle } from './engine/audio';
import type { LightEvent } from './engine/lights';
import { NodeTape, STEP } from './engine/nodeTape';
import type { Chunk } from './engine/particleBuffer';
import type { Game } from './game';
import type { Show } from './items/show';
import type { Player } from './player';
import { createPerson } from './world/people';

/** Tope de memoria de una toma; si se pasa, se olvida lo más viejo. */
const LIMIT = 120e6;
/** Chispas y humo que ya andaban en el aire cuando empieza la toma. */
const LEAD = 4;
/** Pasos, clics y celular del jugador: vistos desde fuera solo confunden. */
const PRIVATE = new Set(['step', 'crunch', 'click', 'beep']);

interface Scene { eye: number[]; body: number[]; stage: Vec; sky: Vec | null; moods: number[]; /** Segundo en que va la canción. */ song: number | null; /** Lo que dispara y tiene en las manos, y hacia qué altura apunta. */ holds: 'varita' | 'bazuca' | null; pitch: number }

/** Graba el show mientras ocurre y lo repite desde varias cámaras, con el juego detenido. */
export class Replay {
  readonly take = new Take();
  private nodes = new NodeTape();
  private sparks = new Track<Chunk>();
  private smoke = new Track<Chunk>();
  private glows = new Track<Float32Array>();
  private lights = new Track<LightEvent>();
  private sounds = new Track<SoundEvent>();
  private scenes = new Track<Scene>();
  private nextSample = 0;
  /** Canción que sonaba en la toma. */
  private tune: AudioBuffer | null = null;
  /** Cuánto se abre la lente; el video vertical es angosto y necesita más. */
  widen = 1;

  /** Mientras se repite: en qué instante va y con qué se regresa todo a su lugar. */
  private t = 0;
  private begin = 0;
  private end = 0;
  private undo: (() => void)[] = [];
  private cursor = { sparks: 0, smoke: 0, lights: 0, sounds: 0 };
  private loops = new Map<number, LoopHandle>();
  private director!: Director;
  private shot!: Shot;
  private aim = new THREE.Vector3();
  private stride = 0;
  private me = createPerson(seeded(9), false, 1, PILOT);

  constructor(scene: THREE.Scene, private camera: THREE.PerspectiveCamera, private show: Show, private game: Game, private crowd: Crowd, private player: Player) {
    this.me.root.visible = false;
    scene.add(this.me.root);
  }

  get label() { return CAMERAS[this.shot.kind]; }
  get progress() { return (this.t - this.begin) / (this.end - this.begin); }
  private get roots() { return [this.game.world, this.crowd.group!]; }

  // --- Grabar ---

  /** Se llama al final de cada cuadro jugado. Devuelve true cuando hay una toma lista para verse. */
  record(burning: boolean) {
    const { show, take } = this, { now } = show;
    const what = take.update(now, burning);
    if (what === 'empieza') {
      this.forget();
      this.connect(true);
      show.audio.recap();
    } else if (what === 'cierra') this.connect(false);
    if (take.recording && now >= this.nextSample) {
      this.nextSample = now + STEP;
      this.nodes.sample(now, this.roots);
      const { camera: c, player: p } = this;
      this.scenes.push(now, {
        eye: [...c.position.toArray(), ...c.quaternion.toArray()], body: [p.pos.x, p.ground + p.height, p.pos.z, p.yaw, p.soaring, p.flying ? 0 : p.seated],
        stage: this.game.stage() ?? this.scenes.last?.stage ?? this.ahead(), sky: this.game.aloft(), moods: (show.place.moods ?? []).map((m) => m.value), song: show.audio.songTime, holds: this.game.wielding, pitch: p.pitch,
      });
      this.tune = show.audio.playing ?? this.tune;
      this.trim();
    }
    return what === 'lista';
  }

  /** Sin nada propio encendido, lo interesante está frente al jugador. */
  private ahead(): Vec {
    const { body, gaze } = this.show;
    return { x: body.x + gaze.x * 6, y: body.y, z: body.z + gaze.z * 6 };
  }

  private connect(on: boolean) {
    const { show } = this;
    show.sparks.tape(on ? this.sparks : null);
    show.smoke.tape(on ? this.smoke : null);
    show.lights.tape = on ? { glows: this.glows, events: this.lights } : null;
    show.audio.tape = on ? (e) => { if (e.kind !== 'play' || !PRIVATE.has(e.name)) this.sounds.push(show.now, e); } : null;
  }

  private trim() {
    const size = () => [this.sparks, this.smoke].reduce((s, t) => s + t.values.reduce((n, c) => n + c.data.byteLength, 0), this.nodes.bytes);
    // Sumar todo cuesta, así que se revisa cada tantos cuadros.
    if (this.scenes.length % 40) return;
    while (size() > LIMIT && this.take.from < this.show.now - 10) {
      this.take.from += 5;
      this.cut();
    }
    this.cut();
  }

  private cut() {
    const { from } = this.take;
    this.nodes.trim(from);
    for (const t of [this.sparks, this.smoke, this.lights, this.sounds]) t.trim(from - LEAD);
    for (const t of [this.glows, this.scenes]) t.trim(from);
  }

  private forget() {
    this.nodes.clear();
    for (const t of [this.sparks, this.smoke, this.glows, this.lights, this.sounds, this.scenes]) t.clear();
    this.nextSample = 0;
    this.tune = null;
  }

  /** Al cambiar de lugar, la toma ya no sirve. */
  clear() {
    this.connect(false);
    this.take.clear();
    this.forget();
  }

  // --- Repetir ---

  /** Los `length` segundos con más estallidos de la toma. */
  highlight(length: number) {
    const { from, to } = this.take;
    return bestWindow(this.lights.times.filter((t, i) => t >= from && this.lights.values[i].burst), from, to, length);
  }

  start([from, to]: readonly [number, number] = [this.take.from, this.take.to]) {
    const { show, camera } = this, { place } = show;
    this.connect(false);
    this.t = this.begin = from;
    this.end = to;
    const town = place.town?.group, moods = (place.moods ?? []).map((m) => m.value), before = [camera.position.clone(), camera.rotation.clone(), camera.fov] as const;
    this.undo = [
      this.nodes.stash(this.roots), show.sparks.stash(), show.smoke.stash(), show.lights.stash(), show.audio.stash(), this.crowd.mute(),
      () => {
        camera.position.copy(before[0]);
        camera.rotation.copy(before[1]);
        camera.fov = before[2];
        camera.updateProjectionMatrix();
        camera.visible = true;
        this.game.tools.visible = true;
        this.me.root.visible = false;
        if (town) town.visible = false;
        place.moods?.forEach((m, i) => { m.value = moods[i]; });
      },
    ];
    // Las manos cuelgan de la cámara: sin verla, tampoco se ven ellas.
    camera.visible = false;
    this.game.tools.visible = false;
    if (town) town.visible = true;
    this.cursor = { sparks: 0, smoke: 0, lights: 0, sounds: 0 };
    // Los sonidos y destellos de antes de la toma ya pasaron.
    this.cursor.lights = this.lights.at(this.t - 1) + 1;
    this.cursor.sounds = this.sounds.at(this.t - 0.01) + 1;
    this.loops.clear();
    this.resume();
    const clear = (a: Vec, b: Vec) => !show.world.hit(a, b) && !place.town?.walls.hit(a, b);
    this.director = new Director((t) => this.scene(t).stage, (x, z) => place.height(x, z), clear, this.scene(this.t).body[3]);
    this.cutTo(this.t);
  }

  /** Si se empieza a la mitad, vuelve a encender lo que ya venía sonando, como la fuente de un volcán. */
  private resume() {
    const alive = new Map<number, { e: Extract<SoundEvent, { kind: 'loop' }>; level: number }>();
    this.sounds.values.slice(0, this.cursor.sounds).forEach((e, i) => {
      if (e.kind === 'loop') alive.set(e.id, { e: { ...e, skip: e.skip + this.t - this.sounds.times[i] }, level: 1 });
      else if (e.kind === 'stop') alive.delete(e.id);
      else if (e.kind !== 'play') {
        const l = alive.get(e.id);
        if (l && e.kind === 'move') l.e.p = e.p;
        else if (l && e.kind === 'level') l.level = e.v;
      }
    });
    for (const { e, level } of alive.values()) {
      this.sound(e);
      this.loops.get(e.id)?.level(level);
    }
  }

  next() { this.cutTo(this.t); }

  private cutTo(t: number) {
    const was = this.shot?.kind;
    this.shot = this.director.next(t);
    if (this.shot.kind === was) this.shot = this.director.next(t);
    this.camera.fov = Math.min(100, this.shot.fov * this.widen);
    this.camera.updateProjectionMatrix();
    this.aim.copy(this.target(t));
  }

  private scene(t: number) { return this.scenes.values[Math.max(0, this.scenes.at(t))]; }

  /** A dónde mirar: a lo que arde y, cuando algo abre arriba, al cielo. Como ya se sabe qué viene, la cámara se adelanta. */
  private target(t: number) {
    const out = new THREE.Vector3().copy(this.scene(t).stage as THREE.Vector3).add(new THREE.Vector3(0, 1.2, 0));
    const sky = new THREE.Vector3(), floor = out.y + 7;
    let n = 0;
    for (let i = this.lights.at(t - 1.9) + 1; i < this.lights.length && this.lights.times[i] < t + 0.9; i++) {
      const e = this.lights.values[i];
      if (!e.burst || e.p.y < floor) continue;
      sky.add(e.p as THREE.Vector3);
      n++;
    }
    const { sky: high } = this.scene(t);
    if (!n && high) {
      sky.add(high as THREE.Vector3);
      n = 1;
    }
    const g = this.glows.values[Math.max(0, this.glows.at(t))];
    if (!n && g) for (let i = 0; i < g.length; i += 7) if (g[i + 1] > floor) {
      sky.add(new THREE.Vector3(g[i], g[i + 1], g[i + 2]));
      n++;
    }
    return n ? out.lerp(sky.divideScalar(n), this.shot.kind === 'lejos' ? 0.6 : 0.8) : out;
  }

  /** Avanza la repetición y devuelve en qué instante va, o null si ya terminó. */
  update(dt: number): number | null {
    const { show, camera, cursor } = this;
    const t = (this.t += dt);
    if (t >= this.end) return null;
    const run = <T>(track: Track<T>, key: keyof typeof cursor, f: (v: T, at: number) => void) => {
      for (; cursor[key] < track.length && track.times[cursor[key]] <= t; cursor[key]++) f(track.values[cursor[key]], track.times[cursor[key]]);
    };
    run(this.sparks, 'sparks', (c) => show.sparks.load(c));
    run(this.smoke, 'smoke', (c) => show.smoke.load(c));
    run(this.lights, 'lights', (e, at) => show.lights[e.burst ? 'burst' : 'flash'](e.p, e.c, e.power, e.fade, at));
    run(this.sounds, 'sounds', (e) => this.sound(e));
    const g = this.glows.values[this.glows.at(t)];
    if (g) for (let i = 0; i < g.length; i += 7) show.lights.glow({ x: g[i], y: g[i + 1], z: g[i + 2] }, [g[i + 3], g[i + 4], g[i + 5]], g[i + 6]);
    this.nodes.apply(t);

    const i = Math.max(0, this.scenes.at(t)), s = this.scenes.values[i], n = this.scenes.values[i + 1] ?? s;
    const k = n === s ? 0 : Math.min(1, Math.max(0, (t - this.scenes.times[i]) / (this.scenes.times[i + 1] - this.scenes.times[i])));
    show.place.moods?.forEach((m, j) => { m.value = s.moods[j]; });
    this.sing(s.song === null ? null : s.song + t - this.scenes.times[i]);
    this.stand(s.body, n.body, k, dt, s);

    if (t > this.shot.to) this.cutTo(t);
    if (this.shot.kind === 'tuya') {
      camera.position.fromArray(s.eye).lerp(new THREE.Vector3().fromArray(n.eye), k);
      camera.quaternion.fromArray(s.eye, 3).slerp(new THREE.Quaternion().fromArray(n.eye, 3), k);
    } else {
      const p = this.shot.at(t);
      this.aim.lerp(this.target(t), 1 - Math.exp(-dt * 2.6));
      camera.position.set(p.x, p.y, p.z);
      // Sin empinarse demasiado: que en la orilla de abajo se alcance a ver dónde ocurre.
      const flat = Math.hypot(this.aim.x - p.x, this.aim.z - p.z);
      camera.lookAt(this.aim.x, Math.min(this.aim.y, p.y + flat * 1.2 + 1), this.aim.z);
    }
    return t;
  }

  /** Lleva la canción al mismo segundo que las imágenes. */
  private sing(at: number | null) {
    const { audio } = this.show, now = audio.songTime;
    if (at === null || !this.tune) {
      if (audio.playing) audio.stopSong();
    } else if (at < this.tune.duration - 0.2 && (now === null || Math.abs(now - at) > 0.25)) audio.playSong(this.tune, at);
  }

  /** El jugador, visto desde fuera. */
  private stand(a: number[], b: number[], k: number, dt: number, { holds, pitch }: Scene) {
    const { root, body, legs, arms } = this.me, mix = (i: number) => a[i] + (b[i] - a[i]) * k;
    root.visible = this.shot.kind !== 'tuya';
    root.position.set(mix(0), mix(1), mix(2));
    root.rotation.y = a[3] + Math.atan2(Math.sin(b[3] - a[3]), Math.cos(b[3] - a[3])) * k + Math.PI;
    const speed = Math.hypot(b[0] - a[0], b[2] - a[2]) / STEP, swing = Math.min(1, speed / 3);
    this.stride += Math.min(speed, 8) * dt * 3;
    // Al terminar el vuelo su avance vuelve a cero: sin esto daría la maroma al revés.
    const air = b[4] < a[4] ? a[4] + (1 - a[4]) * k : mix(4), sat = mix(5), up = air > 0 && air < 1 ? 1 : 0;
    const turn = -Math.PI * 2 * air * air * (3 - 2 * air), HIP = 0.85;
    body.rotation.x = turn - 0.3 * sat;
    body.position.set(0, HIP * (1 - Math.cos(turn)) - 0.655 * sat, -HIP * Math.sin(turn) - 0.1 * sat);
    legs.forEach((l, i) => { l.rotation.x = up ? Math.sin(air * 34 + i * Math.PI) * 0.6 : Math.sin(this.stride + i * Math.PI) * 0.75 * swing * (1 - sat) - 1.24 * sat; });
    arms.forEach((m) => {
      // Los brazos siguen a lo que sostiene: la varita con la derecha y la bazuca con los dos.
      const busy = holds === 'bazuca' || (holds && m.side > 0);
      m.shoulder.rotation.x = busy ? -1.35 - pitch : up ? -2.3 + 0.5 * Math.sin(air * 40) : Math.sin(this.stride + (m.side > 0 ? 0 : Math.PI)) * 0.6 * swing * (1 - sat) + 0.85 * sat;
      m.shoulder.rotation.z = busy ? -m.side * 0.15 : 0;
      m.elbow.rotation.x = busy ? -0.35 : 0;
    });
  }

  private sound(e: SoundEvent) {
    const { audio } = this.show;
    if (e.kind === 'play') audio.play(e.name, e.p, e.o);
    else if (e.kind === 'loop') this.loops.set(e.id, audio.loop(e.name, e.p, e.gain, e.rate, e.reach, e.take, e.skip));
    else if (e.kind === 'move') this.loops.get(e.id)?.move(e.p);
    else if (e.kind === 'level') this.loops.get(e.id)?.level(e.v);
    else this.loops.get(e.id)?.stop();
  }

  /** Regresa todo a como estaba al pedir la repetición. */
  stop() {
    for (const l of this.loops.values()) l.stop();
    this.loops.clear();
    for (const f of this.undo) f();
    this.undo = [];
    if (this.take.recording) this.connect(true);
  }
}
