import { Conductor, findBeats, leadOf, type Beat } from './core/conductor';
import { SHOW_MAX } from './core/plan';
import type { Audio } from './engine/audio';
import type { Game } from './game';

export interface Song { name: string; buffer: AudioBuffer; beats: Beat[]; /** Altura de la onda en cada tramo, de 0 a 1. */ wave: Float32Array; file: File }

/** Lee una canción del jugador. Nunca sale de su computadora. */
export async function readSong(file: File): Promise<Song> {
  if (file.size > 150e6) throw new Error('Ese archivo es demasiado grande.');
  let buffer: AudioBuffer;
  try {
    buffer = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new Error('No se pudo leer ese archivo. Prueba con un MP3.');
  }
  if (buffer.duration > SHOW_MAX) throw new Error('Esa canción dura más de 15 minutos.');
  const mono = new Float32Array(buffer.length);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const d = buffer.getChannelData(c);
    for (let i = 0; i < d.length; i++) mono[i] += d[i] / buffer.numberOfChannels;
  }
  const wave = new Float32Array(900), step = mono.length / wave.length;
  for (let i = 0; i < wave.length; i++) for (let j = Math.floor(i * step); j < (i + 1) * step; j += 7) wave[i] = Math.max(wave[i], Math.abs(mono[j] ?? 0));
  const top = Math.max(1e-6, wave.reduce((m, v) => Math.max(m, v), 0));
  return { name: file.name.replace(/\.\w+$/, ''), buffer, beats: findBeats(mono, buffer.sampleRate), wave: wave.map((v) => v / top), file };
}

/** El show programado: lleva la cuenta, toca la canción y enciende cada cosa a su hora. */
export class Showtime {
  song: Song | null = null;
  private conductor: Conductor | null = null;
  private t = 0;
  onEnd: () => void = () => {};

  constructor(private game: Game, private audio: Audio) {}

  get running() { return !!this.conductor; }

  /** Empieza la cuenta. Devuelve false si no hay nada programado. */
  start() {
    this.stop();
    const cued = this.game.ready.filter((i) => i.cue !== null);
    if (!cued.length) return false;
    this.game.before = this.game.layout();
    this.conductor = new Conductor(cued.map((i) => ({ id: i.id, at: i.cue!, lead: leadOf(i.type, i.caliber) })));
    this.t = this.conductor.start;
    if (this.song) this.audio.playSong(this.song.buffer, this.t);
    return true;
  }

  stop() {
    if (!this.conductor) return;
    this.conductor = null;
    this.audio.stopSong();
  }

  update(dt: number) {
    if (!this.conductor) return;
    // Manda la canción: si la computadora se atrasa, el show la alcanza en vez de quedar a destiempo.
    this.t = this.audio.songTime ?? this.t + dt;
    for (const id of this.conductor.update(this.t)) this.game.fire(id);
    if (!this.conductor.done || this.audio.playing || this.game.burning) return;
    this.conductor = null;
    this.onEnd();
  }
}
