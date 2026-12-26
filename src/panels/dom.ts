export const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Crea un elemento. El texto siempre entra como texto, nunca como HTML: puede venir de un enlace ajeno. */
export function make<K extends keyof HTMLElementTagNameMap>(tag: K, props: object = {}, ...children: (Node | string)[]) {
  const e = Object.assign(document.createElement(tag), props) as HTMLElementTagNameMap[K];
  (e as HTMLElement).append(...children);
  return e;
}

export const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export type SheetId = 'cakes' | 'music' | 'share' | 'film' | 'create' | 'help' | 'list' | 'settings';

/** Hojas que se abren encima del menú; solo hay una a la vez. */
export class Sheets {
  current: SheetId | null = null;
  onOpen: Partial<Record<SheetId, () => void>> = {};
  onClose: Partial<Record<SheetId, () => void>> = {};
  /** Se cerró con su botón, no para abrir otra ni para jugar. */
  onLeave: () => void = () => {};

  constructor() {
    for (const b of document.querySelectorAll<HTMLButtonElement>('.sheet .leave')) b.onclick = () => this.leave();
  }

  open(id: SheetId) {
    this.close();
    this.current = id;
    el(id).hidden = false;
    // Lo de abajo no se puede tocar ni alcanzar con el teclado mientras tanto.
    el('menu').inert = true;
    this.onOpen[id]?.();
    el(id).scrollTop = 0;
    el(id).querySelector<HTMLElement>('.leave')?.focus({ preventScroll: true });
  }

  close() {
    if (!this.current) return;
    const id = this.current;
    el(id).hidden = true;
    el('menu').inert = false;
    this.current = null;
    this.onClose[id]?.();
  }

  leave() {
    this.close();
    this.onLeave();
  }
}
