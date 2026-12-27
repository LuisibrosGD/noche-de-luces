import { arrange } from '../core/conductor';
import { SHOW_MAX } from '../core/plan';
import { tortaSeconds } from '../core/torta';
import type { Game } from '../game';
import type { Item } from '../items/item';
import { readSong, type Showtime } from '../showtime';
import { LOOK } from '../ui';
import { clock, el, make, plural } from './dom';

const LANES = 4;

/** Donde se elige la canción y se dice en qué segundo luce cada cosa. */
export class MusicPanel {
  private items: Item[] = [];
  private fused = new Set<number>();
  /** Reproductor aparte: el juego está en pausa mientras se programa. */
  private player = new Audio();
  private head = 0;
  private open = false;
  onStart: () => void = () => {};
  onRearm: () => void = () => {};

  constructor(private game: Game, private showtime: Showtime, private volume: () => number) {
    const file = el<HTMLInputElement>('song-file');
    file.onchange = () => {
      const f = file.files?.[0];
      file.value = '';
      if (f) void this.load(f);
    };
    el('song-pick').onclick = () => file.click();
    el('song-drop').onclick = () => {
      this.showtime.song = null;
      this.player.removeAttribute('src');
      this.halt();
      this.show();
    };
    el('song-play').onclick = () => { if (this.player.paused) this.listen(this.head); else this.halt(); };
    el('cue-auto').onclick = () => {
      const free = this.items.filter((i) => !this.fused.has(i.id));
      const cues = arrange(free.map((i) => ({ id: i.id, type: i.type, ...(i.shots && i.shots >= 100 && { lasts: tortaSeconds(i.shots) }) })), this.showtime.song?.beats ?? [], this.length(free.length));
      for (const i of this.items) i.cue = cues.get(i.id) ?? null;
      this.show();
    };
    el('cue-clear').onclick = () => {
      for (const i of this.items) i.cue = null;
      this.show();
    };
    el('show-start').onclick = () => this.onStart();
    el('show-rearm').onclick = () => { this.onRearm(); this.show(); };
    el('wave').onpointerdown = (e) => {
      const r = el('wave').getBoundingClientRect();
      this.head = ((e.clientX - r.left) / r.width) * this.length();
      if (this.showtime.song) this.listen(this.head);
      this.tick();
    };
    this.player.onended = () => this.halt();
    addEventListener('resize', () => { if (this.open) this.wave(); });
  }

  /** Segundos que abarca la línea de tiempo: la canción o, sin ella, lo que haga falta. */
  private length(n = this.items.length) {
    const song = this.showtime.song?.buffer.duration;
    if (song) return song;
    const last = this.items.reduce((m, i) => Math.max(m, i.cue ?? 0), 0);
    return Math.min(SHOW_MAX, Math.max(20, n * 2.5 + 5, last + 5));
  }

  enter() {
    this.open = true;
    this.show();
  }

  leave() {
    this.open = false;
    this.halt();
  }

  private note(text: string) { el('song-note').textContent = text; }

  private async load(f: File) {
    this.note('Leyendo la canción…');
    this.halt();
    try {
      const song = await readSong(f);
      this.showtime.song = song;
      if (this.player.src) URL.revokeObjectURL(this.player.src);
      this.player.src = URL.createObjectURL(f);
      this.head = 0;
      if (this.open) this.show();
    } catch (e) {
      this.note((e as Error).message);
    }
  }

  private listen(from: number) {
    this.player.volume = this.volume();
    this.player.currentTime = from;
    void this.player.play().catch(() => this.halt());
    el('song-play').textContent = 'Detener';
    requestAnimationFrame(this.follow);
  }

  private halt() {
    this.player.pause();
    el('song-play').textContent = 'Escuchar';
  }

  private follow = () => {
    if (this.player.paused) return;
    this.head = this.player.currentTime;
    this.tick();
    requestAnimationFrame(this.follow);
  };

  private tick() {
    el('head').style.left = `${Math.min(100, (this.head / this.length()) * 100)}%`;
    el('head-time').textContent = `${clock(this.head)} de ${clock(this.length())}`;
  }

  private show() {
    this.items = this.game.ready;
    this.fused = this.game.followers();
    const { song } = this.showtime, some = this.items.length > 0;
    this.head = Math.min(this.head, this.length());
    this.note(song ? `${song.name} · ${clock(song.buffer.duration)}` : 'Sin canción también funciona: solo pon los segundos.');
    el('song-pick').textContent = song ? 'Cambiar canción' : 'Elegir canción';
    el('song-drop').hidden = el('song-play').hidden = !song;
    el('show-empty').hidden = some;
    el('show-rearm').hidden = !this.game.over || !this.game.before;
    el('show-body').hidden = !some;
    const count = new Map<string, number>(), total = new Map<string, number>();
    for (const i of this.items) total.set(i.name, (total.get(i.name) ?? 0) + 1);
    const rows: HTMLElement[] = [], marks: HTMLElement[] = [];
    this.items.forEach((item, n) => {
      const k = (count.get(item.name) ?? 0) + 1;
      count.set(item.name, k);
      const name = total.get(item.name)! > 1 ? `${item.name} ${k}` : item.name;
      const time = make('input', { type: 'number', min: '0', max: String(SHOW_MAX), step: '0.1', ariaLabel: `Segundo en que luce ${name}`, placeholder: this.fused.has(item.id) ? 'mecha' : '—' });
      const mark = make('button', { type: 'button', className: 'mark', title: name, ariaLabel: `${name}: arrástralo o usa las flechas` });
      mark.innerHTML = LOOK[item.type][1];
      mark.style.top = `${(n % LANES) * 32 + 3}px`;
      const set = (v: number | null) => {
        item.cue = v === null ? null : Math.round(Math.min(SHOW_MAX, Math.max(0, v)) * 100) / 100;
        time.value = item.cue === null ? '' : String(item.cue);
        mark.hidden = item.cue === null;
        mark.style.left = `${((item.cue ?? 0) / this.length()) * 100}%`;
        this.ready();
      };
      time.onchange = () => { set(time.value === '' ? null : +time.value); this.tidy(marks); };
      const row = make('div', { className: 'cue' }, make('span', { className: 'who' }, name), time,
        make('button', { type: 'button', className: 'quiet', textContent: 'Poner aquí', onclick: () => { set(this.head); this.tidy(marks); } }));
      const pic = make('span', { className: 'pic' });
      pic.innerHTML = LOOK[item.type][1];
      row.prepend(pic);
      mark.onpointerdown = (e) => {
        e.preventDefault();
        mark.focus();
        mark.setPointerCapture(e.pointerId);
        mark.onpointermove = (m) => {
          const r = el('lanes').getBoundingClientRect();
          set(Math.min(this.length(), ((m.clientX - r.left) / r.width) * this.length()));
        };
        mark.onpointerup = mark.onpointercancel = () => { mark.onpointermove = null; };
      };
      mark.onkeydown = (e) => {
        const by = e.key === 'ArrowRight' ? 0.1 : e.key === 'ArrowLeft' ? -0.1 : 0;
        if (by) { e.preventDefault(); set((item.cue ?? 0) + by); }
      };
      set(item.cue);
      marks.push(mark);
      rows.push(row);
    });
    el('cue-list').replaceChildren(...rows);
    el('marks').replaceChildren(...marks);
    this.wave();
    this.ready();
  }

  /** Sin canción la línea se estira con el último horario, así que todos cambian de lugar. */
  private tidy(marks: HTMLElement[]) {
    marks.forEach((m, n) => { m.style.left = `${((this.items[n].cue ?? 0) / this.length()) * 100}%`; });
    this.tick();
  }

  private ready() {
    const n = this.items.filter((i) => i.cue !== null).length, left = this.items.filter((i) => i.cue === null && !this.fused.has(i.id)).length;
    el<HTMLButtonElement>('show-start').disabled = !n;
    el('cue-note').textContent = !n ? 'Nada tiene horario todavía.' : left ? `${plural(left, 'artículo se queda', 'artículos se quedan')} sin encender: no ${left === 1 ? 'tiene' : 'tienen'} horario.` : 'Todo listo.';
  }

  private wave() {
    const c = el<HTMLCanvasElement>('wave'), ratio = Math.min(2, devicePixelRatio), w = c.clientWidth, h = c.clientHeight, { song } = this.showtime;
    this.tick();
    if (!w) return;
    c.width = Math.round(w * ratio);
    c.height = Math.round(h * ratio);
    const g = c.getContext('2d')!;
    g.scale(ratio, ratio);
    const len = this.length();
    g.fillStyle = 'rgb(201 191 180 / .55)';
    if (song) for (let x = 0; x < w; x += 3) {
      const v = Math.max(0.03, song.wave[Math.floor((x / w) * song.wave.length)]) * (h - 18);
      g.fillRect(x, (h - 14 - v) / 2 + 1, 2, v);
    }
    g.fillStyle = '#ffc65c';
    for (const b of song?.beats ?? []) if (b.strength > 0.35) g.fillRect((b.t / len) * w, h - 18, 1.5, 4);
    g.fillStyle = '#c9bfb4';
    g.font = '11px "Segoe UI", sans-serif';
    const step = [5, 10, 15, 30, 60, 120, 300].find((s) => (s / len) * w > 46) ?? 600;
    for (let t = 0; t < len; t += step) g.fillText(clock(t), (t / len) * w + 2, h - 2);
  }
}
