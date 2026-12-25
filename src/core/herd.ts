import type { Rng } from './random';
import { pushAway, type Threat } from './crowdRules';

export interface Pen { x0: number; x1: number; z0: number; z1: number }
export interface Gait { walk: number; run: number; /** Metros que guarda con la cerca. */ margin: number }

/** Animal suelto en su corral: pasta, camina un poco y, si algo truena, corre al lado contrario. Nunca se sale. */
export class Roamer {
  yaw: number;
  speed = 0;
  fright = 0;
  private goal: { x: number; z: number } | null = null;
  private wait: number;

  constructor(public x: number, public z: number, private pen: Pen, private gait: Gait, private r: Rng) {
    this.yaw = r() * Math.PI * 2;
    this.wait = r() * 8;
  }

  /** Se echa a correr lejos de `from`. */
  startle(from: { x: number; z: number }) {
    this.fright = 2.4 + this.r() * 2;
    const { x0, x1, z0, z1 } = this.pen, m = this.gait.margin;
    // La esquina más lejana, con algo de azar para que no se amontonen.
    const x = (x0 + x1) / 2 > from.x ? x1 - m : x0 + m, z = (z0 + z1) / 2 > from.z ? z1 - m : z0 + m;
    this.goal = { x: x + (this.r() - 0.5) * (x1 - x0) * 0.4, z: z + (this.r() - 0.5) * (z1 - z0) * 0.4 };
  }

  update(dt: number, threats: Threat[]) {
    const { pen, gait } = this;
    this.fright = Math.max(0, this.fright - dt);
    const push = pushAway(this, threats);
    const d = Math.hypot(push.x, push.z);
    if (d > 0.02) this.goal = { x: this.x + (push.x / d) * 3, z: this.z + (push.z / d) * 3 };
    else if (!this.goal && (this.wait -= dt) <= 0) {
      this.goal = { x: pen.x0 + this.r() * (pen.x1 - pen.x0), z: pen.z0 + this.r() * (pen.z1 - pen.z0) };
    }
    let want = 0;
    if (this.goal) {
      const dx = this.goal.x - this.x, dz = this.goal.z - this.z, far = Math.hypot(dx, dz);
      if (far < 0.4) {
        this.goal = null;
        this.wait = 4 + this.r() * 12;
      } else {
        want = this.fright > 0 || d > 0.02 ? gait.run : gait.walk;
        const turn = Math.atan2(dx, dz) - this.yaw;
        this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * (want > gait.walk ? 6 : 2.2)));
      }
    }
    this.speed += (want - this.speed) * (1 - Math.exp(-dt * 4));
    const { x, z } = this;
    this.x += Math.sin(this.yaw) * this.speed * dt;
    this.z += Math.cos(this.yaw) * this.speed * dt;
    const m = gait.margin;
    this.x = Math.min(pen.x1 - m, Math.max(pen.x0 + m, this.x));
    this.z = Math.min(pen.z1 - m, Math.max(pen.z0 + m, this.z));
    // Si topa con la cerca deja de empujarla y busca otro rumbo.
    if (this.goal && this.speed > 0.2 && Math.hypot(this.x - x, this.z - z) < this.speed * dt * 0.3) this.goal = null;
  }
}
