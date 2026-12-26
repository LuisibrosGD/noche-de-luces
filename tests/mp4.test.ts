import { describe, expect, it } from 'vitest';
import { wholeMp4 } from '../src/core/mp4';

const u32 = (...n: number[]) => n.flatMap((x) => [(x >>> 24) & 255, (x >>> 16) & 255, (x >>> 8) & 255, x & 255]);
const text = (s: string) => [...s].map((c) => c.charCodeAt(0));
const box = (kind: string, ...body: number[][]) => { const b = body.flat(); return [...u32(b.length + 8), ...text(kind), ...b]; };

/** Imita al navegador: la cabecera solo cuenta el primer trozo. */
const track = (id: number, scale: number, kind: string) => box('trak',
  box('tkhd', u32(0, 0, 0, id, 0, 100), Array(60).fill(0)),
  box('mdia', box('mdhd', u32(0, 0, 0, scale, 0, 0)), box('hdlr', u32(0, 0), text(kind), Array(13).fill(0)),
    box('minf', box('stbl', box('stsd', u32(0, 0)), box('stts', u32(0, 0)), box('stsc', u32(0, 0)), box('stsz', u32(0, 0, 0)), box('stco', u32(0, 0))))));
const moov = box('moov', box('mvhd', u32(0, 0, 0, 1000, 0), Array(80).fill(0)), track(1, 48000, 'soun'), track(2, 30000, 'vide'), box('mvex', box('trex', u32(0, 1, 1, 0, 0, 0))));

/** Un trozo con `a` cuadros de sonido y `v` de imagen; cada muestra lleva su propio número repetido. */
function piece(at: [number, number], a: number[][], v: number[][]) {
  const make = (offA: number, offV: number) => box('moof', box('mfhd', u32(0, 1)),
    box('traf', box('tfhd', u32(0x20020, 1, 0x02000000)), box('tfdt', u32(0, at[0])), box('trun', u32(0x301, a.length, offA), a.flatMap(([d, s]) => u32(d, s)))),
    box('traf', box('tfhd', u32(0x20020, 2, 0x01010000)), box('tfdt', u32(0, at[1])), box('trun', u32(0x305, v.length, offV, 0x02000000), v.flatMap(([d, s]) => u32(d, s)))));
  const head = make(0, 0).length + 8, fill = (l: number[][]) => l.flatMap(([, s, n]) => Array(s).fill(n)), sound = fill(a);
  return [...make(head, head + sound.length), ...box('mdat', sound, fill(v))];
}
const file = (...parts: number[][]) => new Blob([new Uint8Array([...box('ftyp', text('isom')), ...moov, ...parts.flat()])], { type: 'video/mp4' });

/** Lee el resultado como lo haría un celular: solo la cabecera. */
async function read(blob: Blob) {
  const b = new Uint8Array(await blob.arrayBuffer()), v = new DataView(b.buffer), kinds: string[] = [], tables: Record<string, number>[] = [];
  let film = 0;
  const walk = (from: number, to: number, top: boolean) => {
    for (let p = from; p < to;) {
      const n = v.getUint32(p), kind = String.fromCharCode(...b.subarray(p + 4, p + 8));
      if (top) kinds.push(kind);
      if (kind === 'trak') tables.push({});
      if (kind === 'mvhd') film = v.getUint32(p + 24);
      if (kind === 'mvex') kinds.push('mvex');
      if (tables.length) tables[tables.length - 1][kind] = p + 8;
      if (['moov', 'trak', 'mdia', 'minf', 'stbl'].includes(kind)) walk(p + 8, p + n, false);
      p += n;
    }
  };
  walk(0, b.length, true);
  const list = (at: number, skip: number, width: number) => Array.from({ length: v.getUint32(at + skip) * width }, (_, i) => v.getUint32(at + skip + 4 + i * 4));
  return {
    kinds, film,
    tracks: tables.map((t) => {
      const sizes = list(t.stsz, 8, 1), chunks = list(t.stco, 4, 1), runs = list(t.stsc, 4, 3), values: number[] = [];
      let k = 0;
      chunks.forEach((at, c) => {
        let per = 0;
        for (let r = 0; r < runs.length; r += 3) if (runs[r] <= c + 1) per = runs[r + 1];
        for (let i = 0; i < per; i++) { values.push(b[at]); at += sizes[k++]; }
      });
      return { values, sizes, times: list(t.stts, 4, 2), keys: t.stss ? list(t.stss, 4, 1) : null, length: v.getUint32(t.mdhd + 16), shown: v.getUint32(t.tkhd + 20) };
    }),
  };
}

describe('MP4 de una pieza', () => {
  const two = () => file(
    piece([0, 0], [[1024, 3, 1], [1024, 4, 2]], [[1000, 5, 11], [1000, 2, 12]]),
    piece([2048, 2000], [[1024, 2, 3]], [[1000, 6, 13], [1500, 1, 14], [500, 3, 15]]),
  );
  it('la cabecera dice la duración de todo el video, no la del primer trozo', async () => {
    const r = await read(await wholeMp4(two()));
    expect(r.kinds).toEqual(['ftyp', 'moov', 'mdat']);
    expect(r.film).toBe(167);
    expect(r.tracks.map((t) => t.length)).toEqual([3072, 5000]);
    expect(r.tracks.map((t) => t.shown)).toEqual([64, 167]);
  });
  it('cada muestra sigue en su lugar, con su duración y sus cuadros clave', async () => {
    const [sound, image] = (await read(await wholeMp4(two()))).tracks;
    expect(sound.values).toEqual([1, 2, 3]);
    expect(image.values).toEqual([11, 12, 13, 14, 15]);
    expect(image.times).toEqual([3, 1000, 1, 1500, 1, 500]);
    expect(image.keys).toEqual([1, 3]);
    expect(sound.keys).toBeNull();
  });
  it('un hueco entre trozos alarga el último cuadro, para no perder el paso con el sonido', async () => {
    const [, image] = (await read(await wholeMp4(file(piece([0, 0], [[1024, 1, 1]], [[1000, 1, 1]]), piece([1024, 1600], [[1024, 1, 2]], [[1000, 1, 2]]))))).tracks;
    expect(image.times).toEqual([1, 1600, 1, 1000]);
  });
  it('lo que no viene en trozos se entrega igual', async () => {
    const plain = new Blob([new Uint8Array([...box('ftyp', text('isom')), ...moov])]), webm = new Blob([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3])]);
    expect(await wholeMp4(plain)).toBe(plain);
    expect(await wholeMp4(webm)).toBe(webm);
  });
});
