import { range, type Rng } from './random';
import { sprinkle } from './schedule';

/** Lo que se puede elegir para una torta propia, con el nombre que se muestra. */
export const EFFECTS = {
  peonia: 'Peonía', crisantemo: 'Crisantemo', crepitante: 'Crepitante', palmera: 'Palmera', sauce: 'Sauce', anillo: 'Anillo', corazon: 'Corazón', cometa: 'Solo cometa',
} as const;
export const COLORS = ['rojo', 'naranja', 'dorado', 'amarillo', 'verde', 'turquesa', 'azul', 'violeta', 'rosa', 'plata'] as const;
export const AIMS = { recto: 'Recto', abanico: 'Abanico', zigzag: 'Zigzag', cruzado: 'En V' } as const;
export const PACES = { lento: 'Lento', parejo: 'Parejo', rapido: 'Rápido', golpe: 'De golpe' } as const;
export const SIZES = { chico: 'Chico', mediano: 'Mediano', grande: 'Grande' } as const;
/** Se elige en el inicio y el medio. El final siempre los lleva en todos sus tiros. */
export const CRACKERS = { no: 'No', algunos: 'En algunos', ultimo: 'En el último' } as const;

export type EffectId = keyof typeof EFFECTS;
export type ColorId = (typeof COLORS)[number];
export type AimId = keyof typeof AIMS;
export type PaceId = keyof typeof PACES;
export type SizeId = keyof typeof SIZES;
export type CrackersId = keyof typeof CRACKERS;

/** Una parte de la torta: inicio, medio o final. */
export interface Stage { shots: number; effect: EffectId; colors: ColorId[]; aim: AimId; pace: PaceId; size: SizeId; /** Qué tiros terminan en crackers. */ crackers: CrackersId | 'todos' }
export interface Cake { name: string; stages: [Stage, Stage, Stage] }

export const STAGE_NAMES = ['Inicio', 'Medio', 'Final'] as const;
export const MAX_SHOTS = 20;
export const NAME_MAX = 16;

export interface CakeShot { at: number; tilt: number; effect: EffectId; color: ColorId; /** El que lo acompaña, si se eligió más de uno. */ second: ColorId; scale: number; crackers: boolean; /** Sube llorando, como los de la llorona. */ weeps?: boolean }

const GAP: Record<PaceId, number> = { lento: 1.5, parejo: 0.85, rapido: 0.34, golpe: 0.05 };
const SCALE: Record<SizeId, number> = { chico: 0.28, mediano: 0.45, grande: 0.8 };
/** Segundos de respiro entre una parte y otra. */
const REST = 0.7;

function tilt(aim: AimId, i: number) {
  if (aim === 'abanico') return ((i % 5) - 2) * 0.16;
  if (aim === 'zigzag') return i % 2 ? 0.2 : -0.2;
  if (aim === 'cruzado') return (i % 2 ? 1 : -1) * 0.24;
  return 0;
}

/** Todos los tiros, en orden. */
export function cakeSchedule(c: Cake, r: Rng): CakeShot[] {
  const out: CakeShot[] = [];
  let at = 0.2;
  for (const s of c.stages) {
    if (!s.shots) continue;
    const loud = s.crackers === 'algunos' ? sprinkle(r, s.shots, 3) : new Set(s.crackers === 'ultimo' ? [s.shots - 1] : []);
    for (let i = 0; i < s.shots; i++) {
      const color = s.colors[i % s.colors.length];
      out.push({ at, tilt: tilt(s.aim, i) + range(r, -0.025, 0.025), effect: s.effect, color, second: s.colors[(i + 1) % s.colors.length], scale: SCALE[s.size], crackers: s.crackers === 'todos' || loud.has(i) });
      // En V salen de dos en dos, casi a la vez; el tiempo del segundo se junta en la espera de la pareja.
      at += s.aim === 'cruzado' ? (i % 2 ? GAP[s.pace] * 2 - 0.05 : 0.05) : GAP[s.pace];
    }
    at += REST;
  }
  return out;
}

export const totalShots = (c: Cake) => c.stages.reduce((n, s) => n + s.shots, 0);

/** Un nombre sin símbolos raros: también puede venir de un enlace que mandó alguien más. */
export function cleanName(v: unknown, fallback: string, max = NAME_MAX) {
  const s = typeof v === 'string' ? v.replace(/[^\p{L}\p{N} .,!¡?¿#+-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max).trim() : '';
  return s || fallback;
}

const among = <T extends string>(v: unknown, options: readonly T[], fallback: T) => (options.includes(v as T) ? (v as T) : fallback);
const keys = <T extends string>(o: Record<T, string>) => Object.keys(o) as T[];

/** Convierte cualquier cosa en una torta válida. Lo guardado y lo que llega por enlace pasa por aquí. */
export function readCake(v: unknown, fallback: Cake): Cake {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const list = Array.isArray(o.stages) ? o.stages : [];
  const stages = fallback.stages.map((d, i) => {
    const s = (list[i] && typeof list[i] === 'object' ? list[i] : {}) as Record<string, unknown>;
    const colors = Array.isArray(s.colors) ? [...new Set(s.colors as ColorId[])].filter((c) => COLORS.includes(c)) : [];
    const shots = Number(s.shots ?? d.shots);
    return {
      shots: Number.isFinite(shots) ? Math.min(MAX_SHOTS, Math.max(0, Math.round(shots))) : d.shots,
      effect: among(s.effect, keys(EFFECTS), d.effect), colors: colors.length ? colors : [...d.colors],
      aim: among(s.aim, keys(AIMS), d.aim), pace: among(s.pace, keys(PACES), d.pace), size: among(s.size, keys(SIZES), d.size), crackers: i === 2 ? 'todos' as const : among(s.crackers, keys(CRACKERS), d.crackers === 'todos' ? 'no' : d.crackers),
    };
  }) as Cake['stages'];
  if (stages.every((s) => !s.shots)) stages[0].shots = 1;
  return { name: cleanName(o.name, fallback.name), stages };
}

const st = (shots: number, effect: EffectId, colors: ColorId[], aim: AimId, pace: PaceId, size: SizeId, crackers: Stage['crackers'] = 'no'): Stage => ({ shots, effect, colors, aim, pace, size, crackers });

/** Con las que se empieza: sirven de ejemplo y todas se pueden cambiar. */
export const STARTERS: Cake[] = [
  { name: 'Primavera', stages: [st(6, 'peonia', ['rosa', 'verde', 'amarillo'], 'recto', 'parejo', 'mediano'), st(10, 'anillo', ['turquesa', 'rosa'], 'abanico', 'rapido', 'chico'), st(8, 'crisantemo', ['rosa', 'amarillo'], 'cruzado', 'rapido', 'mediano', 'todos')] },
  { name: 'Rojiblanca', stages: [st(6, 'crisantemo', ['rojo', 'plata'], 'zigzag', 'parejo', 'mediano', 'algunos'), st(10, 'peonia', ['rojo', 'plata'], 'abanico', 'rapido', 'mediano'), st(6, 'crisantemo', ['rojo', 'plata'], 'abanico', 'golpe', 'mediano', 'todos')] },
  { name: 'Lluvia de oro', stages: [st(4, 'palmera', ['dorado'], 'recto', 'lento', 'mediano', 'ultimo'), st(8, 'cometa', ['dorado', 'naranja'], 'cruzado', 'rapido', 'chico'), st(5, 'sauce', ['dorado'], 'abanico', 'golpe', 'grande', 'todos')] },
  { name: 'Corazones', stages: [st(4, 'corazon', ['rojo', 'rosa'], 'recto', 'lento', 'mediano'), st(10, 'peonia', ['rosa', 'violeta'], 'zigzag', 'rapido', 'chico', 'algunos'), st(4, 'corazon', ['rosa', 'rojo'], 'cruzado', 'golpe', 'grande', 'todos')] },
  { name: 'Relámpago', stages: [st(10, 'peonia', ['plata', 'azul'], 'zigzag', 'rapido', 'chico', 'algunos'), st(20, 'cometa', ['azul', 'violeta', 'plata'], 'abanico', 'rapido', 'chico'), st(8, 'crisantemo', ['plata', 'violeta'], 'cruzado', 'golpe', 'mediano', 'todos')] },
  { name: 'Arcoíris', stages: [st(9, 'peonia', ['rojo', 'naranja', 'amarillo', 'verde', 'turquesa', 'azul', 'violeta', 'rosa'], 'recto', 'parejo', 'mediano', 'algunos'), st(15, 'cometa', ['rojo', 'amarillo', 'verde', 'azul', 'violeta'], 'abanico', 'rapido', 'chico'), st(5, 'peonia', ['rojo', 'amarillo', 'verde', 'azul', 'violeta'], 'abanico', 'golpe', 'grande', 'todos')] },
];
