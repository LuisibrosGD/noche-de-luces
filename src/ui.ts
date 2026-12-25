import { TYPES, type ItemType } from './items/models';
import type { Hud } from './game';
import { CHALLENGES, type Challenges } from './core/challenges';
import { remaining, secondsToNewYear } from './core/newYear';
import type { Billboard } from './newYear';
import { PLACES } from './world/places';
import { WEATHERS } from './world/weather';

const icon = (body: string) =>
  `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const SPIT = 'M25 3v3M28.500 8h-3M27.500 4.500l-1.500 1.500';
const LOOK: Record<ItemType, [string, string]> = {
  petardo: ['Petardo', icon(`<rect x="11" y="12" width="9" height="17" rx="1.500"/><path d="M11 17h9M11 24h9M15.500 12c0-4 3-5 7-5"/><path d="${SPIT}"/>`)],
  bengala: ['Bengala', icon('<path d="M7 29 17 14"/><path d="M20 3v5M20 13v4M12.500 10H17M23 10h5M14.500 4.500l3 3M22.500 12.500l3 3M25.500 4.500l-3 3"/>')],
  volcan: ['Volcán', icon('<path d="M13 17 7 29h18l-6-12zM10.500 23h11"/><path d="M16 13V8M12 13c-.5-4-3-6-6-6M20 13c.5-4 3-6 6-6M16 4v0"/>')],
  cohete: ['Cohete', icon('<path d="M12 9.500 16 3l4 6.500V20h-8zM12 14h8M16 20v9M12 23l-1.500 3M20 23l1.500 3"/>')],
  candela: ['Candela', icon('<path d="m9 29 5-17 5 1.500L14 29zM12.500 18l5 1.500M11 23.500l4.500 1.500"/><circle cx="19" cy="7" r="1.500"/><circle cx="25" cy="4" r="1.500"/><path d="M17 11v0"/>')],
  buscapies: ['Buscapiés', icon('<path d="M3 24c5 0 4-6 8-6s3 5 7 5"/><path d="m18 24 7-7 3 3-7 7z"/><path d="M5 14v0M10 12v0M3 19v0"/>')],
  trompo: ['Trompo', icon('<ellipse cx="16" cy="17" rx="7" ry="3.500"/><path d="M9 17v3c0 2 3 3.500 7 3.500s7-1.500 7-3.500v-3M16 23.500V27"/><path d="M4 13c2-4 6-6 11-6M28 20c-1 3-3 5-6 6"/>')],
  paloma: ['Paloma', icon('<path d="M16 11 5 28h22zM16 11v17M10.500 19.500h11"/><path d="M16 11c0-4 2-5 5-5"/><path d="M24 2.500v2.500M27 6h-2.500"/>')],
  cascada: ['Cascada', icon('<path d="M4 29V6M28 29V6M4 8h24"/><path d="M9 12v5M13 12v9M17 12v6M21 12v9M24.500 12v4M9 21v3M17 22v3"/>')],
  castillo: ['Castillo', icon('<path d="m11 29 3-20h4l3 20M12.500 20h7M13.300 14h5.400M16 9V5"/><circle cx="6.500" cy="17" r="3.500"/><circle cx="25.500" cy="17" r="3.500"/><path d="M12 5h8"/>')],
  bote: ['Bote', icon('<path d="M10 14h11v14H10zM10 18h11"/><ellipse cx="15.500" cy="14" rx="5.500" ry="1.800"/><path d="M11 9 9 5M15.500 8.500V3M20 9l2-4"/>')],
  cantoya: ['Globo', icon('<path d="M11 24c-3-5-5-8-5-12a10 9 0 0 1 20 0c0 4-2 7-5 12z"/><path d="M11 24h10M16 29c-2-1.500-1-3 0-4.500 1 1.500 2 3 0 4.500zM12 23c-1.500-7-1-14 4-20 5 6 5.500 13 4 20"/>')],
  pinata: ['Piñata', icon('<circle cx="16" cy="17" r="5"/><path d="M16 12V5M13 13 6 9l4.500 6.500M19 13l7-4-4.500 6.500M11.500 19 5 24l8-2.500M20.500 19l6.500 5-8-2.500M14 21.500 16 29l2-7.500"/>')],
  torito: ['Torito', icon('<path d="M9 11c-4 0-6-3-5-7 1 3 3 4 6 4h12c3 0 5-1 6-4 1 4-1 7-5 7"/><path d="M9 9c0 8 2 13 7 19 5-6 7-11 7-19M13 14v0M19 14v0M13.500 23h5"/>')],
  barril: ['Barril', icon('<path d="M9 14c-2 5-2 9 0 15h14c2-6 2-10 0-15zM7.800 19h16.400M7.800 25h16.400"/><path d="M11 14V8l1-2 1 2v6M15 14V5l1-2 1 2v9M19 14V8l1-2 1 2v6"/>')],
  bomba: ['Bomba', icon('<path d="M12 15h8v13h-8zM7 28h18M12 22l-3 6M20 22l3 6"/><circle cx="16" cy="7" r="3.500"/><path d="M16 3.500c0-1.500 1-2 2.500-2M9 5 7 3.500M9 10l-2 1.500M23 5l2-1.500M23 10l2 1.500"/>')],
  torta: ['Torta', icon('<path d="M5 17h22v12H5zM5 22h22M9 17v-3M16 17v-3M23 17v-3M9 10 7 5M16 10V4M23 10l2-5"/>')],
};

/** Tecla de cada artículo. Ya están ocupadas para otra cosa W, A, S, D, E, F, P, Q, R, T y X. */
export const KEYS: Record<ItemType, string> = {
  petardo: '1', bengala: '2', volcan: '3', cohete: '4', candela: '5', torta: '6', buscapies: '7', trompo: '8', paloma: '9', cascada: '0',
  castillo: 'C', bote: 'V', cantoya: 'B', pinata: 'N', torito: 'M', barril: 'G', bomba: 'H',
};

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Opciones de una sola elección; devuelve cómo marcar una desde el código. */
function chips(id: string, options: Record<string, string>, onPick: (v: string) => void) {
  const box = el(id);
  for (const [value, text] of Object.entries(options)) {
    const l = document.createElement('label');
    l.className = 'chip';
    l.innerHTML = `<input type="radio" name="${id}" value="${value}"><span>${text}</span>`;
    l.querySelector('input')!.onchange = () => onPick(value);
    box.append(l);
  }
  return (value: string) => { box.querySelector<HTMLInputElement>(`input[value="${value}"]`)!.checked = true; };
}

export class Ui implements Hud, Billboard {
  readonly midnight = el<HTMLButtonElement>('midnight');
  readonly hosts = el<HTMLInputElement>('hosts');
  onPlace: (id: string) => void = () => {};
  onWeather: (id: string) => void = () => {};
  readonly markPlace = chips('place', Object.fromEntries(Object.entries(PLACES).map(([k, v]) => [k, v.name])), (v) => this.onPlace(v));
  readonly markWeather = chips('weather', WEATHERS, (v) => this.onWeather(v));
  readonly play = el<HTMLButtonElement>('play');
  readonly volume = el<HTMLInputElement>('volume');
  readonly sense = el<HTMLInputElement>('sense');
  private hintBox = el('hint');
  private last = '';
  private timer = 0;

  constructor() {
    el('bar').innerHTML = TYPES.map((t) => `<div class="slot" data-t="${t}"><b>${KEYS[t]}</b>${LOOK[t][1]}<span>${LOOK[t][0]}</span></div>`).join('');
  }

  clock(text: string) {
    const c = el('clock');
    if (c.textContent !== text) c.textContent = text;
  }

  big(text: string) {
    const b = el('big');
    if (b.textContent === text) return;
    b.textContent = text;
    b.classList.remove('beat');
    void b.offsetWidth; // reinicia la animación
    b.classList.add('beat');
  }

  goals(c: Challenges) {
    const rows = CHALLENGES.map((g) => `<li${c.has(g.id) ? ' class="done"' : ''}>${g.title}</li>`).join('');
    const count = `Retos: ${c.list.length} de ${CHALLENGES.length}`;
    el('goals').innerHTML = `<strong>${count}</strong><ul class="goals">${rows}</ul>`;
    document.querySelector('#list summary')!.textContent = count;
    document.querySelector('#list ul')!.innerHTML = rows;
  }

  /** Altura del dron, o null cuando no vuela. */
  drone(height: number | null) {
    const d = el('drone');
    d.hidden = height === null;
    el('bar').classList.toggle('away', height !== null);
    const text = `Dron a ${Math.round(height ?? 0)} m`;
    if (d.textContent !== text) d.textContent = text;
  }

  toggleGoals() { el('goals').hidden = !el('goals').hidden; }

  select(t: ItemType) {
    document.querySelectorAll<HTMLElement>('.slot').forEach((s) => s.classList.toggle('on', s.dataset.t === t));
  }

  hint(html: string, progress = 0) {
    if (html !== this.last) this.hintBox.innerHTML = this.last = html;
    this.hintBox.style.setProperty('--p', `${Math.round(Math.min(1, progress) * 100)}%`);
  }

  toast(text: string) {
    const t = el('toast');
    t.textContent = text;
    t.classList.add('on');
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => t.classList.remove('on'), Math.max(1900, text.length * 70));
  }

  showMenu(on: boolean, paused: boolean) {
    el('menu').hidden = !on;
    el('hud').hidden = on;
    if (on) el('when').textContent = `Faltan ${remaining(secondsToNewYear(new Date()))} para Año Nuevo.`;
    if (!paused) return;
    this.play.textContent = 'Seguir';
    el<HTMLDetailsElement>('help').open = false;
    el('lead').textContent = 'En pausa. Todo sigue donde lo dejaste.';
  }
}
