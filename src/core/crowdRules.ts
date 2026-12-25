import { blastEffect } from './hearing';

export interface Threat { x: number; z: number; r: number }

/** Cómo reacciona un vecino a un estallido de fuerza `power` a `distance` metros. */
export const reactionTo = (distance: number, power: number): 'susto' | 'nada' =>
  blastEffect(distance, power).shake > 0.06 ? 'susto' : 'nada';

export const alarmed = (distance: number, power: number) => blastEffect(distance, power).shake > 0.08;

/** Hacia dónde apartarse de lo que está encendido: más fuerte cuanto más cerca. */
export function pushAway(p: { x: number; z: number }, threats: Threat[]): { x: number; z: number } {
  let x = 0, z = 0;
  for (const t of threats) {
    const dx = p.x - t.x, dz = p.z - t.z;
    const d = Math.hypot(dx, dz) || 0.01;
    if (d >= t.r) continue;
    const k = (1 - d / t.r + 0.25) / d;
    x += dx * k;
    z += dz * k;
  }
  return { x, z };
}
