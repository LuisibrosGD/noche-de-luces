import { TYPES, type ItemType } from './items/models';
import type { Hud } from './game';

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
  torta: ['Torta', icon('<path d="M5 17h22v12H5zM5 22h22M9 17v-3M16 17v-3M23 17v-3M9 10 7 5M16 10V4M23 10l2-5"/>')],
};

/** Tecla de cada artículo, en el orden de TYPES. */
export const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'C'];

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export class Ui implements Hud {
  readonly play = el<HTMLButtonElement>('play');
  readonly volume = el<HTMLInputElement>('volume');
  readonly sense = el<HTMLInputElement>('sense');
  private hintBox = el('hint');
  private last = '';
  private timer = 0;

  constructor() {
    el('bar').innerHTML = TYPES.map((t, i) => `<div class="slot" data-t="${t}"><b>${KEYS[i]}</b>${LOOK[t][1]}<span>${LOOK[t][0]}</span></div>`).join('');
  }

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
    this.timer = window.setTimeout(() => t.classList.remove('on'), 1900);
  }

  showMenu(on: boolean, paused: boolean) {
    el('menu').hidden = !on;
    el('hud').hidden = on;
    if (!paused) return;
    this.play.textContent = 'Seguir';
    el('lead').textContent = 'En pausa. Todo sigue donde lo dejaste.';
  }
}
