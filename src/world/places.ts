import { createAzotea } from './azotea';
import type { Place, PlaceId } from './place';
import { createPlaya } from './playa';
import { createPlaza } from './plaza';
import { createBahia } from './bahia';
import { createCiudad } from './ciudad';
import { createEstadio } from './estadio';
import { createPueblo } from './pueblo';
import { createRancho } from './rancho';
import { createStreet } from './street';

/** Lugares del juego, en el orden del menú. Cada uno se arma la primera vez que se visita. */
export const PLACES: Record<PlaceId, { name: string; create: () => Place }> = {
  calle: { name: 'Calle', create: createStreet },
  plaza: { name: 'Plaza', create: createPlaza },
  playa: { name: 'Playa', create: createPlaya },
  azotea: { name: 'Azotea', create: createAzotea },
  rancho: { name: 'Rancho', create: createRancho },
  estadio: { name: 'Estadio', create: createEstadio },
  pueblo: { name: 'Pueblo andino', create: createPueblo },
  bahia: { name: 'Bahía', create: createBahia },
  ciudad: { name: 'Ciudad', create: createCiudad },
};
