# Cómo ampliar el juego

Casi todo está en tablas con tipos: si falta un dato, `npm run check` dice cuál y dónde.

## Un artículo

1. **`src/items/models.ts`**
   - Agrega su nombre a `TYPES`. El orden es el de la barra.
   - Agrega su ficha a `SPECS`: segundos de mecha, de dónde sale, cuánto ocupa y a qué distancia lo prefieren los vecinos.
   - Dibújalo en `buildModel`, en metros, con el suelo en `y = 0`.
2. **Su efecto**, en `src/items/toys.ts` o en un archivo propio:

   ```ts
   export function girasol(it: Item) {
     const { show } = it;
     const loop = show.audio.loop('whizz', it.world(0, 0.2, 0), 0.5, 1, 8);
     it.stopEffect = () => loop.stop();
     it.effect = (t, dt) => {
       // chispas, luz y humo de este cuadro
       if (t > 8) {
         loop.stop();
         it.spend();
       }
     };
   }
   ```
3. **`src/items/item.ts`**: agrégalo a `EFFECTS`.
4. **`src/ui.ts`**: nombre corto e ícono en `LOOK`, y tecla en `KEYS`.

Según el caso:

- Se avienta: `THROWABLE` en `models.ts`.
- Tiene postes que estorban: `POST_X` en `models.ts`.
- Es grande y no se atraviesa caminando: `BULK` en `models.ts`.
- Se puede volver a usar: `it.reload()` en vez de `it.spend()`, como la bomba en `big.ts`.
- Lo encienden los vecinos: `THEIRS` en `crowd.ts`; lo del Tío Beto, en `SHOWOFF`.
- Suelta piezas fuera de su grupo: agrégalas a `it.extras`.

La barra ya tiene 17 artículos y casi no quedan teclas libres (J, K, L y Z). Antes de sumar más hay que agruparla por tipo.

## Un lugar

1. **`src/world/place.ts`**: agrega su nombre a `PlaceId`.
2. **`src/world/<lugar>.ts`**: una función que use `Kit` y termine en `k.finish({...})`. `plaza.ts` es el mejor ejemplo.
   - `k.solid(x0, x1, z0, z1, y1)` bloquea el paso y también las chispas.
   - `k.obstacles` sirve para lo que solo choca con chispas, como copas de árbol y cables.
   - Usa `k.bulb` exactamente 5 veces.
   - `homes` lleva a los vecinos; pon niños (`true`) para las bengalas y la piñata.
   - `spots` son los espacios libres donde encienden los vecinos.
   - `bell` es de donde llegan las campanadas.
   - `town: createTown(semilla, [zona que ocupa el lugar])` pone el pueblo que se ve desde el dron.
3. **`src/world/places.ts`**: agrégalo a `PLACES`. El menú lo muestra solo.
4. Si el reto "los cuatro lugares" debe incluirlo, cambia su meta y su texto en `challenges.ts`.

## Un vecino con carácter

1. **`src/core/characters.ts`**: agrega su `temper` a `Temper` y su ficha a `CAST`, con frases de 36 letras o menos. Donde no pongas frases usa las de todos.
2. **`src/world/looks.ts`**: cómo se ve.
3. **`src/crowd.ts`**: si además hace algo distinto, búscalo por su `temper`. Lo que se mueve va en `Neighbor.update`.

## Un reto

1. **`src/core/challenges.ts`**: agrega `id`, texto y meta a `CHALLENGES`.
2. Donde ocurra el hecho, llama a `show.record('id', valor, it)`. Se cumple cuando el valor llega a la meta. Con `it`, lo de los vecinos no cuenta.

El menú, el aviso y lo guardado funcionan solos. No cambies el `id` de uno ya publicado: es lo que recuerda quien ya lo cumplió.

## Un clima

En `src/world/weather.ts`: nombre en `WEATHERS`, viento en `BLOW` y su sonido en `sound()`. Si además se ve, sigue el ejemplo de la lluvia.

## Un sonido

En `src/engine/audio.ts`: nombre en `SoundName` y receta en `recipes` (segundos que dura y función que calcula cada muestra). Si es ruido continuo, agrégalo a `SEAMED` para que no chasquee al repetirse.

## Una figura en el cielo

En `src/items/show.ts`: nombre en `BurstKind`, su forma en `burst` y, para que salga al azar, en `KINDS`.
