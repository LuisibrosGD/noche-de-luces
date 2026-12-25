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
