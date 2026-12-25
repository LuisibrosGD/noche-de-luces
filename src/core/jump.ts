const SPEED = 3.7; // m/s al despegar
const GRAVITY = 12; // algo más que la real, para que no se sienta flotar

/** Altura de un salto sobre el suelo. */
export class Jump {
  height = 0;
  private speed = 0;
  private flying = false;

  get grounded() { return !this.flying; }

  /** Devuelve false si ya estaba en el aire. */
  start(): boolean {
    if (this.flying) return false;
    this.flying = true;
    this.speed = SPEED;
    return true;
  }

  /** Avanza `dt` segundos; devuelve true en el instante de caer. */
  update(dt: number): boolean {
    if (!this.flying) return false;
    this.height += this.speed * dt - (GRAVITY * dt * dt) / 2;
    this.speed -= GRAVITY * dt;
    if (this.height > 0) return false;
    this.height = 0;
    this.flying = false;
    return true;
  }
}
