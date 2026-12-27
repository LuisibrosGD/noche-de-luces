# Cómo funciona por dentro

## Las cuatro capas

| Carpeta | Qué contiene | De qué depende |
|---|---|---|
| `src/core` | Reglas puras: trayectorias, choques, mechas, susto, retos, Año Nuevo, vuelo del dron, categorías, figuras de los cien drones, animales, cámaras de la repetición, lente y pulso del celular, personajes y sus frases, receta de las tortas propias, golpes de una canción, el show sin fin y lo que viaja en un enlace | De nada |
| `src/engine` | Chispas, humo, luces, sonido, reflejos y la grabación de poses | `core` |
| `src/world` | Lugares, cielo, hora, clima, nieve, agua y figuras de personas y animales | `core`, `engine` |
| `src/items` | Artículos y sus efectos | `core`, `engine`, y de `world` el tipo `Place`, las texturas y las figuras |

Encima están las piezas que los unen:

- `main.ts`: arranque, menú, teclado, cambio de lugar y bucle de cuadros.
- `game.ts`: colocar, encender, unir mechas, aventar y limpiar.
- `crowd.ts`: vecinos, perros y alarmas; `herd.ts`, los animales del rancho.
- `replay.ts`: graba el show y lo repite.
- `phone.ts`: el celular: su lente, su pantalla y su grabación.
- `showtime.ts`: lee la canción y enciende cada cosa a su hora.
- `relax.ts`: el modo relajado, con la cámara sentada y los disparos que pide a `core/relax.ts`.
- `panels/`: las hojas del menú (tortas, música, compartir y video). `Sheets` abre una a la vez. Las de controles, retos y ajustes solo son HTML.
- `newYear.ts`: cuenta regresiva y festejo.
- `player.ts` y `hands.ts`: caminar, saltar, mirar y las manos.
- `drone.ts`: vuelo del dron y el jugador visto desde arriba.
- `ui.ts`: menú, barra y avisos.

## `Show`: el punto de encuentro

Los artículos no conocen a los vecinos ni al menú. Todo pasa por `src/items/show.ts`:

- **Lo que usa un efecto:** `sparks`, `smoke`, `lights`, `audio`, `timeline`, `now`, `world` (contra qué se choca) y `place`.
- **Ayudas:** `burst` (estallido en el cielo), `blast` (tronido que sacude y asusta), `flare`, `puffs`.
- **Avisos que otros escuchan:** `onSky`, `onNoise`, `onCandy`, `onCan` y `onRecord`.

Así, un artículo nuevo que llame a `show.blast` ya asusta perros, dispara alarmas y patea botes sin escribir nada más.

## Vida de un artículo

`idle` (colocado) → `fuse` (mecha encendida) → `active` (corre su efecto) → `spent` (queda el resto 30 s y se retira).
Las dos bombas y los drones son la excepción: con `it.reload()` regresan a `idle` para encenderse otra vez. Los drones son `electric`: no llevan mecha.
Una mecha encendida ya no depende de lo que la encendió: si ese artículo se recarga (`net.rearm`) o se retira al terminar (`net.retire`), el fuego sigue. Solo se corta cuando el jugador quita algo (`net.remove`).

`Item` lleva la mecha, el vuelo cuando se avienta y la limpieza. El efecto es una función que recibe el `Item`, asigna `it.effect = (t, dt) => …` y al final llama a `it.spend()`. `it.owner` dice si fue el jugador o un vecino; solo lo del jugador cuenta para los retos.

## Chispas

Una chispa se escribe una sola vez en la memoria de la tarjeta de video, con su posición, velocidad, viento y colores. El shader calcula dónde va en cada momento. Por eso caben 48,000 sin esfuerzo, y por eso no se pueden cambiar después de nacer.

Los rebotes se resuelven al nacer: `Obstacles.path` busca el choque, corta la chispa ahí y otra sigue con el rebote.

## Luces

- 6 luces móviles que `Lights` reparte en cada cuadro entre lo que más alumbra al jugador.
- 5 fijas por lugar.
- 1 direccional que hace de estallido en el cielo y proyecta sombras. Las sombras solo se recalculan cuando ese estallido cambia.

## Lugares

Un `Place` (`src/world/place.ts`) describe todo lo que el resto necesita saber: por dónde se camina, contra qué se choca, dónde vive la gente, sonido de fondo y eco. Se arma con `Kit`, que junta miles de piezas en pocas mallas. Se construye la primera vez que se visita y se conserva.

Al cambiar de lugar, `enter` en `main.ts` limpia el juego, cambia el escenario y avisa a `show`, `player`, `weather` y `crowd`.

En la bahía se camina por encima del agua: `outside` (`core/ground.ts`) cierra el paso a todo lo que no sea muelle, balsa o lancha, `obstacles.deck` va vacío para que no haya piso en `y = 0`, y cada cubierta es una caja. `obstacles.waterline` dice a qué altura está el mar, que es donde se apagan las chispas y las mechas.

`fuse` (`world/fuse.ts`) junta las piezas quietas de un músico en una o dos mallas, para que la banda no cueste como ocho vecinos.

`place.town` es el pueblo de alrededor (`town.ts`). Solo se dibuja mientras vuela el dron y sus casas solo detienen al dron, no a las chispas.

## Dónde está el jugador

Con el dron en el aire hay dos posiciones: `show.eye` es la cámara (lo que se ve y se oye) y `show.body`, donde está parado el jugador. Los vecinos, los perros, el torito y los retos de distancia usan `show.body`.

## Lo que se sostiene

La varita y la bazuca (`HANDHELD`) son artículos normales que `game.wielded` tiene en las manos. `core/varita.ts` dice qué tiros salen y cuándo; `items/handheld.ts` los dispara. `Hands` pone el modelo frente a la cámara, con el culatazo que el artículo deja en `it.kick`, y `game` lo coloca ahí en cada cuadro. Los tiros salen de la boca del tubo, que queda abajo a la derecha, pero abren justo donde se mira: `aimAt` (`core/ballistics.ts`) calcula con qué velocidad lanzarlos contando gravedad y viento. `game.lower()` la suelta: con X, al volar el dron, al sentarse, al cambiar de lugar o al vaciarse. Avisan a los vecinos con `show.jolt`, que no deja zumbando los oídos como `show.blast`.

## Vecinos

`core/characters.ts` dice quién es quién: nombre, carácter (`temper`) y frases por momento. `cast` los reparte y pone a los seis de siempre cerca de donde empieza el jugador. `world/looks.ts` los viste y `crowd.ts` decide qué hace cada carácter.

`knocks` y `fallers` (`core/crowdRules.ts`) dicen qué tronido puede tirar a alguien y a cuántos; `sprawl`, qué tan en el suelo está en cada momento. `Neighbor.update` lo vuelve postura. Si algo encendido queda cerca, se para de inmediato.

`hurls` dice qué tronido, de tan cerca, manda a alguien a volar; lo que despega sin tronar avisa con `show.gust`. `toss` calcula el vuelo completo antes de empezar y prueba varias direcciones hasta dar con una que no cruce paredes, balcones, agua ni gente. El vuelo termina justo donde empieza el sentón de `sprawl`. `fling.ts` lo junta con el lugar y sirve igual para el jugador: `flings` y `swept` dicen cuándo le toca y `Player.hurl` lo lleva.

## Hora y neblina

`hour.ts` tiene una tabla con los tonos de cada hora y pinta con ellos el cielo, la luz pareja, la luna o el sol, el humo y la bruma. No agrega luces: cambia el color de las que ya existen (`place.daylight`). La bruma está puesta siempre, aunque sea con densidad cero, porque ponerla y quitarla recompilaría los materiales. Lo que brilla con mezcla aditiva lleva `fog: false`.

## Nieve

`snow.ts` agrega unas líneas al shader de todos los materiales del lugar: lo que mira hacia arriba se pone blanco según `SNOW`, que sube poco a poco mientras nieva. Lo hace `Kit.finish`, así que un lugar nuevo ya nace con nieve. Los materiales con su propio `onBeforeCompile` se respetan y no la juntan. Las huellas son 900 calcomanías que se reciclan.

## Repetición

`core/tape.ts` decide cuándo empieza y termina una toma y qué cámara sigue; `replay.ts` junta las cintas. Mientras algo del jugador arde se anota, con la hora del juego:

- lo que se escribe en los anillos de chispas y humo (`ParticleBuffer.tape`);
- las luces de cada cuadro y los destellos (`Lights.tape`), y los sonidos (`Audio.tape`);
- la pose de cada objeto de `game.world` y `crowd.group`, 15 veces por segundo y solo si cambió (`NodeTape`);
- la cámara, el jugador y los ánimos del lugar (`place.moods`).

Al repetir, `show.now` se detiene. Cada pieza guarda cómo estaba (`stash`), se vuelve a correr lo anotado con otro reloj y al salir todo regresa a su lugar. Se mueven los objetos originales, no copias. Una toma ocupa 120 MB como mucho; si se pasa, olvida lo más viejo.

**Lo que no se graba:** cambios de color u opacidad de un material y lo que haga `place.tick` por su cuenta. Si algo de eso importa, va en `place.moods`.

## Tortas propias

`core/cake.ts` tiene lo que se puede elegir, `cakeSchedule` lo vuelve tiros y `readCake` arregla cualquier receta que llegue mal. Al colocar una torta, el artículo se queda con una copia de su receta (`it.cake`): cambiarla después en el taller no altera las que ya están en el suelo.

Qué tiros llevan crackers antes del final lo decide `sprinkle` (`core/schedule.ts`), que reparte uno por tramo y nunca dos seguidos. En el final van todos: `readCake` pone `todos` en la tercera parte aunque la receta diga otra cosa. Los dibuja `show.crackers`, que también usa el efecto crepitante. Los enlaces de la versión 1 son de antes de los crackers y solo los llevan en el final.

## Tortas de 16 a 200 tiros

`core/torta.ts` tiene los tamaños (`TORTAS`), las partes que sabe hacer una torta (`ACTS`) y cuáles lleva cada una (`RECIPES`). `tortaShots` las vuelve tiros con la misma forma que los de una torta propia, así que las dos usan el mismo efecto. `weeping` dice en cuántas de sus partes tranquilas (`quiet`) sube llorando una tanda sí y una no; ese vuelo es `weep` (`items/flock.ts`), el mismo de la llorona. El artículo guarda sus tiros en `it.shots`, que en el enlace van en el sexto dato; sin él, es la de 25. Al repartir un show sobre una canción, `arrange` acomoda primero las de 100 y 200 para que terminen con ella.

El pavo real saca sus tiempos de `core/pavo.ts` y arma su efecto (`items/pavo.ts`) con piezas de otros: el chorro del volcán (`spout`), el vuelo de la llorona con menos fuerza (`weep`) y el tronido de `mamarata`. Sus tiros bajos no usan `show.burst`, que está hecho para verse a cincuenta metros: abren con `low`, más chico.

## Bombas por pulgadas

`shellOf` (`core/shells.ts`) da lo que cambia con la medida: altura, tiempo de subida, tamaño del estallido y del mortero. La de 8 es la de referencia y la que toman los enlaces viejos. El artículo guarda sus pulgadas en `it.caliber` y su escala en `it.size`; `it.room` es el espacio que ocupa ya con esa escala. El mortero se recarga antes de que se apague lo que lanzó: `it.shining` dice hasta cuándo luce, para que la repetición no lo corte. Sus luces se piden con `weep`: `sink` (`core/shells.ts`) le da a cada una la gravedad que la deja a media altura entre donde se apagaría una de la llorona y los techos. En el enlace van en el sexto dato, el mismo que en una torta es su receta.

## Bomba matrioska

`dolls` (`core/matrioska.ts`) calcula de una vez todas las bolas: de dónde sale cada una, cuándo y dónde abre. `LAYERS` dice cuántas suelta cada capa y qué tan lejos llegan. Las 168 de la última capa no usan `show.burst` sino unas pocas chispas propias (`tiny`): con un estallido completo cada una, se acabaría el lugar para las demás chispas. Todo junto son unas 13,000 de las 48,000 que caben.

## Baterías

`core/battery.ts` tiene las que se pueden elegir (`RACKS`), cuánto se ladea cada tubo y qué tiros salen y cuándo. El artículo guarda cuál es en `it.rack`, que en el enlace va en el sexto dato, como las pulgadas de la bomba. Es larga, así que `footprintOf` dice por dónde pasa y cada tubo estorba el paso por separado.

## Modo relajado

`relaxRound` arma una vuelta de unos dos minutos con seis actos y al terminar se pide otra. `Relax` reparte los disparos según lo ancho de la pantalla y pone la cámara. Es un modo más de `main.ts`: lo que ya ardía termina con `game.tend`, los vecinos no encienden nada (`crowd.busy`) y mientras dura el festejo de Año Nuevo deja de disparar.

## Show con música

`Showtime` lleva la cuenta con el reloj de la canción (`audio.songTime`), no con el del juego. Si un cuadro tarda más de 50 ms, el bucle da varios pasos y pinta solo el último; sin eso, los estallidos se irían quedando atrás. `Conductor` enciende cada artículo antes de su horario según `LEAD`, lo que tarda en lucir.

`findBeats` busca los golpes donde sube la fuerza de los graves y `arrange` reparte los artículos sobre ellos.

La canción entra en el tope final del sonido, sin lugar ni eco. La repetición anota en qué segundo iba y la vuelve a poner ahí.

## Enlaces

`core/plan.ts` escribe el show como números, lo comprime y lo pone después de `#show=`. Esa parte de la dirección no se manda a ningún servidor. Un show de 80 artículos cabe en menos de 2,500 letras.

El enlace lo pudo escribir cualquiera, así que `unpack` no confía en nada: tipos conocidos, números con tope y nombres sin símbolos de HTML. Desde un archivo o en `localhost`, el enlace apunta a la página publicada.

## Video

`panels/film.ts` graba el lienzo y una copia del sonido (`audio.tap`) mientras corre la repetición, así que tarda lo mismo que el video. Durante la grabación el lienzo mide lo mismo que el video (720p o 1080p), sin importar la ventana. Si salieron pocos cuadros por segundo, la pantalla lo dice. El navegador entrega el MP4 en trozos, y `core/mp4.ts` lo rearma de una pieza sin volver a comprimir. Sale en MP4 donde el navegador puede y, si no, en WebM. `bestWindow` elige el tramo con más estallidos.

El celular (`phone.ts`) graba durante el juego y no depende de la ventana. Dibuja la escena otra vez, 30 veces por segundo, con su propia lente y su propio `EffectComposer`; esa imagen se ve en su pantalla. Mientras graba, la copia por pedazos (`tiles`) al lienzo del juego y de ahí a uno del tamaño exacto del video, justo antes de que se pinte la vista del jugador: la tarjeta no puede pasar una imagen directo a otro lienzo. El sonido sale de `audio.mic`, que imita el micrófono.
Lo que un shader mida en puntos (chispas, copos, focos) depende de la lente: va en `focus`, en `main.ts`, que se llama una vez por lente.

## Clima y agua

`weather.ts` mueve `WIND`, dibuja la lluvia y moja el piso poco a poco. El mar y los charcos usan un mismo reflejo (`mirror.ts`), que dibuja la escena otra vez a media resolución. Solo se calcula si hay mar o si el piso está mojado, y únicamente en un plano a la vez.

## Sonido

La pirotecnia y las alarmas de los autos usan grabaciones: `takes.ts` las lleva dentro del código en base64 y las descomprime al cargar la página. Cada sonido tiene varias tomas y se elige una al azar; la repetición recuerda cuál sonó. Las alarmas no van al azar: cada auto tiene la suya. `tools/sonidos.py` las recorta y empareja.

Lo demás lo genera `audio.ts` al empezar, a partir de recetas. `play` lo ubica en el espacio y lo retrasa según la distancia; `loop` lo mantiene; `bed` es fondo sin lugar.

Si el lugar tiene `towers`, `play` repite los tronidos desde los dos edificios que los devuelven antes, con el retraso de todo el camino (`bounces`, en `core/hearing.ts`). Se callan cuando ya suenan muchas cosas. No se anotan en la repetición: salen solos otra vez.

La banda del pueblo también sale del código: `core/villancicos.ts` tiene las notas y `engine/band.ts` toca cada villancico una vez en segundo plano y guarda el resultado. Se hace cuando hace falta, y el que sigue se prepara mientras suena el anterior (`audio.ready`). Los músicos se mueven con `turn`, que dice en qué golpe van, así que coinciden con lo que se oye aunque la música empiece tarde. Lo que ya venía sonando cuando empieza una toma se lo cuenta `audio.recap` a la repetición.

## Lo que se guarda

`localStorage`, clave `noche-de-luces`: volumen, sensibilidad, lugar, hora, clima, si los vecinos encienden, si el jugador sale volando, los retos cumplidos, las seis tortas, los tiros de la torta y de la varita, los shows guardados, la calidad del video y cómo se sostiene el celular. La canción y los videos no se guardan. Todo se revisa al leerlo, así que se pueden agregar campos sin romper lo guardado.

## Rendimiento

Si el juego baja de 36 cuadros por segundo durante unos segundos, reduce la resolución por escalones. En una RTX 4060, con seis artículos encendidos, cada cuadro cuesta entre 4 y 7 ms. No se ha medido en tarjetas integradas.

## Probar desde la consola

En `npm run dev` existe `window.dev`:

```js
dev.shot('volcan', 3)          // coloca, enciende y congela a los 3 s
dev.enter('playa')             // cambia de lugar
dev.weather.set('nieve', true)  // true: ya cuajada
dev.daylight.set('atardecer', dev.place())
dev.newYear.rehearse(5)        // faltan 5 segundos
dev.sheets.open('music')       // abre una hoja del menú
dev.setMode('play'); dev.step(10)  // avanza 10 s de golpe
```
