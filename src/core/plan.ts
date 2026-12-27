import { type Cake, cleanName, readCake, STARTERS } from './cake';
import { handOnly, isTuya, TYPES, type ItemType } from './catalog';
import { readRack } from './battery';
import { type Caliber, readCaliber } from './shells';
import { readTorta, type TortaSize } from './torta';

/** Un artículo colocado: dónde, hacia dónde mira y en qué segundo del show luce. */
export interface PlanItem { type: ItemType; x: number; z: number; yaw: number; cue: number | null; cake: Cake | null; /** Pulgadas, solo en las bombas. */ caliber?: Caliber; /** Cuál de `RACKS`, solo en las baterías. */ rack?: number; /** Cuántos tiros, solo en las tortas de siempre. */ shots?: TortaSize }
/** Todo lo necesario para volver a armar un show en otra computadora. */
export interface Plan {
  name: string; place: string; hour: string; weather: string;
  view: { x: number; z: number; yaw: number; pitch: number };
  items: PlanItem[];
  /** Mechas: parejas de posiciones en `items`. */
  links: [number, number][];
  /** Nombre de la canción. La canción no viaja: pesa demasiado y casi siempre tiene dueño. */
  song: string;
}

export const PLAN_MAX = 80;
/** Segundos que puede durar un show. */
export const SHOW_MAX = 900;
const cm = (v: number) => Math.round(v * 100);

/** Lo escribe corto: solo números y sin nombres de campos. */
export function pack(p: Plan): unknown[] {
  const cakes: string[] = [];
  const items = p.items.map((i) => {
    const row: unknown[] = [i.type, cm(i.x), cm(i.z), cm(i.yaw), i.cue === null ? -1 : cm(i.cue)];
    // El sexto dato es la receta de una torta propia, los tiros de una normal, las pulgadas de una bomba o el modelo de una batería.
    if (i.type === 'bomba') row.push(readCaliber(i.caliber));
    if (i.type === 'bateria') row.push(readRack(i.rack));
    if (i.type === 'torta') row.push(readTorta(i.shots));
    if (i.cake) {
      const c = JSON.stringify([i.cake.name, ...i.cake.stages.map((s) => [s.shots, s.effect, s.colors, s.aim, s.pace, s.size, s.crackers])]);
      if (!cakes.includes(c)) cakes.push(c);
      row.push(cakes.indexOf(c));
    }
    return row;
  });
  return [2, p.name, p.place, p.hour, p.weather, [cm(p.view.x), cm(p.view.z), cm(p.view.yaw), cm(p.view.pitch)], items, p.links, cakes.map((c) => JSON.parse(c)), p.song];
}

const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v / 100)) : 0);
const word = (v: unknown) => (typeof v === 'string' && /^[a-z]{1,20}$/.test(v) ? v : '');

/** Lee lo que escribió `pack`. No confía en nada: el enlace lo pudo escribir cualquiera. */
export function unpack(v: unknown): Plan | null {
  const r = arr(v);
  if (r[0] !== 1 && r[0] !== 2) return null;
  // Los de la versión 1 son de antes de los crackers: solo los llevan en el final.
  const cakes = arr(r[8]).slice(0, PLAN_MAX).map((c) => {
    const [name, ...stages] = arr(c);
    return readCake({ name, stages: stages.map((s) => { const [shots, effect, colors, aim, pace, size, crackers = 'no'] = arr(s); return { shots, effect, colors, aim, pace, size, crackers }; }) }, STARTERS[0]);
  });
  // Si una fila no sirve se descarta, pero las mechas siguen apuntando a las que quedan.
  const where = new Map<number, number>();
  const items: PlanItem[] = [];
  arr(r[6]).slice(0, PLAN_MAX).forEach((row, n) => {
    const [type, x, z, yaw, cue, extra] = arr(row);
    if (!TYPES.includes(type as ItemType) || handOnly(type as ItemType)) return;
    const t = type as ItemType;
    where.set(n, items.length);
    items.push({
      type: t, x: num(x, -500, 500), z: num(z, -500, 500), yaw: num(yaw, -1000, 1000), cue: typeof cue === 'number' && cue >= 0 ? num(cue, 0, SHOW_MAX) : null,
      cake: isTuya(t) ? (cakes[extra as number] ?? STARTERS[0]) : null,
      ...(t === 'bomba' && { caliber: readCaliber(extra) }),
      ...(t === 'bateria' && { rack: readRack(extra) }),
      ...(t === 'torta' && { shots: readTorta(extra) }),
    });
  });
  if (!items.length) return null;
  const links = arr(r[7]).slice(0, 400).flatMap((l) => {
    const [a, b] = arr(l).map((i) => where.get(i as number));
    return a === undefined || b === undefined || a === b ? [] : [[a, b] as [number, number]];
  });
  const [x, z, yaw, pitch] = arr(r[5]);
  return {
    name: cleanName(r[1], 'Mi show', 30), place: word(r[2]), hour: word(r[3]), weather: word(r[4]),
    view: { x: num(x, -500, 500), z: num(z, -500, 500), yaw: num(yaw, -1000, 1000), pitch: num(pitch, -1.5, 1.5) }, items, links, song: cleanName(r[9], '', 60),
  };
}

/** Si nadie dijo a qué hora enciende cada cosa, se hace en fila: una por cada grupo unido con mechas. */
export function autoCues(p: Plan, gap = 2.5): Plan {
  if (p.items.some((i) => i.cue !== null)) return p;
  const group = p.items.map((_, i) => i);
  const root = (i: number): number => (group[i] === i ? i : (group[i] = root(group[i])));
  for (const [a, b] of p.links) group[Math.max(root(a), root(b))] = Math.min(root(a), root(b));
  let n = 0;
  return { ...p, items: p.items.map((it, i) => ({ ...it, cue: root(i) === i ? 2 + n++ * gap : null })) };
}

/** Tope de lo que se acepta leer, comprimido y ya abierto. */
const TEXT_MAX = 24_000, OPEN_MAX = 300_000;

async function through(data: Uint8Array, stream: CompressionStream | DecompressionStream, max: number) {
  const reader = new Blob([data as BlobPart]).stream().pipeThrough(stream as ReadableWritablePair<Uint8Array, Uint8Array>).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((size += value.length) > max) {
      await reader.cancel();
      throw new Error('Demasiado grande');
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** Show convertido en texto que cabe en un enlace. */
export async function encodePlan(p: Plan) {
  const z = await through(new TextEncoder().encode(JSON.stringify(pack(p))), new CompressionStream('deflate-raw'), OPEN_MAX);
  let s = '';
  for (const b of z) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Lo contrario; null si el texto está cortado o no es un show. */
export async function decodePlan(text: string): Promise<Plan | null> {
  if (!text || text.length > TEXT_MAX || !/^[\w-]+$/.test(text)) return null;
  try {
    const bytes = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    return unpack(JSON.parse(new TextDecoder().decode(await through(bytes, new DecompressionStream('deflate-raw'), OPEN_MAX))));
  } catch {
    return null;
  }
}
