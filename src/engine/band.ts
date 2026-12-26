import { piece, type CarolName, type Note } from '../core/villancicos';

/** Con esto alcanza para metales y tarola, y pesa menos que a calidad completa. */
const RATE = 32000;
/** Se calcula por tramos de estos segundos: con todas las notas juntas, el navegador las revisa todas a cada instante y tarda seis veces más. */
const SPAN = 5;
/** Lo que puede seguir sonando una nota después de acabar su tramo. */
const TAIL = 3;

/** Toca un villancico con instrumentos hechos por código. El navegador la calcula aparte, sin detener el juego. */
export async function renderBand(name: CarolName): Promise<AudioBuffer> {
  const { seconds, notes } = piece(name);
  const out = new AudioBuffer({ length: Math.ceil((seconds + 0.6) * RATE), sampleRate: RATE }), o = out.getChannelData(0);
  for (let from = 0; from < seconds; from += SPAN) {
    const now = notes.filter((n) => n.at >= from && n.at < from + SPAN).map((n) => ({ ...n, at: n.at - from }));
    const part = (await play(now)).getChannelData(0), start = from * RATE;
    for (let i = 0; i < part.length && start + i < o.length; i++) o[start + i] += part[i];
  }
  let top = 1e-6;
  for (const v of o) top = Math.max(top, Math.abs(v));
  for (let i = 0; i < o.length; i++) o[i] *= 0.85 / top;
  return out;
}

function play(notes: Note[]): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(1, (SPAN + TAIL) * RATE, RATE);
  const noise = ctx.createBuffer(1, RATE, RATE), d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  const envelope = (at: number, long: number, peak: number, attack: number, release: number) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.setTargetAtTime(peak * 0.72, at + attack, 0.08);
    g.gain.setTargetAtTime(0, at + long, release);
    g.connect(ctx.destination);
    return g;
  };
  /** Metal o caña: dientes de sierra que se abren al soplar. `bright` es cuántos armónicos deja pasar. */
  const blow = ({ at, long, midi }: Note, peak: number, bright: number, type: OscillatorType, players: number) => {
    const hz = 440 * 2 ** ((midi - 69) / 12), g = envelope(at, long, peak / players, 0.022, 0.035);
    const lip = ctx.createBiquadFilter();
    lip.type = 'lowpass';
    lip.Q.value = 1.1;
    lip.frequency.setValueAtTime(hz * 1.5, at);
    lip.frequency.linearRampToValueAtTime(hz * bright, at + 0.05);
    lip.frequency.setTargetAtTime(hz * bright * 0.6, at + 0.06, 0.12);
    lip.connect(g);
    for (let i = 0; i < players; i++) {
      const o = ctx.createOscillator(), late = Math.random() * 0.014;
      o.type = type;
      // Entra un poco baja y se acomoda; dos músicos nunca afinan igual.
      o.detune.setValueAtTime(-45 + i * 9, at + late);
      o.detune.linearRampToValueAtTime((i - (players - 1) / 2) * 13, at + late + 0.045);
      o.frequency.value = hz;
      o.connect(lip);
      o.start(at + late);
      o.stop(at + long + 0.25);
    }
  };
  const hiss = (at: number, peak: number, decay: number, type: BiquadFilterType, hz: number) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    f.type = type;
    f.frequency.value = hz;
    g.gain.setValueAtTime(peak, at);
    g.gain.setTargetAtTime(0, at, decay);
    s.connect(f).connect(g).connect(ctx.destination);
    s.start(at, Math.random() * 0.4, Math.min(0.55, decay * 7));
  };
  const thud = (at: number, peak: number, from: number, to: number, decay: number) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(to, at + 0.09);
    g.gain.setValueAtTime(peak, at);
    g.gain.setTargetAtTime(0, at, decay);
    o.connect(g).connect(ctx.destination);
    o.start(at);
    o.stop(at + decay * 7);
  };
  for (const n of notes) {
    if (n.voice === 'trompeta') blow(n, 0.34, 7, 'sawtooth', 2);
    else if (n.voice === 'segunda') blow(n, 0.2, 5, 'sawtooth', 1);
    // El saxo toca una octava abajo y suena más hueco.
    else if (n.voice === 'saxo') blow({ ...n, midi: n.midi - 12 }, 0.36, 6, 'square', 2);
    else if (n.voice === 'bajo') blow(n, 0.55, 5, 'sawtooth', 1);
    else if (n.voice === 'bombo') { thud(n.at, n.soft ? 0.28 : 0.95, 120, 52, 0.09); hiss(n.at, n.soft ? 0.03 : 0.12, 0.012, 'lowpass', 900); }
    else if (n.voice === 'tarola') { hiss(n.at, n.soft ? 0.09 : n.long > 0.1 ? 0.3 : 0.17, 0.035, 'highpass', 1700); thud(n.at, n.soft ? 0.04 : 0.12, 230, 180, 0.03); }
    else hiss(n.at, 0.11, 0.09, 'highpass', 6200);
  }
  return ctx.startRendering();
}
