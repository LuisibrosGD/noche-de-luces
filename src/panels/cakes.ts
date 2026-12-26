import { AIMS, cakeSchedule, cleanName, COLORS, CRACKERS, EFFECTS, MAX_SHOTS, NAME_MAX, PACES, readCake, SIZES, STAGE_NAMES, STARTERS, totalShots, type Cake, type CakeShot, type ColorId, type Stage } from '../core/cake';
import { pick, seeded } from '../core/random';
import { C } from '../items/palette';
import { el, make, plural } from './dom';

const css = (c: ColorId, alpha = 1) => `rgb(${C[c].map((v) => Math.round(255 * Math.sqrt(v))).join(' ')} / ${alpha})`;
const NAMES: Record<ColorId, string> = { rojo: 'Rojo', naranja: 'Naranja', dorado: 'Dorado', amarillo: 'Amarillo', verde: 'Verde', turquesa: 'Turquesa', azul: 'Azul', violeta: 'Violeta', rosa: 'Rosa', plata: 'Plata' };
const FLIGHT = 0.9, BLOOM = 1.1;

/** Taller donde el jugador arma sus seis tortas. */
export class CakesPanel {
  private n = 0;
  private shots: CakeShot[] = [];
  private t = 0;
  private last = 0;
  private open = false;

  constructor(private cakes: Cake[], private onChange: () => void) {
    const name = el<HTMLInputElement>('cake-name');
    name.maxLength = NAME_MAX;
    name.oninput = () => {
      this.cake.name = cleanName(name.value, STARTERS[this.n].name);
      this.changed();
    };
    name.onblur = () => { name.value = this.cake.name; };
    el('cake-luck').onclick = () => this.luck();
    el('cake-reset').onclick = () => {
      this.cakes[this.n] = structuredClone(STARTERS[this.n]);
      this.changed();
      this.show();
    };
  }

  private get cake() { return this.cakes[this.n]; }

  /** `n` es cuál de las seis se muestra; sin decirlo, la última que se vio. */
  enter(n = this.n) {
    this.n = n;
    this.show();
    if (this.open) return;
    this.open = true;
    this.last = performance.now();
    requestAnimationFrame(this.draw);
  }

  leave() { this.open = false; }

  private changed() {
    this.shots = cakeSchedule(this.cake, seeded(3));
    const total = totalShots(this.cake), long = Math.round(this.shots[this.shots.length - 1].at + 1.5);
    el('cake-total').textContent = `${plural(total, 'tiro', 'tiros')} en ${plural(long, 'segundo', 'segundos')}`;
    el('cake-tabs').querySelectorAll('span').forEach((s, i) => { s.textContent = this.cakes[i].name; });
    this.onChange();
  }

  private show() {
    el('cake-tabs').replaceChildren(...this.cakes.map((c, i) => make('label', { className: 'chip' },
      make('input', { type: 'radio', name: 'cake', checked: i === this.n, onchange: () => { this.n = i; this.t = 0; this.show(); } }), make('span', { textContent: c.name }))));
    el<HTMLInputElement>('cake-name').value = this.cake.name;
    el('cake-stages').replaceChildren(...this.cake.stages.map((s, i) => this.stage(s, i)));
    this.changed();
  }

  private stage(s: Stage, i: number) {
    const choose = (title: string, key: 'effect' | 'aim' | 'pace' | 'size' | 'crackers', options: Record<string, string>) => {
      const box = document.createElement('select');
      for (const [value, text] of Object.entries(options)) box.add(new Option(text, value));
      box.value = s[key];
      box.onchange = () => { Object.assign(s, { [key]: box.value }); this.changed(); };
      return make('label', { className: 'row' }, title, box);
    };
    const count = make('output', { textContent: String(s.shots) });
    const range = make('input', { type: 'range', min: '0', max: String(MAX_SHOTS), step: '1' });
    range.value = String(s.shots);
    range.oninput = () => {
      s.shots = +range.value;
      // Una torta sin un solo tiro no se puede colocar.
      if (!totalShots(this.cake)) range.value = String((s.shots = 1));
      count.textContent = String(s.shots);
      this.changed();
    };
    const colors = make('div', { className: 'swatches', role: 'group', ariaLabel: 'Colores' });
    for (const c of COLORS) {
      const b = make('button', { type: 'button', title: NAMES[c], ariaLabel: NAMES[c], ariaPressed: String(s.colors.includes(c)) });
      b.style.background = css(c);
      b.onclick = () => {
        // Siempre queda al menos uno.
        if (!s.colors.includes(c)) s.colors.push(c);
        else if (s.colors.length > 1) s.colors.splice(s.colors.indexOf(c), 1);
        b.ariaPressed = String(s.colors.includes(c));
        this.changed();
      };
      colors.append(b);
    }
    return make('section', { className: 'stage' }, make('h3', { textContent: STAGE_NAMES[i] }),
      make('label', { className: 'row' }, 'Tiros', make('span', { className: 'count' }, range, count)),
      choose('Efecto', 'effect', EFFECTS), choose('Dirección', 'aim', AIMS), choose('Ritmo', 'pace', PACES), choose('Tamaño', 'size', SIZES), i === 2 ? make('div', { className: 'row' }, 'Crackers', make('span', { className: 'fixed', textContent: 'En todos' })) : choose('Crackers', 'crackers', CRACKERS),
      make('div', { className: 'row' }, 'Colores', colors));
  }

  private luck() {
    const r = Math.random, keys = <T extends string>(o: Record<T, string>) => Object.keys(o) as T[];
    const tones = [...COLORS].sort(() => r() - 0.5).slice(0, 2 + Math.floor(r() * 3));
    this.cakes[this.n] = readCake({
      name: this.cake.name,
      stages: [5, 9, 8].map((shots, i) => ({
        shots: shots + Math.floor(r() * 6), effect: pick(r, keys(EFFECTS)), colors: [...tones].sort(() => r() - 0.5).slice(0, 1 + Math.floor(r() * tones.length)),
        aim: pick(r, keys(AIMS)), pace: i === 2 ? pick(r, ['rapido', 'golpe'] as const) : pick(r, keys(PACES)), size: i === 2 ? pick(r, ['mediano', 'grande'] as const) : pick(r, keys(SIZES)),
        crackers: pick(r, keys(CRACKERS)),
      })),
    }, STARTERS[this.n]);
    this.t = 0;
    this.show();
  }

  /** Dibujo de cómo saldrá: no es el juego, solo enseña ritmo, dirección, colores y tamaño. */
  private draw = (now: number) => {
    if (!this.open) return;
    requestAnimationFrame(this.draw);
    this.t += Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.t > this.shots[this.shots.length - 1].at + FLIGHT + BLOOM + 0.6) this.t = 0;
    const c = el<HTMLCanvasElement>('cake-view'), ratio = Math.min(2, devicePixelRatio), w = c.clientWidth, h = c.clientHeight;
    if (!w) return;
    if (c.width !== Math.round(w * ratio)) { c.width = Math.round(w * ratio); c.height = Math.round(h * ratio); }
    const g = c.getContext('2d')!, foot = h - 14;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgb(255 243 223 / .75)';
    g.fillRect(w / 2 - 13, foot, 26, 14);
    g.globalCompositeOperation = 'lighter';
    this.shots.forEach((s, i) => {
      const age = this.t - s.at;
      if (age < 0 || age > FLIGHT + BLOOM) return;
      const top = h * 0.68, at = (k: number) => ({ x: w / 2 + Math.sin(s.tilt) * top * 1.5 * k, y: foot - Math.cos(s.tilt) * top * (1 - (1 - k) ** 2) });
      if (age < FLIGHT) {
        const a = at(Math.max(0, age / FLIGHT - 0.14)), b = at(age / FLIGHT);
        g.strokeStyle = css(s.color);
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.stroke();
        return;
      }
      const k = (age - FLIGHT) / BLOOM, r = (s.effect === 'cometa' ? 9 : 78 * Math.sqrt(s.scale)) * (1 - (1 - k) ** 3), o = at(1), fall = s.effect === 'sauce' ? 46 : s.effect === 'palmera' ? 30 : 12;
      const n = s.effect === 'palmera' ? 9 : s.effect === 'corazon' || s.effect === 'anillo' ? 26 : 34;
      for (let j = 0; j < n; j++) {
        let x: number, y: number;
        const a = (j / n) * Math.PI * 2;
        if (s.effect === 'corazon') {
          x = Math.sin(a) ** 3;
          y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16;
        } else if (s.effect === 'anillo') { x = Math.cos(a); y = Math.sin(a) * 0.45; }
        else {
          const d = s.effect === 'palmera' ? 1 : Math.sqrt(((j * 0.618 + i * 0.3) % 1) * 0.85 + 0.15);
          x = Math.cos(j * 2.4 + i) * d;
          y = Math.sin(j * 2.4 + i) * d;
        }
        const spark = (s.crackers || s.effect === 'crepitante') && k > 0.45 && (j + Math.floor(now / 50)) % 3 === 0;
        g.fillStyle = spark ? `rgb(255 250 235 / ${1 - k * 0.6})` : css(k > 0.55 ? s.second : s.color, 1 - k);
        g.beginPath();
        g.arc(o.x + x * r, o.y + y * r + fall * k * k, s.effect === 'palmera' ? 2.6 : 1.7, 0, 7);
        g.fill();
      }
    });
    g.globalCompositeOperation = 'source-over';
  };
}
