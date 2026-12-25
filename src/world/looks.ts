import type { Temper } from '../core/characters';
import type { Look } from './people';

/** Cómo se ve cada personaje; quien no aparece aquí se viste al azar. */
export const LOOKS: Partial<Record<Temper, Look>> = {
  reganona: { hair: '#a7a39d', style: 'chongo', skirt: true, top: '#7d5aa6', low: '#4a3f52', hat: 'nada', mandil: true, lentes: true },
  presumido: { hair: '#1a1210', style: 'corto', skirt: false, top: '#c2322f', low: '#34446a', hat: 'sombrero', bigote: true },
  pegado: { style: 'corto', skirt: false, top: '#e08a2c', low: '#34446a', hat: 'gorra' },
  sordo: { hair: '#dcd8d0', style: 'corto', skirt: false, top: '#5c6f4e', low: '#4a4038', hat: 'nada', bigote: true, lentes: true, baston: true },
  graba: { hair: '#15100e', style: 'corto', skirt: false, top: '#22262e', low: '#2f2f38', hat: 'nada', celular: true },
  miedo: { hair: '#3d2616', style: 'largo', top: '#cf6078', low: '#4c5c44', hat: 'orejeras' },
};
