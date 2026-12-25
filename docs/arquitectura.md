# Cómo funciona por dentro

## Las cuatro capas

| Carpeta | Qué contiene | De qué depende |
|---|---|---|
| `src/core` | Reglas puras: trayectorias, choques, mechas, susto, retos, Año Nuevo, vuelo del dron, personajes y sus frases | De nada |
| `src/engine` | Chispas, humo, luces, sonido y reflejos | `core` |
| `src/world` | Lugares, cielo, clima, agua y figuras de personas y perros | `core`, `engine` |
| `src/items` | Artículos y sus efectos | `core`, `engine`, y de `world` el tipo `Place`, las texturas y las figuras |

Encima están las piezas que los unen:

- `main.ts`: arranque, menú, teclado, cambio de lugar y bucle de cuadros.
- `game.ts`: colocar, encender, unir mechas, aventar y limpiar.
- `crowd.ts`: vecinos, perros y alarmas.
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
La bomba es la excepción: con `it.reload()` regresa a `idle` para encenderse otra vez.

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

`place.town` es el pueblo de alrededor (`town.ts`). Solo se dibuja mientras vuela el dron y sus casas solo detienen al dron, no a las chispas.

## Dónde está el jugador

Con el dron en el aire hay dos posiciones: `show.eye` es la cámara (lo que se ve y se oye) y `show.body`, donde está parado el jugador. Los vecinos, los perros, el torito y los retos de distancia usan `show.body`.

## Vecinos

`core/characters.ts` dice quién es quién: nombre, carácter (`temper`) y frases por momento. `cast` los reparte y pone a los seis de siempre cerca de donde empieza el jugador. `world/looks.ts` los viste y `crowd.ts` decide qué hace cada carácter.

## Clima y agua

`weather.ts` mueve `WIND`, dibuja la lluvia y moja el piso poco a poco. El mar y los charcos usan un mismo reflejo (`mirror.ts`), que dibuja la escena otra vez a media resolución. Solo se calcula si hay mar o si el piso está mojado, y únicamente en un plano a la vez.

## Sonido

`audio.ts` genera cada sonido al empezar, a partir de recetas. `play` lo ubica en el espacio y lo retrasa según la distancia; `loop` lo mantiene; `bed` es fondo sin lugar.

## Lo que se guarda

`localStorage`, clave `noche-de-luces`: volumen, sensibilidad, lugar, clima, si los vecinos encienden y los retos cumplidos. Todo se revisa al leerlo, así que se pueden agregar campos sin romper lo guardado.

## Rendimiento

Si el juego baja de 36 cuadros por segundo durante unos segundos, reduce la resolución por escalones. En una RTX 4060, con seis artículos encendidos, cada cuadro cuesta entre 4 y 7 ms. No se ha medido en tarjetas integradas.

## Probar desde la consola

En `npm run dev` existe `window.dev`:

```js
dev.shot('volcan', 3)          // coloca, enciende y congela a los 3 s
dev.enter('playa')             // cambia de lugar
dev.weather.set('llovizna')
dev.newYear.rehearse(5)        // faltan 5 segundos
dev.setMode('play'); dev.step(10)  // avanza 10 s de golpe
```
