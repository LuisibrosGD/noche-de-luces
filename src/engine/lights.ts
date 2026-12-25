import * as THREE from 'three';
import type { Vec } from '../core/ballistics';
import type { Track } from '../core/tape';
import type { RGB } from './sparks';
import type { Smoke } from './smoke';

export const LIGHT_COUNT = 6;

export interface LightEvent { burst: boolean; p: Vec; c: RGB; power: number; fade: number }
interface Glow { x: number; y: number; z: number; c: RGB; power: number }
interface Flash extends Glow { born: number; fade: number }

/**
 * Reparte unas pocas luces reales entre todo lo que alumbra.
 * El número de luces es fijo porque cambiarlo obligaría a recompilar los materiales.
 */
export class Lights {
  readonly group = new THREE.Group();
  readonly sky = new THREE.DirectionalLight(0xffffff, 0);
  readonly ambient = new THREE.HemisphereLight(0xffffff, 0x222222, 0);
  /** Resplandor del cielo que usa el fondo. */
  readonly skyGlow = new THREE.Color();
  /** Cuánta luz llega al jugador ahora, del cielo y del suelo; la cámara cierra el iris según esto. */
  glare = 0;
  readonly skyDir = new THREE.Vector3(0, 1, 0);

  /** Dónde se anota lo que alumbra, cuando se está grabando: siete números por luz en cada cuadro, y los destellos. */
  tape: { glows: Track<Float32Array>; events: Track<LightEvent> } | null = null;

  private points: THREE.PointLight[] = [];
  private frame: Glow[] = [];
  private flashes: Flash[] = [];
  private bursts: Flash[] = [];
  private main: Flash | null = null;

  constructor(private smoke: Smoke, private onShadowChange: () => void) {
    for (let i = 0; i < LIGHT_COUNT; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 45, 2);
      this.points.push(l);
      this.group.add(l);
    }
    const s = this.sky;
    s.castShadow = true;
    s.shadow.mapSize.set(2048, 2048);
    Object.assign(s.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 5, far: 260 });
    s.shadow.bias = -0.0006;
    s.shadow.normalBias = 0.06;
    this.group.add(s, s.target, this.ambient);
  }

  /** Luz que dura solo este cuadro (mechas, volcanes, bengalas). */
  glow(p: Vec, c: RGB, power: number) {
    this.frame.push({ x: p.x, y: p.y, z: p.z, c, power });
  }

  /** Destello a ras de suelo que se apaga solo. */
  flash(p: Vec, c: RGB, power: number, fade: number, now: number) {
    this.tape?.events.push(now, { burst: false, p: { x: p.x, y: p.y, z: p.z }, c, power, fade });
    this.flashes.push({ x: p.x, y: p.y, z: p.z, c, power, born: now, fade });
  }

  /** Estallido en el cielo: ilumina toda la calle y proyecta sombras. */
  burst(p: Vec, c: RGB, power: number, fade: number, now: number) {
    this.tape?.events.push(now, { burst: true, p: { x: p.x, y: p.y, z: p.z }, c, power, fade });
    const f: Flash = { x: p.x, y: p.y, z: p.z, c, power, born: now, fade };
    this.bursts.push(f);
    if (!this.main || this.level(this.main, now) < power * 0.6) {
      this.main = f;
      this.sky.position.set(p.x, p.y, p.z).normalize().multiplyScalar(110);
      this.skyDir.copy(this.sky.position).normalize();
      this.onShadowChange();
    }
  }

  private level(f: Flash, now: number) {
    const t = (now - f.born) / f.fade;
    return t >= 1 || t < 0 ? 0 : f.power * (1 - t) ** 2;
  }

  update(now: number, eye: THREE.Vector3) {
    this.tape?.glows.push(now, Float32Array.from(this.frame.flatMap((g) => [g.x, g.y, g.z, ...g.c, g.power])));
    this.flashes = this.flashes.filter((f) => now - f.born < f.fade);
    const all = [...this.frame, ...this.flashes.map((f) => ({ ...f, power: this.level(f, now) }))];
    this.frame.length = 0;
    const score = (g: Glow) => g.power / (4 + (g.x - eye.x) ** 2 + (g.y - eye.y) ** 2 + (g.z - eye.z) ** 2);
    const close = all.reduce((s, g) => s + score(g), 0);
    all.sort((a, b) => score(b) - score(a));
    const u = this.smoke.uniforms;
    this.points.forEach((l, i) => {
      const g = all[i];
      l.intensity = g ? g.power : 0;
      if (g) {
        l.position.set(g.x, g.y, g.z);
        l.color.setRGB(...g.c);
      }
      u.uLightPos.value[i].copy(l.position);
      u.uLightColor.value[i].copy(l.color).multiplyScalar(l.intensity);
    });

    this.bursts = this.bursts.filter((f) => now - f.born < f.fade);
    const sum = [0, 0, 0];
    for (const f of this.bursts) {
      const k = this.level(f, now);
      for (let i = 0; i < 3; i++) sum[i] += f.c[i] * k;
    }
    const peak = Math.max(...sum, 1e-5);
    this.ambient.color.setRGB(sum[0] / peak, sum[1] / peak, sum[2] / peak);
    this.ambient.groundColor.copy(this.ambient.color).multiplyScalar(0.25);
    this.ambient.intensity = Math.min(peak * 0.22, 0.9);
    this.glare = peak + close * 0.8;
    // Muchos estallidos juntos no deben volver blanco el cielo entero.
    const soft = 1 / (1 + peak / 5);
    for (let i = 0; i < 3; i++) sum[i] *= soft;
    this.skyGlow.setRGB(sum[0], sum[1], sum[2]).multiplyScalar(0.026);
    const m = this.main ? this.level(this.main, now) : 0;
    this.sky.intensity = m;
    if (this.main) {
      this.sky.color.setRGB(...this.main.c);
      u.uSkyPos.value.set(this.main.x, this.main.y, this.main.z);
    }
    u.uSkyColor.value.setRGB(sum[0], sum[1], sum[2]);
  }

  /** Apaga todo para la repetición y devuelve con qué dejarlo como estaba. */
  stash() {
    const { flashes, bursts, main } = this, at = this.sky.position.clone();
    this.flashes = [];
    this.bursts = [];
    this.main = null;
    return () => {
      Object.assign(this, { flashes, bursts, main });
      this.sky.position.copy(at);
      this.skyDir.copy(at).normalize();
      this.onShadowChange();
    };
  }
}
