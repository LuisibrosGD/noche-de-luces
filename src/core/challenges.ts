export interface Challenge { id: string; title: string; goal: number }

/** Retos opcionales. Se cumplen cuando lo que se informa alcanza `goal`. */
export const CHALLENGES = [
  { id: 'cadena', title: 'Enciende 10 artículos con un solo fuego', goal: 10 },
  { id: 'alarmas', title: 'Haz sonar las tres alarmas de la calle a la vez', goal: 3 },
  { id: 'perro', title: 'Asusta a un perro estando a más de 15 metros', goal: 15 },
  { id: 'bote', title: 'Manda un bote a más de 15 metros de altura', goal: 15 },
  { id: 'aire', title: 'Avienta una paloma y que truene en el aire', goal: 1 },
  { id: 'ocho', title: 'Ten 8 artículos ardiendo al mismo tiempo', goal: 8 },
  { id: 'globos', title: 'Junta 5 globos de Cantoya en el cielo', goal: 5 },
  { id: 'pinata', title: 'Rompe una piñata con cohetes', goal: 1 },
  { id: 'torito', title: 'Aguanta 8 segundos a menos de 4 metros del torito', goal: 8 },
  { id: 'choque', title: 'Estrella un cohete contra algo', goal: 1 },
  { id: 'lugares', title: 'Enciende algo en cuatro lugares distintos', goal: 4 },
  { id: 'anonuevo', title: 'Recibe el Año Nuevo', goal: 1 },
] as const satisfies readonly Challenge[];
export type ChallengeId = (typeof CHALLENGES)[number]['id'];

export class Challenges {
  private done: Set<string>;
  constructor(done: readonly string[] = []) {
    this.done = new Set(done.filter((id) => CHALLENGES.some((c) => c.id === id)));
  }

  /** Devuelve el reto solo la vez en que se cumple. */
  report(id: ChallengeId, value: number): Challenge | null {
    const c = CHALLENGES.find((x) => x.id === id)!;
    if (value < c.goal || this.done.has(id)) return null;
    this.done.add(id);
    return c;
  }

  has(id: ChallengeId) { return this.done.has(id); }
  get list() { return [...this.done]; }
}
