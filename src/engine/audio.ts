import type { Vec } from '../core/ballistics';
import { soundDelay } from '../core/hearing';

export type SoundName =
  | 'boom' | 'bang' | 'pop' | 'thump' | 'whistle' | 'crackle' | 'launch' | 'hiss' | 'crickets' | 'step' | 'click'
  | 'whizz' | 'alarm' | 'bark' | 'ooh' | 'cheer' | 'gasp' | 'clap'
  | 'clank' | 'bell' | 'splash' | 'rain' | 'wind' | 'sea' | 'drone';

const noise = () => Math.random() * 2 - 1;
type Synth = (t: number) => number;

/** Recetas de cada sonido: segundos que dura y función que calcula cada muestra. */
function recipes(rate: number): Record<SoundName, [number, () => Synth]> {
  const lowpass = () => {
    let y = 0;
    return (x: number, hz: number) => (y += (1 - Math.exp((-2 * Math.PI * hz) / rate)) * (x - y));
  };
  const tone = () => {
    let ph = 0;
    return (hz: number) => Math.sin((ph += (2 * Math.PI * hz) / rate));
  };
  /** Resonador: deja pasar una franja, como la boca al formar una vocal. */
  const band = (hz: number, width: number) => {
    const r = Math.exp((-Math.PI * width) / rate), c = 2 * r * Math.cos((2 * Math.PI * hz) / rate), g = 1 - r;
    let a = 0, b = 0;
    return (x: number) => {
      const y = g * x + c * a - r * r * b;
      b = a;
      return (a = y);
    };
  };
  /** Grupo de voces: cada una entra a destiempo y con su tono. `pitch` recibe el avance de 0 a 1. */
  const voices = (n: number, seconds: number, vowel: number[], pitch: (k: number) => number, breath: number): Synth => {
    const all = Array.from({ length: n }, () => {
      const base = 115 * 2 ** (Math.random() * 1.7), at = Math.random() * 0.28, len = seconds * (0.55 + Math.random() * 0.2);
      const mouth = vowel.map((hz) => band(hz * (0.92 + base / 1500 + Math.random() * 0.08), 90 + hz * 0.06));
      let ph = Math.random();
      return (t: number) => {
        const k = (t - at) / len;
        if (k < 0 || k > 1) return 0;
        ph = (ph + (base * pitch(k) * (1 + 0.012 * Math.sin(t * 34 + base))) / rate) % 1;
        const x = (1 - 2 * ph) * (1 - breath) + noise() * breath;
        return (mouth[0](x) + mouth[1](x) * 0.7 + mouth[2](x) * 0.3) * Math.sin(Math.min(1, k * 5) * 1.57) * (1 - k) ** 0.6;
      };
    });
    return (t) => all.reduce((s, v) => s + v(t), 0);
  };
  /** Golpe de metal: varios tonos que se apagan a distinta velocidad. */
  const metal = (parts: [number, number, number][]): Synth => {
    const all = parts.map(([hz, amp, decay]) => ({ s: tone(), hz, amp, decay }));
    return (t) => all.reduce((sum, p) => sum + p.s(p.hz) * p.amp * Math.exp(-t * p.decay), 0);
  };
  return {
    clank: [0.5, () => {
      const m = metal([[1130, 0.4, 13], [1870, 0.35, 16], [2790, 0.3, 20], [4260, 0.2, 28], [610, 0.3, 18]]);
      return (t) => m(t) + noise() * 0.5 * Math.exp(-t * 130);
    }],
    bell: [5, () => {
      const m = metal([[131, 0.5, 0.55], [262, 0.5, 0.8], [314, 0.42, 1], [393, 0.22, 1.3], [524, 0.35, 1.5], [786, 0.16, 2.6], [1060, 0.12, 4]]);
      return (t) => m(t) * Math.min(1, t * 400) * Math.min(1, (5 - t) * 2) + noise() * 0.12 * Math.exp(-t * 60);
    }],
    splash: [0.9, () => {
      const lp = lowpass();
      return (t) => { const n = noise(); return (n - lp(n, 700)) * Math.exp(-t * 6) * Math.min(1, t * 60); };
    }],
    rain: [2.6, () => {
      const lp = lowpass(), hi = lowpass();
      let e = 0;
      return () => {
        const n = noise();
        if (Math.random() < 260 / rate) e = Math.random() * 0.5;
        e *= Math.exp(-1100 / rate);
        const x = hi(n, 6500);
        return (x - lp(x, 900)) * 0.5 + noise() * e * 0.4;
      };
    }],
    wind: [6, () => {
      const lp = lowpass(), lp2 = lowpass();
      return (t) => {
        const g = 0.55 + 0.3 * Math.sin((t / 6) * Math.PI * 2) + 0.15 * Math.sin((t / 6) * Math.PI * 6 + 1);
        return lp2(lp(noise(), 240 + 420 * g), 900) * 4 * g;
      };
    }],
    // Cuatro hélices casi afinadas: el zumbido sale de que nunca giran igual.
    drone: [3, () => {
      const lp = lowpass(), props = [188, 191.5, 196, 201].map((hz) => ({ s: tone(), over: tone(), hz }));
      return (t) => {
        const sum = props.reduce((a, p, i) => a + p.s(p.hz + 3 * Math.sin(t * (1.7 + i))) + 0.5 * p.over(p.hz * 2.01), 0);
        return lp(Math.tanh(sum * 1.4) + noise() * 0.25, 1500) * 0.7;
      };
    }],
    sea: [8, () => {
      const lp = lowpass(), low = lowpass();
      return (t) => {
        const k = t / 8, wave = Math.exp(-((k - 0.35) ** 2) * 28), back = Math.exp(-((k - 0.62) ** 2) * 18);
        return lp(noise(), 500 + 3600 * wave) * (0.16 + 1.1 * wave) + low(noise(), 1700) * back * 0.55;
      };
    }],
    whizz: [1.6, () => {
      const a = tone(), lp = lowpass();
      return (t) => {
        const w = Math.sin((t / 1.6) * Math.PI * 2);
        const n = noise();
        return (a(1250 + 260 * w) * 0.22 + (n - lp(n, 1500)) * 0.4) * (0.6 + 0.4 * Math.sin((t / 1.6) * Math.PI * 2 * 44));
      };
    }],
    alarm: [1.2, () => {
      const a = tone(), b = tone();
      return (t) => {
        const hz = t % 0.6 < 0.3 ? 960 : 720;
        return Math.tanh((a(hz) + 0.35 * b(hz * 3)) * 1.4) * 0.5;
      };
    }],
    bark: [0.34, () => {
      const m = [band(620, 130), band(1250, 200), band(2500, 350)];
      let ph = 0;
      return (t) => {
        ph = (ph + (250 + 260 * Math.exp(-((t - 0.07) ** 2) * 260)) / rate) % 1;
        const x = (1 - 2 * ph) * 0.75 + noise() * 0.35;
        return (m[0](x) + m[1](x) + m[2](x) * 0.6) * Math.min(1, t * 60) * Math.exp(-t * 11);
      };
    }],
    ooh: [2.2, () => voices(9, 2.2, [430, 830, 2500], (k) => 1 + 0.32 * Math.sin(k * 2.6), 0.08)],
    cheer: [2.4, () => voices(14, 2.4, [760, 1350, 2700], (k) => 1.55 + 0.5 * Math.sin(k * 3), 0.2)],
    gasp: [0.9, () => voices(6, 0.9, [820, 1450, 2800], (k) => 2.3 - 0.7 * k, 0.28)],
    clap: [2.6, () => {
      const f = band(1300, 900);
      let e = 0;
      return (t) => {
        if (Math.random() < (34 * Math.sin((t / 2.6) * Math.PI)) / rate) e = 0.5 + Math.random() * 0.5;
        e *= Math.exp(-190 / rate);
        return f(noise()) * e;
      };
    }],
    boom: [2.8, () => {
      const lp = lowpass(), lp2 = lowpass(), sub = tone();
      return (t) => Math.tanh(
        lp2(lp(noise(), 90 + 2600 * Math.exp(-t * 9)), 3000) * 3.2 * Math.exp(-t * 2.3) +
        sub(34 + 60 * Math.exp(-t * 7)) * 0.9 * Math.exp(-t * 3) +
        noise() * 0.7 * Math.exp(-t * 70));
    }],
    bang: [1.1, () => {
      const lp = lowpass(), sub = tone();
      return (t) => Math.tanh(
        noise() * 2.6 * Math.exp(-t * 55) +
        lp(noise(), 200 + 5000 * Math.exp(-t * 14)) * 2.4 * Math.exp(-t * 7) +
        sub(45 + 130 * Math.exp(-t * 18)) * 1.1 * Math.exp(-t * 9));
    }],
    pop: [0.4, () => {
      const lp = lowpass(), sub = tone();
      return (t) => Math.tanh(lp(noise(), 3200) * 2 * Math.exp(-t * 28) + sub(80 + 150 * Math.exp(-t * 30)) * Math.exp(-t * 22));
    }],
    thump: [0.6, () => {
      const lp = lowpass(), sub = tone();
      return (t) => Math.tanh(sub(42 + 80 * Math.exp(-t * 16)) * 1.4 * Math.exp(-t * 11) + lp(noise(), 900) * 1.8 * Math.exp(-t * 16));
    }],
    whistle: [2, () => {
      const a = tone(), lp = lowpass();
      return (t) => {
        const env = Math.min(1, t * 9) * Math.min(1, (2 - t) * 6);
        const hz = 1500 + 1700 * Math.sin(Math.min(1, t / 1.9) * 2.2) + 45 * Math.sin(t * 74);
        return env * (0.34 * a(hz) + lp(noise(), 5000) * 0.35);
      };
    }],
    launch: [1.6, () => {
      const lp = lowpass();
      return (t) => lp(noise(), 1200 + 3800 * Math.exp(-t * 2)) * 1.4 * Math.min(1, t * 30) * Math.exp(-t * 2.4);
    }],
    crackle: [1.8, () => {
      let e = 0;
      return (t) => {
        const density = Math.sin(Math.min(1, t / 1.7) * Math.PI) ** 0.7;
        if (Math.random() < (110 * density) / rate) e = 0.35 + Math.random() * 0.65;
        e *= Math.exp(-900 / rate);
        return noise() * e;
      };
    }],
    hiss: [3, () => {
      const lp = lowpass(), slow = lowpass();
      let e = 0;
      return () => {
        const n = noise();
        if (Math.random() < 60 / rate) e = 0.4 + Math.random() * 0.5;
        e *= Math.exp(-1500 / rate);
        return (n - lp(n, 2200)) * (0.2 + 2.5 * Math.abs(slow(noise(), 9))) + noise() * e * 0.5;
      };
    }],
    crickets: [7, () => {
      const a = tone(), b = tone();
      return (t) => {
        const chirp = (x: number, every: number, hz: number) => {
          const u = x % every;
          return u < 0.42 ? Math.max(0, Math.sin(u * 2 * Math.PI * hz)) ** 2 * Math.sin((u / 0.42) * Math.PI) : 0;
        };
        return a(4350) * chirp(t, 1, 19) * 0.5 + b(3820) * chirp(t + 0.55, 1.4, 14) * 0.35;
      };
    }],
    step: [0.16, () => {
      const lp = lowpass();
      return (t) => lp(noise(), 650) * 2 * Math.sin(Math.min(1, t / 0.16) * Math.PI) ** 2 * Math.exp(-t * 14);
    }],
    click: [0.08, () => (t) => noise() * (Math.exp(-t * 260) + 0.6 * Math.exp(-Math.abs(t - 0.035) * 500)) * 0.7],
  };
}

/** Sonidos cuyo volumen depende del azar de sus voces y conviene emparejar. */
const LEVELED = new Set(['bark', 'ooh', 'cheer', 'gasp', 'clap']);

/** Fondos y bucles de ruido, que hay que coser para que no chasqueen. */
const SEAMED = new Set(['hiss', 'rain', 'wind', 'sea', 'drone']);

export interface LoopHandle {
  move(p: Vec): void;
  level(v: number): void;
  stop(): void;
}

interface PlayOptions { gain?: number; rate?: number; reach?: number; echo?: number }

const silent: LoopHandle = { move() {}, level() {}, stop() {} };

/** Sonido generado por código. No usa archivos y respeta la distancia, la dirección y el retraso. */
export class Audio {
  private ctx: AudioContext | null = null;
  private buffers = new Map<SoundName, AudioBuffer>();
  private master!: GainNode;
  private muffle!: BiquadFilterNode;
  private echo!: ConvolverNode;
  private echoLevel!: GainNode;
  private reverb = 1;
  /** Fondos del lugar actual; los del clima van aparte. */
  private local: SoundName[] = [];
  private wanted = new Map<SoundName, number>();
  private beds = new Map<SoundName, GainNode>();
  private volume = 0.8;
  private ear: Vec = { x: 0, y: 0, z: 0 };
  private voices = 0;

  /** Hay que llamarlo desde un clic: el navegador no deja sonar nada antes. */
  start() {
    if (this.ctx) return void this.ctx.resume();
    const ctx = (this.ctx = new AudioContext());
    for (const [name, [seconds, make]] of Object.entries(recipes(ctx.sampleRate))) {
      const b = ctx.createBuffer(1, Math.floor(seconds * ctx.sampleRate), ctx.sampleRate);
      const d = b.getChannelData(0);
      const f = make();
      for (let i = 0; i < d.length; i++) d[i] = f(i / ctx.sampleRate);
      if (LEVELED.has(name)) this.normalize(d);
      if (SEAMED.has(name)) this.seam(d, Math.floor(ctx.sampleRate * 0.1));
      this.buffers.set(name as SoundName, b);
    }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 5;
    comp.attack.value = 0.002;
    comp.release.value = 0.22;
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.muffle = ctx.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 20000;
    this.echo = ctx.createConvolver();
    this.echo.buffer = this.streetEcho(ctx);
    this.echoLevel = ctx.createGain();
    this.echo.connect(this.echoLevel).connect(this.muffle);
    this.muffle.connect(comp);
    // Tope suave: por fuerte que sea el show, la salida nunca pasa de 1 y no cruje.
    const drive = ctx.createGain();
    drive.gain.value = 0.4;
    const limit = ctx.createWaveShaper();
    limit.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 2.5));
    comp.connect(drive).connect(limit).connect(this.master);
    this.master.connect(ctx.destination);

    for (const [name, gain] of this.wanted) this.bed(name, gain);
    this.space(this.reverb);
  }

  /** Sonido de fondo continuo, sin lugar; con 0 se apaga. Puede pedirse antes de `start`. */
  bed(name: SoundName, gain: number) {
    this.wanted.set(name, gain);
    const ctx = this.ctx;
    if (!ctx) return;
    let g = this.beds.get(name);
    if (!g) {
      if (gain === 0) return;
      const src = ctx.createBufferSource();
      src.buffer = this.buffers.get(name)!;
      src.loop = true;
      if (SEAMED.has(name)) src.loopStart = 0.1;
      g = ctx.createGain();
      g.gain.value = 0;
      src.connect(g).connect(this.muffle);
      src.start();
      this.beds.set(name, g);
    }
    g.gain.setTargetAtTime(gain, ctx.currentTime, 0.6);
  }

  /** Cambia los fondos propios de un lugar y cuánto rebota el sonido en él. */
  scene(beds: [SoundName, number][], echo: number) {
    for (const name of this.local) this.bed(name, 0);
    this.local = beds.map(([name]) => name);
    for (const [name, gain] of beds) this.bed(name, gain);
    this.space(echo);
  }

  private space(echo: number) {
    this.reverb = echo;
    if (this.ctx) this.echoLevel.gain.setTargetAtTime(echo, this.ctx.currentTime, 0.2);
  }

  /** Lleva la muestra más fuerte a 0.85 sin deformar el sonido. */
  private normalize(d: Float32Array) {
    const top = d.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
    for (let i = 0; i < d.length; i++) d[i] *= 0.85 / top;
  }

  /** Une el final con el principio para que el bucle no haga un chasquido. */
  private seam(d: Float32Array, n: number) {
    for (let i = 0; i < n; i++) {
      const k = i / n;
      const j = d.length - n + i;
      d[j] = d[j] * (1 - k) + d[i] * k;
    }
  }

  /** Rebote entre las casas: algunos ecos claros y una cola larga y apagada. */
  private streetEcho(ctx: AudioContext) {
    const n = Math.floor(ctx.sampleRate * 2.6);
    const b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let y = 0;
      for (let i = 0; i < n; i++) {
        const t = i / ctx.sampleRate;
        y += (0.12 + 0.4 * Math.exp(-t * 5)) * (noise() - y);
        d[i] = y * Math.exp(-t * 2.6) * 0.35 * Math.min(1, t * 40);
      }
      for (const [t, a] of [[0.05, 0.5], [0.09, 0.4], [0.17, 0.35], [0.31, 0.26], [0.52, 0.17]]) {
        const at = Math.floor((t + ch * 0.007) * ctx.sampleRate);
        for (let i = 0; i < 260; i++) d[at + i] += noise() * a * Math.exp(-i / 60);
      }
    }
    return b;
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03);
  }

  pause(on: boolean) {
    if (on) void this.ctx?.suspend();
    else void this.ctx?.resume();
  }

  listen(p: Vec, forward: Vec, up: Vec) {
    this.ear = { x: p.x, y: p.y, z: p.z };
    const l = this.ctx?.listener;
    if (!l) return;
    if (l.positionX) {
      l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
      l.forwardX.value = forward.x; l.forwardY.value = forward.y; l.forwardZ.value = forward.z;
      l.upX.value = up.x; l.upY.value = up.y; l.upZ.value = up.z;
    } else {
      l.setPosition(p.x, p.y, p.z);
      l.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
  }

  private distance(p: Vec) {
    return Math.hypot(p.x - this.ear.x, p.y - this.ear.y, p.z - this.ear.z);
  }

  private chain(ctx: AudioContext, p: Vec, echo: number) {
    const air = ctx.createBiquadFilter();
    air.type = 'lowpass';
    air.frequency.value = 500 + 17000 * Math.exp(-this.distance(p) / 70);
    const gain = ctx.createGain();
    const pan = ctx.createPanner();
    pan.panningModel = this.voices > 24 ? 'equalpower' : 'HRTF';
    pan.rolloffFactor = 0;
    pan.positionX.value = p.x; pan.positionY.value = p.y; pan.positionZ.value = p.z;
    air.connect(gain).connect(pan).connect(this.muffle);
    if (echo > 0) {
      const send = ctx.createGain();
      send.gain.value = echo;
      gain.connect(send).connect(this.echo);
    }
    return { air, gain, pan };
  }

  /** `reach` es la distancia, en metros, a la que el sonido baja a la mitad. */
  play(name: SoundName, p: Vec, { gain = 1, rate = 1, reach = 20, echo = 0.4 }: PlayOptions = {}) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.voices > 70) return;
    const d = this.distance(p);
    const src = ctx.createBufferSource();
    src.buffer = this.buffers.get(name)!;
    src.playbackRate.value = rate * (0.93 + Math.random() * 0.14);
    const c = this.chain(ctx, p, echo);
    c.gain.gain.value = (gain * reach) / (reach + d);
    src.connect(c.air);
    this.voices++;
    src.onended = () => {
      this.voices--;
      c.pan.disconnect();
      c.gain.disconnect();
    };
    src.start(ctx.currentTime + soundDelay(d));
  }

  loop(name: SoundName, p: Vec, gain: number, rate = 1, reach = 5): LoopHandle {
    const ctx = this.ctx;
    if (!ctx || this.voices > 60) return silent;
    const src = ctx.createBufferSource();
    src.buffer = this.buffers.get(name)!;
    src.loop = true;
    src.playbackRate.value = rate;
    const c = this.chain(ctx, p, 0.12);
    let level = 1;
    let at = p;
    const apply = () => {
      c.gain.gain.setTargetAtTime((gain * level * reach) / (reach + this.distance(at)), ctx.currentTime, 0.05);
    };
    c.gain.gain.value = 0;
    apply();
    src.connect(c.air);
    // El siseo puede empezar en cualquier punto; el silbido tiene principio.
    src.start(0, name === 'hiss' ? Math.random() * 2 : 0);
    this.voices++;
    let done = false;
    return {
      move: (q) => {
        at = q;
        c.pan.positionX.value = q.x; c.pan.positionY.value = q.y; c.pan.positionZ.value = q.z;
        apply();
      },
      level: (v) => { level = v; apply(); },
      stop: () => {
        if (done) return;
        done = true;
        this.voices--;
        c.gain.gain.cancelScheduledValues(ctx.currentTime);
        c.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
        src.stop(ctx.currentTime + 0.4);
      },
    };
  }

  /** Zumbido y oído tapado tras un estallido muy cercano (0 a 1). */
  ring(amount: number) {
    const ctx = this.ctx;
    if (!ctx || amount <= 0.02) return;
    const t = ctx.currentTime;
    const long = 1.5 + amount * 3;
    for (const hz of [4900, 6150]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = hz;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.035 * amount, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t + long);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + long);
    }
    const f = this.muffle.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(20000, t + 0.1);
    f.exponentialRampToValueAtTime(20000 - 19100 * amount, t + 0.25);
    f.exponentialRampToValueAtTime(20000, t + long);
  }
}
