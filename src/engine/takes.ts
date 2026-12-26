/** Lo que suena con grabaciones reales: la pirotecnia y las alarmas de los autos. El resto se genera por código en `audio.ts`. */
export const RECORDED = [
  'boom', 'bang', 'snap', 'pop', 'thump', 'shot', 'whistle', 'launch', 'crackle', 'squeal', 'wail', 'hiss', 'fountain', 'whizz', 'buzz', 'alarm',
] as const;
export type Recorded = (typeof RECORDED)[number];

/** Los que se repiten hasta que algo los apaga. Un silbido no: si se repitiera, volvería a empezar a medio vuelo. */
export const ENDLESS: ReadonlySet<string> = new Set<Recorded>(['hiss', 'fountain', 'whizz', 'buzz', 'alarm']);

// Van dentro del código, en base64, para que el juego siga siendo un solo archivo que abre sin internet.
const files = import.meta.glob<string>('../sounds/*.mp3', { eager: true, query: '?inline', import: 'default' });

/** Tomas de cada sonido, como `data:`. Se agrupan por el nombre del archivo: `boom-1.mp3`, `boom-2.mp3`... */
export function takesOf(name: Recorded): string[] {
  return Object.keys(files).filter((f) => f.split('/').pop()!.replace(/-\d+\.mp3$/, '') === name).sort().map((f) => files[f]);
}

/** Descomprime todas las tomas. No necesita un clic, así que están listas antes de que el jugador entre. */
export async function decodeTakes(done: (name: Recorded, takes: AudioBuffer[]) => void) {
  const ctx = new OfflineAudioContext(1, 1, 44100);
  await Promise.all(RECORDED.map(async (name) => {
    const all = await Promise.all(takesOf(name).map((url) => {
      const bytes = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0));
      return ctx.decodeAudioData(bytes.buffer).catch((e: unknown) => { console.warn(`No se pudo leer una toma de ${name}`, e); return null; });
    }));
    done(name, all.filter((b) => b !== null));
  }));
}

/** Quita el silencio que el MP3 deja en las orillas: en un bucle se oiría como un hueco en cada vuelta. */
export function trimmed(d: Float32Array): [number, number] {
  let a = 0, b = d.length;
  while (a < b && Math.abs(d[a]) < 0.004) a++;
  while (b > a && Math.abs(d[b - 1]) < 0.004) b--;
  return [a, b];
}
