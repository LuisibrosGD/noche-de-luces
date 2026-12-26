/**
 * El navegador graba el MP4 en trozos y solo anota en la cabecera la duración del primero.
 * Los celulares y TikTok le creen a la cabecera y muestran unos 3 segundos.
 * Aquí se rearma de una pieza: mismas imágenes y sonido, sin volver a comprimir.
 */

type Bytes = Uint8Array<ArrayBuffer>;
interface Box { kind: string; at: number; body: number; end: number }

function* boxes(v: DataView, from = 0, to = v.byteLength): Generator<Box> {
  for (let at = from; at + 8 <= to;) {
    let size = v.getUint32(at), body = at + 8;
    if (size === 1) { size = Number(v.getBigUint64(at + 8)); body += 8; }
    if (size < body - at || at + size > to) throw new Error('MP4 mal formado');
    yield { kind: kindAt(v, at + 4), at, body, end: at + size };
    at += size;
  }
}
const kindAt = (v: DataView, at: number) => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));
const child = (v: DataView, b: Box, kind: string) => {
  for (const c of boxes(v, b.body, b.end)) if (c.kind === kind) return c;
  throw new Error(`Falta ${kind}`);
};
const view = async (b: Blob) => new DataView(await b.arrayBuffer());

function join(parts: Bytes[]) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
const words = (n: number[]) => {
  const v = new DataView(new ArrayBuffer(n.length * 4));
  n.forEach((x, i) => v.setUint32(i * 4, x));
  return new Uint8Array(v.buffer);
};
const box = (kind: string, ...body: Bytes[]) => {
  const inside = join(body);
  return join([words([inside.length + 8]), Uint8Array.from(kind, (c) => c.charCodeAt(0)), inside]);
};

interface Track {
  id: number; scale: number;
  /** Duración, tamaño y desfase de cada muestra, en orden. */
  spans: number[]; sizes: number[]; shifts: number[];
  /** Muestras por las que se puede empezar a ver, contadas desde 1. */
  keys: number[];
  /** Dónde empieza cada grupo dentro de los datos nuevos y cuántas muestras trae. */
  groups: { at: number; count: number }[];
  start: number; total: number;
}

/** Bit que marca una muestra que depende de otras. */
const DEPENDS = 0x10000;
/** Partes que se conservan pero llevan otras dentro. */
const NESTED = ['moov', 'trak', 'mdia', 'minf', 'stbl'];
const REMADE = ['stts', 'ctts', 'stsc', 'stsz', 'stz2', 'stco', 'co64', 'stss'];

/** Devuelve el mismo archivo si no viene en trozos. */
export async function wholeMp4(file: Blob): Promise<Blob> {
  let moov: DataView | null = null;
  const pieces: { at: number; v: DataView }[] = [];
  for (let at = 0; at + 8 <= file.size;) {
    const v = await view(file.slice(at, at + 16)), kind = kindAt(v, 4);
    let size = v.getUint32(0);
    if (size === 1 && v.byteLength === 16) size = Number(v.getBigUint64(8));
    if (!at && kind !== 'ftyp') return file;
    if (size === 0) size = file.size - at;
    if (size < 8 || at + size > file.size) throw new Error('MP4 cortado');
    if (kind === 'moov') moov = await view(file.slice(at, at + size));
    if (kind === 'moof') pieces.push({ at, v: await view(file.slice(at, at + size)) });
    at += size;
  }
  if (!moov || !pieces.length) return file;

  const head = [...boxes(moov)][0], tracks = new Map<number, Track>(), presets = new Map<number, number[]>();
  for (const b of boxes(moov, head.body, head.end)) {
    if (b.kind === 'trak') {
      const tk = child(moov, b, 'tkhd'), md = child(moov, child(moov, b, 'mdia'), 'mdhd');
      const id = moov.getUint32(tk.body + (moov.getUint8(tk.body) ? 20 : 12)), scale = moov.getUint32(md.body + (moov.getUint8(md.body) ? 20 : 12));
      tracks.set(id, { id, scale, spans: [], sizes: [], shifts: [], keys: [], groups: [], start: 0, total: 0 });
    }
    if (b.kind === 'mvex') for (const t of boxes(moov, b.body, b.end)) if (t.kind === 'trex') presets.set(moov.getUint32(t.body + 4), [12, 16, 20].map((o) => moov!.getUint32(t.body + o)));
  }

  const data: Blob[] = [];
  let filled = 0;
  for (const { at, v } of pieces) {
    const moof = [...boxes(v)][0];
    // Sin otra indicación, cada pista sigue donde acabaron los datos de la anterior.
    let next = at;
    for (const traf of boxes(v, moof.body, moof.end)) {
      if (traf.kind !== 'traf') continue;
      const tf = child(v, traf, 'tfhd'), flags = v.getUint32(tf.body) & 0xffffff, t = tracks.get(v.getUint32(tf.body + 4))!;
      let p = tf.body + 8, base = flags & 0x20000 ? at : next, [span, size, mark] = presets.get(t.id) ?? [0, 0, 0];
      if (flags & 1) { base = Number(v.getBigUint64(p)); p += 8; }
      if (flags & 2) p += 4;
      if (flags & 8) { span = v.getUint32(p); p += 4; }
      if (flags & 0x10) { size = v.getUint32(p); p += 4; }
      if (flags & 0x20) mark = v.getUint32(p);
      next = base;
      for (const b of boxes(v, traf.body, traf.end)) {
        if (b.kind === 'tfdt') {
          const now = v.getUint8(b.body) ? Number(v.getBigUint64(b.body + 4)) : v.getUint32(b.body + 4);
          if (!t.spans.length) t.start = now;
          else {
            // Si el trozo no empieza donde acabó el anterior, el último cuadro cubre la diferencia.
            const last = t.spans.length - 1, fit = Math.max(1, t.spans[last] + now - t.start - t.total);
            t.total += fit - t.spans[last];
            t.spans[last] = fit;
          }
        }
        if (b.kind !== 'trun') continue;
        const has = v.getUint32(b.body) & 0xffffff, count = v.getUint32(b.body + 4);
        let q = b.body + 8, from = next, length = 0, first = mark;
        if (has & 1) { from = base + v.getInt32(q); q += 4; }
        if (has & 4) { first = v.getUint32(q); q += 4; }
        for (let i = 0; i < count; i++) {
          let d = span, s = size, m = i ? mark : first, c = 0;
          if (has & 0x100) { d = v.getUint32(q); q += 4; }
          if (has & 0x200) { s = v.getUint32(q); q += 4; }
          if (has & 0x400) { m = v.getUint32(q); q += 4; }
          if (has & 0x800) { c = v.getInt32(q); q += 4; }
          t.spans.push(d); t.sizes.push(s); t.shifts.push(c);
          if (!(m & DEPENDS)) t.keys.push(t.sizes.length);
          t.total += d;
          length += s;
        }
        if (from + length > file.size) throw new Error('Faltan datos');
        if (count) t.groups.push({ at: filled, count });
        data.push(file.slice(from, from + length));
        filled += length;
        next = from + length;
      }
    }
  }

  const used = [...tracks.values()].filter((t) => t.spans.length), zero = Math.min(...used.map((t) => t.start / t.scale));
  for (const t of used) {
    // La pista que arrancó después alarga su primera muestra; así no se adelanta a la otra.
    const late = Math.round(t.start - zero * t.scale);
    t.spans[0] += late;
    t.total += late;
  }
  const scale = moov.getUint32(child(moov, head, 'mvhd').body + (moov.getUint8(child(moov, head, 'mvhd').body) ? 20 : 12));
  const shown = (t: Track) => Math.round((t.total / t.scale) * scale), film = Math.max(...used.map(shown));

  const ftyp = box('ftyp', Uint8Array.from('isom', (c) => c.charCodeAt(0)), words([512]), Uint8Array.from('isomiso2avc1mp41', (c) => c.charCodeAt(0)));
  const build = (offset: number) => remake(moov!, head, used, offset, film, shown);
  // La cabecera va antes que los datos y mide lo mismo sin importar dónde empiecen.
  const offset = ftyp.length + build(0).length + 8;
  if (offset + filled > 0xffffffff) throw new Error('Video demasiado grande');
  return new Blob([ftyp, build(offset), words([filled + 8]), Uint8Array.from('mdat', (c) => c.charCodeAt(0)), ...data], { type: file.type });
}

/** Copia la cabecera original con las duraciones y las tablas de todo el video. */
function remake(v: DataView, root: Box, tracks: Track[], offset: number, film: number, shown: (t: Track) => number) {
  const raw = (b: Box) => new Uint8Array(v.buffer as ArrayBuffer, b.at, b.end - b.at).slice();
  const timed = (b: Box, value: number, old: number, long: number) => {
    const out = raw(b), w = new DataView(out.buffer), body = b.body - b.at;
    if (v.getUint8(b.body)) w.setBigUint64(body + long, BigInt(value));
    else w.setUint32(body + old, value);
    return out;
  };
  const copy = (b: Box, t: Track | null): Bytes => {
    if (b.kind === 'mvhd') return timed(b, film, 16, 24);
    if (b.kind === 'tkhd') return timed(b, shown(t!), 20, 28);
    if (b.kind === 'mdhd') return timed(b, t!.total, 16, 24);
    if (!NESTED.includes(b.kind)) return raw(b);
    const parts: Bytes[] = [];
    for (const c of boxes(v, b.body, b.end)) {
      if (c.kind === 'mvex' || c.kind === 'edts' || REMADE.includes(c.kind)) continue;
      if (c.kind !== 'trak') { parts.push(copy(c, t)); continue; }
      const tk = child(v, c, 'tkhd'), own = tracks.find((x) => x.id === v.getUint32(tk.body + (v.getUint8(tk.body) ? 20 : 12)));
      if (own) parts.push(copy(c, own));
    }
    if (b.kind === 'stbl') parts.push(...tables(t!, offset));
    return box(b.kind, ...parts);
  };
  return copy(root, null);
}

/** Pares de cantidad y valor: así se guardan las repeticiones. */
function runs(values: number[]) {
  const out: number[] = [];
  for (const x of values) if (out.length && out[out.length - 1] === x) out[out.length - 2]++; else out.push(1, x);
  return out;
}

function tables(t: Track, offset: number) {
  const list = (kind: string, count: number, body: number[], version = 0) => box(kind, words([version, count, ...body]));
  const times = runs(t.spans), shifts = runs(t.shifts), groups: number[] = [];
  t.groups.forEach((g, i) => { if (!i || g.count !== t.groups[i - 1].count) groups.push(i + 1, g.count, 1); });
  const out = [list('stts', times.length / 2, times), list('stsc', groups.length / 3, groups), box('stsz', words([0, 0, t.sizes.length, ...t.sizes])), list('stco', t.groups.length, t.groups.map((g) => g.at + offset))];
  if (t.shifts.some((s) => s)) out.push(list('ctts', shifts.length / 2, shifts, 0x01000000));
  // Sin esta tabla, todas las muestras valen para empezar: es el caso del sonido.
  if (t.keys.length < t.sizes.length) out.push(list('stss', t.keys.length, t.keys));
  return out;
}
