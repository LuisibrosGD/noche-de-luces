# Cómo ampliar el juego

Casi todo está en tablas con tipos: si falta un dato, `npm run check` dice cuál y dónde.

## Un artículo

1. **`src/core/catalog.ts`**: agrega su nombre a una categoría de `GROUPS`. El orden es el de la barra y caben 9 por categoría.
2. **`src/items/models.ts`**
   - Agrega su ficha a `SPECS`: segundos de mecha, de dónde sale, cuánto ocupa y a qué distancia lo prefieren los vecinos.
   - Dibújalo en `buildModel`, en metros, con el suelo en `y = 0`.
3. **Su efecto**, en `src/items/fiesta.ts`, `peru.ts` o un archivo propio:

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
4. **`src/items/item.ts`**: agrégalo a `EFFECTS`.
5. **`src/ui.ts`**: nombre corto e ícono en `LOOK`.

Según el caso:

- Se avienta, y se suelta desde el dron: `THROWABLE` en `models.ts`.
- Dispara mientras se sostiene: `HANDHELD` en `catalog.ts`, su efecto en `items/handheld.ts` y dónde queda respecto a los ojos en `HOLD` (`hands.ts`). El modelo apunta hacia arriba y su boca va a la altura `MUZZLE`.
- Es largo y no cabe en un círculo: `footprintOf` en `models.ts`, como el tapete.
- No lleva mecha: `electric` en su ficha, como los drones.
- Lo que arde se mueve de donde está colocado: `it.focus`. Si está en el cielo sin estallar: `it.sky`, para que la repetición lo encuadre.
- Tiene postes que estorban: `POST_X` en `models.ts`.
- Es grande y no se atraviesa caminando: `BULK` en `models.ts`.
- Se puede volver a usar: `it.reload()` en vez de `it.spend()`, como la bomba en `big.ts`.
- Lo encienden los vecinos: `THEIRS` en `crowd.ts`; lo del Tío Beto, en `SHOWOFF`.
- Tarda en lucir después de encenderse, como un cohete: sus segundos en `LEAD` de `core/conductor.ts`. Si es vistoso, su peso en `WEIGHT`.
- Lanza varias piezas que vuelan cada una por su lado: `Flock` en `flock.ts` las mueve, las choca y apaga su sonido.
- Empuja a los de junto al despegar: `show.gust` con `gustOf(it.spec.scare)`, como el cohete. Lo que truena con fuerza de 2 o más ya los empuja solo.
- Suelta piezas fuera de su grupo: agrégalas a `it.extras`.

La repetición lo graba solo, siempre que se vea por chispas, humo, luces, sonidos o movimiento de sus piezas.

## Una opción para las tortas propias

En `src/core/cake.ts`: un efecto en `EFFECTS`, un color en `COLORS` (debe existir en `palette.ts`), una dirección en `AIMS` y `tilt`, un ritmo en `PACES` y `GAP`, o una manera de repartir los crackers en `CRACKERS` y `cakeSchedule`. El taller lo muestra solo; el dibujo de muestra está en `panels/cakes.ts`. No cambies el nombre interno de una opción ya publicada: está en las tortas guardadas y en los enlaces.

## Un tamaño de torta o una parte de su espectáculo

En `src/core/torta.ts`: el tamaño en `TORTAS`, `TORTA_BOX` y `RECIPES`, y su envoltura en `TORTA_LOOK` (`items/models.ts`). Una parte nueva es una función de `ACTS`: cuántas tandas, cuántos tiros por tanda, hacia dónde salen, qué abren y de qué color. La suma de los tiros de una receta debe dar su tamaño; una prueba lo revisa. Conviene usar efectos que tarden en apagarse cuando hay pocos tiros, para que el cielo no se quede vacío.

## Una varita de otros tiros

En `src/core/varita.ts`: el tamaño en `VARITAS`, sus tubos en `VARITA_TUBES` y su ritmo en `PACE`; su envoltura en `VARITA_LOOK` (`items/models.ts`) y el tamaño de sus estallidos en `BLOOM` (`items/handheld.ts`). Una parte nueva de la bazuca va en `BAZUCA_PARTS` y `bazucaShots`.

## Una medida de bomba

Súmala a `CALIBERS` en `src/core/shells.ts`, en orden. Lo demás se calcula solo. No quites una ya publicada: está en los enlaces.

## Una batería

Súmala al final de `RACKS` en `src/core/battery.ts`: su lugar en la lista está en los enlaces. Si dispara de otra manera, su orden va en `rackShots`.

## Un acto del modo relajado

En `src/core/relax.ts`: una función que devuelva sus disparos y cuánto dura, y su turno en `relaxRound`. Las pruebas revisan que quepa en la vista y que no se amontone.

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
   - `herd` pone animales sueltos: cuál, dónde empieza y el corral del que no sale. Uno nuevo se dibuja en `animals.ts` y se afina en `src/herd.ts`.
   - `standing` son artículos que ya están armados al llegar, como los castillos del pueblo.
   - Si hay mar, `sea` lleva su altura, hasta dónde llega y qué tan quieto está. Si queda debajo de donde se camina, pon también `k.obstacles.waterline`; `bahia.ts` es el ejemplo.
   - Con cerros propios (`createHills`), pon `hills: true` para que el cielo no pinte luces detrás.
   - `towers` son edificios altos que devuelven los tronidos. Para una ciudad de lejos, `city.ts` tiene ventanas, calles y autos.
   - `leave` se llama al irse: ahí se apaga lo que el lugar tenga sonando.
   - `moods` son valores propios que la repetición debe anotar, como los brincos de la tribuna.
3. **`src/world/places.ts`**: agrégalo a `PLACES`. El menú lo muestra solo.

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

## Una hora del día

En `src/world/hour.ts`: nombre en `HOURS` y sus colores en `TONES`. El menú la muestra sola.

## Una figura para los drones

En `src/core/formation.ts`: una función que devuelva 100 puntos con color, y su lugar en la lista de `Swarm`.

## Una cámara para la repetición

En `src/core/tape.ts`: nombre en `CAMERAS`, distancia y altura en `RIGS` y turno en `ORDER`.

## Un sonido

**Grabado:** nombre en `RECORDED` de `src/engine/takes.ts` y sus recortes en `tools/sonidos.py`; los pasos están en [sonidos.md](sonidos.md). Si se repite hasta que algo lo apague, va también en `ENDLESS`.

**Por código:** en `src/engine/audio.ts`, nombre en `Made` y receta en `recipes` (segundos que dura y función que calcula cada muestra). Si es ruido continuo, agrégalo a `SEAMED` para que no chasquee al repetirse.

## Un villancico para la banda

En `src/core/villancicos.ts`: sus notas en `CAROLS` y su turno en `PROGRAM`. Cada compás de la melodía debe sumar lo mismo; una prueba lo revisa. Solo piezas tradicionales o de dominio público: *El burrito de Belén*, *Feliz Navidad* y *El tamborilero* tienen dueño.

## Una figura en el cielo

En `src/items/show.ts`: nombre en `BurstKind`, su forma en `burst` y, para que salga al azar, en `KINDS`.
