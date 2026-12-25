import { reflect, type Vec } from './ballistics';
import type { Obstacles } from './obstacles';

const GRAVITY = 9.8;

/** Objeto pequeño que vuela, rebota y rueda hasta detenerse. */
export class Body {
  constructor(public p: Vec, public v: Vec, readonly radius: number, private bounce = 0.42) {}

  /** Avanza `dt` y devuelve la fuerza del golpe más duro (0 si no chocó). */
  step(dt: number, world: Obstacles): number {
    const n = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / n;
    let knock = 0;
    for (let i = 0; i < n; i++) {
      this.v = { x: this.v.x, y: this.v.y - GRAVITY * h, z: this.v.z };
      let left = h;
      for (let k = 0; k < 3 && left > 1e-6; k++) {
        const speed = Math.hypot(this.v.x, this.v.y, this.v.z);
        if (speed < 1e-6) break;
        // Se mira un radio más allá para que el objeto no se hunda en la superficie.
        const look = 1 + this.radius / (speed * left);
        const q = { x: this.p.x + this.v.x * left * look, y: this.p.y + this.v.y * left * look, z: this.p.z + this.v.z * left * look };
        const hit = world.hit(this.p, q);
        if (!hit) {
          this.move(left);
          break;
        }
        const go = Math.min(1, Math.max(0, hit.f * look - (look - 1)));
        const at = { x: this.p.x + (q.x - this.p.x) * hit.f, y: this.p.y + (q.y - this.p.y) * hit.f, z: this.p.z + (q.z - this.p.z) * hit.f };
        this.move(left * go);
        left *= 1 - go;
        // Si llegó casi rasante, quedaría medio hundido: se separa un radio de la superficie.
        const gap = (this.p.x - at.x) * hit.n.x + (this.p.y - at.y) * hit.n.y + (this.p.z - at.z) * hit.n.z;
        const out = Math.max(0, this.radius - gap);
        this.p = { x: this.p.x + hit.n.x * out, y: this.p.y + hit.n.y * out, z: this.p.z + hit.n.z * out };
        const into = -(this.v.x * hit.n.x + this.v.y * hit.n.y + this.v.z * hit.n.z);
        knock = Math.max(knock, into);
        const resting = into < 0.5;
        this.v = reflect(this.v, hit.n, resting ? 0 : this.bounce, resting ? Math.exp(-7 * h) : 0.72);
      }
    }
    return knock > 0.5 ? knock : 0;
  }

  private move(t: number) {
    this.p = { x: this.p.x + this.v.x * t, y: this.p.y + this.v.y * t, z: this.p.z + this.v.z * t };
  }
}
