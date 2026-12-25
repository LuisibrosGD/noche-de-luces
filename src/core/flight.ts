import type { Vec } from './ballistics';
import type { Hit } from './obstacles';

/** Qué pide el piloto: adelante, a la derecha y hacia arriba, de -1 a 1. */
export interface Stick { ahead: number; side: number; lift: number; fast: boolean }
export interface Airspace { x: number; z: number; reach: number; floor: number; ceiling: number }

const SLOW = 7;
const FAST = 17;
/** Espacio que guarda con lo que toca, para que la cámara no se meta en la pared. */
const BODY = 0.3;

/** Vuelo del dron: acelera y frena suave, resbala por lo que toca y no sale de su zona. */
export class Flight {
  p: Vec = { x: 0, y: 0, z: 0 };
  v: Vec = { x: 0, y: 0, z: 0 };

  start(p: Vec) {
    this.p = { x: p.x, y: p.y, z: p.z };
    this.v = { x: 0, y: 5, z: 0 };
  }

  step(dt: number, s: Stick, yaw: number, pitch: number, air: Airspace, hit: (a: Vec, b: Vec) => Hit | null) {
    const top = s.fast ? FAST : SLOW;
    const cp = Math.cos(pitch);
    // "Adelante" es hacia donde se mira, también hacia arriba o abajo.
    let x = -Math.sin(yaw) * cp * s.ahead + Math.cos(yaw) * s.side;
    let y = Math.sin(pitch) * s.ahead + s.lift;
    let z = -Math.cos(yaw) * cp * s.ahead - Math.sin(yaw) * s.side;
    const n = Math.max(1, Math.hypot(x, y, z));
    const k = 1 - Math.exp(-dt * 2.6);
    this.v.x += ((x / n) * top - this.v.x) * k;
    this.v.y += ((y / n) * top - this.v.y) * k;
    this.v.z += ((z / n) * top - this.v.z) * k;

    const d = Math.hypot(this.v.x, this.v.y, this.v.z);
    if (d > 0.01) {
      const reach = d * dt + BODY;
      const ahead = { x: this.p.x + (this.v.x / d) * reach, y: this.p.y + (this.v.y / d) * reach, z: this.p.z + (this.v.z / d) * reach };
      const wall = hit(this.p, ahead);
      if (wall) {
        const into = Math.min(0, this.v.x * wall.n.x + this.v.y * wall.n.y + this.v.z * wall.n.z);
        this.v.x -= wall.n.x * into; this.v.y -= wall.n.y * into; this.v.z -= wall.n.z * into;
      }
    }
    x = this.p.x + this.v.x * dt;
    y = this.p.y + this.v.y * dt;
    z = this.p.z + this.v.z * dt;
    // Al llegar a la orilla de su zona resbala por ella en vez de pararse en seco.
    const far = Math.hypot(x - air.x, z - air.z);
    if (far > air.reach) {
      x = air.x + ((x - air.x) * air.reach) / far;
      z = air.z + ((z - air.z) * air.reach) / far;
    }
    this.p = { x, y: Math.min(air.ceiling, Math.max(air.floor + BODY, y)), z };
  }
}
