/** Lo que toca la banda del pueblo: villancicos tradicionales o del siglo XIX, sin derechos de autor. */
export type Voice = 'saxo' | 'trompeta' | 'segunda' | 'bajo' | 'bombo' | 'tarola' | 'platillo';
export interface Note { voice: Voice; /** Segundo en que entra y cuánto dura. */ at: number; long: number; /** 69 es el la de 440. */ midi: number; soft?: boolean }

type Who = 'saxo' | 'trompeta' | 'todos';
interface Carol {
  title: string;
  /** Golpes por minuto. */
  tempo: number;
  /** Golpes por compás: con 3 se toca como vals, suave y sin remate. */
  meter: 2 | 3;
  /** Semitonos que se sube o baja para que les quede cómodo a las trompetas. */
  shift: number;
  /** Notas que entran antes del primer compás. */
  pickup?: string;
  /**
   * Quién toca, la melodía y un acorde por compás.
   * En la melodía, `c` a `b` es la octava del do central, `C` a `B` la siguiente y `C'` la de más arriba;
   * el número es cuántos cuartos de golpe dura y `z` es silencio.
   */
  parts: [Who, string, string][];
}

const PECES = 'G4G2G2 G4F#2E2 F#2E2F#2D#2 b4z4 A4A2A2 A4G2F#2 G2F#2G2F#2';
const BEBEN = 'A2G2A2G2 F#4F#2E2 D#2E2F#2G2';
const CASCABEL = 'E2E2E4 E2E2E4 E2G2C3D1 E8 F2F2F3F1 F2E2E2E1E1';

export const CAROLS = {
  campana: {
    title: 'Campana sobre campana', tempo: 116, meter: 2, shift: 0,
    parts: [
      ['saxo', 'g4g2g2 g4f#2g2 a6f#2 d8 a4a2b2 C4b2a2 b6a2 g8', 'G G D D D D G G'],
      ['trompeta', 'g4g2g2 g4f#2g2 a6f#2 d8 a4a2b2 C4b2a2 g4z2b2 D4z2D2', 'G G D D D D G G'],
      ['todos', 'E2D2C2E2 D4z2D2 E2D2E2F#2 G2D2b2E2 D2C2b2a2 g4z4', 'C G C G D G'],
      ['saxo', 'b6C2 b2a2g4 D6E2 D2C2b4 D6D2 C#6a2 D6C2 b2a2g4', 'G G G G D A D G'],
      ['trompeta', 'b6C2 b2a2g4 D6E2 D2C2b4 D6D2 C#6a2 D6C2 b2a2g2b2', 'G G G G D A D G'],
      ['todos', 'D4z2D2 E2D2C2E2 D4z2D2 E2D2E2F#2 G2D2b2E2 D2C2b2a2 g4z4', 'G C G C G D G'],
    ],
  },
  peces: {
    title: 'Los peces en el río', tempo: 100, meter: 2, shift: 0,
    parts: [
      ['saxo', `${PECES} E4z4`, 'Em Em B B B B Em Em'],
      ['trompeta', `${PECES} E4z2E1F#1`, 'Em Em B B B B Em Em'],
      ['todos', `G2G2G2G2 G4G2G2 A2G2A2G2 F#2F#2z2F#1G1 ${BEBEN} E2E2z4`, 'Em Em Em B B B B Em'],
      ['todos', `G4G2G2 G4G2G2 A2G2A2G2 F#4z2F#1G1 ${BEBEN} E4z4`, 'Em Em Em B B B B Em'],
    ],
  },
  cascabel: {
    title: 'Cascabeles', tempo: 108, meter: 2, shift: 0, pickup: 'g2',
    parts: [
      ['saxo', 'g2E2D2C2 g6g2 g2E2D2C2 a6a2 a2F2E2D2 b8 G2G2F2D2 E6g2', 'C C C F F G G C'],
      ['trompeta', 'g2E2D2C2 g6g2 g2E2D2C2 a6a2 a2F2E2D2 G2G2G2G2 A2G2F2D2 C4G4', 'C C C F F G G C'],
      ['todos', `${CASCABEL} E2D2D2E2 D4G4`, 'C C C C F C G G'],
      ['todos', `${CASCABEL} G2G2F2D2 C8`, 'C C C C F C G C'],
    ],
  },
  noche: {
    title: 'Noche de paz', tempo: 100, meter: 3, shift: 2,
    parts: [
      ['saxo', 'g6a2g4 e12 g6a2g4 e12 D8D4 b12 C8C4 g12', 'C C C C G G C C'],
      ['trompeta', 'a8a4 C6b2a4 g6a2g4 e12 a8a4 C6b2a4 g6a2g4 e12', 'F F C C F F C C'],
      ['todos', 'D8D4 F6D2b4 C12 E8z4 C4g4e4 g6f2d4 c12 c8z4', 'G G C C C G C C'],
    ],
  },
  burrito: {
    title: 'Arre borriquito', tempo: 112, meter: 2, shift: -5, pickup: 'E1F1',
    parts: [
      ['trompeta', "G2G2E2F2 G2G2z2G1A1 B2A2G2F2 E2G2z2E1F1 G2G2E2F2 G2G2z2G1A1 B2G2A2B2 C'2C'2z2C'1B1", 'C C G C C C G C'],
      ['saxo', "B2A2B2A2 A2G2z2A1G1 G2F2G2F2 F2E2z2C'1B1 B2A2B2A2 A2G2z2A1G1 G2F2E2D2 C2C2z4", 'G G G C G G G C'],
      ['todos', 'C2C2C2E2 C4C4 C2D2E2F2 G4G4 A2G2F2E2 D2C2b2a2 g4G4 E4E4', 'C C C C F G G C'],
      ['todos', 'C2C2C2E2 C4C4 C2D2E2F2 G8 A2G2F2E2 D2C2b2a2 g4G4 C4z4', 'C C C C F G G C'],
    ],
  },
} satisfies Record<string, Carol>;
export type CarolName = keyof typeof CAROLS;

/** En qué orden los tocan; vuelven a empezar al terminar. */
export const PROGRAM: CarolName[] = ['campana', 'peces', 'cascabel', 'noche', 'burrito'];
/** Segundos que descansa la banda entre uno y otro. */
export const REST = 10;

const SCALE: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

export function parse(tune: string): { midi: number | null; steps: number }[] {
  return [...tune.matchAll(/([a-gA-Gz])(#?)('?)(\d+)/g)].map(([, l, sharp, up, n]) => ({
    midi: l === 'z' ? null : 60 + SCALE[l.toLowerCase()] + (l < 'a' ? 12 : 0) + (sharp ? 1 : 0) + (up ? 12 : 0),
    steps: Number(n),
  }));
}

/** Nota grave de un acorde y las tres que lo forman, de 0 a 11. */
export function chord(name: string, shift = 0) {
  const root = (SCALE[name[0].toLowerCase()] + shift + 12) % 12, third = name.endsWith('m') ? 3 : 4;
  return { bass: root + (root < 4 ? 48 : 36), tones: [root, (root + third) % 12, (root + 7) % 12] };
}

/** La segunda voz: la nota del acorde que quede más cerca por debajo, al menos a una tercera. */
export function below(midi: number, tones: number[]) {
  let m = midi - 3;
  while (!tones.includes(m % 12)) m--;
  return m;
}

/** Todas las notas de un villancico, en orden, y lo que dura. */
export function piece(name: CarolName): { seconds: number; notes: Note[] } {
  const { tempo, meter, shift, pickup, parts }: Carol = CAROLS[name];
  const beat = 60 / tempo, step = beat / 4, bar = meter * 4, waltz = meter === 3;
  const notes: Note[] = [];
  const add = (voice: Voice, at: number, long: number, midi = 0, soft = false) => notes.push({ voice, at: at * step, long: long * step, midi, ...(soft && { soft }) });
  /** Un compás de percusión. */
  const drums = (at: number, roll: boolean) => {
    for (let i = 0; i < meter; i++) {
      const s = at + i * 4;
      add('bombo', s, 2, 0, waltz && i > 0);
      if (waltz) {
        if (i > 0) add('tarola', s, 0.5, 0, true);
        continue;
      }
      // El paso del huayno: una nota larga y dos cortas. Así suenan a banda del pueblo y no a disco.
      for (const u of roll && i === meter - 1 ? [0, 1, 2, 3] : [0, 2, 3]) add('tarola', s + u, u === 2 ? 0.8 : 0.5);
      add('platillo', s + 2, 1.2);
    }
  };
  const melody = (who: Who, midi: number, at: number, steps: number, tones: number[]) => {
    const long = steps * 0.9;
    if (who !== 'trompeta') add('saxo', at, long, midi);
    if (who === 'saxo') return;
    add('trompeta', at, long, midi);
    add('segunda', at, long, below(midi, tones));
  };

  const intro = waltz ? 1 : 2;
  for (let i = 0; i < intro; i++) drums(i * bar, i === intro - 1);
  let at = intro * bar, last = chord('C', shift);
  const early = parse(pickup ?? '');
  let s = at - early.reduce((n, x) => n + x.steps, 0);
  for (const { midi, steps } of early) {
    if (midi !== null) melody(parts[0][0], midi + shift, s, steps, chord(parts[0][2].split(' ')[0], shift).tones);
    s += steps;
  }
  for (const [who, tune, names] of parts) {
    const bars = names.split(' ').map((n) => chord(n, shift));
    let into = 0;
    for (const { midi, steps } of parse(tune)) {
      if (midi !== null) melody(who, midi + shift, at + into, steps, bars[Math.floor(into / bar)].tones);
      into += steps;
    }
    bars.forEach(({ bass }, i) => {
      const from = at + i * bar;
      if (waltz) {
        add('bajo', from, 7, bass);
        add('bajo', from + 8, 3, bass + 7);
      } else for (const u of [0, 4]) {
        add('bajo', from + u, 1.8, bass);
        add('bajo', from + u + 2, 1.5, bass + 7);
      }
      drums(from, i === bars.length - 1);
    });
    at += bars.length * bar;
    last = bars[bars.length - 1];
  }
  if (!waltz) {
    // Remate: todos juntos en la última nota.
    const high = 72 + last.tones[0];
    for (const [voice, midi] of [['trompeta', high], ['saxo', high], ['segunda', below(high, last.tones)], ['bajo', last.bass], ['bombo', 0], ['platillo', 0]] as const) add(voice, at, 3, midi);
  }
  return { seconds: at * step + beat * 2, notes: notes.sort((a, b) => a.at - b.at) };
}

const LENGTH = Object.fromEntries(PROGRAM.map((n) => [n, piece(n).seconds])) as Record<CarolName, number>;

export interface Turn {
  round: number;
  carol: CarolName;
  next: CarolName;
  /** Segundos desde que empezó esta. */
  at: number;
  /** En qué golpe van, o null si descansan. */
  beat: number | null;
}

/** Qué hace la banda `t` segundos después de llegar el jugador, si empieza por el villancico `first` del programa. */
export function turn(t: number, first = 0): Turn {
  const pick = (n: number) => PROGRAM[(first + n) % PROGRAM.length];
  let round = 0, at = t;
  while (at >= LENGTH[pick(round)] + REST) at -= LENGTH[pick(round++)] + REST;
  const carol = pick(round);
  return { round, carol, next: pick(round + 1), at, beat: at >= 0 && at < LENGTH[carol] ? (at * CAROLS[carol].tempo) / 60 : null };
}
