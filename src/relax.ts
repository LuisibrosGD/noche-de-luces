import type * as THREE from 'three';
import { type Bloomed, relaxRound } from './core/relax';
import { C, mul, rnd, VIVID } from './items/palette';
import type { Show } from './items/show';
import type { Player } from './player';

/** Altura de los ojos sentado en el suelo o en una silla baja. */
const SEATED = 1.12;
const STANDING = 1.62;
const PITCH = 0.36;
/** Cuánto tarda en subir cada bomba. */
const CLIMB = 1.7;

const hue = (k: number) => VIVID[Math.floor(k * VIVID.length) % VIVID.length];

/** Modo relajado: te sientas donde estabas y el cielo se llena solo, sin fin. */
export class Relax {
  private t = 0;
  private from = 0;
  private yaw = 0;
  private pitch = 0;
  private queue: Bloomed[] = [];
  private length = 0;
  /** Deja sin efecto lo que ya se había pedido al levantarse. */
  private sitting = 0;

  constructor(private camera: THREE.PerspectiveCamera, private show: Show, private player: Player) {}

  start() {
    this.sitting++;
    this.t = 0;
    this.yaw = this.player.yaw;
    this.pitch = this.player.pitch;
    this.renew(2.5);
  }

  stop() { this.sitting++; }

  private renew(from: number) {
    const { shots, length } = relaxRound(Math.random);
    this.queue = shots;
    this.from = from;
    this.length = length;
  }

  /** `quiet` detiene los disparos sin levantarse, como cuando ya está el cielo de Año Nuevo. */
  update(dt: number, quiet: boolean) {
    const { camera, player, show } = this, t = (this.t += dt);
    const k = Math.min(1, t / 2.6), ease = k * k * (3 - 2 * k);
    camera.position.set(player.pos.x, show.place.height(player.pos.x, player.pos.z) + STANDING + (SEATED - STANDING) * ease, player.pos.z);
    // Un vaivén muy lento: la imagen quieta por horas cansa y marca las pantallas.
    camera.rotation.set(this.pitch + (PITCH - this.pitch) * ease + Math.sin(t * 0.11) * 0.018 * ease, this.yaw + Math.sin(t * 0.07) * 0.075 * ease, Math.sin(t * 0.09) * 0.006 * ease, 'YXZ');
    if (quiet) return this.renew(t + 6);
    while (this.queue.length && t >= this.from + this.queue[0].at) this.launch(this.queue.shift()!);
    if (t >= this.from + this.length) this.renew(t);
  }

  private launch(s: Bloomed) {
    const { show, camera } = this, { place } = show, turn = this.sitting;
    // Se reparten según lo ancho de la pantalla: en una angosta se saldrían de la vista.
    const wide = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect) * 0.72;
    const a = this.yaw - s.side * wide, d = rnd(82, 94), rise = 0.44 + s.high * 0.27;
    const x = this.player.pos.x - Math.sin(a) * d, z = this.player.pos.z - Math.cos(a) * d, top = d * Math.tan(rise);
    const low = Math.min(4, place.floor + 8), color = hue(s.color), pair = hue(s.pair === s.color ? s.pair + 0.5 : s.pair);
    show.sparks.emit({
      p: { x, y: low, z }, v: { x: 0, y: (top - low) / CLIMB + 4.9 * CLIMB, z: 0 }, birth: show.now, life: CLIMB * 1.05,
      color: mul(C.dorado, 2.4), size: 0.28, drag: 0.01, trail: 0.4, segments: 4, solid: false,
    });
    show.timeline.at(show.now + CLIMB, () => {
      if (turn === this.sitting) show.burst({ x, y: top, z }, s.kind, s.scale, color, s.kind === 'peonia' || s.kind === 'crisantemo' ? pair : undefined, { crackers: s.crackers });
    });
  }
}
