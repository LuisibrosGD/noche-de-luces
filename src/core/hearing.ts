import type { Vec } from './ballistics';

export const SPEED_OF_SOUND = 343;
export const soundDelay = (distance: number) => distance / SPEED_OF_SOUND;

/** Qué siente el jugador ante un estallido: `power` 1 es un petardo. Ambos valores van de 0 a 1. */
export function blastEffect(distance: number, power: number): { shake: number; ringing: number } {
  const reach = 4.5 * Math.sqrt(power);
  return {
    shake: Math.min(1, power / (1 + (distance / 2.2) ** 2)),
    ringing: Math.min(1, Math.max(0, 1 - distance / reach) * 1.2),
  };
}

const apart = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Ecos de un tronido en `p`: en qué torres rebota y cuántos metros recorre hasta el oído. Los que llegan casi junto con el directo no se distinguen y no cuentan. */
export function bounces(p: Vec, ear: Vec, towers: Vec[], most = 2): { at: Vec; path: number }[] {
  const direct = apart(p, ear);
  return towers.map((at) => ({ at, path: apart(p, at) + apart(at, ear) })).filter((e) => soundDelay(e.path - direct) > 0.18).sort((a, b) => a.path - b.path).slice(0, most);
}
