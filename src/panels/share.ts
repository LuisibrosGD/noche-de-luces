import { cleanName } from '../core/cake';
import { decodePlan, encodePlan, type Plan } from '../core/plan';
import { PLACES } from '../world/places';
import type { PlaceId } from '../world/place';
import { el, make, plural } from './dom';

export interface SavedShow { name: string; code: string }
const HOME = 'https://luisibrosgd.github.io/noche-de-luces/';
const SAVED_MAX = 40;

/** Solo lo que parece un show guardado; lo demás se ignora. */
export const readSaved = (v: unknown): SavedShow[] =>
  (Array.isArray(v) ? v : []).filter((s) => s && typeof s.code === 'string' && /^[\w-]{1,24000}$/.test(s.code)).slice(0, SAVED_MAX).map((s) => ({ name: cleanName(s.name, 'Mi show', 30), code: s.code }));

/** El enlace siempre apunta a una página que la otra persona sí puede abrir, aunque aquí se juegue desde un archivo. */
const linkOf = (code: string) => {
  const own = /^https?:$/.test(location.protocol) && !/^(localhost|127\.|\[::1\])/.test(location.hostname);
  return `${own ? location.origin + location.pathname : HOME}#show=${code}`;
};

/** Código que trae la dirección con la que se abrió el juego. */
export const codeInAddress = () => /^#show=([\w-]+)$/.exec(location.hash)?.[1] ?? null;

/** Guardar el show colocado, volver a armarlo y mandarlo por enlace. */
export class SharePanel {
  private plan: Plan | null = null;
  onLoad: (p: Plan) => void = () => {};

  constructor(readonly saved: SavedShow[], private current: () => { plan: Plan; past: boolean } | null, private onChange: () => void) {
    const name = el<HTMLInputElement>('share-name');
    name.maxLength = 30;
    name.oninput = () => { if (this.plan) this.plan.name = cleanName(name.value, 'Mi show', 30); void this.link(); };
    el('share-copy').onclick = async () => { if (this.plan) await this.copy(await encodePlan(this.plan)); };
    el('share-save').onclick = async () => {
      if (!this.plan) return;
      const { name: called } = this.plan, code = await encodePlan(this.plan), same = this.saved.findIndex((s) => s.name === called);
      if (same < 0 && this.saved.length >= SAVED_MAX) return this.note(`Ya tienes ${SAVED_MAX} guardados: borra alguno.`);
      if (same >= 0) this.saved.splice(same, 1);
      this.saved.unshift({ name: called, code });
      this.onChange();
      this.list();
      this.note(same >= 0 ? `Se actualizó «${called}».` : `Se guardó «${called}» en este navegador.`);
    };
    el<HTMLInputElement>('share-link').onfocus = (e) => (e.target as HTMLInputElement).select();
  }

  enter() {
    const now = this.current();
    this.plan = now?.plan ?? null;
    this.note('');
    el('share-empty').hidden = !!now;
    el('share-body').hidden = !now;
    if (now) {
      const { plan } = now, cues = plan.items.some((i) => i.cue !== null);
      el<HTMLInputElement>('share-name').value = plan.name;
      el('share-what').textContent = `${now.past ? 'El último show que encendiste: ' : ''}${plural(plan.items.length, 'artículo', 'artículos')} · ${PLACES[plan.place as PlaceId].name}. `
        + (cues ? 'Se enciende con los horarios que le pusiste.' : 'Se enciende solo, uno tras otro.')
        + (plan.song ? ` La canción no viaja en el enlace; quien lo abra verá que es «${plan.song}».` : '');
      void this.link();
    }
    this.list();
  }

  private note(text: string) { el('share-note').textContent = text; }

  private async link() {
    if (this.plan) el<HTMLInputElement>('share-link').value = linkOf(await encodePlan(this.plan));
  }

  private async copy(code: string) {
    const url = linkOf(code);
    try {
      await navigator.clipboard.writeText(url);
      this.note('Enlace copiado. Pégalo en WhatsApp o donde quieras.');
    } catch {
      // Sin permiso para copiar, se deja a la vista y marcado.
      const box = el<HTMLInputElement>('share-link');
      el('share-body').hidden = false;
      box.value = url;
      box.focus();
      this.note('Copia el enlace con Ctrl + C.');
    }
  }

  private list() {
    el('saved-title').hidden = !this.saved.length;
    el('saved').replaceChildren(...this.saved.map((s) => make('li', {}, make('span', { textContent: s.name }),
      make('button', { type: 'button', className: 'quiet', textContent: 'Armar', onclick: async () => {
        const p = await decodePlan(s.code);
        if (p) this.onLoad(p);
        else this.note('Ese show se dañó y no se puede abrir.');
      } }),
      make('button', { type: 'button', className: 'quiet', textContent: 'Copiar enlace', onclick: () => void this.copy(s.code) }),
      make('button', { type: 'button', className: 'quiet', textContent: 'Borrar', onclick: () => {
        const i = this.saved.indexOf(s);
        this.saved.splice(i, 1);
        this.onChange();
        this.list();
        // Un clic de más no debe costar un show.
        this.note(`Se borró «${s.name}». `);
        el('share-note').append(make('button', { type: 'button', className: 'quiet', textContent: 'Deshacer', onclick: () => {
          this.saved.splice(i, 0, s);
          this.onChange();
          this.list();
          this.note('');
        } }));
      } }))));
  }
}
