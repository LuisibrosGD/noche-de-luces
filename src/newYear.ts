import { justArrived, remaining, secondsToNewYear } from './core/newYear';
import type { Crowd } from './crowd';
import type { Game } from './game';
import { any, rnd } from './items/palette';
import { randomKind, type Show } from './items/show';

const CHIMES = 12;
const CHIME_GAP = 2.4;
const PARTY = 95;
/** Desde cuándo se muestra el reloj en pantalla. */
const NOTICE = 600;

export interface Billboard {
  clock(text: string): void;
  big(text: string, small?: string): void;
}

/** Cuenta regresiva, campanadas y el cielo lleno a las doce. Sigue el reloj real o un ensayo. */
export class NewYear {
  private rehearsal: number | null = null;
  private party = -1;
  private year = 0;
  private lastSecond = -1;
  private chime = 0;
  private nextBurst = 0;
  private lit = 0;
  private greeted = 0;

  constructor(private show: Show, private crowd: Crowd, private game: Game, private board: Billboard) {}

  get celebrating() { return this.party >= 0; }

  /** Salta a los últimos segundos del año sin esperar al 31. */
  rehearse(seconds = 15) {
    this.stop();
    this.rehearsal = seconds;
  }

  stop() {
    this.party = -1;
    this.rehearsal = null;
    this.lastSecond = -1;
    this.crowd.hugging = false;
    this.board.clock('');
    this.board.big('');
  }

  update(dt: number, date: Date) {
    if (this.party >= 0) return this.celebrate(dt);
    const arrived = justArrived(date);
    if (arrived && arrived !== this.greeted) {
      this.greeted = arrived;
      return this.begin(arrived);
    }
    const left = this.rehearsal !== null ? (this.rehearsal -= dt) : secondsToNewYear(date);
    if (this.rehearsal !== null && left <= 0) return this.begin(date.getFullYear() + (arrived ? 0 : 1));
    this.board.clock(left <= NOTICE ? `Año Nuevo en ${remaining(left)}` : '');
    const second = Math.ceil(left);
    if (second === this.lastSecond) return;
    this.lastSecond = second;
    if (second > 10 || second < 1) return;
    this.board.big(String(second));
    this.crowd.chant(String(second));
  }

  private begin(year: number) {
    this.rehearsal = null;
    this.year = year;
    this.party = 0;
    this.chime = 0;
    this.lit = 0;
    this.nextBurst = 0;
    this.crowd.hugging = true;
    this.board.big(`¡Feliz ${year}!`);
    this.show.record('anonuevo', 1);
  }

  private celebrate(dt: number) {
    const { show } = this;
    const t = (this.party += dt);
    if (this.chime < CHIMES && t >= this.chime * CHIME_GAP) {
      this.chime++;
      show.audio.play('bell', show.place.bell, { gain: 2.4, reach: 60, echo: 0.7 });
      this.board.clock(`Campanada ${this.chime} de ${CHIMES}`);
      if (this.chime % 3 === 1) this.crowd.toast();
    }
    if (this.chime === CHIMES && t > CHIMES * CHIME_GAP + 1) this.board.clock(`¡Feliz ${this.year}!`);
    if (t > 7) this.board.big('');
    if (t > 20) this.crowd.hugging = false;

    // Todo el barrio lanza a la vez: arranca de golpe y se va calmando.
    if (t >= this.nextBurst && t < PARTY - 8) {
      this.nextBurst = t + rnd(0.18, 0.62) * (t < 35 ? 1 : 1 + (t - 35) / 26);
      // La mayoría hacia donde mira el jugador, para que no se pierda la fiesta a sus espaldas.
      const ahead = Math.atan2(show.gaze.x, show.gaze.z);
      const a = Math.random() < 0.7 ? ahead + rnd(-0.9, 0.9) : rnd(-Math.PI, Math.PI);
      const d = rnd(65, 120);
      show.burst({ x: show.eye.x + Math.sin(a) * d, y: d * rnd(0.42, 0.85), z: show.eye.z + Math.cos(a) * d }, randomKind(), rnd(0.55, 1));
    }
    // Y en la calle, los vecinos prenden volcanes y sueltan globos.
    const plan = ['volcan', 'volcan', 'cantoya', 'cantoya', 'torta', 'cantoya', 'volcan', 'cantoya', 'cantoya', 'torta'] as const;
    if (this.lit < plan.length && t > 3 + this.lit * 3.4) {
      const type = plan[this.lit++];
      const free = show.place.spots.filter(([x, z]) => this.game.vacant(x, z, 1.1) && Math.hypot(x - show.eye.x, z - show.eye.z) > 3.5);
      if (free.length) {
        const [x, z] = any(free);
        this.game.lend(type, x + rnd(-0.6, 0.6), z + rnd(-0.6, 0.6));
      }
    }
    if (t > PARTY) this.stop();
  }
}
