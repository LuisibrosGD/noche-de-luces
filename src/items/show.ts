import * as THREE from 'three';
import { positionAt, type Vec } from '../core/ballistics';
import { blastEffect, soundDelay } from '../core/hearing';
import type { Obstacles } from '../core/obstacles';
import { sink } from '../core/shells';
import type { ChallengeId } from '../core/challenges';
import { Timeline } from '../core/timeline';
import type { Audio } from '../engine/audio';
import type { Lights } from '../engine/lights';
import type { Smoke } from '../engine/smoke';
import { Flicker, type RGB, type Sparks } from '../engine/sparks';
import { WIND } from '../engine/trajectory';
import type { Place } from '../world/place';
import type { Item } from './item';
import { any, C, mul, rnd, VIVID } from './palette';

export type BurstKind = 'peonia' | 'crisantemo' | 'sauce' | 'anillo' | 'palmera' | 'crepitante' | 'corazon' | 'llanto';
const KINDS: BurstKind[] = ['peonia', 'peonia', 'crisantemo', 'crisantemo', 'sauce', 'anillo', 'palmera', 'crepitante', 'crepitante', 'corazon'];
export const randomKind = () => any(KINDS);

/** Direcciones repartidas de manera pareja sobre una esfera, con un poco de desorden. */
function sphere(n: number, jitter: number): Vec[] {
  const out: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.39996;
    out.push({ x: Math.cos(a) * r + rnd(-jitter, jitter), y: y + rnd(-jitter, jitter), z: Math.sin(a) * r + rnd(-jitter, jitter) });
  }
  return out;
}

/** Reúne tiempo, chispas, humo, luz y sonido: lo que cualquier artículo necesita para lucirse. */
export class Show {
  now = 0;
  readonly timeline = new Timeline();
  readonly eye = new THREE.Vector3();
  /** Dónde está parado el jugador; con el dron en el aire no coincide con `eye`. */
  readonly body = new THREE.Vector3();
  /** Hacia dónde mira el jugador. */
  readonly gaze = new THREE.Vector3(0, 0, -1);
  /** De quién es lo que está ocurriendo ahora. */
  actor: Item['owner'] = 'jugador';
  /** Se llama con cuánto tiembla y cuánto zumba (0 a 1). */
  onBlast: (shake: number, ringing: number) => void = () => {};
  /** Avisos para quien mira: un estallido en el cielo y un tronido cualquiera. */
  readonly onSky: ((p: Vec, scale: number) => void)[] = [];
  readonly onNoise: ((p: Vec, power: number) => void)[] = [];
  readonly onGust: ((p: Vec, reach: number) => void)[] = [];
  /** Una piñata soltó sus dulces. */
  onCandy: (p: Vec) => void = () => {};
  /** Un bote cayó tras subir `height` metros. */
  onCan: (height: number, it: Item) => void = () => {};
  /** Dónde están los niños que recogen dulces. */
  pickers: () => Vec[] = () => [];
  /** Hechos que pueden cumplir un reto; lo de los vecinos no cuenta. */
  onRecord: (id: ChallengeId, value: number) => void = () => {};
  private aloft = new Set<Item>();
  private daring = 0;
  place!: Place;

  constructor(readonly sparks: Sparks, readonly smoke: Smoke, readonly lights: Lights, readonly audio: Audio) {}

  get world(): Obstacles { return this.place.obstacles; }

  enter(place: Place) {
    this.place = place;
    this.sparks.world = place.obstacles;
    this.sparks.uniforms.uFloor.value = place.floor;
    this.audio.scene(place.beds, place.echo, place.towers);
  }

  record(id: ChallengeId, value: number, it?: Item) {
    if (!it || it.owner === 'jugador') this.onRecord(id, value);
  }

  /** Lleva la cuenta de los globos que andan en el cielo. */
  lifted(it: Item, up: boolean) {
    if (up === this.aloft.has(it)) return;
    if (up) this.aloft.add(it);
    else this.aloft.delete(it);
    this.record('globos', [...this.aloft].filter((i) => i.owner === 'jugador').length, it);
  }

  /** Segundos seguidos junto al torito. */
  beside(it: Item, distance: number, dt: number) {
    this.daring = distance < 4 ? this.daring + dt : 0;
    this.record('torito', this.daring, it);
  }

  /** La sacudida llega con el sonido, no con la luz. */
  blast(p: Vec, power: number) {
    this.onNoise.forEach((f) => f(p, power));
    const d = Math.hypot(p.x - this.eye.x, p.y - this.eye.y, p.z - this.eye.z);
    const e = blastEffect(d, power);
    if (e.shake < 0.01) return;
    this.timeline.at(this.now + soundDelay(d), () => this.onBlast(e.shake, e.ringing));
  }

  /** El empujón de algo que despega: quien esté a menos de `reach` metros puede salir volando. */
  gust(p: Vec, reach: number) { this.onGust.forEach((f) => f(p, reach)); }

  /** Golpe de algo que dispara en las manos: se siente y lo oyen los demás, pero no deja zumbando los oídos. */
  jolt(p: Vec, power: number, shake: number) {
    this.onNoise.forEach((f) => f(p, power));
    this.onBlast(shake, 0);
  }

  puffs(p: Vec, n: number, o: { spread: number; speed: number; size: number; grow: number; alpha: number; life: number; tint?: number }) {
    for (let i = 0; i < n; i++) {
      const d = { x: rnd(-1, 1), y: rnd(-0.6, 1), z: rnd(-1, 1) };
      this.smoke.emit({
        p: { x: p.x + d.x * o.spread, y: Math.max(0.1, p.y + d.y * o.spread), z: p.z + d.z * o.spread },
        v: { x: d.x * o.speed, y: d.y * o.speed, z: d.z * o.speed },
        birth: this.now, life: o.life * rnd(0.7, 1.2), size: o.size * rnd(0.7, 1.3), grow: o.grow, alpha: o.alpha, tint: o.tint,
      });
    }
  }

  flare(p: Vec, color: RGB, size: number, life: number) {
    this.sparks.emit({ p, v: { x: 0, y: 0, z: 0 }, birth: this.now, life, color, size, gravity: 0, pull: size });
  }

  /** Crackers: donde se apagan las chispas de un estallido revientan granitos, cada uno con su destello. `after` es cuánto tardan en empezar; con `weep` acompañan a unas luces que van cayendo. */
  crackers(p: Vec, scale: number, after = 1.05, weep = false) {
    const q = Math.sqrt(scale), grain = Math.min(q, 1.9), glare = Math.min(1, 1.7 / q), air = { drag: 1.6, gravity: 3.6, wind: { ...WIND } };
    for (const d of sphere(Math.round(430 * Math.min(scale, 2.6)) + 20, 0.12)) {
      const speed = 41 * q * rnd(0.55, 1.05), v = { x: d.x * speed, y: d.y * speed, z: d.z * speed };
      // Muchos al principio y unos cuantos rezagados.
      const at = after + rnd(0, 1.15) * rnd(0.35, 1), o = positionAt(p, v, at, weep ? { ...air, gravity: sink(p, v, 4.6, air.drag) } : air), birth = this.now + at;
      this.sparks.emit({ p: o, v: { x: 0, y: 0, z: 0 }, birth, life: rnd(0.07, 0.14), color: mul(C.blanco, 5 * glare), size: 0.5 * grain, gravity: 0 });
      for (let i = 0; i < 3; i++) {
        const v2 = { x: rnd(-9, 9), y: rnd(-9, 9), z: rnd(-9, 9) };
        this.sparks.emit({ p: o, v: v2, birth, life: rnd(0.16, 0.4), color: mul(C.dorado, 4 * glare), color2: mul(C.naranja, 2 * glare), size: 0.2 * grain, drag: 4, gravity: 4, trail: 0.05, segments: 1 });
      }
    }
    // Dos tomas encimadas: con una sola se oye corto y queda tapado por el tronido.
    for (const [wait, gain] of [[0, 2.4], [0.5, 1.8]]) {
      this.timeline.at(this.now + after + wait, () => this.audio.play('crackle', p, { gain: gain * Math.min(q, 1.7), rate: rnd(0.95, 1.15), reach: 80 * Math.max(1, Math.min(q, 2)), echo: 0.35 }));
    }
  }

  /**
   * Estallido en el aire. `scale` 1 es el de un cohete. Con `pair` se respetan los dos colores aunque esa figura suela tener los suyos.
   * Con `weep` sus luces caen titilando, como las del llanto, y se apagan a media altura entre el cielo y los techos.
   */
  burst(p: Vec, kind: BurstKind, scale = 1, color: RGB = any(VIVID), pair?: RGB, { crackers = kind === 'crepitante', weep = false } = {}) {
    const { now, sparks } = this;
    const second = pair ?? any(VIVID.filter((c) => c !== color));
    const q = Math.sqrt(scale);
    let glow: RGB = color;
    let fade = 1.3;
    // Las enormes duran más en el cielo; las chiquitas deslumbran menos, porque salen por montones.
    // A las enormes también se les baja el brillo: son tantas chispas juntas que taparían el color.
    const long = scale > 2 ? 1.35 : 1;
    const dim = Math.min(1, scale / 0.35);
    const soft = scale > 2 ? 0.5 * Math.min(1, Math.sqrt(6.5 / scale)) : 1;
    // De 8 pulgadas en adelante crece el estallido, no cada chispa: si no, se juntan en una mancha blanca.
    const fine = Math.min(1, 2.55 / q);
    const star = (d: Vec, speed: number, { life = rnd(1.5, 2), color: c1 = mul(color, 3), color2: c2, size = 0.55 * q, drag = 1.6, ...o }: Partial<Parameters<Sparks['emit']>[0]>) => {
      const v = { x: d.x * speed, y: d.y * speed, z: d.z * speed }, slow = rnd(4, 5.2);
      sparks.emit({
        p, v, birth: now, life: life * long, color: mul(c1, soft), color2: c2 && mul(c2, soft),
        size: size * fine, drag, gravity: 3.6, ...o, ...(weep && { life: slow, gravity: sink(p, v, slow, drag), flicker: Flicker.Twinkle }),
      });
    };

    switch (kind) {
      case 'peonia':
        for (const d of sphere(Math.round(150 * scale), 0.04))
          star(d, 44 * q * rnd(0.94, 1.04), { color2: mul(second, 2.6), trail: 0.14, segments: 1, turn: 0.45 });
        for (const d of sphere(Math.round(46 * scale), 0.06))
          star(d, 20 * q, { color: mul(second, 2.6), life: rnd(1.2, 1.5) });
        break;
      case 'crisantemo':
        for (const d of sphere(Math.round(115 * scale), 0.05))
          star(d, 43 * q * rnd(0.92, 1.04), { life: rnd(1.8, 2.4), trail: 0.75, segments: 6, color: mul(color, 1.7), color2: mul(pair ?? C.dorado, 1.5), turn: 0.7, size: 0.46 * q });
        break;
      case 'llanto':
      case 'sauce': {
        // El llanto es un sauce de plata: sus chispas caen como lágrimas.
        const [tone, end] = pair ? [color, pair] : kind === 'sauce' ? [C.dorado, C.brasa] : [C.plata, C.azul];
        glow = tone;
        fade = 2.4;
        for (const d of sphere(Math.round(85 * scale), 0.08))
          star(d, 33 * q * rnd(0.7, 1.05), {
            life: rnd(3, 4.2), drag: 1.35, gravity: 5.2, trail: 1.5, segments: 8, color: mul(tone, 1.6),
            color2: mul(end, 1.5), turn: 0.6, flicker: Flicker.Twinkle, size: 0.45 * q,
          });
        break;
      }
      case 'anillo': {
        const n = new THREE.Vector3(rnd(-0.6, 0.6), 1, rnd(-0.6, 0.6)).normalize();
        const u = new THREE.Vector3(1, 0, 0).cross(n).normalize();
        const w = n.clone().cross(u);
        const count = Math.round(64 * q);
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          const d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
          star(d, 48 * q, { trail: 0.25, segments: 2, size: 0.65 * q });
        }
        for (const d of sphere(Math.round(60 * scale), 0.05))
          star(d, 22 * q, { color: mul(second, 3), trail: 0.12, segments: 1 });
        break;
      }
      case 'palmera':
        glow = pair ? color : C.dorado;
        fade = 1.9;
        for (const d of sphere(Math.round(16 * q) + 2, 0.22))
          star(d, 40 * q * rnd(0.85, 1.1), {
            life: rnd(2.2, 2.8), drag: 1.2, gravity: 6, trail: 1.1, segments: 9, size: 1.15 * q, color: mul(glow, 3), color2: mul(pair ?? C.naranja, 2),
          });
        for (const d of sphere(Math.round(40 * scale), 0.1)) star(d, 14 * q, { life: rnd(0.9, 1.4), flicker: Flicker.Twinkle });
        break;
      case 'crepitante': {
        for (const d of sphere(Math.round(100 * scale), 0.05)) {
          const speed = 40 * q * rnd(0.85, 1.05);
          const v = { x: d.x * speed, y: d.y * speed, z: d.z * speed };
          sparks.emit({ p, v, birth: now, life: rnd(1.3, 1.6), color: mul(color, 2.6), size: 0.45 * q, drag: 1.6, gravity: 3.6, trail: 0.3, segments: 2 });
        }
        break;
      }
      case 'corazon': {
        const side = new THREE.Vector3(p.z - this.eye.z, 0, this.eye.x - p.x).normalize();
        const c: RGB = pair ? color : any([C.rojo, C.rosa]);
        glow = c;
        for (let i = 0; i < 84; i++) {
          const a = (i / 84) * Math.PI * 2;
          const x = -(16 * Math.sin(a) ** 3) / 16;
          const y = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16;
          star({ x: side.x * x, y: y + 0.1, z: side.z * x }, 44 * q, { color: mul(c, 3.2), life: rnd(1.9, 2.2), trail: 0.12, segments: 1, gravity: 2.4, size: 0.7 * q });
        }
        break;
      }
    }
    // El sauce y el llanto caen despacio: si crujieran al segundo, sería antes de que se vieran.
    if (crackers) this.crackers(p, scale, weep ? 2.2 : kind === 'llanto' || kind === 'sauce' ? 1.7 : 1.05 * long, weep);
    this.flare(p, mul(C.blanco, 3.2 * dim), 5.5 * Math.min(q, 1.9), 0.13);
    this.flare(p, mul(glow, 0.22 * dim * dim), 24 * Math.min(q, 1.9), 0.4);
    this.lights.burst(p, mul(glow, 1), 2.6 * Math.min(1.1, q), weep ? 3 : fade, now);
    this.puffs(p, Math.round(12 * q), { spread: 6 * q, speed: 6 * q, size: 5 * q, grow: 1.5, alpha: 0.16, life: 6 });
    this.audio.play('boom', p, { gain: 2.1 * Math.min(q, 1.7), rate: scale > 7 ? 0.54 : Math.max(0.62, 1.2 - 0.25 * scale), reach: 90, echo: 0.8 });
    // Las de más de 8 pulgadas abren más lejos y aun así deben sentirse más.
    this.blast(p, 14 * (Math.min(scale, 3.6) + Math.max(0, scale - 6.5) * 0.6));
    this.onSky.forEach((f) => f(p, scale));
  }
}
