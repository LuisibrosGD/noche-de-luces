import { createAzotea } from './azotea';
import type { Place, PlaceId } from './place';
import { createPlaya } from './playa';
import { createPlaza } from './plaza';
import { createStreet } from './street';

/** Lugares del juego, en el orden del menú. Cada uno se arma la primera vez que se visita. */
export const PLACES: Record<PlaceId, { name: string; create: () => Place }> = {
  calle: { name: 'Calle', create: createStreet },
  plaza: { name: 'Plaza', create: createPlaza },
  playa: { name: 'Playa', create: createPlaya },
  azotea: { name: 'Azotea', create: createAzotea },
};
