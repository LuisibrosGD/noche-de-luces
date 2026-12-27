import { wholeMp4 } from '../core/mp4';
import { el, plural } from './dom';

export type Shape = 'vertical' | 'horizontal';
/** Lado corto del video, en puntos. */
export type Quality = 720 | 1080;
export interface Format { w: number; h: number; quality: Quality }
export const formatOf = (shape: Shape, quality: Quality): Format => {
  const long = (quality * 16) / 9;
  return shape === 'vertical' ? { w: quality, h: long, quality } : { w: long, h: quality, quality };
};
/** Nivel de H.264 que admite cada medida (3.1 y 4.0) y bits por segundo. */
const CODING: Record<Quality, { level: string; bits: number }> = { 720: { level: '1F', bits: 7e6 }, 1080: { level: '28', bits: 14e6 } };
/** Cuadros por segundo que se piden, y por debajo de cuáles ya se nota a saltos. */
const FPS = 30, CHOPPY = 23;
/** De lo que se abre en cualquier teléfono a lo que al menos graba el navegador. */
const typeFor = (q: Quality) => typeof MediaRecorder === 'undefined' ? undefined : [
  ...['4D40', '42E0'].map((p) => `video/mp4;codecs=avc1.${p}${CODING[q].level},mp4a.40.2`), 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm',
].find((t) => MediaRecorder.isTypeSupported(t));

/** Este navegador puede grabar. */
export const canFilm = () => !!typeFor(720) && 'captureStream' in HTMLCanvasElement.prototype;

/** Graba lo que se dibuja en el lienzo junto con el sonido. */
export class Camcorder {
  private rec: MediaRecorder | null = null;
  private close: () => void = () => {};
  private frames = 0;
  private since = 0;

  get running() { return !!this.rec; }

  start(canvas: HTMLCanvasElement, sound: { stream: MediaStream; stop: () => void } | null, quality: Quality) {
    this.frames = 0;
    this.since = performance.now();
    const stream = canvas.captureStream(FPS), chunks: Blob[] = [];
    if (sound) for (const t of sound.stream.getAudioTracks()) stream.addTrack(t);
    const rec = (this.rec = new MediaRecorder(stream, { mimeType: typeFor(quality), videoBitsPerSecond: CODING[quality].bits, audioBitsPerSecond: 160e3 }));
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    this.close = () => {
      stream.getTracks().forEach((t) => t.stop());
      sound?.stop();
    };
    // Por trozos, para no juntar todo el video en la memoria del grabador.
    rec.start(1000);
    return chunks;
  }

  /** Se llama con cada cuadro dibujado. */
  tick() { this.frames++; }

  /** Cuadros por segundo dibujados durante la grabación. */
  get pace() { return (this.frames * 1000) / Math.max(1, performance.now() - this.since); }

  stop(chunks: Blob[]): Promise<Blob> {
    const rec = this.rec!;
    this.rec = null;
    return new Promise((done) => {
      rec.onstop = () => {
        this.close();
        const video = new Blob(chunks, { type: rec.mimeType.split(';')[0] });
        // Si no se pudo rearmar, el original al menos se ve en la computadora.
        wholeMp4(video).catch((e) => { console.warn('El video quedó en trozos:', e); return video; }).then(done);
      };
      rec.stop();
    });
  }
}

/** Elegir forma y duración; el video se descarga al terminar. */
export class FilmPanel {
  onRecord: (format: Format, seconds: number) => void = () => {};
  onQuality: (q: Quality) => void = () => {};
  private url = '';

  constructor(private available: () => number) {
    el('film-go').onclick = () => {
      const picked = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)!.value;
      this.onRecord(formatOf(picked('film-format') as Shape, this.quality), +picked('film-length'));
    };
    document.querySelectorAll<HTMLInputElement>('input[name="film-quality"]').forEach((i) => { i.onchange = () => this.onQuality(this.quality); });
  }

  get quality(): Quality { return document.querySelector<HTMLInputElement>('input[name="film-quality"]:checked')!.value === '1080' ? 1080 : 720; }
  set quality(q: Quality) { document.querySelector<HTMLInputElement>(`input[name="film-quality"][value="${q}"]`)!.checked = true; }

  enter() {
    const long = Math.round(this.available()), able = canFilm();
    el('film-body').hidden = !long || !able;
    el('film-note').textContent = !able ? 'Este navegador no puede grabar video. Prueba con Chrome o Edge.'
      : !long ? 'Todavía no hay nada que grabar: enciende algo y vuelve aquí.'
        : `Tu último show dura ${plural(long, 'segundo', 'segundos')}. Se graba mientras lo ves, así que tarda lo mismo que el video. Con clic cambias de cámara.`;
    document.querySelectorAll<HTMLInputElement>('input[name="film-length"]').forEach((i) => {
      // Las duraciones que no alcanzan darían lo mismo que «Completo».
      i.closest('label')!.hidden = +i.value > 0 && +i.value >= long;
      if (i.checked && i.closest('label')!.hidden) document.querySelector<HTMLInputElement>('input[name="film-length"][value="0"]')!.checked = true;
    });
  }

  leave() { el<HTMLVideoElement>('film-video').pause(); }

  message(text: string) { el('film-note').textContent = text; }

  /** Descarga el video y lo deja a la vista en esta hoja. `pace` son los cuadros por segundo que alcanzó a dibujar. Devuelve su nombre. */
  result(video: Blob, pace: number, quality: Quality) {
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = URL.createObjectURL(video);
    const mp4 = video.type === 'video/mp4', d = new Date(), two = (n: number) => String(n).padStart(2, '0');
    const name = `noche-de-luces-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.${mp4 ? 'mp4' : 'webm'}`;
    el('film-result').hidden = false;
    el<HTMLVideoElement>('film-video').src = this.url;
    const a = el<HTMLAnchorElement>('film-save');
    a.href = this.url;
    a.download = name;
    a.click();
    const slow = pace >= CHOPPY ? '' : ` Salió a unos ${Math.round(pace)} cuadros por segundo y se puede ver a saltos${quality === 1080 ? '; en 720p irá más fluido' : ''}.`;
    this.message(`Listo: «${name}» (${(video.size / 1e6).toFixed(1)} MB) se descargó. Búscalo en tu carpeta de descargas.${mp4 ? '' : ' Este navegador graba en WebM, que TikTok y WhatsApp no siempre aceptan; en Chrome o Edge al día sale en MP4.'}${slow}`);
    // En teléfonos se puede mandar directo a otra aplicación.
    const file = new File([video], name, { type: video.type }), b = el('film-share');
    b.hidden = !navigator.canShare?.({ files: [file] });
    b.onclick = () => void navigator.share({ files: [file] }).catch(() => {});
    return name;
  }
}
