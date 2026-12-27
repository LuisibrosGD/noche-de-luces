import { RACKS } from './core/battery';
import type { Cake } from './core/cake';
import { GROUP_IDS, groupOf, GROUPS, TUYAS, type GroupId, type ItemType, type TuyaId } from './core/catalog';
import { THROWABLE } from './items/models';
import type { Hud } from './game';
import { CHALLENGES, type Challenges } from './core/challenges';
import { remaining, secondsToNewYear } from './core/newYear';
import type { Billboard } from './newYear';
import { PLACES } from './world/places';
import { HOURS } from './world/hour';
import { WEATHERS } from './world/weather';

const icon = (body: string) =>
  `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const SPIT = 'M25 3v3M28.500 8h-3M27.500 4.500l-1.500 1.500';
const TUYA = icon('<path d="M5 17h22v12H5z"/><path d="m16 19 1.200 2.600 2.800.300-2.100 1.900.600 2.800-2.500-1.400-2.500 1.400.600-2.800-2.100-1.900 2.800-.300z"/><path d="M9 13 7 7M16 12V4M23 13l2-6"/>');
/** Nombre corto y dibujo de cada artículo. */
export const LOOK: Record<ItemType, [string, string]> = {
  ...(Object.fromEntries(TUYAS.map((t) => [t, ['', TUYA]])) as Record<TuyaId, [string, string]>),
  petardo: ['Petardo', icon(`<rect x="11" y="12" width="9" height="17" rx="1.500"/><path d="M11 17h9M11 24h9M15.500 12c0-4 3-5 7-5"/><path d="${SPIT}"/>`)],
  bengala: ['Bengala', icon('<path d="M7 29 17 14"/><path d="M20 3v5M20 13v4M12.500 10H17M23 10h5M14.500 4.500l3 3M22.500 12.500l3 3M25.500 4.500l-3 3"/>')],
  volcan: ['Volcán', icon('<path d="M13 17 7 29h18l-6-12zM10.500 23h11"/><path d="M16 13V8M12 13c-.5-4-3-6-6-6M20 13c.5-4 3-6 6-6M16 4v0"/>')],
  cohete: ['Cohete', icon('<path d="M12 9.500 16 3l4 6.500V20h-8zM12 14h8M16 20v9M12 23l-1.500 3M20 23l1.500 3"/>')],
  candela: ['Candela', icon('<path d="m9 29 5-17 5 1.500L14 29zM12.500 18l5 1.500M11 23.500l4.500 1.500"/><circle cx="19" cy="7" r="1.500"/><circle cx="25" cy="4" r="1.500"/><path d="M17 11v0"/>')],
  buscapies: ['Buscapiés', icon('<path d="M3 24c5 0 4-6 8-6s3 5 7 5"/><path d="m18 24 7-7 3 3-7 7z"/><path d="M5 14v0M10 12v0M3 19v0"/>')],
  trompo: ['Trompo', icon('<ellipse cx="16" cy="17" rx="7" ry="3.500"/><path d="M9 17v3c0 2 3 3.500 7 3.500s7-1.500 7-3.500v-3M16 23.500V27"/><path d="M4 13c2-4 6-6 11-6M28 20c-1 3-3 5-6 6"/>')],
  varita: ['Varita', icon('<path d="m4 28 12-12M7 30 18 19M4 28l3 2M16 16l2 3"/><path d="M20 13v0M23.500 9.500v0" stroke-width="3"/><path d="M27 2v5M24.500 4.500h5M20 4v0M29 12v0M9 21l2.500 2.500"/>')],
  bazuca: ['Bazuca', icon('<path d="m5 21 17-12 3 4L8 25zM5 21l-3 1 3 5 3-2M22 9l1.500-1.500 4 5.500L25 13"/><path d="m13 21.500 2 5.500M20 16.500l2 5M14 12.500l-1-2"/><circle cx="29" cy="5" r="1.500"/>')],
  paloma: ['Paloma', icon('<path d="M16 11 5 28h22zM16 11v17M10.500 19.500h11"/><path d="M16 11c0-4 2-5 5-5"/><path d="M24 2.500v2.500M27 6h-2.500"/>')],
  cascada: ['Cascada', icon('<path d="M4 29V6M28 29V6M4 8h24"/><path d="M9 12v5M13 12v9M17 12v6M21 12v9M24.500 12v4M9 21v3M17 22v3"/>')],
  puente: ['Puente', icon('<path d="M3 29V5M29 29V5M3 6c8 3 18 3 26 0"/><path d="M7 11v6M11 12v11M15 12v7M19 12v12M23 11.500v7M26 11v4M7 21v4M15 23v4M23 22v4"/>')],
  castillo: ['Castillo', icon('<path d="m11 29 3-20h4l3 20M12.500 20h7M13.300 14h5.400M16 9V5"/><circle cx="6.500" cy="17" r="3.500"/><circle cx="25.500" cy="17" r="3.500"/><path d="M12 5h8"/>')],
  castillon: ['Castillo andino', icon('<path d="m12 30 2-24h4l2 24M12.500 23h7M13 16h6M13.500 10h5M13 4h6M16 4V1.500"/><circle cx="7" cy="23" r="3"/><circle cx="25" cy="23" r="3"/><path d="M6 14.500h20M7 14.500v4M25 14.500v4"/><circle cx="9" cy="8" r="2.200"/><circle cx="23" cy="8" r="2.200"/>')],
  bote: ['Bote', icon('<path d="M10 14h11v14H10zM10 18h11"/><ellipse cx="15.500" cy="14" rx="5.500" ry="1.800"/><path d="M11 9 9 5M15.500 8.500V3M20 9l2-4"/>')],
  cantoya: ['Globo', icon('<path d="M11 24c-3-5-5-8-5-12a10 9 0 0 1 20 0c0 4-2 7-5 12z"/><path d="M11 24h10M16 29c-2-1.500-1-3 0-4.500 1 1.500 2 3 0 4.500zM12 23c-1.500-7-1-14 4-20 5 6 5.500 13 4 20"/>')],
  pinata: ['Piñata', icon('<circle cx="16" cy="17" r="5"/><path d="M16 12V5M13 13 6 9l4.500 6.500M19 13l7-4-4.500 6.500M11.500 19 5 24l8-2.500M20.500 19l6.500 5-8-2.500M14 21.500 16 29l2-7.500"/>')],
  torito: ['Torito', icon('<path d="M9 11c-4 0-6-3-5-7 1 3 3 4 6 4h12c3 0 5-1 6-4 1 4-1 7-5 7"/><path d="M9 9c0 8 2 13 7 19 5-6 7-11 7-19M13 14v0M19 14v0M13.500 23h5"/>')],
  barril: ['Barril', icon('<path d="M9 14c-2 5-2 9 0 15h14c2-6 2-10 0-15zM7.800 19h16.400M7.800 25h16.400"/><path d="M11 14V8l1-2 1 2v6M15 14V5l1-2 1 2v9M19 14V8l1-2 1 2v6"/>')],
  bomba: ['Bomba', icon('<path d="M12 15h8v13h-8zM7 28h18M12 22l-3 6M20 22l3 6"/><circle cx="16" cy="7" r="3.500"/><path d="M16 3.500c0-1.500 1-2 2.500-2M9 5 7 3.500M9 10l-2 1.500M23 5l2-1.500M23 10l2 1.500"/>')],
  matrioska: ['Matrioska', icon('<path d="M16 3c-4 0-6 3-6 6.500 0 2 .500 3-1 5.500-3 5-3 10 1 14h12c4-4 4-9 1-14-1.500-2.500-1-3.500-1-5.500C22 6 20 3 16 3z"/><path d="M7.500 19h17M13.500 9v0M18.500 9v0M14.500 12c1 .700 2 .700 3 0"/><path d="m16 22 1 2 2 .200-1.500 1.300.500 2-2-1-2 1 .500-2-1.500-1.300 2-.200z"/>')],
  bateria: ['Batería', icon('<path d="M3 28h26M5 24h22"/><path d="m5 28-2-10 3.500-.700L8 28M11 28l-.500-11H14l.500 11M17.500 28l.500-11h3.500L21 28M24 28l1.500-10.700 3.500.700L27 28"/><path d="M4 13 2.500 8M12 12l-.500-6M20 12l.500-6M28 13l1.500-5"/>')],
  tapete: ['Tapete', icon('<path d="M3 24h4l2-4h5l2-4h5l2-4h6"/><path d="M8 24v4M12 20v4M17 16v4M21 16v4M26 12v4"/><path d="M5 17 3 15M6 12V9M10 14l2-2M3 12h0"/>')],
  humo: ['Humo', icon('<path d="M12 18h8v11h-8zM12 22h8"/><path d="M16 18c-2-2-7-1-7-5a4 4 0 0 1 4-4c0-4 4-6 7-4 4-1 6 3 4 6 1 4-5 4-8 7z"/>')],
  paracaidas: ['Paracaídas', icon('<path d="M5 13a11 9 0 0 1 22 0c-2-2-5-2-7 0-2-2-6-2-8 0-2-2-5-2-7 0z"/><path d="M5 13l10 12M27 13 17 25M12 13l3.500 12M20 13l-3.500 12"/><circle cx="16" cy="27" r="2"/>')],
  silbador: ['Silbadores', icon('<path d="M11 29c0-4 10-5 10-9s-10-4-10-8 5-4 5-8M21 29c0-4-10-5-10-9s10-4 10-8"/><path d="m13.500 6 2.500-4 2.500 4M5 9c-2 2-2 5 0 7M27 9c2 2 2 5 0 7"/>')],
  drones: ['Drones', icon('<path d="M16 4v0M12 10v0M20 10v0M5 12v0M27 12v0M9 17v0M23 17v0M10 24v0M22 24v0M16 21v0" stroke-width="3.500"/><path d="M12 29h8M16 26v3"/>')],
  llorona: ['Llorona', icon('<path d="M7 20h18v9H7zM12 20v-3M20 20v-3"/><path d="M16 15c0-5-3-6 0-12 3 6 0 7 0 12z"/><path d="M8 5c-1.500 2.500-2 3.500-2 4.500a2 2 0 0 0 4 0c0-1-.5-2-2-4.500zM24 5c-1.500 2.500-2 3.500-2 4.500a2 2 0 0 0 4 0c0-1-.5-2-2-4.500z"/>')],
  avellanas: ['Avellanas', icon('<path d="M4 23h24M6 23v6M26 23v6"/><path d="M9 29V9M14 29V9M19 29V9M24 26V5"/><path d="M7.500 9h3v6h-3zM12.500 9h3v6h-3zM17.500 9h3v6h-3zM22.500 3h3v6h-3z"/>')],
  abejitas: ['Abejitas', icon('<ellipse cx="16" cy="19" rx="5" ry="7"/><path d="M11.500 16h9M11 20h10M13 24.500h6"/><path d="M12 15C6 14 3 10 5 8s7 1 8 5M20 15c6-1 9-5 7-7s-7 1-8 5M14 12l-2-4M18 12l2-4"/>')],
  rata: ['Rata', icon('<path d="M10 14h12v9H10zM10 14c-3 0-6 3-7 5.500 1 2 4 3.500 7 3.500M22 18c4 0 3-6 7-6"/><circle cx="10.500" cy="12" r="2.300"/><path d="M7.500 18v0M13 23v2M19 23v2"/>')],
  pavoreal: ['Pavo real', icon('<path d="M13.500 29c0-5-.500-9 .500-12 .400-1.300 3.600-1.300 4 0 1 3 .500 7 .500 12zM11 29h10"/><path d="M13 21C7 21 3 17 3 12c0-5 6-9 13-9s13 4 13 9c0 5-4 9-10 9"/><circle cx="7.500" cy="13" r="1.500"/><circle cx="11.500" cy="8" r="1.500"/><circle cx="20.500" cy="8" r="1.500"/><circle cx="24.500" cy="13" r="1.500"/><path d="M16 12v2"/>')],
  mamarata: ['Mamá rata', icon('<path d="M10 9h15v16H10zM10 9c-4 1-7 5-8 9 1 4 4 6 8 7M25 17c3 0 2-5 5-5"/><circle cx="11" cy="7" r="3.500"/><path d="M6.500 15v0M13 25v3M22 25v3"/><path d="M17.500 12v6M17.500 21.500v0" stroke-width="2.600"/>')],
  chapana: ['Chapana', icon('<path d="M12 9c-4 4-4 11 0 15h8c4-4 4-11 0-15z"/><path d="M12 9 9 4l4 2 3-3 3 3 4-2-3 5zM12 24l-2 5h12l-2-5M12 9h8M12 24h8M16 11v11M13 13c-1 2-1 5 0 7M19 13c1 2 1 5 0 7"/>')],
  camaretazos: ['Camaretas', icon('<path d="M3 29h26M5 20h5v9H5zM13.500 20h5v9h-5zM22 20h5v9h-5z"/><path d="M7.500 16v-5M4.500 13l-1-2M10.500 13l1-2M16 16V6M13 10l-2-3M19 10l2-3M24.500 17v-3"/>')],
  torta: ['Torta', icon('<path d="M5 17h22v12H5zM5 22h22M9 17v-3M16 17v-3M23 17v-3M9 10 7 5M16 10V4M23 10l2-5"/>')],
};

const GROUP_NAMES: Record<GroupId, string> = { suelo: 'Suelo', aire: 'Aire', mano: 'Mano', especiales: 'Especiales', peru: 'Perú', tuyas: 'Tuyas' };

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Llena una lista desplegable; devuelve cómo marcar una opción desde el código. */
function choice(id: string, options: Record<string, string>, onPick: (v: string) => void) {
  const box = el<HTMLSelectElement>(id);
  for (const [value, text] of Object.entries(options)) box.add(new Option(text, value));
  box.onchange = () => onPick(box.value);
  return (value: string) => { box.value = value; };
}

export class Ui implements Hud, Billboard {
  readonly midnight = el<HTMLButtonElement>('midnight');
  readonly hosts = el<HTMLInputElement>('hosts');
  readonly flights = el<HTMLInputElement>('flights');
  onPlace: (id: string) => void = () => {};
  onWeather: (id: string) => void = () => {};
  onHour: (id: string) => void = () => {};
  readonly markPlace = choice('place', Object.fromEntries(Object.entries(PLACES).map(([k, v]) => [k, v.name])), (v) => this.onPlace(v));
  readonly markHour = choice('hour', HOURS, (v) => this.onHour(v));
  readonly markWeather = choice('weather', WEATHERS, (v) => this.onWeather(v));
  readonly play = el<HTMLButtonElement>('play');
  readonly sit = el<HTMLButtonElement>('sit');
  readonly volume = el<HTMLInputElement>('volume');
  readonly sense = el<HTMLInputElement>('sense');
  private hintBox = el('hint');
  private last = '';
  private timer = 0;

  constructor() {
    const slot = (t: ItemType, i: number) =>
      `<div class="slot${THROWABLE.includes(t) ? ' light' : ''}" data-t="${t}"><b>${i + 1}</b>${LOOK[t][1]}<span>${LOOK[t][0]}</span></div>`;
    el('bar').innerHTML = `<div class="tabs"><kbd>Tab</kbd>${GROUP_IDS.map((g) => `<span data-g="${g}">${GROUP_NAMES[g]}</span>`).join('')}<em><kbd>H</kbd>Guardar</em><em><kbd>G</kbd>Celular</em></div>`
      + GROUP_IDS.map((g) => `<div class="group" data-g="${g}">${GROUPS[g].map(slot).join('')}</div>`).join('');
  }

  /** Pone en la barra los nombres que el jugador les dio a sus tortas. */
  nameCakes(cakes: Cake[]) {
    TUYAS.forEach((t, i) => { document.querySelector(`.slot[data-t="${t}"] span`)!.textContent = cakes[i].name; });
  }

  /** Pone en la barra las pulgadas de la próxima bomba. */
  nameBomb(caliber: number) { document.querySelector('.slot[data-t="bomba"] span')!.textContent = `Bomba ${caliber}"`; }

  /** Pone en la barra los tiros de la próxima torta. */
  nameTorta(shots: number) { document.querySelector('.slot[data-t="torta"] span')!.textContent = `Torta ${shots}`; }

  /** Pone en la barra los tiros de la próxima varita. */
  nameWand(shots: number) { document.querySelector('.slot[data-t="varita"] span')!.textContent = `Varita ${shots}`; }

  /** Pone en la barra cómo tira la próxima batería. */
  nameRack(rack: number) {
    const { tubes, way } = RACKS[rack];
    document.querySelector('.slot[data-t="bateria"] span')!.textContent = `${way === 'abanico' ? 'Abanico' : 'Ola'} ${tubes}`;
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
    el('list-count').textContent = `Llevas ${c.list.length} de ${CHALLENGES.length}. Son opcionales: no dan ni quitan nada.`;
    document.querySelector('#list ul')!.innerHTML = rows;
  }

  /** Altura del dron, o null cuando no vuela. */
  drone(height: number | null) {
    const d = el('drone');
    d.hidden = height === null;
    // Desde el aire solo se suelta lo que se puede aventar.
    el('bar').classList.toggle('air', height !== null);
    const text = `Dron a ${Math.round(height ?? 0)} m`;
    if (d.textContent !== text) d.textContent = text;
  }

  /** Nombre de la cámara y avance de la repetición, o null cuando no hay. */
  replay(name: string | null, progress = 0, filming = false) {
    el('replay').classList.toggle('film', filming);
    el('replay-title').textContent = filming ? 'Grabando' : 'Repetición';
    el('replay-keys').hidden = filming;
    el('film-keys').hidden = !filming;
    el('replay').hidden = name === null;
    el('hud').hidden = name !== null;
    if (name === null) return;
    const b = el('camera');
    if (b.textContent !== name) b.textContent = name;
    el('replay').style.setProperty('--p', `${(progress * 100).toFixed(1)}%`);
  }

  /** Portada de un show que llegó por enlace; null la deja como siempre. */
  gift(text: string | null) {
    el('lead').textContent = text ?? 'La noche es tuya y la pirotecnia no se acaba.';
    this.play.textContent = text === null ? 'Empezar' : 'Ver el show';
  }

  /** Con la pirotecnia guardada no se ve la barra. */
  stow(on: boolean) { el('bar').classList.toggle('stowed', on); }

  /** Con el celular en la mano solo queda su pantalla. */
  phone(on: boolean) { document.body.classList.toggle('filming', on); }

  /** Avisa que el video ya está guardado, aunque el menú esté abierto. */
  kept(name: string) {
    this.toast(`Video guardado en tus descargas: ${name}`);
    if (!el('menu').hidden) el('lead').textContent = `Tu video se guardó en tus descargas: ${name}`;
  }

  toggleGoals() { el('goals').hidden = !el('goals').hidden; }

  select(t: ItemType) {
    const g = groupOf(t);
    document.querySelectorAll<HTMLElement>('.slot').forEach((s) => s.classList.toggle('on', s.dataset.t === t));
    document.querySelectorAll<HTMLElement>('#bar [data-g]').forEach((s) => s.classList.toggle('on', s.dataset.g === g));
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

  /** En el modo relajado solo quedan los avisos y la cuenta de Año Nuevo. */
  relax(on: boolean) { document.body.classList.toggle('relaxing', on); }

  showMenu(on: boolean, paused: boolean) {
    el('menu').hidden = !on;
    el('hud').hidden = on;
    if (on) el('when').textContent = `Faltan ${remaining(secondsToNewYear(new Date()))} para Año Nuevo`;
    if (!paused) return;
    this.play.textContent = 'Seguir';
    el('lead').textContent = 'En pausa. Todo sigue donde lo dejaste.';
  }
}
